import "server-only";
import { isNextBuild } from "../env";
import { z } from "zod";
import { getReleaseSectionHref } from "../release-section-anchor";
import { collection } from "./capture";

const text = z.string().trim().min(1);
const date = z.iso.date();
const story = z.object({
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  title: text,
  published: z.boolean(),
  verified: z.boolean(),
  ordinal: z.int().positive().nullable(),
  on: date,
});
const entry = z.object({
  id: text,
  public: z.boolean(),
  kind: z.enum(["visit", "action", "measure"]),
  on: date,
  title: text,
  stories: z.array(story),
});
const opinion = z.object({
  id: text,
  revision: z.int().positive(),
  public: z.boolean(),
  withdrawn: z.boolean(),
  reviewerId: text,
  reviewer: text,
  guest: z.boolean(),
  consent: z.boolean(),
  on: date.nullable(),
  enteredAt: z.iso.datetime(),
  score: z
    .string()
    .regex(/^(?:[1-9](?:\.\d+)?|10(?:\.0+)?)$/)
    .optional(),
  verdict: z.enum(["negative", "neutral", "positive"]).optional(),
  answers: z.array(
    z.object({
      criterion: text,
      value: z.enum(["positive", "neutral", "negative", "unknown"]),
    }),
  ),
});
const subject = z.object({
  id: text,
  collection,
  public: z.boolean(),
  name: text,
  location: z.string().optional(),
  href: z.string().regex(/^\/[a-z0-9-]+(?:\/[a-zA-Z0-9_-]+)*$/),
  entries: z.array(entry),
  opinions: z.array(opinion),
  criteria: z.array(text),
  stories: z.array(story),
});
export type ReaderSource = z.input<typeof subject>;
function distinct<T extends { id: string }>(rows: T[]) {
  return [...new Map(rows.map((r) => [r.id, r])).values()];
}
function links(rows: z.infer<typeof story>[]) {
  return distinct(
    rows
      .filter((s) => s.published)
      .map((s) => {
        const path = "/shaolin/" + s.slug;
        const ordinal = s.verified ? s.ordinal : null;
        const href = ordinal ? getReleaseSectionHref(path, ordinal) : path;
        return {
          id: href,
          title: s.title,
          href,
          on: s.on,
          ordinal,
          slug: s.slug,
        };
      }),
  );
}
function project(row: ReaderSource) {
  const entries = distinct(row.entries.filter((e) => e.public))
    .map((e) => ({
      id: e.id,
      on: e.on,
      kind: e.kind,
      title: e.title,
      stories: links(e.stories),
    }))
    .sort((a, b) => b.on.localeCompare(a.on) || a.id.localeCompare(b.id));
  const stories = links([
    ...row.stories,
    ...row.entries.filter((e) => e.public).flatMap((e) => e.stories),
  ]).sort((a, b) => b.on.localeCompare(a.on));
  // Select the revision head before filtering so a withdrawal cannot revive an older score.
  const heads = distinct(
    [...row.opinions].sort((a, b) => a.revision - b.revision),
  )
    .filter((r) => r.public && !r.withdrawn && (!r.guest || r.consent))
    .sort(
      (a, b) =>
        (b.on ?? "").localeCompare(a.on ?? "") ||
        b.enteredAt.localeCompare(a.enteredAt) ||
        b.id.localeCompare(a.id),
    );
  const dated = heads.filter((r) => r.on);
  const reviews = [...new Set(dated.map((h) => h.reviewerId))].map((id) => {
    const history = dated.filter((r) => r.reviewerId === id);
    const current = history[0];
    const criteria = row.criteria.map((criterion) => {
      for (const obs of history) {
        const a = obs.answers.find((item) => item.criterion === criterion);
        if (a) return { criterion, value: a.value, on: obs.on };
      }
      return { criterion, value: null, on: null };
    });
    return {
      id: current.id,
      name: current.reviewer,
      guest: current.guest,
      on: current.on,
      score: current.score,
      verdict: current.verdict,
      criteria,
    };
  });
  return {
    id: row.id,
    collection: row.collection,
    name: row.name,
    location: row.location,
    href: row.href,
    entries,
    stories,
    reviews,
    history: dated.map(
      ({ id, reviewer, guest, on, score, verdict, answers }) => ({
        id,
        reviewer,
        guest,
        on,
        score,
        verdict,
        answers,
      }),
    ),
    historical: heads
      .filter((h) => !h.on && h.score)
      .map((h) => ({ id: h.id, score: h.score })),
    counts: {
      visit: entries.filter((e) => e.kind === "visit").length,
      action: entries.filter((e) => e.kind === "action").length,
      measure: entries.filter((e) => e.kind === "measure").length,
      review: dated.length,
      story: new Set(stories.map((s) => s.slug)).size,
    },
  };
}
export type PublicDetail = ReturnType<typeof project>;
export type DirectoryItem = Pick<
  PublicDetail,
  "id" | "collection" | "name" | "location" | "href" | "counts"
> & { latest?: string };
/** One authorized batch per request. The caller supplies its existing server permission check. */
export async function readExperiences(
  authorize: () => Promise<boolean>,
  load: () => Promise<ReaderSource[]>,
) {
  if (isNextBuild() || !(await authorize()))
    throw Error("Experience access denied");
  const items = z
    .array(subject)
    .parse(await load())
    .filter((s) => s.public)
    .map(project);
  return {
    items,
    directory: items.map(
      ({
        id,
        collection,
        name,
        location,
        href,
        counts,
        entries,
      }): DirectoryItem => ({
        id,
        collection,
        name,
        location,
        href,
        counts,
        latest: entries[0]?.on,
      }),
    ),
  };
}
