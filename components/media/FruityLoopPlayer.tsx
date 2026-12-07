"use client";
/* eslint-disable @next/next/no-img-element */
import { useState } from "react";
import { useHasReducedMotion } from "@/hooks/use-has-reduced-motion";

type Props = { src: string; alt: string; width?: number; height?: number };
export default function FruityLoopPlayer({ src, alt, width, height }: Props) {
  // Start idle during SSR/hydration so reduced-motion readers never preload the animation.
  const reduced = useHasReducedMotion(true);
  const [playing, setPlaying] = useState(false);
  return (
    <div className="mx-auto w-full md:max-w-[520px]">
      {reduced && !playing ? (
        <button
          type="button"
          onClick={() => setPlaying(true)}
          aria-label={`Play animation: ${alt}`}
          className="btn flex w-full items-center justify-center rounded-3xl border border-white/10"
          style={{ aspectRatio: `${width || 1} / ${height || 1}` }}
        >
          Play animation
        </button>
      ) : (
        <img
          src={src}
          alt={alt}
          width={width}
          height={height}
          sizes="(max-width: 768px) 100vw, 520px"
          loading="lazy"
          decoding="async"
          className="w-full rounded-3xl border border-white/10 shadow-lg shadow-black/40"
        />
      )}
    </div>
  );
}
