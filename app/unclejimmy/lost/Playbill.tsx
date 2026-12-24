import { FlowersInline } from "@/components/flowers/FlowersInline";
import Link from "next/link";
import { lostActs } from "./acts";
import { Photograph, palette } from "./Photograph";
import { homeward, concertDate } from "./paintings";
import { fmtDate, parseDateish } from "@/lib/datetime";
import { observed, posts } from "./RedditPost";
import styles from "./reading.module.css";

const rows = Object.entries(posts);
// These are the original offset-stamped Chicago dates, including the prologue.
const eve = rows.filter(([, post]) => post.datetime.startsWith("2024-12-24T"));
const communities = new Set(rows.map(([, post]) => post.sub)).size;
const duration =
  (parseDateish(eve[eve.length - 1][1].datetime)!.getTime() -
    parseDateish(eve[0][1].datetime)!.getTime()) /
  1000;

function Totals({ label, entries }: { label: string; entries: typeof rows }) {
  const score = entries.reduce((sum, [, post]) => sum + post.score, 0);
  const comments = entries.reduce((sum, [, post]) => sum + post.comments, 0);
  return (
    <tr>
      <th scope="row">
        {label} · {entries.length} posts
      </th>
      <td>+{score}</td>
      <td>{comments}</td>
    </tr>
  );
}
function DataDump() {
  return (
    <section className={styles.dump} aria-labelledby="data-dump">
      <h3 id="data-dump"># data dump</h3>
      <p>
        Christmas Eve. {eve.length} posts in {Math.floor(duration / 60)} minutes
        and {duration % 60} seconds. At 04:34 I went back to the painting thread
        and linked the other four.
      </p>
      <table>
        <caption>
          Reddit · {communities} communities
          <br />
          Observed{" "}
          <time dateTime={observed}>
            {fmtDate(observed, "America/Chicago", "long")}
          </time>
        </caption>
        <thead>
          <tr>
            <th scope="col">Post · Chicago</th>
            <th scope="col">Score</th>
            <th scope="col">Comments</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, post]) => (
            <tr key={name}>
              <th scope="row">
                <a href={`#reddit-${name}`}>{post.title}</a>
                <time dateTime={post.datetime}>
                  {fmtDate(post.datetime)} · {post.datetime.slice(11, 19)}
                </time>
              </th>
              <td>+{post.score}</td>
              <td>{post.comments}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <Totals label="Christmas Eve" entries={eve} />
          <Totals label="All" entries={rows} />
        </tfoot>
      </table>
      <p className={styles.note}>
        Scores add up the points displayed on each post. Of the ten comments on
        the Christmas Eve posts, five were mine, one was a bot’s and four came
        from other people.
      </p>
    </section>
  );
}

const daysToShow =
  (parseDateish(concertDate)!.getTime() -
    parseDateish(posts.tyler.datetime.slice(0, 10))!.getTime()) /
  86400000;

function Homeward() {
  return (
    <>
      <section aria-labelledby="homeward">
        <h3 id="homeward">the long way home.</h3>
        <p>In the order I wrote about them. These are the Chronicle dates.</p>
        <ol className={styles.homeward}>
          {Object.values(homeward).map(({ number, slug, fam, date }) => {
            const act = lostActs[number - 1];
            return (
              <li key={fam}>
                <time dateTime={date}>{fmtDate(date)}</time>
                <span>
                  <a href={`#${act.id}`}>{act.title}</a> ·{" "}
                  <a href={`/unclejimmy/fam/${fam}`}>
                    {fam.replaceAll("-", " ")}
                  </a>
                </span>
                <a href={`/shaolin/${slug}`}>{slug.replaceAll("-", " ")}</a>
              </li>
            );
          })}
        </ol>
        <p className={styles.note}>
          bonnibel came over December 26. Noah was already at his mom’s when I
          got his code on.
        </p>
        <h3>{daysToShow} days later.</h3>
        <p>
          From <a href="#reddit-tyler">the promise</a> to Milwaukee.{" "}
          <Link prefetch={false} href="/shaolin/bonnibel">
            bonnibel
          </Link>
          , jeff meff and tyler the creator gave me one of my fondest memories
          of 2025. Then{" "}
          <Link prefetch={false} href="/shaolin/jeff-meff">
            the birthday record
          </Link>
          .
        </p>
      </section>
      <section className={styles.artifact} aria-labelledby="paint">
        <Photograph
          src={palette}
          width={1920}
          height={2550}
          alt="Paint left over from lost on a sheet draped over a black stool."
          kind="portrait"
          caption="N + J · March 9, 2026"
        />
        <div>
          <h3 id="paint">one of these days.</h3>
          <p>
            “One of these days I’ll get around to documenting my one and only
            series of paintings, simply titled <i>lost</i>.”
          </p>
          <p>
            <Link prefetch={false} href="/shaolin/mamas-big-ones">
              mama’s big ones
            </Link>{" "}
            · December 2, 2025
          </p>
          <p>
            X-MAN was the first one I painted. It’s the last one I have to give
            away. The leftover paint showed up again on nikkigirl’s birthday in{" "}
            <Link prefetch={false} href="/shaolin/rip-biggie-smalls">
              rip biggie smalls
            </Link>
            .
          </p>
          <p>
            <Link prefetch={false} href="/shaolin/this-is-gay">
              random structure
            </Link>
          </p>
        </div>
      </section>
    </>
  );
}

export function Playbill() {
  return (
    <footer className={styles.playbill} aria-labelledby="playbill">
      <h2 id="playbill">playbill.</h2>
      <p className={styles.byline}>Christmas 2024 · seven acts</p>
      <dl className={styles.cast}>
        <dt>
          <Link prefetch={false} href="/unclejimmy/fam/nikkigirl">
            nikkigirl
          </Link>
        </dt>
        <dd>Opened the house. Held Groot.</dd>
        <dt>unclejimmy</dt>
        <dd>
          Dad. Paint, script, the occasional speaking part and a whole lot of
          fetching paintings.
        </dd>
        <dt>Emma</dt>
        <dd>The art student. X-MAN, Noahkopia, Lululemon and Transformer.</dd>
        <dt>Noah</dt>
        <dd>Dad’s teammate on the canvas swap.</dd>
        <dt>bonnibel</dt>
        <dd>A brief cameo. Last, but first.</dd>
        <dt>lulu</dt>
        <dd>No speaking role expected. See Act I.</dd>
      </dl>
      <p className={styles.note}>
        The seven scripts are from Christmas 2024. I put the intermission and
        closing together for this reading. The photos are of the paintings and
        what came after. The Chronicles are excerpts and recollections.
      </p>
      <DataDump />
      <blockquote className={styles.echo}>
        <a
          className={styles.byline}
          href="https://www.reddit.com/r/painting/comments/1hl9xo0/comment/m3lcmlv/"
        >
          a reader · r/painting · December 24, 2024 · 07:51 CST
        </a>
        <p>“These are all time gifts!”</p>
      </blockquote>
      <Homeward />
      <h3>the art student.</h3>
      <p>She has a PORTFOLIO, son.</p>
      <p>
        “I learn I am creative from her creativity.”{" "}
        <Link prefetch={false} href="/shaolin/strange-fruit">
          strange fruit
        </Link>
      </p>
      <p>
        More Björk in{" "}
        <Link prefetch={false} href="/shaolin/lulu-found-it">
          lulu found it
        </Link>{" "}
        and{" "}
        <Link prefetch={false} href="/shaolin/hunter">
          hunter
        </Link>
        .
      </p>
      <p>
        <FlowersInline>nikkigirl and lulu</FlowersInline>
      </p>
    </footer>
  );
}
