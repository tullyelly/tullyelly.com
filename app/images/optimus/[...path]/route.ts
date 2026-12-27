import catalog from "@/lib/images/optimus-remote.json";
import { fetchImage, remoteImages } from "@/lib/images/optimus-remote.mjs";

const images = remoteImages(catalog);

// Next serves public files first. Only exact catalog entries reach the CDN.
export async function GET(
  _request: Request,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path } = await context.params;
  const row = images.get("/images/optimus/" + path.join("/"));
  if (!row) return new Response(null, { status: 404 });
  try {
    return new Response(await fetchImage(row), {
      headers: {
        "Content-Type": "image/webp",
        "Cache-Control": "public, max-age=0, must-revalidate",
      },
    });
  } catch {
    return new Response(null, {
      status: 502,
      headers: { "Cache-Control": "no-store" },
    });
  }
}
