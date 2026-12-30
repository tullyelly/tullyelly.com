import { usePathname } from "next/navigation";
import { useRecentDestinations } from "./useRecentDestinations";
import { normalizeRecentHref } from "@/lib/menu.recents";
import * as React from "react";
import { Pin, PinOff } from "lucide-react";
import type { ExploreMenu } from "@/lib/menu/explore";
import { publicDestinations } from "@/lib/menu/shortcuts";
import { saveRecent } from "@/lib/menu.recents";

const key = "te_explore_pins_v1";
const limit = 3;
type Catalog = ReturnType<typeof publicDestinations>;
function readPins(catalog: Catalog) {
  const raw = localStorage.getItem(key);
  if (!raw) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  return [
    ...new Set(
      data.filter(
        (href): href is string => typeof href === "string" && catalog.has(href),
      ),
    ),
  ].slice(0, limit);
}
function usePins(menu: ExploreMenu) {
  const catalog = React.useMemo(
    () => publicDestinations(menu.tree),
    [menu.tree],
  );
  const [paths, setPaths] = React.useState<string[]>([]);
  const [message, announce] = React.useState("");
  const [error, setError] = React.useState("");
  React.useEffect(() => {
    const refresh = () => {
      try {
        setPaths(readPins(catalog));
      } catch {
        setPaths([]);
      }
    };
    refresh();
    const update = (e: StorageEvent) => {
      if (!e.key || e.key === key) refresh();
    };
    window.addEventListener("storage", update);
    return () => window.removeEventListener("storage", update);
  }, [catalog]);
  const pins = paths.flatMap((path) => catalog.get(path) ?? []);
  const path = normalizeRecentHref(usePathname());
  const recent = useRecentDestinations(menu.tree)
    .filter(
      (link) =>
        link.href !== path && !pins.some((pin) => pin.href === link.href),
    )
    .slice(0, 3);
  function toggle(href: string, remove: boolean) {
    const link = catalog.get(href);
    if (!link) return;
    try {
      const current = readPins(catalog);
      const next = remove
        ? current.filter((path) => path !== href)
        : [...new Set([...current, href])];
      if (next.length > limit) {
        setPaths(current);
        setError("Three favorites saved. Unpin one to add another.");
        return;
      }
      localStorage.setItem(key, JSON.stringify(next));
      setPaths(next);
      setError("");
      announce(
        (remove ? "Unpinned " : "Pinned ") + link.label + " on this device.",
      );
    } catch {
      setError(
        "Favorites need browser storage. Allow storage on this device to save changes.",
      );
    }
  }
  function clear() {
    if (saveRecent([])) {
      setError("");
      announce("Recent destinations cleared on this device.");
    } else
      setError(
        "Browser storage is unavailable. Recent destinations could not be cleared.",
      );
  }
  return { catalog, pins, recent, toggle, clear, message, error };
}
export const Pins = React.createContext<ReturnType<typeof usePins> | null>(
  null,
);
export function ExplorePins({
  menu,
  children,
}: {
  menu: ExploreMenu;
  children: React.ReactNode;
}) {
  const value = usePins(menu);
  return (
    <Pins.Provider value={value}>
      {children}
      <div
        role="status"
        className={
          value.error
            ? "shrink-0 bg-[color:var(--surface-page)] px-4 py-2 text-sm font-medium text-[color:var(--ink)]"
            : "sr-only"
        }
      >
        {value.error || value.message}
      </div>
    </Pins.Provider>
  );
}
export function PinButton({
  href,
  favorite = false,
}: {
  href: string;
  favorite?: boolean;
}) {
  const state = React.useContext(Pins);
  const link = state?.catalog.get(href);
  if (!state || !link) return null;
  const pinned = state.pins.some((pin) => pin.href === href);
  const label =
    (pinned ? "Unpin " : "Pin ") +
    link.label +
    (link.hint ? ", " + link.hint : "") +
    " on this device";
  const Icon = pinned ? PinOff : Pin;
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      className="grid size-11 shrink-0 place-items-center rounded-xl text-[color:var(--blue-contrast)] hover:bg-[color:var(--surface-page)] focus-visible:outline-2"
      onClick={(e) => {
        if (favorite) {
          const section = e.currentTarget.closest("section");
          const sibling = Array.from(
            section?.querySelectorAll("button") ?? [],
          ).find((b) => b !== e.currentTarget);
          (
            sibling ??
            section?.parentElement?.querySelector<HTMLElement>(
              "[data-explore-topic]",
            )
          )?.focus();
        }
        state.toggle(href, pinned);
      }}
    >
      <Icon className="size-4" aria-hidden />
    </button>
  );
}
