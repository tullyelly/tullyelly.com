"use client";

import Image from "next/image";
import { RAINBOW_COLOURS } from "@/lib/release-section-colours";
import { useState, type CSSProperties, type PointerEvent } from "react";
import { optimusManifestKey } from "@/lib/images/optimus-manifest-key";
import styles from "./InfinityStone.module.css";

export type StoneArt = {
  src: string;
  width: number;
  height: number;
  alt: string;
  /** Percentage coordinates. Omit to show the complete image. */
  focal?: { x: number; y: number };
};

export type StoneCard = {
  title: string;
  year: string;
  recipient: string;
  collection: string;
  finish: string;
  certificate: { sample: string } | { serial: string };
  artwork?: StoneArt;
};

function reflect(event: PointerEvent<HTMLDivElement>) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const layer = event.currentTarget;
  const { left, top, width, height } = layer.getBoundingClientRect();
  const x = (event.clientX - left) / width;
  const y = (event.clientY - top) / height;
  layer.style.setProperty("--sweep", 90 - 80 * (x * 0.75 + y * 0.25) + "%");
}

function Artwork({ art }: { art?: StoneArt }) {
  const [failed, setFailed] = useState(false);
  const available =
    art &&
    optimusManifestKey(art.src) &&
    !/[?#\\]/.test(art.src) &&
    !failed &&
    [art.width, art.height].every((n) => Number.isSafeInteger(n) && n > 0);
  const crop = art?.focal;
  return (
    <div className={styles.window}>
      {available && art ? (
        <div
          className={styles.art}
          onPointerMove={reflect}
          onPointerDown={reflect}
          onPointerLeave={(event) =>
            event.currentTarget.style.removeProperty("--sweep")
          }
          style={
            {
              "--spectrum": RAINBOW_COLOURS.join(","),
              width: crop
                ? "100%"
                : Math.min(100, (125 * art.width) / art.height) + "%",
              height: crop
                ? "100%"
                : Math.min(100, (80 * art.height) / art.width) + "%",
            } as CSSProperties
          }
        >
          <Image
            src={art.src}
            alt={art.alt}
            width={art.width}
            height={art.height}
            sizes="(max-width: 420px) 84vw, 340px"
            onError={() => setFailed(true)}
            style={
              crop
                ? {
                    objectFit: "cover",
                    objectPosition: `${crop.x}% ${crop.y}%`,
                  }
                : undefined
            }
          />
        </div>
      ) : (
        <div className={styles.missing}>
          <span>Artwork unavailable</span>
          {art?.alt}
        </div>
      )}
    </div>
  );
}

export function InfinityStone({ card }: { card: StoneCard }) {
  const { title, year, recipient, collection, finish, certificate, artwork } =
    card;
  return (
    <article className={styles.stone} aria-label={title}>
      <div className={styles.shell}>
        <div className={styles.label}>
          <div className={styles.brand}>
            <svg
              viewBox="0 0 24 20"
              aria-hidden="true"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            >
              <path d="M1 7 6 1H18L23 7 12 19Z M1 7H23 M12 19 7 7 12 1 17 7Z" />
            </svg>
            Infinity Stones<span>{year}</span>
          </div>
          <div className={styles.name}>{title}</div>
          <div className={styles.collection}>
            {collection} <span>· {finish}</span>
          </div>
          <div
            className={styles.edition}
            role="group"
            aria-label="Edition one of one"
          >
            1/1
          </div>
        </div>
        <div className={styles.mount}>
          <Artwork key={artwork?.src} art={artwork} />
          <div className={styles.recipient}>
            <span>For</span> {recipient}
          </div>
        </div>
        <footer className={styles.seal}>
          <b>tullyelly</b>
          <span>
            {"sample" in certificate
              ? "Sample · " + certificate.sample
              : "Cert. " + certificate.serial}
          </span>
        </footer>
      </div>
    </article>
  );
}
