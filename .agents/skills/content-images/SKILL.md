---
name: content-images
description: Author tullyelly Chronicles, static MDX pages, and their image assets. Use for content creation, inferred MDX props, and image path changes.
---

## Available inputs

With GitHub or supplied content, explain conventions or return a labelled draft.
Actual file editing, asset inspection/optimization and regeneration require the
current owning checkout and source assets, including unpublished work. Do not
assume a GitHub reader sees local drafts. If these inputs or scripts are missing,
use [the shared handoff](../../../docs/skills.md#when-a-step-is-unavailable) with
the exact file/folder and pending command. Preserve the optimizer's safety checks
and processed-input removal behavior; never report an optimization you did not run.

# Content Images

Read [required context](../../../docs/authoring.md) and the relevant procedures in the
[docs index](../../../docs/README.md).

Identify Chronicle versus static route and inspect nearby content and scaffold destinations. Read inference and image path contracts before editing. Preserve literal inferred props and explicit feed overrides. Inspect source assets before optimizing; the folder argument selects output, and processed inputs are removed on success. Regenerate content and inspect optimized outputs and tracked manifest changes. Run applicable static-page, image, inference, formatting, and baseline checks. Leave dev-server startup to the user.

Use [logical image paths](../../../docs/images.md#logical-paths-and-remote-delivery)
for all consumers. Check local files and the tracked remote input before calling
an asset missing. Always compare the full logical path. Bonnie and i-got-next
both use `dependabots.webp` with different bytes and storage. Never substitute
one for the other. Preserve remote-only rows, nested ordering and exact mirror
checks. Never put storage keys or provider URLs in MDX. Regenerate offline with
`npm run prepare:content` and review the manifest diff. Report unverified remote
availability in advisory reviews. Publication requires checked bytes through
readiness and the applicable profile. Catalog edits require full application
validation. Do not upload, migrate or remove images as part of resolution.

Verification is owned by [validation](../../../docs/validation.md); follow its
baseline and applicable additional checks.

For “check tonight's Chronicle” or an omission review, use the advisory
`npm run chronicle:check -- <slug|path|date>` procedure in
[authoring](../../../docs/authoring.md#advisory-chronicle-review). Default to the
Chicago intake date; preserve the selected post's literal date. Use its
`--request` and read-only production response only when snapshot comparison is
available. Report unavailable checks rather than treating them as an empty day.
Return likely missing snapshots and unused filenames; intentional omissions are
allowed. Do not edit MDX, generate snapshots, delete assets or publish from this
review request. Keep required publication checks unchanged.
