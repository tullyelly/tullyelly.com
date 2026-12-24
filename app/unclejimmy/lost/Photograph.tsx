import type { ReactNode } from "react";
import Image from "next/image";
import styles from "./reading.module.css";
export function Photograph({
  src,
  alt,
  width,
  height,
  caption,
  kind = "canvas",
}: {
  src: string;
  alt: string;
  width: number;
  height: number;
  caption?: ReactNode;
  kind?: "canvas" | "portrait" | "concert";
}) {
  return (
    <figure className={`${styles.photograph} ${styles[kind]}`}>
      <Image
        src={src}
        alt={alt}
        width={width}
        height={height}
        sizes="(max-width: 768px) 100vw, 960px"
        className={styles.image}
      />
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}

export const palette =
  "/images/optimus/rip-biggie-smalls/starter-kit/starter-kit-0.webp";
