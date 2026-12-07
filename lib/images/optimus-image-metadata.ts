import "server-only";

import { optimusManifestKey } from "./optimus-manifest-key";
import manifest from "@/lib/images/optimus-images-manifest.json";

export type ImageDimensions = {
  width: number;
  height: number;
};

const imageMetadata = new Map(
  manifest.images.map(({ src, width, height }) => [src, { width, height }]),
);

/** Keep the manifest on the server; send only the displayed images to clients. */
export function getOptimusImageMetadata(
  src: string,
): ImageDimensions | undefined {
  const key = optimusManifestKey(src);
  return key ? imageMetadata.get(key) : undefined;
}
