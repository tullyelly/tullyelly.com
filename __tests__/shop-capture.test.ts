import { shopCapture, shopSummary } from "../scripts/automation/shop";
import { randomUUID } from "node:crypto";
const subject = randomUUID(),
  visit = { subject, on: "2025-12-29", stop: 1, venue: "hobby" as const };
test("unrated visits, separate locations and dated observations", () => {
  const input = {
    operation: "card.lcs.save.v1",
    requestId: randomUUID(),
    input: visit,
  };
  expect(shopCapture.envelope.parse(input)).toEqual(input);
  expect(
    shopCapture.envelope.safeParse({ ...input, input: { ...visit, score: 11 } })
      .success,
  ).toBe(false);
  const summary = shopSummary(
    [
      {
        ...visit,
        score: 9,
        answers: { dig: "negative", experience: "positive" },
      },
      { ...visit, stop: 2 },
      { ...visit, subject: randomUUID(), score: 1 },
    ],
    { subject, strength: "experience" },
  );
  expect(summary?.history).toHaveLength(2);
  expect(summary?.score?.score).toBe(9);
  expect(summary?.answers.get("dig")).toEqual({
    value: "negative",
    on: visit.on,
  });
  expect(summary?.answers.has("wax")).toBe(false);
});
