---
name: cipher-says
description: Generate a concise CipherSays recap from the current conversation or explicitly supplied topic, notes, ticket or diff when James says generate cipher says; edit the daily Chronicle or return a requested pasteable MDX snippet.
---

## Available inputs

A pasteable snippet with a supplied release ID needs only these instructions
and supported topic facts; do not require an MDX file, checkout or database.
Editing requires the current source, including unpublished drafts. If that source
or the required read-only release lookup is unavailable, identify the missing
input and hand off that step using [the shared handoff](../../../docs/skills.md#when-a-step-is-unavailable).
Never guess a release ID or claim an unseen file was edited.

Proceed directly using the context at hand. Summarize what changed and why a site
reader should care, in Cipher's plain, conversational voice. Use supported names
and numbers; distinguish completed work from plans. Prefer a short paragraph;
use a compact list only for several distinct changes. If no identifiable topic
exists, ask one focused question before writing. Do not research unrelated work.

## Target and release

For a requested pasteable snippet, skip file lookup and return only the MDX.
Otherwise honor an explicit MDX path. Read that file's literal frontmatter date;
if James also supplies a conflicting date, resolve the conflict before editing.
Without a path, use the supplied date or the request's America/Chicago calendar
date. Reuse `requestDate` and `selectChronicle` from
`../../../scripts/generate-snapshots.mjs` to select the unique frontmatter date
in `content/chronicles/*.mdx`, including working-tree drafts. Zero or multiple
matches require a file choice before any edit. Do not create a Chronicle unless
James asks. Read the selected source, including existing recaps, before composing.

Honor an explicit alter ego and release ID. Otherwise use `tullyelly` and the
current production Shaolin Scroll release. Use literal props and supported
persona names from `lib/alterEgo.ts`. Historical IDs in examples are samples.
An explicit release ID needs no database lookup.

For an omitted release ID, reuse the snapshot helper's `PRODUCTION` and
`RELEASE_SQL` exports. This small command emits the read-only release request;
pass the selected date after `-` (use the request date for snippet mode):

```sh
node --input-type=module - YYYY-MM-DD <<'JS'
import { PRODUCTION, RELEASE_SQL, requestDate } from './scripts/generate-snapshots.mjs';
const day = requestDate(process.argv[2]);
const release = RELEASE_SQL.replaceAll('$1', `DATE '${day}'`);
console.log(JSON.stringify({ ...PRODUCTION, sql: `SELECT current_setting('neon.branch_id', true) AS branch_id, current_database() AS database, id FROM (${release}) AS current_release` }));
JS
```

Call the connected read-only Neon `run_sql` with those exact project, branch,
database and SQL values. Require one row, the matching production branch/database
identity, and a nonblank ID. Use that literal ID. A failed, empty or truncated
lookup stops generation; never guess an ID or fall back to local DATABASE_URL.
This is only a release lookup; do not invoke the snapshot generator or fetch its
four measurement families.

## Compose and place

Reuse the import-free, dateless component; it already supplies its own label:

```mdx
<ReleaseSection alterEgo="tullyelly" releaseId="194">
  <CipherSays>
    We gave 46 open stories a spot on the calendar. Four homies per sprint carry
    us through December, with Dell and The Chief opening January.
  </CipherSays>
</ReleaseSection>
```

Do not add a date prop, duplicate label, invented facts or a separate lead-in.
Follow the repository's no-em-dash authoring rule. James can add his own prose.

When James names a section, find it by its existing title, prose or topic and
insert or revise only that topic's CipherSays block there. Preserve that section's
other props, prose, images and components. If the named destination conflicts
with supplied persona/release overrides, clarify the intended destination rather
than silently changing authored routing. Ask if the section is ambiguous.

For a new recap, identify the topic from its actual content, never only by persona
and release ID. Reuse an existing equivalent block and its wording when the facts
are unchanged; an identical rerun makes no write. Revise an existing block only
when it is the requested topic or named destination. For a different topic,
append a separate ReleaseSection even if another recap has the same persona and
release ID; `kohler.mdx` demonstrates this. Do not replace or combine unrelated
recaps. Preserve frontmatter and every other section, including snapshot dumps.

Construct the complete edit in memory, match surrounding indentation, re-read the
source before applying it, and make at most one write to the target MDX. If the
file changed while composing, reconcile with the saved source first. Return one
line naming the file and added, updated or already-up-to-date result. Snippet
mode returns only the MDX, with no status line.

Routine generation excludes repo-wide scans, content regeneration, formatting
passes, tests, builds, servers, previews and delivery actions. James reviews
visually; normal CI/CD checks run later. See `docs/authoring.md` and
`docs/contentlayer-inference.md` when implementing or changing this skill, rather
than reopening them during each daily invocation.
