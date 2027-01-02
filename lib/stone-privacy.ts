// One reserved namespace, including unknown, malformed and retired codes.
export function containsStonePath(value: string) {
  try {
    const decoded = decodeURIComponent(
      value.replace(/%(?![a-f0-9]{2})/gi, "%25"),
    ).replaceAll("\\", "/");
    return /\/s(?:\/|[?#]|$)/i.test(decoded);
  } catch {
    return true;
  }
}

export function viewingStone() {
  return (
    typeof window !== "undefined" && containsStonePath(window.location.href)
  );
}

export function withoutStoneReport<T>(event: T): T | null {
  try {
    if (viewingStone() || containsStonePath(JSON.stringify(event))) return null;
    return event;
  } catch {
    return null;
  }
}
