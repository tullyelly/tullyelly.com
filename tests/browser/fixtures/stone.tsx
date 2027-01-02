import { createRoot } from "react-dom/client";
import { InfinityStone } from "@/components/stones/InfinityStone";
import { sampleCard } from "./stone-card";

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
createRoot(document.querySelector("main")!).render(
  <InfinityStone card={card} />,
);
