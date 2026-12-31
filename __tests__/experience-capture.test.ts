import {
  resolveAction,
  resolveAccount,
  collections,
  chicagoDay,
} from "../lib/experiences/capture";
const today = new Date("2026-03-09T04:55:00Z");
const id = "10000000-0000-4000-8000-000000000010";
const input = {
  version: 1,
  actionId: id,
  intent: "log",
  subject: "three  stars!",
  on: "today",
  collection: "lcs",
};
const shop = {
  id,
  name: "Three Stars",
  aliases: ["3 Stars"],
  collection: "lcs" as const,
  location: "North",
};
const facts = {
  subjects: [shop],
  people: [{ id, name: "Sam", aliases: [] }],
  events: [],
  criteria: ["parking"],
};
const resolve = (change: object) =>
  resolveAction({ ...input, ...change }, facts, today);
test.each(collections)(
  "resolves %s without making up answers",
  (collection) => {
    expect(
      resolveAction(
        { ...input, collection },
        { ...facts, subjects: [{ ...shop, collection }] },
        today,
      ),
    ).toMatchObject({
      state: "ready",
      on: "2026-03-08",
      action: { opinions: [] },
    });
  },
);
test("relative dates, explicit negatives and ambiguous stops", () => {
  expect(chicagoDay("last Tuesday", today)).toBe("2026-03-03");
  expect(chicagoDay("today", new Date("2026-03-09T05:01Z"))).toBe("2026-03-09");
  expect(
    resolve({
      subject: "3 Stars",
      opinions: [{ reviewer: "Sam", answers: { parking: "negative" } }],
    }),
  ).toMatchObject({
    reviewerIds: [id],
    action: { opinions: [{ answers: { parking: "negative" } }] },
  });
  expect(resolve({ on: "2026-02-30" }).state).toBe("ask");
  expect(resolve({ subject: undefined }).state).toBe("ask");
  expect(resolve({ intent: "correct" }).state).toBe("ask");
  expect(
    resolveAction(
      input,
      { ...facts, subjects: [shop, { ...shop, id: "other" }] },
      today,
    ).state,
  ).toBe("ask");
  for (const bad of [
    { sql: "select" },
    { intent: "delete" },
    { opinions: [{ reviewer: "Sam", score: 11 }] },
  ])
    expect(() => resolve(bad)).toThrow();
});
test("same day, reviewed continuation, mixed intent and retry identity", () => {
  const current = {
    ...facts,
    events: [{ id, subject: id, on: "2026-03-08", revision: 1 }],
  };
  expect(resolveAction(input, current, today).state).toBe("ask");
  expect(resolveAction({ ...input, another: true }, current, today).state).toBe(
    "ready",
  );
  expect(
    resolveAction(
      { ...input, event: id, intent: "append", expectedRevision: 1 },
      current,
      today,
    ).state,
  ).toBe("ready");
  const actions = [
    input,
    ...["lookup", "preview", "mdx"].map((intent, i) => ({
      ...input,
      intent,
      actionId: id.slice(0, -1) + (i + 1),
    })),
  ];
  const plan = resolveAccount(actions, facts, today);
  expect(plan.map((x) => x.result.state)).toEqual([
    "ready",
    "read",
    "read",
    "read",
  ]);
  expect(resolveAccount(actions, facts, today)).toEqual(plan);
  expect(() => resolveAccount([input, input], facts, today)).toThrow();
});
