import { randomUUID } from "node:crypto";
import { antiqueCapture } from "../scripts/automation/antique";
import { antiqueHistory } from "@/lib/experiences/antique";
const subject = randomUUID(),
  on = "2026-12-29",
  id = randomUUID();
const check = (input: object) =>
  antiqueCapture.envelope.safeParse({
    operation: "experience.antique.save.v1",
    requestId: randomUUID(),
    input,
  }).success;
const visit = { action: "visit", subject, on, stop: 1 };
test("one unrated visit, two booths or an explicit repeat", () => {
  expect(check(visit)).toBe(true);
  expect(
    check({
      ...visit,
      stop: 2,
      booths: ["A", "B"],
      purchased: false,
      answers: { digging: "positive" },
    }),
  ).toBe(true);
  expect(check({ ...visit, subject: undefined })).toBe(false);
  expect(
    check({
      ...visit,
      purchased: false,
      finds: [{ title: "Album", acquired: true }],
    }),
  ).toBe(false);
  expect(check({ ...visit, finds: [{ title: "Album", price: "9.00" }] })).toBe(
    false,
  );
});
test("two finds remain one visit and follow-ups identify the exact line", () => {
  const finds = [
    { title: "Album", booth: "A", acquired: false },
    { title: "Comic", booth: "B", acquired: true },
  ];
  expect(check({ ...visit, finds })).toBe(true);
  const link = {
    action: "link",
    visit: id,
    subject,
    line: 2,
    on: "2026-12-30",
  };
  expect(check({ ...link, related: randomUUID() })).toBe(true);
  expect(check({ ...link, related: id })).toBe(false);
  expect(check({ ...link, gallery: "/images/comic.webp" })).toBe(true);
  expect(check({ ...link, finds })).toBe(false);
  const history = antiqueHistory([
    {
      id,
      on,
      kind: "visit",
      public: true,
      title: "ORIGINALS",
      stories: [],
      finds: [
        ...finds.map((f, i) => ({ ...f, line: i + 1, public: true })),
        { line: 3, title: "private", public: false },
      ],
    },
  ]);
  expect(history.entries).toHaveLength(1);
  expect(history.details.get(id)?.map((f) => f.acquired)).toEqual([
    false,
    true,
  ]);
});
