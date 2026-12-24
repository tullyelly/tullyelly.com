import { hydrateRoot } from "react-dom/client";
import { renderToStaticMarkup, renderToString } from "react-dom/server";
import AppShell from "@/components/app-shell/AppShell";
import { threads } from "@/app/unclejimmy/lost/Threads";
import type { ChronicleExcerpt } from "@/app/unclejimmy/lost/chronicle-excerpts";
import LostReading from "@/app/unclejimmy/lost/Reading";
import FamLink from "@/app/unclejimmy/lost/FamLink";
import { homeward } from "@/app/unclejimmy/lost/paintings";
import "@/app/globals.css";

export const profiles = Object.fromEntries(
  [...Object.values(homeward).map((p) => p.fam), "nikkigirl"].map((slug) => [
    slug,
    renderToStaticMarkup(<FamLink slug={slug} />),
  ]),
);

async function renderThread(thread: string, entries: ChronicleExcerpt[]) {
  return AppShell({
    pathname: "/unclejimmy/lost",
    siteTitle: "tullyelly",
    currentPersona: null,
    menuItems: [],
    menu: { persona: "unclejimmy", sections: [] },
    menuChildren: {
      tullyelly: [],
      shaolin: [],
      cardattack: [],
      unclejimmy: [],
      mark2: [],
      theabbott: [],
    },
    children: <div id="lost-client">__READING__</div>,
  }).then((view) =>
    renderToStaticMarkup(view).replace("__READING__", () =>
      renderToString(<LostReading thread={thread} entries={entries} />),
    ),
  );
}
export function hydrate(thread: string) {
  hydrateRoot(
    document.getElementById("lost-client")!,
    <LostReading thread={thread} />,
  );
}

export const renderReadings = (entries: ChronicleExcerpt[]) =>
  Promise.all(
    threads.map(async ({ value }) => [
      value,
      await renderThread(value, entries),
    ]),
  ).then(Object.fromEntries);
