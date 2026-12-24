import { fmtDate, fmtTime } from "@/lib/datetime";
import styles from "./reading.module.css";

// A frozen public snapshot. Keep display scores distinct from comment entries.
export const observed = "2026-12-24";
type Post = {
  title: string;
  datetime: string;
  sub: string;
  href: string;
  score: number;
  comments: number;
  body: string[];
  replies: { href: string; role: "author" | "reader"; text: string }[];
};

export const posts = {
  painter: {
    title: "I'm a terrible painter",
    datetime: "2024-12-13T15:34:37-06:00",
    href: "https://www.reddit.com/r/painting/comments/1hdmy3g/im_a_terrible_painter/",
    sub: "r/painting",
    score: 4,
    comments: 32,
    body: [
      "I've never been gifted as an artist. Something about going from idea to execution has always eluded me. Colored pencils, paint, crayons or anything of the sort......... nothing feels right when I'm in the moment.",
      "Anywho, I've got some extra time on my hands so I decided I'm going to create 4 paintings, one for each of my kids as Xmas presents. One problem, I've never really even tried to paint or create to this level and I really suck at it.",
      "I'm probably a quarter of the way through it and I hate them.",
      "On the flip side, other than the melt down I just had emotionally, I've generally enjoyed myself, and the quality isn't really the point. I can handle the end product being bad even.",
      "Instead, I'm here wondering how each of you would work yourself out of a mess like this?",
    ],
    replies: [
      {
        href: "https://www.reddit.com/r/painting/comments/1hdmy3g/comment/m1xm02m/",
        role: "reader",
        text: "Well, it's ok to be a terrible painter",
      },
      {
        href: "https://www.reddit.com/r/painting/comments/1hdmy3g/comment/m1xzr45/",
        role: "author",
        text: "This might be the ultimate right answer. Here's my crap, hang it up kids!!!",
      },
    ],
  },
  xmas: {
    title: "Xmas 2024",
    datetime: "2024-12-24T03:17:17-06:00",
    href: "https://www.reddit.com/r/painting/comments/1hl9xo0/xmas_2024/",
    sub: "r/painting",
    score: 9,
    comments: 3,
    body: [
      "A little bit ago I was on this subreddit whinging about what a terrible painter I am. Well, here's the end result.",
      "I made this collection for my kiddos for Xmas. Each painting has a bit of backstory and 3 have scraps of old clothing to give them a bit of added lore.",
      "To avoid getting too emotional and having to explain each painting to a crowded house (we'll have 15 ish people over for the holidays), I wrote an accompanied dramedy to be performed mostly by my daughter, who is an art student. It's one of the most ridiculous things I've ever done for the crew.",
      "Anywho, happy holidays and thank you to those who commented when I asked for a bit of help.",
    ],
    replies: [],
  },
  tyler: {
    title: "Chromakopia",
    datetime: "2024-12-24T03:38:24-06:00",
    href: "https://www.reddit.com/r/tylerthecreator/comments/1hla7n7/chromakopia/",
    sub: "r/tylerthecreator",
    score: 4,
    comments: 2,
    body: [
      "As part of a silly Xmas project for the kids, I painted this for my youngest son. It's inspired by the shipping container that Chromakopia merch arrives in.",
      "I'm also using this to let him know that yes, I am taking him to the tour when it comes through Milwaukee. I'm pretty good at playing dumb, but I'm excited to finally let him know that I listened to his plea.",
      "Anywho, if you are feeling any holiday spirit, please drop a comment to say hi to Noah. This post is all part of the overall show.",
    ],
    replies: [],
  },
  wu: {
    title: "Wu-Tang Forever",
    datetime: "2024-12-24T04:10:10-06:00",
    href: "https://www.reddit.com/r/wutang/comments/1hlan4n/wutang_forever/",
    sub: "r/wutang",
    score: 46,
    comments: 2,
    body: [
      "Created this for my youngest daughter as part of a larger holiday project. Drop Emma a comment if you are feeling a bit of Wu-Tang holiday cheer. All part of the fun.",
    ],
    replies: [
      {
        href: "https://www.reddit.com/r/wutang/comments/1hlan4n/comment/m3koygy/",
        role: "author",
        text: "Boy these Bots are hard to get past. Not selling anything, promise! 🤣🤣",
      },
    ],
  },
  bieber: {
    title: "Belieber",
    datetime: "2024-12-24T04:18:59-06:00",
    href: "https://www.reddit.com/r/JUSTINBIEBER/comments/1hlareb/belieber/",
    sub: "r/JUSTINBIEBER",
    score: 20,
    comments: 1,
    body: [
      "This painting was created as part of a project for my kids this holiday season. My daughter used to torture me with Justin Bieber CDs back in the day and I found some old clothes of hers I turned into art.",
      "Drop Ellyot some holiday cheer, it's all part of the fun!",
    ],
    replies: [],
  },
  rtj: {
    title: "Live From the Garden",
    datetime: "2024-12-24T04:27:14-06:00",
    href: "https://www.reddit.com/r/runthejewels/comments/1hlavdr/live_from_the_garden/",
    sub: "r/runthejewels",
    score: 43,
    comments: 2,
    body: [
      "Look what I created for my daughter as part of a holiday art project! I used bits of some old clothes to celebrate all of the RTJ concerts we've attended over the years (still sad that Rage tour was cancelled).",
      "Please take a moment to drop some love for Bonnibel if you are feeling that Xmas Miracle spirit. All part of the fun.",
    ],
    replies: [
      {
        href: "https://www.reddit.com/r/runthejewels/comments/1hlavdr/comment/m3kviri/",
        role: "reader",
        text: "Run on and roll out! 👉 🤛",
      },
    ],
  },
} satisfies Record<string, Post>;

export function RedditPost({ name }: { name: keyof typeof posts }) {
  const post: Post = posts[name];
  const titleId = `reddit-${name}-title`;
  const Heading = name === "painter" ? "h2" : "h3";
  return (
    <article
      id={`reddit-${name}`}
      aria-labelledby={titleId}
      className={styles.post}
    >
      <p className={styles.dateline}>Reddit · {post.sub}</p>
      <Heading id={titleId}>
        <a href={post.href}>
          {post.title}
          <span aria-hidden="true"> ↗</span>
        </a>
      </Heading>
      <p className={styles.byline}>
        unclejimmy · original post
        <br />
        <time dateTime={post.datetime}>
          {fmtDate(post.datetime)} ·{" "}
          {fmtTime(post.datetime, "America/Chicago", "long")}
        </time>
      </p>
      <div>
        {post.body.map((line, index) => (
          <p key={line}>
            {name === "xmas" && index === 0 ? (
              <>
                {line.slice(0, line.indexOf("terrible painter"))}
                <a href="#reddit-painter">terrible painter</a>
                {line.slice(
                  line.indexOf("terrible painter") + "terrible painter".length,
                )}
              </>
            ) : (
              line
            )}
          </p>
        ))}
      </div>
      {post.replies.map((reply) => (
        <blockquote key={reply.href} cite={reply.href}>
          <a href={reply.href} className={styles.byline}>
            {reply.role === "reader" ? "a reader" : "unclejimmy · author"}
          </a>
          <p>{reply.text}</p>
        </blockquote>
      ))}
      <footer className={styles.byline}>
        <span>score +{post.score}</span>{" "}
        <span>
          {post.comments} {post.comments === 1 ? "comment" : "comments"}
        </span>
        <span>
          as of <time dateTime={observed}>{fmtDate(observed)}</time>
        </span>
      </footer>
    </article>
  );
}
