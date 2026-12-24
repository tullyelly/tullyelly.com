import { renderToStaticMarkup } from "react-dom/server";
import AppShell from "@/components/app-shell/AppShell";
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

export const markup = AppShell({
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
  children: <LostReading />,
}).then((view) => renderToStaticMarkup(view));
