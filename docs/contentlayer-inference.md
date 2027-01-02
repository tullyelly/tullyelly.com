# Contentlayer Inference

Chronicle MDX is a small content data pipeline. Authors write normal MDX
components, then Contentlayer reads the MDX tree and adds useful metadata to the
generated post.

The orchestration lives in `contentlayer.config.ts`. The pure parsing helpers
live in `lib/alterEgo.ts`.

## What Gets Inferred

- `tags`: frontmatter tags plus inferred tags from supported MDX components.
- `resolvedAlterEgo`: frontmatter `alterEgo` when present, otherwise the first
  inferred `ReleaseSection` alter ego, otherwise `tullyelly`.
- `personTagUsages`: every `PersonTag` usage with its tag and display label.
- `clanTagUsages`: every `ClanSnapshot` usage with its tag as the display label.
- `musicUsages`: literal YouTube video/playlist usage with surrounding ReleaseSection
  context; inference does not call live YouTube APIs. See `lib/alterEgo.ts` and
  `contentlayer.config.ts` for exact fields and parsing rules.

Supported inferred tag sources:

- `ReleaseSection alterEgo="..."` adds alter ego tags.
- `PersonTag tag="..."` adds inline person or concept tags.
- `ClanSnapshot tag="..."` adds clan snapshot tags.
- `YouTubeVideo tag="..."` adds artist tags when `tag` is present.

## How Tags Merge

The computed `tags` field merges values in this order:

1. Frontmatter `tags`
2. Inferred `ReleaseSection` alter ego tags
3. Inferred `PersonTag` tags
4. Inferred `ClanSnapshot` tags
5. Inferred `YouTubeVideo` tags

Duplicates are removed after merging, and the first occurrence wins. That means
a tag already listed in frontmatter keeps its frontmatter position.

`PersonTag`, `ClanSnapshot`, and `ReleaseSection` tags are merged as authored.
`YouTubeVideo tag` values are normalized with `normalizeTagSlug`. Authors
should pass the canonical tag slug, such as `tag="dj-shadow"`.

Example:

```mdx
---
title: "sample"
date: "2026-07-09"
summary: "Example"
tags: ["volleyball", "jeff-meff"]
---

<ReleaseSection alterEgo="unclejimmy">
  <PersonTag displayName="noah" tag="jeff-meff" />
  <ClanSnapshot tag="t-wolves" />
  <YouTubeVideo id="abc123" tag="dj-shadow" />
</ReleaseSection>
```

Computed tags:

```ts
["volleyball", "jeff-meff", "unclejimmy", "t-wolves", "dj-shadow"];
```

## Authoring Examples

### ReleaseSection Alter Ego

```mdx
<ReleaseSection alterEgo="cardattack" releaseId="174">
  Card notes go here.
</ReleaseSection>
```

This adds `cardattack` to computed tags. If frontmatter `alterEgo` is omitted,
`resolvedAlterEgo` can use the first inferred `ReleaseSection` alter ego.

Every `ReleaseSection` must declare exactly one string-literal `alterEgo`.

### PersonTag

```mdx
<PersonTag displayName="noah" tag="jeff-meff" />
```

This adds `jeff-meff` to computed tags and records this usage:

```ts
{ tag: "jeff-meff", displayName: "noah" }
```

When `displayName` is omitted, the display name falls back to the tag:

```mdx
<PersonTag tag="tcdb" />
```

```ts
{ tag: "tcdb", displayName: "tcdb" }
```

### ClanSnapshot

```mdx
<ClanSnapshot tag="t-wolves" />
```

This adds `t-wolves` to computed tags and records this clan usage:

```ts
{ tag: "t-wolves", displayName: "t-wolves" }
```

### YouTubeVideo Artist

```mdx
<YouTubeVideo
  id="HORLJvUMs08"
  tag="dj-shadow"
  album="endtroducing....."
  song="building steam with a single grain of salt"
/>
```

The video uses optional string `song` and `album` titles, with surrounding whitespace trimmed.
Blank or non-string titles, including bare boolean MDX attributes, are ignored.

This adds `dj-shadow` to computed tags. `tag` is optional; a YouTube video
without `tag` does not add an artist tag. Chronicle wrappers use the matching `dojo.tags.display_name` for the artist
label. Artist links everywhere follow the canonical `dojo.tags.href` rule in
[authoring](authoring.md#tag-destinations). `TagLink` provides ordinary inline
tag references without changing inference.

## What Can Break Inference

The inference helpers expect direct MDX JSX component names and literal props.
These patterns can fail or skip inference:

- Missing required props:
  - `ReleaseSection` without `alterEgo`
  - `PersonTag` without `tag`
  - `ClanSnapshot` without `tag`
- Duplicate inferred props, such as two `tag` props on one `PersonTag`.
- Non-string props, such as `tag={personTag}`.
- An unknown `ReleaseSection alterEgo` value outside the allowed list.
- Renaming or aliasing the component in MDX, such as using `<Tag />` instead of
  `<PersonTag />`; the inference checks exact component names.
- Moving MDX through a build path where the Contentlayer remark plugins do not
  run.

Keep authoring ergonomic: use the supported components directly, use
string-literal props, and let Contentlayer merge the tags.

## Bricks date association

`ReleaseSection bricksDate="YYYY-MM-DD"` requires exactly one nonblank literal
`bricks` identifier and one valid literal calendar date; duplicate, expression,
spread or orphan date props are rejected during existing inference. The Bricks
feed uses this effective build date while preserving Chronicle publication date,
source links, section identity and snapshot context. See [authoring](authoring.md#bricks-build-dates-and-advisory-checks).

## Chronicle passages

The existing remark pass records positional `passages.sections` in renderer
order, including repeated personas. Each ordinal starts at one within the
whole post. Offsets use JavaScript string indices in the MDX body.
`passages.mentions` records normalized literal SetCollector sets once per
passage, with no ordinal for a mention outside a section. Code and ordinary
tags provide no passage evidence. Consumers filter drafts and retain
`resolvedAlterEgo` independently, including overrides and legacy posts.

The same remark traversal builds the server search blocks in
`passages.search`. Visible text and supported literal references keep their
original section ordinal. Unrecognized JSX, hidden wrappers, code, expressions
and link destinations supply no text. Draft output has no search blocks.
Consumers must still filter publication at request time. Keep search blocks
out of client props. The [search guide](search.md) covers passage verification.

For saved activity, [experience sections](authoring.md#later-experience-sections) add an optional literal experienceId UUID. It carries no routing, tag or visibility authority. Inference and publication validation reject malformed IDs and conflicting selectors. The advisory can compare payload.experiences against a private, independently verified selection. Absence of a selection leaves references unverified. Do not publish the comparison input.

### Durable Chronicle sections

WU-1726 compared main 1d9664d1 with Experiences PR #840 at 0248fe38, merged as 95162d9e.
The publication check validates a literal experienceId for an event.
Search joins record evidence by sourceOrdinal within a specific revision.
Neither an event nor a hash and offset identifies one enduring passage.
For example, lost uses releaseId 198 three times. Some sections have no release.

Opt in on a single visible section with a globally unique, permanent literal.

```mdx
<ReleaseSection alterEgo="cardattack" sectionKey="box-17-heisman">
  BOX-17-HEISMAN
</ReleaseSection>
```

The existing remark pass calls inferPassages. Resolve the key against published
posts and pass the current URL and ordinal to passageHref. ChronicleMdxRenderer
numbers original sections and ReleaseSection renders the matching anchor.
In the lazer fixture a prepend moves the same key from #release-section-2 to
#release-section-3. Store the key for future resolution. The old positional
URL cannot distinguish two occupants, so review any displaced link before
publication. Never recycle a removed key or automatically rewrite a fragment.
