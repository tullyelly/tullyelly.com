---
name: generate-snapshots
description: Generate daily Chronicle snapshot bullets from recorded homie, clan, category and set measurements when James says generate snapshots, optionally for an explicit date.
---

Run once from the repository root, immediately without a plan, preview or confirmation:

```sh
node --import tsx scripts/generate-snapshots.mjs
```

For an explicit date, append `YYYY-MM-DD`. Otherwise the helper uses the request's
calendar date in America/Chicago. If the request date differs from the execution
clock, pass the request date explicitly.

The helper selects a unique literal frontmatter date, including untracked drafts,
before connecting through the existing DATABASE_URL. It reads exact-day snapshots
in bulk under a read-only transaction, routes recorded public trade IDs as strings,
and looks up the current release only for unlinked rows. Homie, clan and category
records currently have no trade association; they belong in the release section.
It preserves authored content, merges snapshot bullets and writes at most once.

If no Chronicle matches, ask which MDX to use or whether to create one. If several
match, show their paths and ask which one. After selection, rerun with the date and
chosen MDX path as the second argument; its frontmatter must match. Do not create a
Chronicle without James's instruction. A failed read leaves the file untouched;
report the failure rather than treating it as an empty day. Never expose credentials.

Return the helper's one-line result naming the file and snapshot count, already
up-to-date state, or no-snapshots state. James reviews the saved MDX visually.
Do not install dependencies, research the repository, format other files, generate
Contentlayer, run lint/typechecks/tests/builds, start servers, preview in a browser,
or invoke CI/CD during this daily command. Normal delivery validation runs later.
