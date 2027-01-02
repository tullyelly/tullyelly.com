import { ImageResponse } from "next/og";
import { kinds, canRenderTitle } from "@/lib/seo/preview";
import {
  SOCIAL_IMAGE_PATH,
  GREAT_LAKES_BLUE as blue,
  CREAM_CITY_CREAM as cream,
} from "@/lib/seo/constants";

const green = "#00471B";
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const kind = kinds.find((value) => value === params.get("kind"));
  const title = params.get("title")?.trim();
  if (
    !kind ||
    !title ||
    params.size !== 2 ||
    title.length > 136 ||
    Array.from(title).length > 68 ||
    !canRenderTitle(title)
  )
    return Response.redirect(SOCIAL_IMAGE_PATH);
  try {
    const card = renderCard(kind, title);
    // Finish rendering before committing headers so render failures can fall back.
    return new Response(await card.arrayBuffer(), {
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "public, max-age=86400",
        "X-Robots-Tag": "noindex",
      },
    });
  } catch {
    return Response.redirect(SOCIAL_IMAGE_PATH);
  }
}

function renderCard(kind: string, title: string) {
  const size =
    title.length > 46
      ? 48
      : title.length > 27
        ? 68
        : title.length > 16
          ? 82
          : 102;
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        width: "100%",
        height: "100%",
        background: cream,
        color: green,
        fontFamily: "Arial, sans-serif",
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          padding: "60px 72px",
          width: 1010,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            fontSize: 30,
            letterSpacing: 5,
            textTransform: "uppercase",
            color: blue,
          }}
        >
          <div
            style={{
              height: 22,
              width: 22,
              background: blue,
              marginRight: 20,
            }}
          />
          {kind}
        </div>
        <div
          style={{
            display: "flex",
            flex: 1,
            alignItems: "center",
            fontSize: size,
            fontWeight: 800,
            lineHeight: 1.08,
            letterSpacing: -2,
            wordBreak: "break-word",
          }}
        >
          {title}
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            borderTop: "3px solid " + green,
            paddingTop: 18,
            fontSize: 32,
            fontWeight: 700,
          }}
        >
          tullyelly.com
        </div>
      </div>
      <div
        style={{
          display: "flex",
          width: 190,
          height: 630,
          background: green,
          overflow: "hidden",
        }}
      >
        {[360, 270, 180, 90].map((d) => (
          <div
            key={d}
            style={{
              position: "absolute",
              top: 315 - d / 2,
              left: 95 - d / 2,
              width: d,
              height: d,
              borderRadius: "50%",
              border: "12px solid " + (d === 180 ? blue : cream),
            }}
          />
        ))}
      </div>
    </div>,
    { width: 1200, height: 630 },
  );
}
