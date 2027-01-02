import { resolveAction } from "../lib/experiences/capture";
import { randomUUID } from "node:crypto";
import { listenCapture } from "../scripts/automation/listen";
import { listeningHistory, linkedCopies } from "../lib/experiences/listens";
const subject = randomUUID(),
  on = "2026-12-29";
const parse = (fields: object) =>
  listenCapture.envelope.parse({
    operation: "experience.listen.save.v1",
    requestId: randomUUID(),
    input: { subject, on, key: "artist-title", ...fields },
  }).input;
test("resolve before saving, no inferred ownership or numeric score", () => {
  const listen = { action: "listen", stop: 1 };
  expect(parse(listen)).toEqual({
    ...listen,
    subject,
    on,
    key: "artist-title",
  });
  expect(() =>
    parse({ ...listen, newRecording: { title: "Same title" } }),
  ).toThrow();
  expect(() => parse({ ...listen, copyId: 22 })).toThrow();
  expect(() =>
    parse({
      ...listen,
      newRecording: { title: "Album", artist: "Group", credits: [1, 1] },
    }),
  ).toThrow();
  expect(
    parse({
      ...listen,
      newRecording: { title: "Album", artist: "Group", credits: [1, 2] },
      review: { production: "positive", replay: "positive" },
    }),
  ).not.toHaveProperty("review.score");
  expect(
    parse({
      action: "review",
      review: { guest: randomUUID(), words: "Great production" },
    }),
  ).not.toHaveProperty("stop");
  expect(() => parse({ action: "review", review: {} })).toThrow();
});
test("same edition, distinct copies, repeat sessions and later appearances", () => {
  const sessions = [1, 2].map(() => ({
    id: randomUUID(),
    public: true,
    on,
    medium: null,
  }));
  const stories = ["first", "later"].map((slug) => ({
    slug,
    title: slug,
    on: "2026-12-30",
    ordinal: 1,
    verified: true,
    published: true,
  }));
  const links = new Map([[sessions[0].id, stories]]);
  expect(listeningHistory([], links)).toEqual([]);
  const entries = listeningHistory(sessions, links);
  expect(entries).toHaveLength(2);
  expect(entries[0].stories).toHaveLength(2);
  expect(entries[0].on).toBe(on);
  expect(linkedCopies(subject, [])).toEqual([]);
  expect(
    linkedCopies(
      subject,
      ["a", "a", "b"].map((copyId) => ({ recording: subject, copyId })),
    ),
  ).toEqual(["a", "b"]);
});
test("shared resolver holds a title collision until artist or edition is clear", () => {
  const subjects = ["Group A", "Group B"].map((artist) => ({
    id: randomUUID(),
    name: "Home",
    aliases: [artist + " Home"],
    collection: "crates" as const,
  }));
  const resolve = (title: string) =>
    resolveAction(
      {
        version: 1,
        actionId: randomUUID(),
        intent: "log",
        collection: "crates",
        subject: title,
        on,
      },
      { subjects, people: [], events: [], criteria: [] },
      new Date("2026-12-30T12:00:00Z"),
    );
  expect(resolve("Home").state).toBe("ask");
  expect(resolve("Group B Home")).toMatchObject({
    state: "ready",
    subjectId: subjects[1].id,
  });
});
