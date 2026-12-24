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
        sizes={
          kind === "portrait"
            ? "(max-width: 464px) 100vw, 464px"
            : kind === "concert"
              ? "(max-width: 992px) 100vw, 992px"
              : "(max-width: 784px) 100vw, 784px"
        }
        className={styles.image}
      />
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}

export const palette =
  "/images/optimus/rip-biggie-smalls/starter-kit/starter-kit-0.webp";
