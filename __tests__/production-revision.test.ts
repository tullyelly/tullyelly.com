/** @jest-environment node */
import { productionRevision } from "../scripts/production-revision";
test("anonymous exact public revision, without redirects", async () => {
  const sha = "a".repeat(40);
  const fetcher = jest.fn(async () => Response.json({ commitSha: sha }));
  expect(await productionRevision(fetcher)).toEqual({ sha });
  expect(fetcher).toHaveBeenCalledWith(
    "https://www.tullyelly.com/api/__version",
    expect.objectContaining({ redirect: "manual", cache: "no-store" }),
  );
});
test("only bounded diagnostics escape the lookup", async () => {
  for (const [status, body, issue] of [
    [302, "", "redirect"],
    [403, "secret", "http-403"],
    [200, "secret", "invalid-response"],
    [200, "{}", "invalid-response"],
    [200, '{"commitSha":"secret"}', "invalid-sha"],
  ] as const) {
    expect(
      await productionRevision(async () => new Response(body, { status })),
    ).toEqual({ issue });
  }
  for (const name of ["TimeoutError", "Error"]) {
    expect(
      await productionRevision(async () => {
        throw Object.assign(new Error("secret"), { name });
      }),
    ).toEqual({ issue: name === "TimeoutError" ? "timeout" : "transport" });
  }
});
