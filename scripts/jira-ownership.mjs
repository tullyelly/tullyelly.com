import { execFileSync, spawnSync } from "node:child_process";
import {
  readFileSync,
  writeFileSync,
  renameSync,
  readdirSync,
  existsSync,
  unlinkSync,
  realpathSync,
} from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";

const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const common = () =>
  git("rev-parse", "--path-format=absolute", "--git-common-dir");
const directory = () => git("rev-parse", "--absolute-git-dir");
const file = "jira-review.json";
const read = (p) => JSON.parse(readFileSync(p, "utf8"));
export function locked(action) {
  const path = join(common(), "jira-mutation.lock");
  const id = randomUUID();
  writeFileSync(path, id, { flag: "wx", mode: 0o600 });
  try {
    return action();
  } finally {
    if (readFileSync(path, "utf8") === id) unlinkSync(path);
  }
}
function remote(branch) {
  const origin = git("remote", "get-url", "origin").replace(
    /^git@github\.com:/,
    "https://github.com/",
  );
  const refs = new Map(
    git(
      "ls-remote",
      "--heads",
      origin,
      "refs/heads/main",
      "refs/heads/" + branch,
    )
      .split("\n")
      .map((row) => row.split("\t").reverse()),
  );
  const main = refs.get("refs/heads/main");
  if (!main) throw Error("Missing live main");
  return { main, tip: refs.get("refs/heads/" + branch) ?? null };
}
const ancestor = (a, b) =>
  spawnSync("git", ["merge-base", "--is-ancestor", a, b]).status === 0;
function checkRemote(c) {
  const { main, tip } = remote(c.branch);
  git("cat-file", "-e", main + "^{commit}");
  if (tip !== c.tip || (tip && !ancestor(tip, "HEAD")))
    throw Error("Remote branch changed or diverged");
  if (
    (c.base !== git("rev-parse", "HEAD") && ancestor("HEAD", main)) ||
    (tip && ancestor(tip, main))
  )
    throw Error("Merged branch requires fresh work");
}
// During conflict resolution Git temporarily detaches HEAD. Only recognize the
// recorded, still-unpublished branch while its original ref is unchanged.
export function reviewBranch() {
  const branch = git("branch", "--show-current");
  if (branch) return branch;
  const dir = join(directory(), "rebase-merge");
  const ref = readFileSync(join(dir, "head-name"), "utf8").trim();
  const original = readFileSync(join(dir, "orig-head"), "utf8").trim();
  const onto = readFileSync(join(dir, "onto"), "utf8").trim();
  if (
    !ref.startsWith("refs/heads/") ||
    git("rev-parse", "--verify", ref) !== original ||
    !ancestor("REBASE_HEAD", original) ||
    !ancestor(onto, "HEAD")
  )
    throw Error("Unverified rebase branch");
  const name = ref.slice("refs/heads/".length);
  const live = remote(name);
  if (live.tip !== null || live.main !== onto)
    throw Error("Reconcile rebase with live refs");
  return name;
}
export function current() {
  const c = read(join(directory(), file));
  if (
    !c.owner ||
    c.owner !== process.env.JIRA_OWNER ||
    c.checkout !== realpathSync(git("rev-parse", "--show-toplevel")) ||
    c.branch !== reviewBranch()
  )
    throw Error("Review owner or checkout mismatch");
  return c;
}
export function beforeCommit() {
  const c = current();
  checkRemote(c);
  if (!ancestor(c.base, "HEAD")) throw Error("Review ancestry changed");
}
export function selection(items) {
  if (
    !Array.isArray(items) ||
    !items.length ||
    new Set(items.map((i) => i.key)).size !== items.length
  )
    throw Error("Invalid review selection");
  for (const i of items) {
    if (
      ![i.key, i.parent, i.epic].every(
        (k) => typeof k === "string" && /^WU-\d+$/.test(k),
      ) ||
      !["work", "content"].includes(i.kind) ||
      i.branchException ||
      (i.parent !== i.epic && i.type !== "subtask")
    )
      throw Error("Verify Jira ancestry and kind");
  }
}
function claims() {
  const root = join(common(), "worktrees");
  if (!existsSync(root)) return [];
  return readdirSync(root)
    .map((d) => join(root, d, file))
    .filter((p) => existsSync(p))
    .map(read);
}
export function claim(command, input) {
  return locked(() => {
    const owner = process.env.JIRA_OWNER;
    if (!owner?.trim()) throw Error("Missing session owner");
    const { items, verifiedAt, main, tip } = input;
    selection(items);
    const age = Date.now() - Date.parse(verifiedAt);
    if (!(age >= 0 && age < 600000)) throw Error("Refresh live evidence");
    const fresh = command === "start";
    const branch = fresh
      ? "feature/" + items[0].key.toLowerCase() + "-" + randomUUID().slice(0, 8)
      : git("branch", "--show-current");
    const checkout = fresh
      ? join(common(), "..", "..", "review-" + branch.split("/")[1])
      : realpathSync(git("rev-parse", "--show-toplevel"));
    if (
      !fresh &&
      (directory() === common() ||
        !/^(feature\/|cipher\/|epic\/WU-)/.test(branch))
    )
      throw Error("Use a linked review worktree");
    if (!fresh && existsSync(join(directory(), "jira-finished")))
      throw Error("Merged review cannot be reopened");
    const previous = fresh || command === "adopt" ? null : current();
    const scope = previous?.scope ?? items;
    if (
      items.some(
        (i) =>
          !scope.some((s) =>
            ["key", "kind", "parent", "epic", "type"].every(
              (k) => s[k] === i[k],
            ),
          ),
      )
    )
      throw Error("Selection outside owned scope");
    for (const c of claims()) {
      if (
        previous &&
        c.checkout === checkout &&
        c.branch === branch &&
        c.owner === owner
      )
        continue;
      if (
        c.branch === branch ||
        c.checkout === checkout ||
        scope.some((i) => c.scope.some((s) => s.key === i.key))
      )
        throw Error("Review already claimed: " + c.branch);
    }
    const live = remote(branch);
    if (
      main !== live.main ||
      tip !== live.tip ||
      git("rev-parse", main + "^{commit}") !== main
    )
      throw Error("Refresh remote evidence");
    const head = fresh ? main : git("rev-parse", "HEAD");
    if (command === "finish") {
      if (
        git("status", "--porcelain") ||
        !ancestor(head, main) ||
        (tip && !ancestor(tip, main)) ||
        input.mergedHead !== head
      )
        throw Error("Preserve unmerged or dirty work");
      renameSync(join(directory(), file), join(directory(), "jira-finished"));
      return null;
    }
    if (fresh) {
      if (tip !== null) throw Error("Branch exists");
      git("worktree", "add", "-b", branch, checkout, main);
    } else {
      if (
        input.head !== head ||
        input.branch !== branch ||
        input.merged !== false ||
        (tip && (!ancestor(tip, head) || ancestor(tip, main))) ||
        (previous?.tip && (!tip || !ancestor(previous.tip, tip))) ||
        (ancestor(head, main) && head !== (previous?.base ?? main))
      )
        throw Error("Reconcile existing review");
    }
    const base =
      previous?.base ?? (fresh ? main : git("merge-base", head, main));
    if (!fresh && !ancestor(base, head)) throw Error("Review ancestry changed");
    const path = join(
      git("-C", checkout, "rev-parse", "--absolute-git-dir"),
      file,
    );
    if (!previous && existsSync(path)) throw Error("Checkout already claimed");
    const tmp = path + "." + randomUUID();
    writeFileSync(
      tmp,
      JSON.stringify({
        owner,
        branch,
        checkout,
        base,
        scope,
        items,
        verifiedAt,
        tip,
      }),
      { flag: "wx", mode: 0o600 },
    );
    renameSync(tmp, path);
    return { checkout, branch };
  });
}
