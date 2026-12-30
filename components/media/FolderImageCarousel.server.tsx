import "server-only";
import { photoDescriptions } from "@/lib/images/photo-descriptions";

import { naturalImageOrder } from "@/lib/images/natural-image-order";
import path from "node:path";
import FolderImageCarousel from "@/components/media/FolderImageCarousel";
import { listOptimusImages } from "@/lib/images/list-optimus-images";
import { getOptimusImageMetadata } from "@/lib/images/optimus-image-metadata";

type FolderImageCarouselServerProps = {
  folder: string;
  altPrefix?: string;
  descriptions?: string;
};

const humanizeFilename = (src: string) => {
  const baseName = path.basename(src, path.extname(src));
  return baseName.replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim();
};

const buildAltText = (src: string, altPrefix?: string) => {
  const humanized = humanizeFilename(src);
  if (altPrefix) {
    return humanized ? `${altPrefix}: ${humanized}` : altPrefix;
  }
  return humanized || "Image";
};

export default async function FolderImageCarouselServer({
  folder,
  altPrefix,
  descriptions,
}: FolderImageCarouselServerProps) {
  const images = (await listOptimusImages(folder)).sort(naturalImageOrder);
  if (images.length === 0) {
    return null;
  }

  const authored = photoDescriptions(folder, descriptions, images);
  const slides = images.map((src) => ({
    src,
    ...(authored.get(src)?.caption
      ? { caption: authored.get(src)?.caption }
      : {}),
    alt: authored.get(src)?.alt ?? buildAltText(src, altPrefix),
    ...getOptimusImageMetadata(src),
  }));

  const label =
    altPrefix?.trim() ||
    folder.replace(/\/+$/, "").split("/").at(-1)?.replace(/[-_]+/g, " ") ||
    "Gallery";
  return (
    <FolderImageCarousel galleryKey={folder} slides={slides} label={label} />
  );
}
