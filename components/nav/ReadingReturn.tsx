"use client";

import { useEffect } from "react";
import { readVisit, saveVisit } from "./visit";

// A comparison hint, never the URL, query, page text or a form value.
function identity(link: HTMLAnchorElement) {
  const row = link.closest<HTMLElement>("[data-result-key]")?.dataset.resultKey;
  const section = link.closest("[id^=release-section-], [id^=chronicle-]")?.id;
  const path = [row, section, link.pathname, link.hash].join("|");
  let code = 0;
  for (const c of path) code = (Math.imul(code, 31) + c.charCodeAt(0)) | 0;
  return code;
}
function links() {
  return Array.from(
    document.querySelectorAll<HTMLAnchorElement>("main a[href]"),
  );
}
function visible(el: HTMLElement) {
  const box = el.getBoundingClientRect();
  return (
    box.width > 0 &&
    box.height > 0 &&
    box.bottom >
      (document.getElementById("site-header")?.getBoundingClientRect().bottom ??
        0) &&
    box.top < innerHeight &&
    box.left < innerWidth &&
    box.right > 0
  );
}
export function listenForReadingReturn() {
  let cancel = () => {};
  let enterTarget: EventTarget | null = null;
  function onKey(event: KeyboardEvent) {
    enterTarget = event.key === "Enter" ? event.target : null;
  }
  function clearKey() {
    enterTarget = null;
  }
  function remember(event: MouseEvent) {
    cancel();
    if (
      event.button ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      !(event.target instanceof Element)
    )
      return;
    const link = event.target.closest<HTMLAnchorElement>("main a[href]");
    if (
      !link ||
      link.origin !== location.origin ||
      link.hasAttribute("download") ||
      (link.target && link.target !== "_self") ||
      link.closest('[role="dialog"]')
    )
      return;
    if (link.pathname === location.pathname && link.search === location.search)
      return;
    const code = identity(link);
    const all = links();
    const matches = all.filter((a) => identity(a) === code);
    const next = all[all.indexOf(link) + 1];
    saveVisit(
      "origin",
      [
        code,
        matches.indexOf(link),
        matches.length,
        Number(event.detail === 0 || enterTarget === event.target),
        next ? identity(next) : "",
        link.getBoundingClientRect().top,
        innerWidth,
        innerHeight,
      ].join(":"),
    );
  }
  function resume() {
    cancel();
    const marker = readVisit("origin");
    if (!marker) return;
    const [code, index, count, keyboard, neighbor, y, width, height] = marker
      .split(":")
      .map(Number);
    const controller = new AbortController();
    const signal = controller.signal;
    let frame = 0;
    let previousTop: number | undefined;
    let samples = 0;
    let resumed = false;
    let cue: Animation | undefined;
    const observer = new MutationObserver(schedule);
    const timeout = window.setTimeout(() => {
      if (
        !resumed &&
        keyboard &&
        neighbor &&
        document.activeElement === document.body &&
        marker === readVisit("origin") &&
        !document.querySelector(
          'dialog[open],[role="dialog"][data-state="open"]',
        )
      ) {
        const candidates = links().filter(
          (a) => identity(a) === neighbor && visible(a),
        );
        if (
          candidates.length === 1 &&
          !links().some((a) => identity(a) === code && visible(a))
        )
          candidates[0].focus({ preventScroll: true });
      }
      cancel();
    }, 2000);
    cancel = () => {
      controller.abort();
      observer.disconnect();
      clearTimeout(timeout);
      cancelAnimationFrame(frame);
      cue?.cancel();
    };
    function schedule() {
      if (frame || signal.aborted || resumed) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (
          signal.aborted ||
          marker !== readVisit("origin") ||
          document.querySelector(
            '[role="dialog"][data-state="open"],dialog[open]',
          )
        )
          return cancel();
        const all = links();
        const matches = all.filter((a) => identity(a) === code);
        let target: HTMLAnchorElement | undefined =
          matches.length === count ? matches[index] : undefined;
        const shown = matches.filter(visible);
        if (
          target &&
          !visible(target) &&
          shown.length === 1 &&
          target.closest("[data-result-key]")
        )
          target = shown[0];
        if (!target || !target.getBoundingClientRect().width) return;
        const active = document.activeElement;
        if (
          active &&
          active !== document.body &&
          active !== target &&
          active.tagName !== "MAIN"
        )
          return cancel();
        // Firefox can clamp to the outgoing page height. Wait for native
        // traversal to settle, then align a confirmed occurrence at most once.
        const top = target.getBoundingClientRect().top;
        if (
          Number.isFinite(y) &&
          y >= 0 &&
          y < height &&
          Math.abs(top - y) > 2
        ) {
          if (samples++ < 4 && previousTop !== top) {
            previousTop = top;
            schedule();
            return;
          }
          const unchanged = innerWidth === width && innerHeight === height;
          if (unchanged || !visible(target)) {
            const desired = unchanged ? y : Math.min(y, innerHeight / 2);
            const max = Math.max(
              0,
              document.documentElement.scrollHeight - innerHeight,
            );
            const offset = Math.max(0, Math.min(max, scrollY + top - desired));
            if (Math.abs(offset - scrollY) > 2)
              window.scrollTo({ top: offset, behavior: "instant" });
          }
        }
        if (!visible(target)) return cancel();
        if (keyboard && active !== target)
          target.focus({ preventScroll: true });
        resumed = true;
        // A streamed link can still be awaiting hydration. Paint the static
        // cue without changing any React-owned attributes, including style.
        const shadow =
          "0 0 0 0.18rem color-mix(in srgb, var(--green) 35%, transparent)";
        cue = target.animate?.(
          { boxShadow: [shadow, shadow] },
          { duration: 2000, id: "reading-return" },
        );
        observer.disconnect();
      });
    }
    for (const type of [
      "wheel",
      "touchstart",
      "pointerdown",
      "keydown",
      "pagehide",
    ])
      window.addEventListener(type, () => cancel(), {
        capture: true,
        passive: true,
        signal,
      });
    window.addEventListener("scroll", schedule, { passive: true, signal });
    observer.observe(document.body, { childList: true, subtree: true });
    schedule();
  }
  function show(event: PageTransitionEvent) {
    if (event.persisted) resume();
  }
  window.addEventListener("keydown", onKey, true);
  window.addEventListener("keyup", clearKey, true);
  window.addEventListener("pointerdown", clearKey, true);
  window.addEventListener("click", remember, true);
  window.addEventListener("popstate", resume);
  window.addEventListener("pageshow", show);
  if (
    (
      performance.getEntriesByType?.("navigation")[0] as
        PerformanceNavigationTiming | undefined
    )?.type === "back_forward"
  )
    resume();
  return () => {
    cancel();
    window.removeEventListener("keydown", onKey, true);
    window.removeEventListener("keyup", clearKey, true);
    window.removeEventListener("pointerdown", clearKey, true);
    window.removeEventListener("click", remember, true);
    window.removeEventListener("popstate", resume);
    window.removeEventListener("pageshow", show);
  };
}
export default function ReadingReturn() {
  useEffect(listenForReadingReturn, []);
  return null;
}
