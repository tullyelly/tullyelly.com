import { randomUUID } from "node:crypto";
import { setCapture } from "../scripts/automation/set-progress";
test("a final card completes the set, but totals, unknown balances and variant guesses cannot be inferred", () => {
  const input = {
    subject: randomUUID(),
    on: "2026-05-14",
    slug: "edition-b",
    stop: 1,
    baseId: 1,
    expected: 9,
    value: 1,
    mode: "add",
    capacity: 10,
  };
  const valid = (override: object) =>
    setCapture.envelope.safeParse({
      operation: "card.sets.save.v1",
      requestId: randomUUID(),
      input: { ...input, ...override },
    }).success;
  expect(valid({})).toBe(true);
  expect(valid({ value: 2 })).toBe(false);
  expect(valid({ baseId: null, expected: null })).toBe(false);
  expect(valid({ mode: "replace", value: 9 })).toBe(false);
  expect(valid({ mode: "replace", value: 5 })).toBe(true);
  expect(valid({ slug: "" })).toBe(false);
});
