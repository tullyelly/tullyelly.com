import { createRoot } from "react-dom/client";
import FolderImageCarousel from "@/components/media/FolderImageCarousel";
import InteractiveImage from "@/components/media/InteractiveImage";
import Image from "next/image";
import { naturalImageOrder } from "@/lib/images/natural-image-order";

const slides = [10, 2]
  .map((number) => ({
    src: `/images/optimus/mixed/nested/photo ${number}.webp`,
    alt: `Photo ${number}`,
    width: 1536,
    height: 1024,
  }))
  .sort((a, b) => naturalImageOrder(a.src, b.src));
createRoot(document.getElementById("root")!).render(
  <>
    <InteractiveImage slide={slides[0]}>
      <Image {...slides[0]} alt={slides[0].alt} />
    </InteractiveImage>
    <FolderImageCarousel
      slides={slides}
      label="Mixed"
      galleryKey="mixed/nested"
    />
  </>,
);
