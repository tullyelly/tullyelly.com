/** Build-day association only; publication dates and section identity stay intact. */
export function normalizeBricksDate(value: string): string {
  const date = typeof value === "string" ? value.trim() : "";
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(date)
    ? new Date(`${date}T00:00:00Z`)
    : null;
  if (
    !parsed ||
    !Number.isFinite(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== date
  )
    throw new Error(
      "ReleaseSection: bricksDate must be a valid calendar date in YYYY-MM-DD form.",
    );
  return date;
}

export function bricksDateFromAttributes(
  attributes: { name?: string; value?: unknown; type?: string }[],
): string | undefined {
  const dates = attributes.filter((attr) => attr.name === "bricksDate");
  if (!dates.length) return undefined;
  const ids = attributes.filter((attr) => attr.name === "bricks");
  if (
    dates.length !== 1 ||
    typeof dates[0].value !== "string" ||
    ids.length !== 1 ||
    typeof ids[0].value !== "string" ||
    !ids[0].value.trim() ||
    attributes.some((attr) => attr.type === "mdxJsxExpressionAttribute")
  )
    throw new Error(
      "ReleaseSection: bricksDate requires bricks and exactly one string-literal date.",
    );
  return normalizeBricksDate(dates[0].value);
}

// The existing feed extractor reads opening tags rather than evaluating JSX.
export function bricksDateFromOpeningTag(
  tag: string,
  publicId?: string,
): string | undefined {
  const names = [...tag.matchAll(/\sbricksDate(?=\s|=|\/?>)/g)];
  if (!names.length) return undefined;
  const values = [
    ...tag.matchAll(/\sbricksDate\s*=\s*(?:"([^"]*)"|'([^']*)')/g),
  ];
  if (
    !publicId ||
    names.length !== 1 ||
    values.length !== 1 ||
    /\{\s*\.\.\./.test(tag)
  )
    throw new Error(
      "ReleaseSection: bricksDate requires bricks and exactly one string-literal date.",
    );
  return normalizeBricksDate(values[0][1] ?? values[0][2]);
}
