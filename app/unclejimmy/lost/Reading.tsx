import type { ReactNode } from "react";
import Image from "next/image";
import { lostActs } from "./acts";
import styles from "./reading.module.css";

export function Act({
  number,
  children,
}: {
  number: number;
  children?: ReactNode;
}) {
  const act = lostActs[number - 1];
  return (
    <section aria-labelledby={act.id} className={styles.act}>
      <header className={styles.measure}>
        <p className={styles.actLabel}>
          <span
            aria-hidden="true"
            className={styles.stroke}
            style={{ backgroundColor: act.colour }}
          />
          Act {act.numeral}
        </p>
        <h2 id={act.id} tabIndex={-1} className={styles.actTitle}>
          {act.title}
        </h2>
      </header>
      {children}
    </section>
  );
}

export function Words({
  speaker,
  children,
}: {
  speaker?: string;
  children: ReactNode;
}) {
  return (
    <div className={styles.words}>
      {speaker && <p className={styles.speaker}>{speaker}</p>}
      {children}
    </div>
  );
}

export function Direction({ children }: { children: ReactNode }) {
  return (
    <p className={styles.direction}>
      <i>{children}</i>
    </p>
  );
}

export function Photograph({
  src,
  alt,
  width,
  height,
  caption,
  first = false,
}: {
  src: string;
  alt: string;
  width: number;
  height: number;
  caption?: ReactNode;
  first?: boolean;
}) {
  return (
    <figure className={styles.photograph}>
      <Image
        src={src}
        alt={alt}
        width={width}
        height={height}
        sizes="(max-width: 768px) 100vw, 960px"
        preload={first}
        className={styles.image}
      />
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}

export default function LostReading() {
  return (
    <article className={styles.reading} aria-labelledby="lost-title">
      <header className={styles.titleBlock}>
        <h1 id="lost-title">
          lost.<span>for nikkigirl</span>
        </h1>
      </header>
      <Act number={4} />
      <Act number={5} />
    </article>
  );
}
