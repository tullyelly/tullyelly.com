import { execFileSync } from "node:child_process";
let revision;
export function returnEvidence(
  engine,
  viewport,
  source,
  direction,
  before,
  after,
) {
  if (!revision) {
    try {
      revision = execFileSync("git", ["rev-parse", "HEAD"], {
        encoding: "utf8",
      }).trim();
    } catch {
      revision = "unknown";
    }
  }
  const point = ({ y, focused }) => ({ y, focused });
  return {
    engine,
    viewport,
    revision,
    source,
    direction,
    expected: point(before),
    actual: point(after),
    physicalGestures: "unverified",
  };
}
export async function stablePosition(sample, wait) {
  let previous,
    stable = 0;
  for (let i = 0; i < 40; i++) {
    await wait(100);
    const point = await sample();
    stable = previous?.y === point.y ? stable + 1 : 0;
    if (stable >= 6) return point;
    previous = point;
  }
  throw Error("layout did not settle");
}
import assert from "node:assert/strict";
export function checkReturn(before, after, delayed = false) {
  assert.equal(after.url, before.url, "wrong entry");
  assert.equal(after.href, before.href, "wrong occurrence");
  if (before.focused) assert.ok(after.focused, "lost keyboard focus");
  assert.ok(after.visible, "source off screen");
  assert.ok(
    Math.abs(after.y - before.y) <= (delayed ? 8 : 2),
    "position drift " + (after.y - before.y) + " CSS px",
  );
}
