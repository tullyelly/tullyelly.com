export const getReleaseSectionAnchorId = (sectionOrdinal: number): string =>
  `release-section-${sectionOrdinal}`;

export const getReleaseSectionHref = (
  postUrl: string,
  sectionOrdinal: number,
): string => `${postUrl}#${getReleaseSectionAnchorId(sectionOrdinal)}`;

export function sourceSectionLabel(url: string) {
  const ordinal = /#release-section-(\d+)$/.exec(url)?.[1];
  return ordinal ? " · section " + ordinal : "";
}
