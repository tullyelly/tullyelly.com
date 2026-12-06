/** Decode only the lookup key; retain the authored URL for delivery. */
export function optimusManifestKey(src: string): string | undefined {
  try {
    const pathname = decodeURIComponent(src.split(/[?#]/, 1)[0]);
    if (
      !pathname.startsWith("/images/optimus/") ||
      pathname.replaceAll("\\", "/").split("/").includes("..")
    )
      return undefined;
    return pathname;
  } catch {
    return undefined;
  }
}
