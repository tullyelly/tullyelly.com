import { randomUUID } from "node:crypto";
import { postalCapture } from "../scripts/automation/postal";
import { postalHistory } from "@/lib/experiences/postal";
const visit = {
  subject: randomUUID(),
  state: "WI",
  citySlug: "appleton-sdc",
  on: "2026-12-29",
  stop: 1,
};
const check = (change: object) =>
  postalCapture.envelope.safeParse({
    requestId: randomUUID(),
    operation: "experience.postal.save.v1",
    input: { ...visit, ...change },
  }).success;
const trades = ["899599", "pif4"].map((tradeId) => ({
  tradeId,
  subject: randomUUID(),
}));
test("an unrated stop can have zero or several distinct verified trade identities", () => {
  expect(check({})).toBe(true);
  expect(check({ trades, answers: { service: "positive" } })).toBe(true);
  expect(check({ stop: 2 })).toBe(true);
  expect(check({ trades: [trades[0], trades[0]] })).toBe(false);
  expect(check({ subject: undefined })).toBe(false);
  expect(check({ trades: [{ tradeId: "899599" }] })).toBe(false);
  for (const key of [
    "address",
    "tracking",
    "notes",
    "sent",
    "received",
    "completed",
  ])
    expect(check({ [key]: "private" })).toBe(false);
});
test("state totals count public visits independently of stories and associated trades", () => {
  const story = {
    slug: "example",
    on: "2026-12-30",
    published: true,
    verified: true,
    ordinal: 2,
    title: "private",
  };
  const row = {
    ...visit,
    id: randomUUID(),
    public: true,
    stories: [story, { ...story, ordinal: 4 }],
    trades,
    private_reference: "private",
  };
  const { offices, states } = postalHistory([
    row,
    { ...row, id: randomUUID(), stories: [] },
    { ...row, id: randomUUID(), citySlug: "appleton" },
    { ...row, id: randomUUID(), public: false },
  ]);
  expect(states.get("WI")).toBe(3);
  expect(offices.get("appleton-sdc")).toHaveLength(2);
  expect(offices.get("appleton")).toHaveLength(1);
  expect(JSON.stringify([...offices])).not.toMatch(/private|899599|pif4/);
});
