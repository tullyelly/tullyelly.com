import * as React from "react";
import { recordExplore } from "@/lib/analytics";

type Choice = "directory" | "release" | "suggestion" | "favorite" | "recent";
export const ExploreSelection = React.createContext<(choice: Choice) => void>(
  () => {},
);

export function useExploreMeasurement(
  surface: "mobile" | "desktop",
  open: boolean,
  search: boolean,
) {
  const active = React.useRef(false);
  React.useEffect(() => {
    if (open && !search) {
      if (!active.current) recordExplore(surface, "open");
      active.current = true;
    } else if (active.current) {
      active.current = false;
      recordExplore(surface, search ? "search" : "dismiss");
    }
  }, [open, search, surface]);
  return React.useCallback(
    (choice: Choice) => {
      if (!active.current) return;
      active.current = false;
      recordExplore(surface, "select", choice);
    },
    [surface],
  );
}
