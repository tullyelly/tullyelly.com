# Optimus exception review, WU-1534

Reviewed December 28, 2026 on `308a8c54368c7a6a77e32ebca6bf53dc042eaf65`.
Public checks used the existing production site at revision
`22761bf3db051e97060e0a86e1cc4ba403838184`. The checkout includes the two
rehearsals and trade repair. No exception was uploaded, removed or renamed.

- [Exception ledger](evidence/wu-1534-exceptions.csv) gives paths relative to
  `public/images/optimus`, byte counts, SHA-256, frames, detected users, matching
  files, original inventory reasons and decisions. A test or release record
  is a reference, not proof of current publication. Matching bytes do not
  confer ownership or permission to remove a URL.
- [Public delivery observations](evidence/wu-1534-delivery.csv) record both
  GETs per URL. Recheck after changes. Cache hits and ages are observations
  from these requests only.

## Reconciliation and handoff

Run `npm run assets:report -- --inventory` and `npm run assets:check` on a
clean commit. Compare every ledger row with the inventory before reuse.
The 2,478 tracked WebPs occupy 866,019,208 bytes (825.90 MiB). There are
11 remote-only mappings (3,739,494 bytes), zero mirrors and one unresolved
reference with no file. The full budget check still fails on aggregate size,
Optimus size, the largest file and media file, and the missing reference.

| Selection                                                    | Files |       Bytes |    MiB |
| ------------------------------------------------------------ | ----: | ----------: | -----: |
| Retain locally under WU-1534                                 |   194 | 125,566,154 | 119.75 |
| Otherwise eligible siblings in 52 mixed folders              |   449 | 123,004,832 | 117.31 |
| WU-1181 first review pool, 302 folders without flagged files | 1,835 | 617,448,222 | 588.84 |

The latter two rows reconcile all 2,284 inventory candidates. Keep mixed
folders out of complete-folder batches until split ownership and all consumers
are reviewed. Even deferring every mixed folder would leave 237.06 MiB after
moving the first pool, if all candidates pass review. These are planning
bounds. WU-1181 still needs publication, privacy, nested trade gallery and
release checks and James's separate decisions for each public selection and
Git removal. Follow [the rehearsal procedure](images.md#historical-optimus-migration).
Keep all existing logical paths. Videos and Git history are out of scope.

## Revisit codes

Each ledger entry uses one primary code. Resolve all applicable conditions
before reconsidering it, including owner approval of uncertain material.

| Code    | Count | Revisit when                                                                                                                                                                                |
| ------- | ----: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| size    |     5 | An approved hosted candidate proves complete responses above the limit and passes the animation checks below. Confirm ownership of `the-eye/flip.webp` separately.                          |
| name    |     9 | Both catalog and publication checks safely round-trip the Texas filename and the existing links pass on the target. Keep the entire folder together.                                        |
| fixture |     1 | Bonnie's local identity and browser fixtures have independent inputs and still detect substitution by other same-name images.                                                               |
| gallery |    15 | James confirms the intended slides below, the source bindings resolve and the rendered galleries pass on both screen sizes.                                                                 |
| owner   |    26 | James confirms exact consumer, publication status and permission for a new public copy. No active owner was established.                                                                    |
| root    |    26 | A reviewed root-path workflow handles the original URL and verifies every static, metadata or direct-link consumer. Confirm six unclaimed Jeff Meff URLs separately.                        |
| static  |    20 | A verified cross-folder or static workflow covers the case-sensitive BOP paths, cartoon lookups, shared loops, Tearz stills and Uncle Jimmy routes.                                         |
| shared  |    58 | All listed users are classified and tested. Separate historical evidence from runtime dependencies and replace disk-bound fixtures where needed. Include all active consumers in preflight. |
| loop    |    34 | Inventory and migration agree with publication-mode loop resolution, and direct delivery, animation timing, playback and reduced-motion behavior pass.                                      |
| missing |     1 | The owner confirms a valid control image or restores the intended original and the gated sanity page can compare raw and optimized output.                                                  |

### Delivery evidence

For five animations above 4,500,000 bytes (30,585,920 total), three names
with spaces, `texas-forever/j&m.webp` and three Dependabots files, request the
encoded logical path on www.tullyelly.com and the same path as the encoded
`url` parameter of `/_next/image` with `w=640&q=75` and WebP accepted.
All 48 reads returned HTTP 200 WebP. Every direct hash matched Git or the
catalog. All five animations also retained identical bytes through Next,
including timing and frames. All 12 repeated Next requests reported a Vercel
cache hit. Direct responses advertised a 14,400-second max-age. Test freshness
after a future mapping change as well as cold and warm reads.

| Local animation                       |     Bytes | Frames |
| ------------------------------------- | --------: | -----: |
| aden-first/video-0.webp               | 6,016,562 |    269 |
| aden-first/video-2.webp               | 4,777,124 |    220 |
| birthday-weekend/intro.webp           | 4,955,102 |    115 |
| the-eye/flip.webp                     | 7,713,900 |    250 |
| timber-rattler/all-of-the-lights.webp | 7,123,232 |    316 |

These five currently use static delivery. The fallback in
`app/images/optimus/[...path]/route.ts` awaits the complete verified buffer.
[Vercel's Function limits](https://vercel.com/docs/functions/limitations)
document a 4.5 MB response limit with a streaming exception. No hosted
oversize fallback was exercised. Require a separately authorized hosted test
with the same bytes, hashes, frame timing, cache checks and viewer playback.
Do not re-encode or presume streaming preserves verification.

The catalog validator and `checkChangedPublicationHealth` both accepted
the three space-containing paths with encoded requests in offline checks.
Both rejected the ampersand. Existing static delivery of the encoded name
works. Preserve traversal checks and require correct query escaping before
changing either validator.

The direct Bonnie and i-got-next Dependabots files share 1536 by 1024
dimensions and have distinct hashes and byte counts (156,640 and 168,434).
The desolation-of-smaug file is a third distinct identity. See the delivery
ledger for hashes. Keep `__tests__/optimus-identities.test.ts` and
`tests/browser/optimus.spec.ts` working from the real Bonnie file.

### Consumer audit

Compared inventory references with `references(source, slug, urls, true)`
in `scripts/release/content-profile.ts` across 432 Chronicle MDX files.
All parsed, with no missing explicit Optimus file targets. Empty folders
require a separate check. The 34 rows marked outside the publication parser
are animated loop references recovered in publication mode. Of 44 animations,
43 are held. The remaining `brandon-jennings/jeff-spike.webp` is in a mixed
folder and needs playback coverage before selection.

Checked literal paths, direct links, metadata, code imports and dynamic
resolvers. Root consumers include Cute Stamps, the homepage, volleyball,
ChroniclesSection and social metadata for Mark2 and two Abbott pages.
Six unclaimed root Jeff Meff files match blog-boi-begins bytes, including
the celebration photo matching hero. Preserve both paths. The only missing
literal target, `cardattack.webp`, appears twice on the nonproduction
`app/_sanity/image-check/page.tsx` behind DEBUG_IMAGE_CHECK. Keep that
protection. No replacement was inferred.

The following five folder bindings have no slides after Chronicle resolution.
Read-only production HTML checks found no corresponding gallery controls.
Candidate paths are hypotheses for James, not replacement instructions.

| Chronicle   | Authored folder | Possible existing material                 |
| ----------- | --------------- | ------------------------------------------ |
| new-besties | new-bestie/fern | new-besties/fern, 3 slides                 |
| tearz       | tears/team      | tears/team, 3 slides outside the post slug |
| tearz       | tears/end       | tears/end, 4 slides outside the post slug  |
| cancelled   | 1991-93         | cancelled/1991-1993, 2 slides              |
| recap       | recap/recap     | 3 recap-- files directly under recap       |

The gallery example in murder-czn is fenced sample code. The Eye renders
its three-slide trade gallery but has no confirmed use of the flip animation.
Historical direct links and external consumers cannot be ruled out by a
repository scan. Do not remove orphaned material on that basis.
