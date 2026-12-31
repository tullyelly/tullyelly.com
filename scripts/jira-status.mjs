// The connected assistant owns Jira I/O. Decide one operation from two reads,
// then require readback before another decision, including after a timeout.
import { isDeepStrictEqual } from "node:util";

function handoff(key, details, acceptance) {
  const { completed, request, next, links = [] } = details ?? {};
  if (
    ![completed, request, next].every(
      (s) => typeof s === "string" && s.trim() && s.length <= 400,
    ) ||
    !Array.isArray(links) ||
    links.some((link) => !/^https:\/\/[^\s@?#]+$/.test(link))
  )
    throw Error("Supply a short public handoff and safe links");
  if (
    acceptance &&
    !links.some((link) =>
      /^https:\/\/github\.com\/tullyelly\/tullyelly\.com\/pull\/\d+$/.test(
        link,
      ),
    )
  )
    throw Error("Integrated acceptance requires review links");
  const checklist = details.checklist;
  if (
    acceptance &&
    (!Array.isArray(checklist) ||
      !checklist.length ||
      checklist.some((task) => typeof task !== "string" || !task.trim()))
  )
    throw Error("Provide the integrated acceptance checklist");
  return [
    "[WU handoff " + key + "]",
    completed,
    "James, " + request,
    ...(acceptance ? checklist.map((task) => "- [ ] " + task) : []),
    ...links,
    "Next, " + next,
  ].join("\n\n");
}

function decide(issue, event, actor, details) {
  const { key, status, managedBlock, resolved, manual } = issue;
  if (issue.closed || manual) return null;
  const blocking = event === "james" || event === "acceptance";
  if (!["To Do", "In Progress", "BLOCKED"].includes(status))
    throw Error("Review unexpected status on " + key);
  if (
    status === "BLOCKED" &&
    (managedBlock !== true || (event !== "resuming" && !blocking))
  )
    return null;
  if (blocking) {
    return blockForJames(issue, actor, details, event === "acceptance");
  } else if (status === "BLOCKED" && resolved !== true) return null;
  return transition(issue, "In Progress");
}

export function blockForJames(issue, actor, details, acceptance = false) {
  const { key, comments } = issue;
  const body = handoff(key, details, acceptance);
  const matches = comments.filter((c) =>
    c.body.startsWith("[WU handoff " + key + "]"),
  );
  const [existing] = matches;
  if (
    matches.length > 1 ||
    (existing &&
      (!existing.id || existing.author !== actor || existing.verified !== true))
  )
    throw Error("Reconcile existing handoff on " + key);
  if (existing?.body !== body)
    return { kind: "comment", key, body, commentId: existing?.id ?? null };
  return transition(issue, "BLOCKED");
}

export function transition(issue, destination) {
  const { key, status } = issue;
  if (status === destination) return null;
  const routes = issue.transitions.filter((t) => t.to === destination);
  if (
    routes.length !== 1 ||
    (!routes[0].id && routes[0].resolveByDestination !== true)
  )
    throw Error("No unique transition to " + destination + " on " + key);
  return { kind: "transition", key, destination, id: routes[0].id ?? null };
}

export function checkReceipt(
  action,
  issue,
  actor,
  allowed = ["In Progress", "BLOCKED"],
) {
  if (
    action.kind === "transition" &&
    allowed.includes(action.destination) &&
    issue.status === action.destination
  )
    return;
  if (action.kind === "comment") {
    const matches = issue.comments.filter((c) =>
      c.body.startsWith("[WU handoff " + issue.key + "]"),
    );
    if (
      matches.length === 1 &&
      matches[0].author === actor &&
      matches[0].body === action.body &&
      matches[0].id &&
      (!action.commentId || action.commentId === matches[0].id)
    )
      return;
  }
  throw Error(
    "Unconfirmed " +
      action.kind +
      " on " +
      issue.key +
      ". Inspect history before retrying.",
  );
}

export function statusStep(input, claim) {
  const { mode, authorized, event, key, before, live, pending, actor, owner } =
    input;
  if (authorized !== true || !["execute", "resume"].includes(mode)) return null;
  const item = claim.items.find((i) => i.key === key);
  if (
    !item ||
    !live ||
    !actor ||
    !owner ||
    owner !== claim.owner ||
    actor !== live.actor ||
    live.owner !== owner
  )
    throw Error("Verify actor and active selection");
  const keys = [...new Set([item.key, item.parent, item.epic])];
  if (
    live.complete !== true ||
    !Array.isArray(live.issues) ||
    live.issues.length !== keys.length ||
    live.issues.some(
      (issue, n) =>
        issue.key !== keys[n] ||
        (keys[n + 1] && issue.parent !== keys[n + 1]) ||
        typeof issue.manual !== "boolean" ||
        typeof issue.closed !== "boolean" ||
        !issue.updated,
    )
  )
    throw Error("Verify complete live hierarchy");
  if (pending) {
    const issue = live.issues.find((i) => i.key === pending.key);
    if (!issue) throw Error("Readback outside selection");
    checkReceipt(pending, issue, actor);
    return { kind: "verified", key: issue.key };
  }
  if (!isDeepStrictEqual(before, live))
    throw Error("Jira changed. Reconcile before writing.");
  if (!["start", "resuming", "james", "acceptance"].includes(event))
    return null;
  const [child] = live.issues;
  if (event === "acceptance") {
    const epic = live.issues.at(-1);
    if (
      epic.onlyJames !== true ||
      epic.integratedReady !== true ||
      epic.activeElsewhere !== false
    )
      return null;
    return decide(epic, event, actor, input.handoffs?.[epic.key]);
  }
  if (
    child.closed ||
    child.manual ||
    (child.status === "BLOCKED" &&
      (!child.managedBlock ||
        (event !== "james" && (event !== "resuming" || !child.resolved))))
  )
    return null;
  for (const issue of live.issues) {
    let reason = event;
    if (issue !== child) {
      if (event === "james") {
        if (issue.activeElsewhere === true) reason = "start";
        else if (issue.onlyJames !== true || issue.activeElsewhere !== false)
          continue;
      }
      if (reason === "start" && issue.status === "BLOCKED") continue;
    }
    const action = decide(issue, reason, actor, input.handoffs?.[issue.key]);
    if (action) return action;
  }
  return null;
}
