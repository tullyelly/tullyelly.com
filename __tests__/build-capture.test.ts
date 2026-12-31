import { randomUUID } from "node:crypto";
import { buildCapture } from "../scripts/automation/build-capture";
import { buildHistory } from "../lib/experiences/build-history";
const day = {
  subject: randomUUID(),
  on: "2026-12-29",
  legoId: "21266",
  bags: "1",
  status: "in-progress",
};
const parse = (fields: object) =>
  buildCapture.envelope.parse({
    operation: "experience.build.save.v1",
    requestId: randomUUID(),
    input: { ...day, ...fields },
  }).input;
test("confirmed one bag without a score, no inferred identity or photo path", () => {
  const saved = parse({ newKit: { name: "Nether Lava Battle" } });
  expect(saved.images).toEqual([]);
  expect(saved).not.toHaveProperty("review");
  for (const legoId of ["3", "012345678912", "21266?"])
    expect(() => parse({ legoId })).toThrow();
  expect(() => parse({ status: undefined })).toThrow();
  expect(() => parse({ images: ["../caption.jpg"] })).toThrow();
  expect(() => parse({ replace: { expectedBags: "1" } })).toThrow();
  expect(
    parse({
      bags: "2",
      replace: { expectedBags: "1", revision: 1 },
      review: { answers: { display: "positive" } },
    }).bags,
  ).toBe("2");
});
test("backdating, resume, unknown history and multiple links", () => {
  const finished = {
    id: randomUUID(),
    public: true,
    on: day.on,
    bags: "2",
    status: "finished",
  };
  const earlier = {
    ...finished,
    id: randomUUID(),
    on: "2026-12-28",
    status: "in-progress",
  };
  const resume = { ...earlier, id: randomUUID(), on: "2026-12-30" };
  const links = new Map([
    [
      finished.id,
      [1, 2].map((ordinal) => ({
        ordinal,
        slug: "story",
        title: "Story",
        on: day.on,
        published: true,
        verified: true,
      })),
    ],
  ]);
  expect(
    buildHistory([{ ...finished, status: null }], links).status,
  ).toBeNull();
  const history = buildHistory([finished, earlier], links);
  expect(history.status).toBe("finished");
  expect(history.entries[0].stories).toHaveLength(2);
  expect(buildHistory([resume, finished], links).status).toBe("in-progress");
  expect(() => buildHistory([finished, finished], links)).toThrow();
});
