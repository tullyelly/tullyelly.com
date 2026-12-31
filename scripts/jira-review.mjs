import { execFileSync } from "node:child_process";
import { isDeepStrictEqual } from "node:util";
import { transition, blockForJames, checkReceipt } from "./jira-status.mjs";

const repository = "tullyelly/tullyelly.com";
const groups = ["Completed", "Partial or blocked", "Reference only"];
const sha = (value) =>
  typeof value === "string" && /^[0-9a-f]{40}$/.test(value);
const line = (value) =>
  typeof value === "string" && value.trim() && !/[\r\n]/.test(value);
const git = (...args) =>
  execFileSync("git", args, { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 });
const paths = (...args) =>
  git(...args)
    .split("\0")
    .filter(Boolean);

// Bind the private assessment to the actual review diff, independently of
// commit subjects, Jira mentions and the text returned by GitHub.
export function inspectReview({ head, base, rows }) {
  if (!sha(head) || !sha(base) || git("rev-parse", "HEAD").trim() !== head)
    throw Error("Refresh review revisions");
  const range = base + ".." + head;
  const files = paths(
    "diff",
    "--no-renames",
    "--name-only",
    "-z",
    base + "..." + head,
  );
  const commits = git("rev-list", range).trim().split("\n");
  const touched = {};
  for (const row of rows) {
    if (row.group !== "Completed") continue;
    if (!sha(row.commit) || !commits.includes(row.commit))
      throw Error("Commit outside review");
    touched[row.commit] ??= paths(
      "diff-tree",
      "--no-renames",
      "--no-commit-id",
      "--name-only",
      "-r",
      "-z",
      row.commit,
    );
  }
  return { head, files, commits, touched };
}

export function reviewSection(plan, claim, diff) {
  const { rows, head } = plan;
  if (
    !sha(head) ||
    !sha(plan.base) ||
    head !== diff.head ||
    !diff.files.length ||
    !rows.length ||
    new Set(rows.map((r) => r.key)).size !== rows.length
  )
    throw Error("Missing or ambiguous review mapping");
  const selected = new Map(claim.scope.map((i) => [i.key, i]));
  if (claim.scope.some((i) => !rows.some((r) => r.key === i.key)))
    throw Error("Classify every selected item");
  const sections = groups.map((group) => [group]);
  for (const row of rows) {
    const { key, group, scope, commit, evidence, files } = row;
    const section = sections[groups.indexOf(group)];
    if (!section || !/^WU-\d+$/.test(key) || !line(scope))
      throw Error("Invalid review row");
    const item = selected.get(key);
    if (group !== "Reference only" && !item)
      throw Error("Outside verified selection");
    if (group === "Completed") {
      if (
        item.epic === key ||
        !line(evidence) ||
        !sha(commit) ||
        !diff.commits.includes(commit) ||
        !Array.isArray(files) ||
        !files.length ||
        files.some(
          (file) =>
            !diff.files.includes(file) || !diff.touched[commit]?.includes(file),
        )
      )
        throw Error(
          "Verify child, acceptance, commit and changed files for " + key,
        );
      section.push(
        "- " + key + " | " + scope + " | " + commit + " | " + evidence,
      );
    } else section.push("- " + key + " | " + scope);
  }
  return [
    "## Jira review at " + head,
    ...sections.map(([label, ...items]) =>
      ["### " + label, ...(items.length ? items : ["- None"])].join("\n"),
    ),
  ].join("\n\n");
}

// Replacement coverage is assessed per child. An open or merged replacement
// needs independent acceptance evidence before counting as equivalent.
function replaced(issue) {
  if (!Array.isArray(issue.replacements))
    throw Error("Inspect other reviews for " + issue.key);
  for (const other of issue.replacements) {
    if (
      !sha(other.head) ||
      !Number.isSafeInteger(other.number) ||
      other.verified !== true ||
      !["open", "merged", "closed"].includes(other.state) ||
      typeof other.equivalent !== "boolean"
    )
      throw Error("Uncertain replacement for " + issue.key);
    if (other.state !== "closed" && other.equivalent) return true;
  }
  return false;
}

// Jira Cloud can append Markdown reference definitions to an App-owned body.
// Match only this project's generated links for keys in the private selection.
function matchesSection(body, section, rows) {
  if (typeof body !== "string" || body.split("## Jira review at ").length !== 2)
    return false;
  const normalized = "\n" + body.replaceAll("\r\n", "\n").trimEnd();
  const marker = "\n" + section;
  const start = normalized.indexOf(marker);
  if (start < 0) return false;
  const suffix = normalized.slice(start + marker.length);
  if (!suffix) return true;
  const keys = new Set(rows.map((row) => row.key));
  return (
    suffix.startsWith("\n\n") &&
    suffix
      .slice(2)
      .split(/\n+/)
      .every((line) => {
        const match =
          /^\[(WU-\d+)\]: https:\/\/tullyelly\.atlassian\.net\/browse\/\1\?atlOrigin=[a-zA-Z0-9_-]+=*$/.exec(
            line,
          );
        return match && keys.delete(match[1]);
      })
  );
}

function verifyReview(plan, claim, diff, pr, bot) {
  const section = reviewSection(plan, claim, diff);
  if (
    !sha(plan.base) ||
    !Number.isSafeInteger(pr.number) ||
    pr.number < 1 ||
    pr.repo !== repository ||
    pr.headRepo !== repository ||
    !/^[-a-z0-9]+\[bot\]$/.test(bot) ||
    pr.author !== bot ||
    pr.base !== "main" ||
    pr.branch !== claim.branch ||
    pr.head !== plan.head ||
    pr.baseSha !== plan.base ||
    !isDeepStrictEqual([...pr.files].sort(), [...diff.files].sort()) ||
    !isDeepStrictEqual([...pr.commits].sort(), [...diff.commits].sort()) ||
    !matchesSection(pr.body, section, plan.rows)
  )
    throw Error(
      "Reconcile live PR identity, revisions, diff and exact mapping",
    );
}

export function reviewStep(input, claim, diff, bot) {
  const { mode, authorized, plan, actor, owner, before, live, pending } = input;
  if (authorized !== true || !["execute", "resume", "deliver"].includes(mode))
    return null;
  if (
    !owner ||
    !actor ||
    actor !== live.actor ||
    owner !== claim.owner ||
    live.owner !== owner ||
    live.complete !== true
  )
    throw Error("Verify review actor, ownership and complete inventory");
  const { pr, issues } = live;
  verifyReview(plan, claim, diff, pr, bot);
  const selected = claim.scope.map((item) => {
    const matches = issues.filter((i) => i.key === item.key);
    const issue = matches[0];
    if (
      matches.length !== 1 ||
      issue.parent !== item.parent ||
      issue.epic !== item.epic ||
      issue.key === issue.epic ||
      issue.type !== (item.parent === item.epic ? "story" : "subtask") ||
      !issue.updated ||
      !Array.isArray(issue.remaining)
    )
      throw Error("Verify live Jira hierarchy and subtasks for " + item.key);
    return issue;
  });
  if (pending) {
    const issue = selected.find((i) => i.key === pending.key);
    if (
      !issue ||
      pending.actor !== actor ||
      pending.head !== pr.head ||
      pending.pr !== pr.number ||
      (pending.destination === "Done" &&
        (pr.draft !== false ||
          !["open", "merged"].includes(pr.state) ||
          !plan.rows.some(
            (row) => row.key === issue.key && row.group === "Completed",
          )))
    )
      throw Error("Unmatched receipt");
    checkReceipt(pending, issue, actor, [
      "Done",
      "In Progress",
      "To Do",
      "BLOCKED",
    ]);
    return {
      kind: "verified",
      operation: pending.kind,
      key: issue.key,
      pr: pr.number,
      head: pr.head,
      status: issue.status,
      updated: issue.updated,
      statusChange: issue.statusChange ?? issue.updated,
      actor,
    };
  }
  if (!isDeepStrictEqual(before, live))
    throw Error("Evidence changed. Reconcile before writing.");
  if (pr.draft !== false || !["open", "merged", "closed"].includes(pr.state))
    return null;
  const ready = pr.state === "open" || pr.state === "merged";
  selected.sort(
    (a, b) => Number(a.type === "story") - Number(b.type === "story"),
  );
  for (const issue of selected) {
    const row = plan.rows.find((r) => r.key === issue.key);
    if (
      issue.manual !== false ||
      issue.contested !== false ||
      row.group === "Reference only"
    )
      continue;
    let action;
    if (issue.status === "Done") {
      if (pr.state !== "closed" && issue.rework !== true) continue;
      // Require provenance from our saved readback plus independently checked Jira history.
      const prior = input.receipts?.[issue.key];
      if (
        !prior ||
        prior.status !== "Done" ||
        prior.operation !== "transition" ||
        prior.kind !== "verified" ||
        prior.key !== issue.key ||
        prior.actor !== actor ||
        prior.pr !== pr.number ||
        prior.statusChange !== (issue.statusChange ?? issue.updated) ||
        !sha(prior.head) ||
        issue.automated !== true ||
        replaced(issue)
      )
        continue;
      if (issue.rework === true && row.group === "Completed" && ready)
        throw Error("Refresh stale completion mapping for " + issue.key);
      if (issue.disposition === "james")
        action = blockForJames(issue, actor, input.handoffs?.[issue.key]);
      else if (issue.disposition === "active")
        action = transition(issue, "In Progress");
      else if (issue.disposition === "unclaimed")
        action = transition(issue, "To Do");
      else throw Error("Determine current ownership for " + issue.key);
    } else if (
      ready &&
      row.group === "Completed" &&
      issue.accepted === true &&
      issue.ownerWork === false &&
      issue.remaining.length === 0 &&
      !selected.some(
        (child) => child.parent === issue.key && child.status !== "Done",
      ) &&
      issue.rework === false &&
      ["In Progress", "To Do"].includes(issue.status)
    ) {
      action = transition(issue, "Done");
    }
    if (action) return { ...action, actor, pr: pr.number, head: pr.head };
  }
  return null;
}
