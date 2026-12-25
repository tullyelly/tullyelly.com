import Link from "next/link";
import type { ReactNode } from "react";
import PersonTag from "@/components/mdx/PersonTag";
import { fmtDate } from "@/lib/datetime";
import {
  buildRainbowColourList,
  RAINBOW_COLOURS,
} from "@/lib/release-section-colours";
import { lostActs } from "./acts";
import {
  chronicleSlugs,
  type ChronicleExcerpt,
  type ExcerptPhoto,
} from "./chronicle-excerpts";
import { concertDate, homeward } from "./paintings";
import { Photograph } from "./Photograph";
import { nPlusJ, photos } from "./photos";
import styles from "./chronicles.module.css";

const colours = buildRainbowColourList(chronicleSlugs.length);

// Only the four inline forms used in these paragraphs. No MDX execution,
// release lookups, or embeds from the surrounding article.
const inline =
  /<PersonTag (?:displayName="([^"]+)" )?tag="([^"]+)" \/>|<i>([^<]+)<\/i>|<b>([^<]+)<\/b>|\[([^\]]+)\]\(((?:\/|https:\/\/)[^)]+)\)/g;

function Paragraph({ text }: { text: string }) {
  const parts: ReactNode[] = [];
  let start = 0;
  for (const match of text.matchAll(inline)) {
    const [token, displayName, tag, italic, bold, label, href] = match;
    const offset = match.index;
    parts.push(text.slice(start, offset));
    if (tag)
      parts.push(
        <PersonTag key={offset} tag={tag} displayName={displayName} />,
      );
    else if (italic) parts.push(<i key={offset}>{italic}</i>);
    else if (bold) parts.push(<b key={offset}>{bold}</b>);
    else
      parts.push(
        <Link key={offset} href={href} prefetch={false}>
          {label}
        </Link>,
      );
    start = offset + token.length;
  }
  return (
    <p>
      {parts}
      {text.slice(start)}
    </p>
  );
}

function EntryPhoto({ photo, slug }: { photo: ExcerptPhoto; slug: string }) {
  if (photo === "milwaukee") {
    return (
      <Photograph
        {...photos.milwaukee}
        kind="concert"
        caption={
          <>
            <strong>Milwaukee</strong>
            <time dateTime={concertDate}>
              {fmtDate(concertDate, "America/Chicago", "long")}
            </time>
          </>
        }
      />
    );
  }
  const image = photo === "nPlusJ" ? nPlusJ : photos[photo];
  const painting = Object.values(homeward).find((entry) => entry.slug === slug);
  return (
    <Photograph
      {...image}
      kind={image.height > image.width ? "portrait" : "canvas"}
      caption={painting && lostActs[painting.number - 1].title}
    />
  );
}

export default function Chronicles({
  entries,
}: {
  entries: ChronicleExcerpt[];
}) {
  return (
    <div className={styles.chronicles}>
      {entries.map(({ slug, title, date, url, blocks }, index) => (
        <article
          className={styles.entry}
          key={slug}
          aria-labelledby={`chronicle-${slug}`}
        >
          <header
            className={styles.dateline}
            style={{ borderColor: colours[index] }}
          >
            <time dateTime={date}>
              {fmtDate(date, "America/Chicago", "long")}
            </time>
            <span>excerpt</span>
          </header>
          <div className={styles.passage}>
            <h2 id={`chronicle-${slug}`}>
              <span aria-hidden="true" style={{ color: colours[index] }}>
                #
              </span>{" "}
              <Link href={url} prefetch={false}>
                {title}
              </Link>
            </h2>
            {slug === "hunter" && (
              <p className={styles.track}>Björk · Homogenic · Hunter</p>
            )}
            {blocks.map((block) => {
              if (typeof block === "string") {
                return <Paragraph text={block} key={block} />;
              }
              if ("rainbow" in block) {
                return (
                  <div
                    key="rainbow"
                    className={styles.rainbow}
                    role="img"
                    aria-label="Rainbow key"
                  >
                    {RAINBOW_COLOURS.map((colour) => (
                      <span key={colour} style={{ backgroundColor: colour }} />
                    ))}
                  </div>
                );
              }
              return (
                <EntryPhoto key={block.photo} photo={block.photo} slug={slug} />
              );
            })}
          </div>
        </article>
      ))}
    </div>
  );
}
