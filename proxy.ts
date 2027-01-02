import { containsStonePath } from "@/lib/stone-privacy";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

export default function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === "/api/health" || pathname === "/api/cron/analytics") {
    return NextResponse.next();
  }

  const requestHeaders = new Headers(request.headers);
  const stone = containsStonePath(pathname);
  requestHeaders.set("x-pathname", stone ? "/s" : pathname);

  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
  if (stone) {
    response.headers.set("Referrer-Policy", "no-referrer");
    response.headers.set("Cache-Control", "private, no-store");
    response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  }
  return response;
}

export const config = {
  matcher: ["/((?!api/health|_next/|favicon.ico|robots.txt|sitemap.xml).*)"],
};
