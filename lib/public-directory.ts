import { SHARE_ORIGIN } from "@/lib/share/production";
import {
  setShortfalls,
  clampDirectoryPage,
  readDirectoryValue,
} from "./directory-state";
import { PAGE_SIZE_OPTIONS } from "./pagination";

export type PublicDirectory = {
  path: string;
  total: number;
  options?: readonly string[];
};

const ranking = {
  sort: ["cards", "name", "rank"],
  trend: ["", "up", "down", "flat"],
};
const identity = { sort: ["name", "name-desc"] };
const visits = { sort: ["latest", "rating", "visits", "name"] };
const reviews = { sort: ["latest", "highest-rated", "most-visited", "a-z"] };
const archive = { sort: ["newest", "oldest"] };
type Fields = Partial<
  Record<
    | "missing"
    | "sort"
    | "trend"
    | "category"
    | "state"
    | "view"
    | "status"
    | "recognition"
    | "sport"
    | "alterEgo",
    readonly string[]
  >
>;

// The first option is the route default. Dynamic options come from the full
// directory snapshot, never from the address being shared.
const routes: Record<string, Fields> = {
  "/cardattack/homies": ranking,
  "/cardattack/clans": ranking,
  "/cardattack/hof": {
    view: ["partners", "inductions"],
    sort: ["default", "name", "latest"],
  },
  "/cardattack/tcdb-trades": { ...archive, status: ["", "Open", "Completed"] },
  "/cardattack/tcdb-trade-partners": {
    recognition: ["", "hall-of-fame"],
    sort: ["latest", "username", "trades", "cards"],
  },
  "/cardattack/categories": { sort: ["name", "date", "ranking"] },
  "/cardattack/set-collector": {
    sort: ["default", "name", "year", "progress"],
    missing: ["", ...setShortfalls],
  },
  "/cardattack/lcs": visits,
  "/cardattack/usps": visits,
  "/shaolin": archive,
  "/shaolin/tags": { sort: ["usage", "alphabetical"] },
  "/theabbott/crates": {
    sort: ["latest", "oldest", "title"],
    category: ["all", "video", "playlist"],
  },
  "/unclejimmy/bricks": { sort: ["default", "name", "rating", "sessions"] },
  "/unclejimmy/squad/volleyball": { sort: ["latest", "name"] },
  "/unclejimmy/fam": identity,
  "/unclejimmy/squads": identity,
  "/theabbott/homies": identity,
  "/theabbott/clans": identity,
  "/unclejimmy/table-schema": reviews,
  "/unclejimmy/call-a-save-point": reviews,
  "/unclejimmy/golden-age": reviews,
};

export function publicDirectoryUrl(
  { path, total, options = [] }: PublicDirectory,
  location: Pick<Location, "origin" | "pathname" | "search">,
): string | null {
  if (path !== location.pathname || !Number.isSafeInteger(total) || total < 0)
    return null;
  const tag = /^\/shaolin\/tags\/[^/\\?#]+$/.test(path);
  if (!tag && !Object.hasOwn(routes, path)) return null;
  if (tag) {
    try {
      const slug = decodeURIComponent(path.slice("/shaolin/tags/".length));
      if (
        /[/\\\u0000-\u001f\u007f]/.test(slug) ||
        slug === "." ||
        slug === ".."
      )
        return null;
    } catch {
      return null;
    }
  }
  const rule = tag ? archive : routes[path];
  const fields: Fields = { ...rule };
  const clans = path === "/cardattack/clans";
  if (clans) fields.sport = ["", ...options];
  if (rule === archive) fields.alterEgo = ["", ...options];
  if (rule === visits) fields.state = ["", ...options];
  if (path === "/cardattack/set-collector") fields.category = ["", ...options];
  const input = new URLSearchParams(location.search);
  const url = new URL(path, SHARE_ORIGIN);
  const q = input.get("q");
  if (q && !/[\u0000-\u001f\u007f\ufffd]/.test(q)) url.searchParams.set("q", q);
  for (const [key, allowed] of Object.entries(fields)) {
    const raw = input.get(key);
    const value = key === "sport" ? raw?.trim().toLowerCase() : raw;
    if (value && value !== allowed[0] && allowed.includes(value))
      url.searchParams.set(key, value);
  }
  const sizes = clans
    ? PAGE_SIZE_OPTIONS
    : rule === archive
      ? [10, 25, 50]
      : [25, 50, 100];
  const size = readDirectoryValue<number>(input, "pageSize", sizes[0], sizes);
  const page = clampDirectoryPage(
    readDirectoryValue<number>(input, "page", 1),
    total,
    size,
  );
  if (size !== sizes[0]) url.searchParams.set("pageSize", String(size));
  if (page > 1) url.searchParams.set("page", String(page));
  return url.href;
}
