import { resolveStoneDestination } from "@/lib/stone-destination";
import { createRoot } from "react-dom/client";
import { InfinityStone } from "@/components/stones/InfinityStone";
import { sampleCard } from "./stone-card";

import { analytics, setAnalyticsRecorder } from "@/lib/analytics";
import { recordRecentVisit } from "@/lib/menu.recents";
import { withoutSearchURL } from "@/lib/search/metrics";
if (location.pathname.startsWith("/s/") || location.search === "?privacy") {
  const probe = () => {
    recordRecentVisit({ href: location.pathname, title: "Sample" });
    setAnalyticsRecorder(() => {
      void fetch("/fixture-telemetry");
    });
    analytics.track("menu.desktop.open");
    if (withoutSearchURL({ url: location.href })) void fetch("/fixture-view");
  };
  window.addEventListener("popstate", probe);
  probe();
}
const mode = location.search.slice(1);
const art = sampleCard.artwork;
const card = {
  ...sampleCard,
  ...(mode === "long"
    ? {
        title: "A very long title for the keepsake that spans several lines",
        recipient: "TheLongestRecipientNameInThisEntireCollection",
      }
    : {}),
  artwork:
    mode === "portrait"
      ? { ...art, width: 100, height: 800 }
      : mode === "landscape"
        ? { ...art, width: 800, height: 100 }
        : art,
};
async function show() {
  const scene = mode === "lost";
  const trade = mode === "trade";
  const target = scene
    ? { kind: "lost", thread: "play", act: "act-iii-x-man" }
    : trade
      ? { kind: "trade", id: "1152101" }
      : { kind: "section", key: "box-17-heisman" };
  const destination = await resolveStoneDestination(target, {
    posts: [
      {
        slug: "the-lazer",
        draft: false,
        passages: {
          sections: [
            { ordinal: 1, persona: "cardattack" },
            { ordinal: 2, persona: "cardattack", sectionKey: "box-17-heisman" },
          ],
        },
      },
    ],
    publicPath: async (path) =>
      [
        "/unclejimmy/lost",
        "/cardattack/tcdb-trades/1152101",
        "/shaolin/the-lazer",
      ].includes(path)
        ? path
        : null,
  });
  const gift =
    scene || trade
      ? {
          ...card,
          recipient: scene ? "nikkigirl" : "Craig",
          title: scene ? "X-MAN" : "Trade 1152101",
          note: "A sample dedication.",
          releases: undefined,
          certificate: { sample: scene ? "DEMO-003" : "DEMO-101" },
        }
      : mode === "long"
        ? { ...card, note: card.note.repeat(15) }
        : card;
  createRoot(document.querySelector("main")!).render(
    <InfinityStone card={gift} destination={destination} />,
  );
}
void show();
