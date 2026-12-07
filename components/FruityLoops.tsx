import FruityLoopPlayer from "@/components/media/FruityLoopPlayer";

import { getOptimusImageMetadata } from "@/lib/images/optimus-image-metadata";

export function resolveFruityLoopsSrc(loop: string) {
  return loop.includes("/")
    ? `/images/optimus/${loop}`
    : `/images/optimus/fruity-loops/${loop}.webp`;
}

export default function FruityLoops({
  loop,
  alt,
}: {
  loop: string;
  alt?: string;
}) {
  const src = resolveFruityLoopsSrc(loop);
  const dimensions = getOptimusImageMetadata(src);

  return (
    <FruityLoopPlayer
      src={src}
      alt={alt || "looped animation"}
      width={dimensions?.width}
      height={dimensions?.height}
    />
  );
}
