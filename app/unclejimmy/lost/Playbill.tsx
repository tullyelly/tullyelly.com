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
export function DataDump() {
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
