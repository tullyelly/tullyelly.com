/** @jest-environment node */
import { GET } from "@/app/images/optimus/[...path]/route";

jest.mock("@/lib/images/optimus-remote.json", () => [
  {
    src: "/images/optimus/post/photo 2.webp",
    key: "images/optimus/verified/v2.webp",
    width: 1536,
    height: 1024,
    bytes: 156640,
    sha256: "51a959997c763853b997c3ce459d7141c6df33ead29a960408aa3fefc3c352a7",
  },
]);

test("only mapped logical paths can fetch, failed reads are not cached and the original URL recovers", async () => {
  const fetcher = jest
    .spyOn(globalThis, "fetch")
    .mockRejectedValue(new Error("Unexpected request"));
  try {
    const read = (file: string) =>
      GET(
        new Request(
          "https://example.test/images/optimus/post/" +
            encodeURIComponent(file),
        ),
        { params: Promise.resolve({ path: ["post", file] }) },
      );
    expect((await read("absent.webp")).status).toBe(404);
    expect(fetcher).not.toHaveBeenCalled();
    fetcher.mockResolvedValueOnce(new Response(null, { status: 404 }));
    const failure = await read("photo 2.webp");
    expect(failure.status).toBe(502);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(failure.headers.get("cache-control")).toBe("no-store");
    const { readFileSync } = await import("node:fs");
    const file = readFileSync("public/images/optimus/bonnie/dependabots.webp");
    const timeout = new TypeError("fetch failed", {
      cause: Object.assign(new Error("connection timed out"), {
        code: "ETIMEDOUT",
      }),
    });
    fetcher.mockRejectedValueOnce(timeout).mockResolvedValueOnce(
      new Response(new Uint8Array(file), {
        headers: { "content-type": "image/webp" },
      }),
    );
    const result = await read("photo 2.webp");
    expect(fetcher).toHaveBeenCalledWith(
      "https://media.tullyelly.com/images/optimus/verified/v2.webp",
      expect.objectContaining({ redirect: "error", credentials: "omit" }),
    );
    expect(fetcher).toHaveBeenCalledTimes(3);
    expect(fetcher.mock.calls[1][1]?.signal).toBe(
      fetcher.mock.calls[2][1]?.signal,
    );
    expect(result.status).toBe(200);
    expect(Buffer.from(await result.arrayBuffer()).equals(file)).toBe(true);
    fetcher.mockRejectedValue(timeout);
    expect((await read("photo 2.webp")).status).toBe(502);
    expect(fetcher).toHaveBeenCalledTimes(5);
  } finally {
    fetcher.mockRestore();
  }
});
