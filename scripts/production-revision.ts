export async function productionRevision(fetcher: typeof fetch) {
  const signal = AbortSignal.timeout(10000);
  try {
    const response = await fetcher("https://www.tullyelly.com/api/__version", {
      redirect: "manual",
      signal,
      cache: "no-store",
      headers: {
        Accept: "application/json",
        "User-Agent": "tullyelly-validation/1.0",
      },
    });
    if (
      response.redirected ||
      (response.status >= 300 && response.status < 400)
    )
      return { issue: "redirect" };
    if (response.status !== 200) return { issue: "http-" + response.status };
    const value: unknown = await response.json();
    if (!value || typeof value !== "object" || !("commitSha" in value))
      return { issue: "invalid-response" };
    if (
      typeof value.commitSha !== "string" ||
      !/^[0-9a-f]{40}$/.test(value.commitSha)
    )
      return { issue: "invalid-sha" };
    return { sha: value.commitSha };
  } catch (error) {
    return {
      issue:
        signal.aborted ||
        (error instanceof Error && error.name === "TimeoutError")
          ? "timeout"
          : error instanceof SyntaxError
            ? "invalid-response"
            : "transport",
    };
  }
}
