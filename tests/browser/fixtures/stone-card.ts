import type { StoneCard } from "@/components/stones/InfinityStone";
import { resolveChronicleImagePath } from "@/lib/images/resolve-chronicle-image-path";

export const sampleCard = {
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
