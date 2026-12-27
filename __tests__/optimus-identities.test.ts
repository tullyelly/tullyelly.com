/** @jest-environment node */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { GET } from "@/app/images/optimus/[...path]/route";
import catalog from "@/lib/images/optimus-remote.json";

test("the real R2 mapping rejects Bonnie bytes even though the filename and dimensions match", async () => {
  const name = "dependabots.webp";
  const local = "/images/optimus/bonnie/" + name;
  const remote = "/images/optimus/i-got-next/" + name;
  const bytes = readFileSync("public" + local);
  expect(createHash("sha256").update(bytes).digest("hex")).toBe(
    "51a959997c763853b997c3ce459d7141c6df33ead29a960408aa3fefc3c352a7",
  );
  expect(catalog.find((row) => row.src === local)).toBeUndefined();
  expect(catalog.find((row) => row.src === remote)).toEqual({
    src: remote,
    key: remote.slice(1),
    width: 1536,
    height: 1024,
    bytes: 168434,
    sha256: "5bdb6e01a9b265e321435d886f5f6cfd277b3bf13b51e0844a5801d4bf65a72c",
  });
  const fetcher = jest.spyOn(globalThis, "fetch").mockImplementation(
    async () =>
      new Response(new Uint8Array(bytes), {
        headers: { "content-type": "image/webp" },
      }),
  );
  try {
    const fallback = (slug: string) =>
      GET(
        new Request("https://example.test/images/optimus/" + slug + "/" + name),
        { params: Promise.resolve({ path: [slug, name] }) },
      );
    // The fallback must not claim Bonnie. Next serves it directly from public.
    expect((await fallback("bonnie")).status).toBe(404);
    expect(fetcher).not.toHaveBeenCalled();
    expect((await fallback("i-got-next")).status).toBe(502);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher).toHaveBeenCalledWith(
      "https://media.tullyelly.com" + remote,
      expect.objectContaining({ redirect: "error", credentials: "omit" }),
    );
  } finally {
    fetcher.mockRestore();
  }
});
