import { z } from "zod";
import { lostActs } from "../app/unclejimmy/lost/acts";
import {
  passageHref,
  publishedSections,
  validSectionKey,
  type PassageSource,
} from "./chronicle-passages";
import { productionShareUrl } from "./share/production";

const destination = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("section"),
    key: z.string().refine(validSectionKey),
  }),
  z.strictObject({
    kind: z.literal("lost"),
    thread: z.enum(["play", "whole"]),
    act: z.string(),
  }),
  z.strictObject({
    kind: z.literal("trade"),
    id: z.string().regex(/^[1-9][0-9]*$/),
  }),
  z.strictObject({
    kind: z.literal("page"),
    path: z.string().regex(/^\/[a-z0-9-]+(?:\/[a-z0-9-]+)*$/),
  }),
]);
export type StoneDestination = z.infer<typeof destination>;
export type StoneResult =
  | { status: "invalid" | "ambiguous" | "unavailable" }
  | { status: "ready"; href: string; shareUrl: string };

export type DestinationSources = {
  posts: readonly PassageSource[];
  // Owning routes return their canonical path only for a current, public,
  // signed-out GET. No redirects, mutations, drafts or retired records.
  publicPath: (
    path: string,
    kind: StoneDestination["kind"],
  ) => Promise<string | null>;
};

export async function resolveStoneDestination(
  input: unknown,
  sources: DestinationSources,
): Promise<StoneResult> {
  const parsed = destination.safeParse(input);
  if (!parsed.success) return { status: "invalid" };
  const target = parsed.data;
  let path: string;
  let suffix = "";
  switch (target.kind) {
    case "section": {
      let position;
      try {
        position = publishedSections(sources.posts).get(target.key);
      } catch {
        return { status: "ambiguous" };
      }
      if (!position) return { status: "unavailable" };
      path = "/shaolin/" + position.slug;
      suffix = passageHref("", position.ordinal);
      break;
    }
    case "lost": {
      const acts = lostActs.filter((a) => a.id === target.act);
      if (acts.length !== 1)
        return { status: acts.length ? "ambiguous" : "invalid" };
      path = "/unclejimmy/lost";
      suffix =
        (target.thread === "play" ? "?thread=play" : "") + "#" + acts[0].id;
      break;
    }
    case "trade":
      path = "/cardattack/tcdb-trades/" + target.id;
      break;
    case "page":
      path = target.path;
      if (/^\/s(?:\/|$)|^\/cardattack\/tcdb-trades\//.test(path))
        return { status: "invalid" };
  }
  const canonical = productionShareUrl(path);
  if (!canonical) return { status: "invalid" };
  try {
    if ((await sources.publicPath(path, target.kind)) !== path)
      return { status: "unavailable" };
  } catch {
    return { status: "unavailable" };
  }
  return { status: "ready", href: path + suffix, shareUrl: canonical + suffix };
}
