type Description = { alt?: string; caption?: string };
function text(value: unknown) {
  return typeof value === "string" ? value.trim() || undefined : undefined;
}
// JSON keeps MDX authoring and the static reader on the same literal grammar.
export function photoDescriptions(
  folder: string,
  raw: string | undefined,
  images: readonly string[],
) {
  const result = new Map<string, Description>();
  if (!raw || typeof raw !== "string" || !folder) return result;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return result;
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) return result;
  const prefix = "/images/optimus/" + folder.replace(/\/+$/, "") + "/";
  for (const [name, value] of Object.entries(data)) {
    if (
      !value ||
      typeof value !== "object" ||
      Array.isArray(value) ||
      /(^\/|\\|%2e|(?:^|\/)\.{1,2}(?:\/|$))/i.test(name)
    )
      continue;
    const src = prefix + name;
    if (!images.includes(src)) continue;
    const alt = text("alt" in value ? value.alt : null);
    const caption = text("caption" in value ? value.caption : null);
    if (alt || caption) result.set(src, { alt, caption });
  }
  return result;
}
