import type {
  ChroniclePersonTagSource,
  ChroniclePersonTagUsage,
} from "./chronicle-person-tags";
export function isChroniclePersonTagUsage(
  value: unknown,
): value is ChroniclePersonTagUsage {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.tag === "string" &&
    typeof candidate.displayName === "string"
  );
}

export function getPersonTagUsages(
  post: ChroniclePersonTagSource,
  includeClanTagUsages = true,
): ChroniclePersonTagUsage[] {
  const usages = [
    ...(Array.isArray(post.personTagUsages) ? post.personTagUsages : []),
    ...(includeClanTagUsages && Array.isArray(post.clanTagUsages)
      ? post.clanTagUsages
      : []),
  ];

  return usages.filter(isChroniclePersonTagUsage);
}
