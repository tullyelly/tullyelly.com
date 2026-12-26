"use client";

import { readVisit, saveVisit, useVisit } from "@/components/nav/visit";
import { useEffect, useRef, useState, type ReactNode } from "react";

type RedditEmbedProps = {
  permalink: string;
  height?: number;
  subreddit?: string;
  className?: string;
  title?: string;
  children?: ReactNode;
  copyLabel?: string;
};

const origin = "https://embed.reddit.com";

// Reddit's widgets.js creates these same frames, but its document-wide scan
// leaves a new window listener behind for every post on every visit.
const frames = new Map<MessageEventSource, (height: number) => void>();

function onResize(event: MessageEvent<unknown>) {
  if (
    event.origin !== origin ||
    !event.source ||
    typeof event.data !== "string"
  )
    return;
  const resize = frames.get(event.source);
  if (!resize) return;
  let message: unknown;
  try {
    message = JSON.parse(event.data);
  } catch {
    return;
  }
  if (
    !message ||
    typeof message !== "object" ||
    !("type" in message) ||
    message.type !== "resize.embed" ||
    !("data" in message)
  )
    return;
  const value = message.data;
  if (
    typeof value !== "number" &&
    !(typeof value === "string" && /^\d+$/.test(value))
  )
    return;
  const height = Number(value);
  if (height >= 80 && height <= 5000) resize(Math.ceil(height));
}

export default function RedditEmbed(props: RedditEmbedProps) {
  const url = new URL(props.permalink, "https://www.reddit.com");
  return <RedditFrame key={url.pathname} {...props} permalink={url.pathname} />;
}

function RedditFrame({
  permalink,
  height = 739,
  subreddit = "reddit",
  className,
  title = `Reddit · ${subreddit}`,
  children,
  copyLabel = "Saved post",
}: RedditEmbedProps) {
  const frame = useRef<HTMLIFrameElement>(null);
  const copy = useRef<HTMLDetailsElement>(null);
  const [measured, setMeasured] = useState<number>();
  const key = "reddit:" + permalink;
  const choice = useVisit(key);

  useEffect(() => {
    const node = frame.current;
    if (!node) return;
    const src = `${origin}${permalink}?embed=true&showmedia=true&theme=light`;
    if (node.src !== src) node.src = src;
    const source = node.contentWindow;
    if (!source) return;

    frames.set(source, (next) => {
      // A blocked frame can fire load. Only the widget's own resize confirms
      // readiness. Never collapse a focused or directly linked local passage.
      if (
        !readVisit(key) &&
        (copy.current?.contains(document.activeElement) ||
          copy.current?.querySelector(":target"))
      )
        saveVisit(key, "open");
      setMeasured(next);
    });
    if (frames.size === 1) window.addEventListener("message", onResize);
    return () => {
      frames.delete(source);
      if (!frames.size) window.removeEventListener("message", onResize);
    };
  }, [permalink, key]);

  return (
    <div className={className} data-testid="reddit-embed">
      <div style={measured ? undefined : { height: 0, overflow: "hidden" }}>
        <iframe
          ref={frame}
          title={title}
          sandbox="allow-scripts allow-same-origin allow-popups"
          allow="autoplay 'none'"
          referrerPolicy="no-referrer"
          allowFullScreen
          width="640"
          height={measured ?? height}
          aria-hidden={!measured}
          tabIndex={measured ? 0 : -1}
          style={{
            display: "block",
            maxWidth: "100%",
            marginInline: "auto",
            border: 0,
            visibility: measured ? "visible" : "hidden",
          }}
        />
      </div>
      {children ? (
        <details
          ref={copy}
          open={!measured || choice === "open"}
          onToggle={(e) => {
            if (measured && e.currentTarget.open !== (choice === "open"))
              saveVisit(key, e.currentTarget.open ? "open" : "closed");
          }}
        >
          <summary hidden={!measured}>{copyLabel}</summary>
          {children}
        </details>
      ) : !measured ? (
        <a className="link-blue" href={`https://www.reddit.com${permalink}`}>
          {title}
        </a>
      ) : null}
    </div>
  );
}
