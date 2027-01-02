const key = "te_analytics_excluded_v1";

// Read at send time, including before the stats control has mounted.
export function analyticsExcluded() {
  try {
    return (
      typeof window !== "undefined" && window.localStorage.getItem(key) === "1"
    );
  } catch {
    return false;
  }
}

export function saveAnalyticsExclusion(exclude: boolean) {
  try {
    if (exclude) window.localStorage.setItem(key, "1");
    else window.localStorage.removeItem(key);
    return analyticsExcluded() === exclude;
  } catch {
    return false;
  }
}
