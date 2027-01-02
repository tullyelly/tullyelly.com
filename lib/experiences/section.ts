import { uspsVisitDate } from "../usps-date";
type Attribute = { type?: string; name?: string; value?: unknown };
export function experienceIdFromAttributes(attrs: Attribute[]) {
  const postalDates = attrs.filter((a) => a.name === "uspsDate");
  if (postalDates.length) {
    const offices = attrs.filter((a) => a.name === "usps");
    if (
      postalDates.length !== 1 ||
      offices.length !== 1 ||
      typeof postalDates[0].value !== "string" ||
      attrs.some((a) => a.type === "mdxJsxExpressionAttribute")
    )
      throw Error("uspsDate requires one literal office and date");
    uspsVisitDate(postalDates[0].value, offices[0].value);
  }
  const ids = attrs.filter((a) => a.name === "experienceId");
  if (!ids.length) return undefined;
  const value = ids[0].value;
  if (
    ids.length !== 1 ||
    typeof value !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(
      value,
    ) ||
    attrs.some((a) => a.type === "mdxJsxExpressionAttribute")
  )
    throw Error("ReleaseSection requires one literal experienceId UUID");
  const selectors = attrs.filter((a) =>
    ["releaseId", "review", "lcs", "bricks", "tcdbTradeId", "usps"].includes(
      a.name ?? "",
    ),
  );
  if (selectors.length > 1) throw Error("Conflicting experience selectors");
  for (const kind of ["bricks", "lcs"]) {
    const dates = attrs.filter((a) => a.name === kind + "Date");
    if (
      dates.length &&
      (dates.length !== 1 ||
        selectors[0]?.name !== kind ||
        typeof dates[0].value !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(dates[0].value) ||
        !Number.isFinite(Date.parse(dates[0].value)) ||
        new Date(dates[0].value).toISOString().slice(0, 10) !== dates[0].value)
    )
      throw Error("Invalid experience date");
  }
  return value;
}
