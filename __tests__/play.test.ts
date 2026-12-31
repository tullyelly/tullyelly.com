import { randomUUID } from "node:crypto";
import { playCapture } from "../scripts/automation/play";
import { gameHistory } from "../lib/experiences/play";
import { readExperiences } from "../lib/experiences/reader";
jest.mock("server-only", () => ({}));
const on = "2026-03-03",
  subject = randomUUID(),
  run = randomUUID();
const parse = (input: object) =>
  playCapture.envelope.parse({
    operation: "experience.play.save.v1",
    requestId: randomUUID(),
    input: { on, subject, ...input },
  }).input;
test("explicit sessions and independent review revisions", () => {
  const session = { action: "session", stop: 1 };
  expect(parse(session)).toEqual({ ...session, on, subject, companions: [] });
  expect(() => parse({ ...session, run, newRun: "again" })).toThrow();
  expect(() => parse({ ...session, score: 7 })).toThrow();
  expect(() => parse({ action: "review" })).toThrow();
  expect(
    parse({
      action: "review",
      guest: randomUUID(),
      answers: { story: "positive" },
    }),
  ).not.toHaveProperty("stop");
  expect(
    parse({
      action: "review",
      score: 8,
      change: {
        opinion: randomUUID(),
        expectedRevision: 1,
        reason: "Finished",
      },
    }),
  ).not.toHaveProperty("minutes");
});
test("a repeat, another run and two mentions do not imply time or ratings", async () => {
  const rows = [run, run, randomUUID()].map((run) => ({
    run,
    id: randomUUID(),
    public: true,
    on,
    minutes: null,
    completed: null,
    platform: null,
    companions: ["private"],
  }));
  const stories = ["first", "later"].map((slug) => ({
    slug,
    on,
    ordinal: 1,
    title: slug,
    published: true,
    verified: true,
  }));
  const game = gameHistory(
    {
      id: subject,
      name: "Game",
      public: true,
      href: "/game",
      stories,
      opinions: [],
    },
    rows,
    new Map([[rows[0].id, stories]]),
  );
  const {
    items: [item],
  } = await readExperiences(
    async () => true,
    async () => [game],
  );
  expect(item.counts).toMatchObject({ action: 3, story: 2, review: 0 });
  expect(
    item.entries.filter((e) => e.title.includes("Playthrough 1")),
  ).toHaveLength(2);
  expect(JSON.stringify(item)).not.toMatch(/private| min/);
});
