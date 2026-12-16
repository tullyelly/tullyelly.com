import {
  bricksDateFromAttributes,
  normalizeBricksDate,
} from "@/lib/bricks-date";
import { inferAlterEgosFromTree } from "@/lib/alterEgo";
const attrs = (date: unknown) => [
  { type: "mdxJsxAttribute", name: "alterEgo", value: "unclejimmy" },
  { type: "mdxJsxAttribute", name: "bricks", value: "21266" },
  { type: "mdxJsxAttribute", name: "bricksDate", value: date },
];
test("calendar validation accepts leap day and rejects impossible dates", () => {
  expect(normalizeBricksDate("2024-02-29")).toBe("2024-02-29");
  for (const value of ["2026-02-29", "2026-13-01", "", "2026-2-01"])
    expect(() => normalizeBricksDate(value)).toThrow("valid calendar");
});
test("inference rejects expression, duplicate, spread and orphan dates without evaluating them", () => {
  for (const attributes of [
    attrs({ type: "mdxJsxAttributeValueExpression", value: '"2025-11-03"' }),
    [...attrs("2025-11-03"), attrs("2025-11-03")[2]],
    [
      ...attrs("2025-11-03"),
      { type: "mdxJsxExpressionAttribute", value: "...props" },
    ],
    attrs("2025-11-03").filter((a) => a.name !== "bricks"),
  ]) {
    expect(() =>
      inferAlterEgosFromTree({
        type: "mdxJsxFlowElement",
        name: "ReleaseSection",
        attributes,
      }),
    ).toThrow("bricksDate");
  }
  expect(bricksDateFromAttributes(attrs("2025-11-03"))).toBe("2025-11-03");
  expect(
    inferAlterEgosFromTree({
      type: "mdxJsxFlowElement",
      name: "ReleaseSection",
      attributes: attrs("2025-11-03"),
    }),
  ).toEqual(["unclejimmy"]);
});
