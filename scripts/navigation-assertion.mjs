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
