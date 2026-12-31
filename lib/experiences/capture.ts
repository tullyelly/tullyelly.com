import { z } from "zod";

export const collections = [
  "lcs",
  "trade",
  "sets",
  "table-schema",
  "golden-age",
  "usps",
  "save-point",
  "bricks",
  "crates",
] as const;
export const collection = z.enum(collections);
export type Collection = z.infer<typeof collection>;
const name = z.string().trim().min(1).max(160);
const uuid = z.string().uuid();
const assessment = z
  .strictObject({
    reviewer: name,
    score: z.number().min(1).max(10).optional(),
    verdict: z.enum(["negative", "neutral", "positive"]).optional(),
    answers: z
      .record(
        z.string().regex(/^[a-z][a-z0-9-]{0,59}$/),
        z.enum(["negative", "neutral", "positive", "unknown"]),
      )
      .optional(),
  })
  .refine(
    (a) =>
      a.score !== undefined ||
      a.verdict !== undefined ||
      Object.keys(a.answers ?? {}).length > 0,
  );
export const actionSchema = z.strictObject({
  version: z.literal(1),
  actionId: uuid,
  collection,
  intent: z.enum(["log", "append", "correct", "lookup", "preview", "mdx"]),
  subject: name.optional(),
  location: name.optional(),
  on: name.optional(),
  event: uuid.optional(),
  expectedRevision: z.number().int().positive().optional(),
  another: z.boolean().optional(),
  newSubject: z.strictObject({ name, identityEvidence: name }).optional(),
  opinions: z.array(assessment).max(20).default([]),
});
export type Action = z.infer<typeof actionSchema>;
export interface Identity {
  id: string;
  name: string;
  aliases: string[];
}
export interface Subject extends Identity {
  collection: Collection;
  location?: string;
}
export interface CurrentFacts {
  subjects: Subject[];
  people: Identity[];
  events: { id: string; subject: string; on: string; revision: number }[];
  criteria: readonly string[];
}
export type Resolution =
  | { state: "read"; action: Action }
  | { state: "ask"; question: string }
  | {
      state: "ready";
      action: Action;
      on: string;
      subjectId?: string;
      reviewerIds: string[];
    };
export const outcomeSchema = z.strictObject({
  version: z.literal(1),
  actionId: uuid,
  event: uuid,
  on: z.iso.date(),
  revision: z.number().int().positive(),
  changes: z.array(name),
  unresolved: z.array(name),
});
const normalize = (s: string) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
function find<T extends Identity>(list: T[], value: string) {
  const exact = list.filter((x) => x.id === value);
  if (exact.length) return exact;
  const key = normalize(value);
  return list.filter(
    (x) =>
      key && [x.name, ...x.aliases].some((alias) => normalize(alias) === key),
  );
}
export function chicagoDay(value: string, now: Date) {
  if (z.iso.date().safeParse(value).success) return value;
  const day = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Chicago",
  }).format(now);
  const date = new Date(day + "T12:00:00Z");
  const key = normalize(value);
  const weekday = [
    "sunday",
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday",
  ].findIndex((d) => key === "last " + d);
  if (weekday >= 0)
    date.setUTCDate(
      date.getUTCDate() - ((date.getUTCDay() - weekday + 7) % 7 || 7),
    );
  else if (key === "yesterday") date.setUTCDate(date.getUTCDate() - 1);
  else if (key !== "today") return undefined;
  return date.toISOString().slice(0, 10);
}
const ask = (question: string): Resolution => ({ state: "ask", question });
/** The skill extracts the user's intent. A resolution conveys no write authority. */
export function resolveAction(
  input: unknown,
  facts: CurrentFacts,
  now: Date,
): Resolution {
  const action = actionSchema.parse(input);
  if (["lookup", "preview", "mdx"].includes(action.intent))
    return { state: "read", action };
  const updating = action.intent !== "log";
  const prior = facts.events.find((e) => e.id === action.event);
  if (updating && (!prior || prior.revision !== action.expectedRevision))
    return ask("Which saved entry and current revision should I change?");
  if (!updating && (action.event || action.expectedRevision))
    return ask("Do you mean a new entry or a change to the saved entry?");
  const on = action.on ? chicagoDay(action.on, now) : prior?.on;
  if (!on) return ask("What date should I use?");
  if (prior && prior.on !== on && action.intent !== "correct")
    return ask("Is this a new activity or a date correction?");
  const subjects = facts.subjects.filter(
    (s) => s.collection === action.collection,
  );
  const match = action.subject ?? prior?.subject ?? action.newSubject?.name;
  if (!match) return ask("Which subject should I use?");
  const candidates = find(subjects, match).filter(
    (s) =>
      !action.location ||
      normalize(s.location ?? "") === normalize(action.location),
  );
  if (action.newSubject) {
    if (
      updating ||
      candidates.length ||
      normalize(match) !== normalize(action.newSubject.name)
    )
      return ask(
        "Which existing identity or distinct new location do you mean?",
      );
  } else if (
    candidates.length !== 1 ||
    (prior && candidates[0]?.id !== prior.subject)
  )
    return ask("Which location or exact subject ID do you mean?");
  const subjectId = candidates[0]?.id;
  if (
    !updating &&
    facts.events.some((e) => e.subject === subjectId && e.on === on) &&
    (!action.another || action.collection === "bricks")
  )
    return ask(
      "Should I update the existing entry" +
        (action.collection === "bricks" ? "?" : " or record a separate stop?"),
    );
  const reviewerIds: string[] = [];
  for (const opinion of action.opinions) {
    const people = find(facts.people, opinion.reviewer);
    if (people.length !== 1 || reviewerIds.includes(people[0].id))
      return ask("Whose assessment should I keep?");
    if (
      Object.keys(opinion.answers ?? {}).some(
        (k) => !facts.criteria.includes(k),
      )
    )
      return ask("Which supported rating criterion did you mean?");
    reviewerIds.push(people[0].id);
  }
  return { state: "ready", action, subjectId, on, reviewerIds };
}
export function resolveAccount(
  inputs: unknown[],
  facts: CurrentFacts,
  now: Date,
) {
  const ids = new Set<string>();
  return inputs.map((input) => {
    const result = resolveAction(input, facts, now);
    const id = actionSchema.parse(input).actionId;
    if (ids.has(id)) throw new Error("Duplicate action ID");
    ids.add(id);
    return { id, result };
  });
}
