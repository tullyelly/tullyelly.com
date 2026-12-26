import RedditEmbed from "@/components/unclejimmy/RedditEmbed";
import { fmtDate } from "@/lib/datetime";
import { observed, posts, RedditPost } from "./RedditPost";
import styles from "./reddit-thread.module.css";

const names = Object.keys(posts) as (keyof typeof posts)[];

export default function RedditThread() {
  return (
    <ol className={styles.thread}>
      {names.map((name, index) => {
        const post = posts[name];
        // The source stamps include the offset and Chicago calendar date.
        const day = post.datetime.slice(0, 10);
        return (
          <li key={name}>
            {(!index || !posts[names[index - 1]].datetime.startsWith(day)) && (
              <p className={styles.date}>
                <time dateTime={day}>
                  {fmtDate(day, "America/Chicago", "long")}
                </time>
                <span>Chicago</span>
              </p>
            )}
            <div className={styles.entry}>
              <time dateTime={post.datetime} className={styles.clock}>
                {post.datetime.slice(11, 16)}
                <small>{post.datetime.slice(16, 19)}</small>
              </time>
              <RedditEmbed
                className={styles.post}
                permalink={post.href}
                title={`${post.title} · ${post.sub}`}
                copyLabel={`saved post · ${fmtDate(observed)}`}
              >
                <RedditPost name={name} />
              </RedditEmbed>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
