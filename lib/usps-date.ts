export function uspsVisitDate(
  value: unknown,
  office: unknown,
): string | undefined {
  if (value === undefined) return undefined;
  if (
    typeof office !== "string" ||
    !office.trim() ||
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    !Number.isFinite(Date.parse(value)) ||
    new Date(value).toISOString().slice(0, 10) !== value
  )
    throw Error(
      "uspsDate requires a postal office and a valid YYYY-MM-DD date",
    );
  return value;
}
export function uspsDateFromTag(tag: string, office: string | null) {
  const names = [...tag.matchAll(/\suspsDate(?=\s|=|\/?>)/g)];
  if (!names.length) return;
  const day = tag.match(/\suspsDate\s*=\s*(["'])([^"']+)\1/);
  if (names.length !== 1 || !day || /\{\s*\.\.\./.test(tag))
    throw Error("uspsDate must be a single literal");
  return uspsVisitDate(day[2], office);
}
