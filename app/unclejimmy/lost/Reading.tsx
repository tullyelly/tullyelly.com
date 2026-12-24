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
      <Act number={4}>
        <Words speaker="Emma · Christmas 2024">
          <p>
            First item up for bid is Noahkopia. JK, there is no bidding. Yet.
          </p>
        </Words>
        <Photograph
          src="/images/optimus/blank-canvas/noahkopia.webp"
          alt="Noahkopia, Dad’s green canvas with black and yellow details inspired by a shipping container."
          width={1920}
          height={1446}
          first
        />
        <Words>
          <p>
            On October 28th of this year (2024), Tyler the Creator released his
            eighth studio album, Chromakopia. Long story short, it fucking slaps
            and we’ve all been blasting it ever since. We might have put it at
            #1 on the charts from our spins alone.
          </p>
          <p>
            Anywho, the vast majority of this idea was hatched whilst uncle
            jimmy was getting Sticky. Ya boi got thumperz. Shout out to The
            Creator - amirite Corbin?
          </p>
          <Direction>look at your pretty boyfriend - point him out</Direction>
          <p>This is Corbin, aka Conrad, aka Colten (?spelling?, lol).</p>
          <p>We are soulmates. Dad thinks it’s gross. Back to the show……</p>
          <Direction>deep breath, refocus</Direction>
          <p>
            The painting itself is directly inspired by the shipping container
            that Tyler is using for promotional materials, merchandising, and to
            perform on top of during the accompanied tour.
          </p>
          <p>
            As you will continue to see, music has always played a key role in
            our family dynamics and Chromakopia will always hold a special place
            in Noahkopia. Spoiler alert.
          </p>
          <p>
            Noahkopia is this creation. Noahkopia is also this fictional place
            that Uncle Jimmy imagines Noah spends most of his days. In this
            world, Noah is carefree, joyous, completely oblivious to his
            surroundings, and all the while, living his best life.
          </p>
          <p className={styles.beat}>What a chill bro.</p>
          <p>
            Noah also rarely has a say in anything. Like, anything. Instead,
            he’s developed an ability to be the best teammate you will ever
            have.
          </p>
          <p>As a reward for that teamwork, let’s pause the show.</p>
          <p>Uncle Jimmy, you are up……</p>
        </Words>
      </Act>
      <div className={styles.memory}>
        <Words speaker="unclejimmy · December 24, 2024">
          <p>
            yes, I am taking him to the tour when it comes through Milwaukee.
          </p>
        </Words>
        <Photograph
          src="/images/optimus/bonnibel/chromakopia.webp"
          alt="Noah, Dad and Bonnibel in matching green Chromakopia hoodies, with the green shipping container onstage behind them at Fiserv Forum."
          width={1920}
          height={1446}
          caption={
            <>
              Milwaukee · <time dateTime="2025-02-06">February 6, 2025</time>
            </>
          }
        />
      </div>
      <Act number={5} />
    </article>
  );
}
