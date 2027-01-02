"use client";

import { Button } from "@/components/ui/button";
import type { StoneResult } from "@/lib/stone-destination";
import { ArrowRight, RefreshCw } from "lucide-react";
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
  note: string;
  dateLabel: string;
  occasion: string;
  releases?: readonly string[];
  publicProfile?: { status: "ready"; href: string };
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
            referrerPolicy="no-referrer"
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

export function InfinityStone({
  card,
  destination,
}: {
  card: StoneCard;
  destination: StoneResult;
}) {
  const [reverse, setReverse] = useState(false);
  const profile = card.publicProfile?.href;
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
          {reverse ? (
            <section className={styles.note} aria-label="Dedication">
              <div className={styles.date}>
                {card.occasion} · {card.dateLabel}
              </div>
              <p>{card.note}</p>
              {card.releases?.length ? (
                <div className={styles.stamps}>
                  {card.releases.map((stamp) => (
                    <span key={stamp}>{stamp}</span>
                  ))}
                </div>
              ) : null}
              {profile && /^\/unclejimmy\/fam\/[a-z0-9-]+$/.test(profile) ? (
                <a href={profile} referrerPolicy="no-referrer">
                  Visit {recipient}’s profile
                </a>
              ) : null}
            </section>
          ) : (
            <Artwork key={artwork?.src} art={artwork} />
          )}
          <div className={styles.recipient}>
            {recipient ? (
              <>
                <span>For</span> {recipient}
              </>
            ) : null}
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
      <div className={styles.actions}>
        <Button
          type="button"
          variant="outline"
          onClick={() => setReverse((value) => !value)}
        >
          <RefreshCw aria-hidden="true" size={16} />
          {reverse ? "See front" : "Flip card"}
        </Button>
        {destination.status === "ready" ? (
          <Button asChild>
            <a href={destination.href} referrerPolicy="no-referrer">
              Read the story <ArrowRight aria-hidden="true" size={18} />
            </a>
          </Button>
        ) : (
          <span>Story unavailable</span>
        )}
      </div>
    </article>
  );
}
