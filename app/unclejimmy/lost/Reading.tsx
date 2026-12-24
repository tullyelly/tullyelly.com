import type { ReactNode } from "react";
import Image from "next/image";
import { fmtDate } from "@/lib/datetime";
import { lostActs } from "./acts";
import styles from "./reading.module.css";

export function Act({
  number,
  children,
}: {
  number: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  children?: ReactNode;
}) {
  const act = lostActs[number - 1];
  return (
    <section aria-labelledby={act.id} className={styles.act}>
      <header className={styles.actHead}>
        <p className={styles.actLabel}>
          <span
            aria-hidden="true"
            className={styles.stroke}
            style={{ backgroundColor: act.colour }}
          />
          The play · Act {act.numeral}
        </p>
        <h2 id={act.id} tabIndex={-1} className={styles.actTitle}>
          {act.title}
        </h2>
        <p className={styles.speaker}>{act.speaker} · Christmas 2024</p>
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

export function Memory({
  slug,
  date,
  children,
}: {
  slug: string;
  date: string;
  children: ReactNode;
}) {
  return (
    <div className={styles.chronicle}>
      <p className={styles.dateline}>
        <strong aria-hidden="true">#</strong> Chronicle ·{" "}
        <a href={`/shaolin/${slug}`}>{slug.replaceAll("-", " ")}</a>
        <time dateTime={date}>{fmtDate(date, "America/Chicago", "long")}</time>
      </p>
      {children}
    </div>
  );
}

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

const palette =
  "/images/optimus/rip-biggie-smalls/starter-kit/starter-kit-0.webp";

function Opening() {
  return (
    <header className={styles.titleBlock}>
      <div className={styles.cover}>
        <div className={styles.inscription}>
          <p className={styles.byline}>a dramedy by unclejimmy</p>
          <h1 id="lost-title">
            lost. <span>for nikkigirl</span>
          </h1>
        </div>
        <figure className={styles.detail}>
          <Image
            alt="Dabs of the paint I saved on the palette."
            src={palette}
            width={1920}
            height={2550}
            sizes="(max-width: 768px) 40vw, 400px"
            preload
          />
          <figcaption>leftover paint · 2026</figcaption>
        </figure>
      </div>
    </header>
  );
}

export default function LostReading() {
  return (
    <article className={styles.reading} aria-labelledby="lost-title">
      <Opening />
      <Memory slug="hunter" date="2026-06-26">
        <p>
          I was four months into unemployment. I was going through the kids’ old
          clothes, washing everything so I could give it away.
        </p>
        <p>I couldn’t give away two Justin Bieber shirts.</p>
        <p>
          Anywho, I finished the first painting and had a bit of an emotional
          breakdown.
        </p>
        <p>Okay, a massive emotional breakdown.</p>
        <p>
          And then along came Björk. I don’t think it’s exaggeration to say I
          listened to <i>Hunter</i> three dozen times. I only painted listening
          to <i>Homogenic</i> from that point forward.
        </p>
      </Memory>
      <Act number={4}>
        <Words>
          <p>
            First item up for bid is Noahkopia. JK, there is no bidding. Yet.
          </p>
        </Words>
        <Photograph
          src="/images/optimus/blank-canvas/noahkopia.webp"
          alt="Noahkopia, Dad’s green canvas with black and yellow details inspired by a shipping container."
          width={1920}
          height={1446}
          caption="Noahkopia · jeff meff"
        />
        <Words speaker="The play · Emma">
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
      <section aria-labelledby="intermission" className={styles.intermission}>
        <header className={styles.words}>
          <h2 id="intermission">intermission.</h2>
          <p className={styles.speaker}>unclejimmy · a later telling</p>
        </header>
        <div className={styles.post}>
          <p className={styles.dateline}>Reddit · r/tylerthecreator</p>
          <p className={styles.byline}>
            unclejimmy · December 24, 2024 · 03:38:24 CST
          </p>
          <p>
            yes, I am taking him to the tour when it comes through Milwaukee.
          </p>
        </div>
        <Photograph
          src="/images/optimus/bonnibel/chromakopia.webp"
          alt="Noah, Dad and Bonnibel in matching green Chromakopia hoodies, with the green shipping container onstage behind them at Fiserv Forum."
          width={1920}
          height={1446}
          kind="concert"
          caption={
            <>
              <strong>Milwaukee</strong> ·{" "}
              <time dateTime="2025-02-06">February 6, 2025</time>
            </>
          }
        />
        <div className={styles.memory}>
          <Memory slug="jeff-meff" date="2026-02-16">
            <p>
              We started our travel day with birthday boi in tow, and hit up a
              local breakfast spot, Rosie’s Place.
            </p>
            <p>
              A few hours later, it was time for a potty break, and we stopped
              at a Barnes &amp; Noble. Why? Because nikkigirl didn’t like the
              cut of the local gas station jib, I guess. Turns out, she was way
              right.
            </p>
            <Photograph
              src="/images/optimus/jeff-meff/chromakopia.webp"
              alt="Dad in the foreground and Noah smiling in the back seat, holding his new Chromakopia record."
              width={1920}
              height={2560}
              kind="portrait"
            />
            <p>
              He doesn’t have this one yet and this is a fitting album to
              randomly find, today of all days.
            </p>
          </Memory>
          <Memory slug="blank-canvas" date="2026-02-17">
            <p>
              Anywho, I added Noah’s QR (Lulu’s favorite thing). He’d already
              left for his mom’s. Luckily, there’s less than a zero percent
              chance he shows up here to be spoiled before he returns next week.
            </p>
          </Memory>
        </div>
      </section>
      <Act number={5}>
        <Words>
          <p>
            Speaking of good teammates, Noah come help me show eeeeemma her
            painting. But hold onto this Noahkopia painting real quick first.
          </p>
          <p>
            If you look closely, I think this is the face that dad makes
            whenever Noah loses a phone. We’re working on wallets right now.
            Quick show of hands from everyone older than 5, how many of you
            brought your wallets with you today? Noah? No?
          </p>
          <p className={styles.beat}>LMAO</p>
          <Direction>swap paintings</Direction>
          <p>
            Our next painting is titled, Rent Free. Earlier this year eeeeeemma
            got jiggy wit it in a school performance of the musical Rent and
            needed a shirt to fit the musical’s vibes. What you see here is the
            remains of the shirt she borrowed from me to rock the bells with.
          </p>
        </Words>
        <Photograph
          src="/images/optimus/sturtevant/wu-tang.webp"
          alt="Rent Free, Dad’s red and blue canvas with the yellow Wu-Tang logo and fabric from the shirt Emma borrowed for Rent."
          width={1280}
          height={964}
          caption="Rent Free · eeeeeeeemma"
        />
      </Act>
    </article>
  );
}
