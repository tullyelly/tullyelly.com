"use client";
import { useState, useLayoutEffect, useRef } from "react";
import TagLink from "@/components/tags/TagLink";
import { Badge } from "@/app/ui/Badge";
import { getBadgeClass } from "@/app/ui/badge-maps";
import { getHashtagDisplayName } from "@/lib/tags";
import styles from "./TagPills.module.css";

export default function TagPills({
  tags,
  tagDisplayNames,
  directoryReturn,
  limit = 3,
}: {
  tags: readonly string[];
  limit?: number;
  tagDisplayNames: Record<string, string>;
  directoryReturn?: string;
}) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const drop = useRef<HTMLSpanElement>(null);
  const origin = useRef<DOMRect | null>(null);
  const hiddenTagCount = tags.length - limit;

  useLayoutEffect(() => {
    const from = origin.current;
    origin.current = null;
    const target = button.current;
    const metal = drop.current;
    if (!from || !target || !metal) return;
    return flow(from, target, metal);
  }, [open, tags, limit, tagDisplayNames]);

  const badge = (tag: string) => (
    <TagLink
      key={tag}
      tag={tag}
      directoryReturn={directoryReturn}
      className="inline-flex max-w-full whitespace-normal [overflow-wrap:anywhere]"
      prefetch={false}
    >
      <Badge className={getBadgeClass("planned")}>
        #{tagDisplayNames[tag] ?? getHashtagDisplayName(tag).slice(1)}
      </Badge>
    </TagLink>
  );
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {(open ? tags : tags.slice(0, limit)).map(badge)}
      {hiddenTagCount > 0 && (
        <button
          ref={button}
          type="button"
          className="relative inline-flex cursor-pointer rounded-full before:absolute before:-inset-y-0.5 before:inset-x-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue-contrast)]"
          aria-expanded={open}
          aria-label={
            open ? "Show fewer tags" : "Show " + hiddenTagCount + " more tags"
          }
          onClick={(event) => {
            const target = event.currentTarget;
            const metal = drop.current;
            if (
              metal &&
              typeof metal.animate === "function" &&
              !window.matchMedia("(prefers-reduced-motion: reduce)").matches
            ) {
              origin.current = (
                metal.getAnimations().length ? metal : target
              ).getBoundingClientRect();
            }
            setOpen((value) => !value);
          }}
        >
          <Badge className={styles.chrome}>
            {open ? "Show fewer" : "+" + hiddenTagCount}
          </Badge>
          <span ref={drop} aria-hidden="true" className={styles.drop} />
        </button>
      )}
    </div>
  );
}

// Only the reflection travels. The button and its focus stay in normal tab order.
function flow(from: DOMRect, button: HTMLButtonElement, drop: HTMLSpanElement) {
  const to = button.getBoundingClientRect();
  const dx = to.left - from.left + (to.width - from.width) / 2;
  const dy = to.top - from.top + (to.height - from.height) / 2;
  const angle = Math.atan2(dy, dx);
  const length = Math.min(72, 28 + Math.hypot(dx, dy) * 0.16);
  const frame = (progress: number, width: number, height: number, tilt = 0) => {
    const x = from.left + from.width / 2 + dx * progress;
    const y = from.top + from.height / 2 + dy * progress;
    return {
      transform: `translate(${x}px, ${y}px) translate(-50%, -50%) rotate(${tilt}rad) scale(${width / 20}, ${height / 20})`,
    };
  };
  const duration = 460;
  // Matching cubic segments let the round bead pinch into a tail and pool again.
  const bead =
    'path("M0 10 C0 4 4 0 10 0 C16 0 20 4 20 10 C20 16 16 20 10 20 C4 20 0 16 0 10 Z")';
  const jet =
    'path("M0 10 C0 7 8 12 13 3 C16 -2 20 1 20 10 C20 19 16 22 13 17 C8 8 0 14 0 10 Z")';
  const stream = drop.animate(
    [
      { ...frame(0, from.width, from.height), opacity: 1, clipPath: bead },
      { ...frame(0.04, 22, 23), offset: 0.19, clipPath: bead },
      {
        ...frame(0.46, length, 17, angle),
        offset: 0.48,
        clipPath: jet,
      },
      {
        ...frame(0.94, 24, 22, angle),
        offset: 0.73,
        opacity: 1,
        clipPath: bead,
      },
      { ...frame(1, to.width, to.height), opacity: 0, clipPath: bead },
    ],
    duration,
  );
  const reveal = button.firstElementChild!.animate(
    [
      { opacity: 0, transform: "scale(.3,1.15)" },
      { opacity: 0, transform: "scale(.3,1.15)", offset: 0.7 },
      { opacity: 1, transform: "scale(1.04,.94)", offset: 0.92 },
      { opacity: 1, transform: "none" },
    ],
    duration,
  );
  function stop() {
    stream.cancel();
    reveal.cancel();
    window.removeEventListener("resize", stop);
    window.removeEventListener("scroll", stop, true);
  }
  window.addEventListener("resize", stop);
  window.addEventListener("scroll", stop, true);
  stream.onfinish = stop;
  return stop;
}
