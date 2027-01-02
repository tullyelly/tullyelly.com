import type { StoneCard } from "@/components/stones/InfinityStone";
import { resolveChronicleImagePath } from "@/lib/images/resolve-chronicle-image-path";

export const sampleCard = {
  note: "the lazer,\n\nYou could’ve picked any number. Now I can’t see a 17 without thinking of you.",
  dateLabel: "December 2026",
  occasion: "Sample note",
  releases: ["v.2.4.20", "v.2.6.27"],
  title: "BOX-17-HEISMAN",
  year: "2026",
  recipient: "the lazer",
  collection: "First Off The Line",
  finish: "Gold",
  certificate: { sample: "DEMO-017" },
  artwork: {
    src: resolveChronicleImagePath("stone-fixture", "number.webp"),
    width: 640,
    height: 800,
    alt: "A gold number 17 framed by green and gold sunbursts",
  },
} satisfies StoneCard;
