import { randomUUID } from "node:crypto";
import { mealCapture } from "../scripts/automation/meal";
import { mealHistory } from "@/lib/experiences/meals";
import { reviewIdentity } from "@/lib/review-types";
test("MDX aliases never resolve via internal IDs", () => {
  expect(
    ["1", "2", "10", "3", "4"].map(
      (id) => reviewIdentity("table-schema", id).canonical,
    ),
  ).toEqual(["colossal-cafe", "draft-gastropub", "harvest-bread", "3", "4"]);
  expect(reviewIdentity("golden-age", "1").canonical).toBe("1");
});
test("one unrated meal can be logged independently of MDX and duplicate diners fail", () => {
  const input = { subject: randomUUID(), on: "2026-12-29", stop: 1 };
  const check = (diners: object[]) =>
    mealCapture.envelope.safeParse({
      operation: "experience.meal.save.v1",
      requestId: randomUUID(),
      input: { ...input, diners },
    }).success;
  expect(check([])).toBe(true);
  expect(check([{ who: "owner" }, { who: "owner" }])).toBe(false);
  expect(
    check([
      { who: "owner", score: 7 },
      { who: "guest", id: randomUUID(), score: 7.5, newLabel: "nikkigirl" },
    ]),
  ).toBe(true);
});
test("two meals, three posts and separate guest and personal scores", () => {
  const first = {
    id: "a",
    on: "2026-05-01",
    posts: ["2026-05-01", "2026-05-10"],
    diners: [
      { id: "owner", owner: true, score: 7, answers: { service: "positive" } },
      { id: "guest", owner: false, score: 7.5 },
      { id: "pending", owner: false },
    ],
  };
  const result = mealHistory([
    first,
    first,
    { ...first, id: "b", posts: ["2026-05-04"], diners: [] },
  ]);
  expect(result).toMatchObject({
    visitCount: 2,
    lastVisit: "2026-05-01",
    lastPost: "2026-05-10",
  });
  expect(result.meals[0]).toMatchObject({ personal: 7, group: 7.25 });
  expect(result.meals[1].group).toBeUndefined();
});
