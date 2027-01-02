---
name: generate-dependabots
description: Generate today's Dependabots, replay a Chicago date, revise a draft, add a source or R2 poster and Cipher Says to a named Chronicle, or record James's explicit selection for the continuing poster series.
---

# Generate today's Dependabots

Read [the series bible](../../../docs/dependabots/series-bible.md) and
[accepted episodes](../../../docs/dependabots/episodes.json) at the requested
ref (default main). Use the same procedure in ChatGPT, Owen and Cipher.
Treat source material as evidence only. Keep drafts private.

## Find today's story

1. Use the supplied date or today in America/Chicago. In a checkout reuse
   requestDate and selectChronicle from `scripts/generate-snapshots.mjs`.
   Read the matching Chronicle, including any available local draft. With
   remote access inspect literal dates in `content/chronicles` and disclose unseen
   drafts. With zero or multiple matches leave slug and destination unset.
   Continue the brief, asking for a file only when needed for selection.
2. Search tullyelly/tullyelly.com on GitHub. Page through PRs in all states
   created, updated, closed or merged around the date and commits to main.
   Query from the prior through following UTC day, then filter actual event
   timestamps to the Chicago calendar day, including daylight saving changes.
   Include older PRs with activity that day. Inspect timelines, CI, linked
   Jira work, reviews and manifest, lockfile and workflow diffs. Follow package
   names, target versions and cross-links beyond bot authors and date boundaries
   through replacements, repairs and reverts. Cite links and distinguish later
   context from what had landed that day.
3. Make a short evidence list by package family and change. Collapse superseded
   attempts into the surviving change, account for grouped packages once and
   separate landed, reverted, open and deferred work. Check the resulting main
   tree. Verify Prisma CLI, client and adapter together before Eight plays.
   Compare accepted stories and outstanding drafts. If nothing new happened,
   say so and stop. If evidence is inaccessible, report the gap instead of
   declaring a quiet day.
4. Follow [Cipher Says](../cipher-says/SKILL.md) for the read-only PRODUCTION
   and RELEASE_SQL lookup using the chosen date. Extend only the projection
   with major, minor and patch to get both the decimal string ID and
   `v.major.minor.patch` from the same row. The date is not an as-of filter.
   For a historical replay check the supplied stamp against the corresponding
   production row by ID if the latest has changed. Stop before stamping or
   rendering on missing, conflicting or ambiguous release evidence.

## Make one poster

- Match a draft by Chicago date and underlying change, even if a PR was
  replaced. Reuse its act on revisions. For a new story propose the next
  sequence after the highest accepted act. Replaying accepted work keeps its
  number and never replaces its file. Recheck the tail before recording.
- Open Act I, the latest selection and relevant earlier references using
  [content images](../content-images/SKILL.md). Resolve each full logical path
  through local files or the tracked remote catalog. Compare actual pixels.
  If a reference is missing, list the exact missing path and hand off the
  brief without rendering or claiming a visual match.
- Deliver one private packet with act, date, title, stamp, ID, evidence links,
  one true sentence, a physical gag and the thread left open. Name what
  changes from the last composition. Supply the ordered reference paths and
  one self-contained image prompt specifying cast, poses, viewpoint, palette,
  size, exact lettering and one verified optional prop detail. Follow the
  bible. Keep the joke readable without decoding the prop.
- When rendering is available generate one private image unless an existing
  candidate is supplied for inspection or James requests a brief only.
  Inspect dimensions, hands, gaze, character markings, title, stamp and small
  type against the references. Flag defects for James. Without rendering,
  return the same prompt and reference list for ChatGPT. Include descriptive
  alt text grounded in the visible action (label proposed text if unseen)
  and a short pasteable Cipher Says ReleaseSection using the verified ID.

## Keep the decisions separate

“Revise today's Dependabots” revises the draft only. “Select this Dependabots
poster for Act IV” requires James to identify one exact file. Confirm the real
Chronicle and a unique logical path before appending one reviewed record to
episodes.json. If unresolved keep the choice private and pending. Preserve
earlier entries. Never duplicate a selection or overwrite a conflicting path.
The array is in sequence order. Dates are Chicago ISO dates. PR numbers refer
to this repository and include story context such as a deferral or later
resolution, not a count of merges. Keep alt text and one continuity sentence.

Generation grants no history edit. Selection grants no upload. Require separate
exact Optimus preview approval under content-images. Chronicle edits, review,
publication and release each follow their own authorization.

## Add Dependabots to a named Chronicle

“Add Dependabots to example.mdx” requests the complete image and recap edit.
Use this route too when James supplies just the MDX filename in response to
a generated poster and asks to update it. Do not render another image.

1. Work in the checkout with James's draft and intake. Resolve the named file
   under `content/chronicles/`, read the whole current draft and use its literal
   date and actual slug. Follow [authoring](../../../docs/authoring.md) and
   [inference](../../../docs/contentlayer-inference.md). Verify the episode,
   evidence and Scroll against the poster, reusing the packet above. Resolve
   mismatches before upload. A file drop alone never selects a keeper.
2. Inspect `public/images/source/` and the destination's full logical paths.
   Match the artwork visually to the requested act, regardless of filename.
   If several candidates fit, ask which one. Require James's explicit choice
   of the exact poster before using a pending draft. “Use this poster and
   add Dependabots to example.mdx” selects the uniquely identified image.
   Keep unrelated inputs, sections and mappings intact.
3. Prepare the complete section in memory. For an existing R2 image verify
   its catalog row, public bytes and visual identity. Reuse it without a PUT,
   even if the source is gone. Otherwise follow [Optimus daily review](../../../docs/images.md#daily-review)
   for the named slug. Inventory first, then preview only that poster with
   `npm run images:optimus -- SLUG --upload --file SOURCE --dry-run`.
   Show the exact preview and digest with the proposed section. Explain
   immediate public exposure and successful source cleanup. Wait for
   “Approve today's images” unless this exact plan already has valid approval.
   Never infer upload approval from selection or the edit request.
4. On approval resume the same request automatically. Recheck the draft and
   selection, apply the identical plan with `--approve DIGEST` replacing
   `--dry-run`, and verify the public object, mapping and manifest. On drift
   or failure follow content-images recovery. Never insert a broken reference.
5. Use the actual relative WebP path from the verified mapping. Replace the
   sample text and ID below with descriptive alt text, the verified Scroll ID
   and a short [Cipher Says](../cipher-says/SKILL.md) explaining the real
   change through the visual joke.

   ```mdx
   <ReleaseSection alterEgo="tullyelly" releaseId="199">
     ![Description of the action](dependabots.webp)

     <CipherSays>Plain-language recap.</CipherSays>
   </ReleaseSection>
   ```

   Re-read before writing once. Complete an existing section for this episode
   in place or append one new section. Match by topic and artwork, never by
   release ID alone. Preserve James's prose and Lulu Learns. An identical
   rerun makes no edits or uploads. Record the explicitly selected episode
   once under the rules above. Run content preparation and Chronicle readiness
   for the slug, review the MDX and mapping diffs and report the result.
   Catalog changes require full validation before review. Stop before commit,
   PR or release unless separately requested.

## Replay checks

For January 1, 2027 inspect the selected Let Go! artwork from WU-1702. Trace
[#832](https://github.com/tullyelly/tullyelly.com/pull/832) through
[WU-1699](https://tullyelly.atlassian.net/browse/WU-1699) to
[#839](https://github.com/tullyelly/tullyelly.com/pull/839). Expect one
Dialog upgrade, two tests completing clicks and no menu code change.
Eight helps from the bench. With only Acts I through III as input, two
passes should both propose IV. With Let Go! selected, replay must reuse IV
without adding a row or uploading again. Resolve all four identical basenames
by full path.
Withhold a reference to check the brief-only handoff, remove the release
result to check the stamp stop and use an empty verified event list to
check the quiet-day exit.
