import { inferPassages, publishedSections } from "../lib/chronicle-passages";
import type { MdxNode } from "../lib/alterEgo";

const section = (value?: unknown): MdxNode => ({
  type: "mdxJsxFlowElement",
  name: "ReleaseSection",
  attributes: [
    { type: "mdxJsxAttribute", name: "alterEgo", value: "cardattack" },
    ...(value === undefined
      ? []
      : [{ type: "mdxJsxAttribute", name: "sectionKey", value }]),
  ],
  position: { start: { offset: 17 }, end: { offset: 34 } },
});
const key = "box-17-heisman";
function post(slug: string, ...children: MdxNode[]) {
  return { slug, draft: false, passages: inferPassages({ children }, slug) };
}
test("durable key follows the same memory across a prepend and source move", () => {
  const original = post("the-lazer", section(), section(key));
  expect(original.passages.sections[0]).not.toHaveProperty("sectionKey");
  expect(original.passages.sections[1]).toMatchObject({
    offset: 17,
    ordinal: 2,
    sectionKey: key,
  });
  expect(publishedSections([original]).get(key)).toEqual({
    slug: "the-lazer",
    ordinal: 2,
  });
  for (const slug of ["the-lazer", "another"]) {
    const moved = post(slug, section(), section(), section(key));
    expect(
      publishedSections([moved, { ...original, draft: true }]).get(key),
    ).toEqual({ slug, ordinal: 3 });
  }
  expect(publishedSections([{ ...original, draft: true }]).size).toBe(0);
  expect(() =>
    publishedSections([original, post("another", section(key))]),
  ).toThrow(/another.*the-lazer/);
  expect(() => post("same", section(key), section(key))).toThrow(
    /same section 2/,
  );
});
test.each([
  "",
  "Bad",
  "a--b",
  " x",
  { type: "mdxJsxAttributeValueExpression", value: "key" },
])("reject invalid key %j", (value) => {
  expect(() => post("example", section(value))).toThrow(/example section 1/);
});
