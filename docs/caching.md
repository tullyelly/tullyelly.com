# Caching and freshness

CI's ESLint and Turbopack build caches are described in
[validation](validation.md#caches-and-remaining-repeated-work). NEXT_BUILD_CACHE=1
enables experimental Turbopack filesystem persistence for builds that preserve
.next/cache. This compiler cache does not change runtime data-cache scope or
authorization behavior.

Choose cache scope from the data contract. Sessions, capabilities, and the root
menu/persona request snapshot must remain request-specific. React cache in
[lib/root-request-data.ts](../lib/root-request-data.ts) deduplicates within one
request; do not replace it with a global session cache.
[Request tests](../__tests__/root-request-data.test.ts) preserve that boundary.

Authz has a deliberately separate per-user, revision-keyed policy cache;
[its contract](authz/AUTHZ-CONTRACT.md) describes enforcement and invalidation.
Do not cache a current-session closure across users.

The public Homies directory caches serialized rows for five minutes under the
`homies` tag. Its key includes a row-contract version; update that version when a
nested serializer changes the meaning of cached output. A helper-only edit may
leave the callback-based cache key unchanged. Client directory rows accept new
server snapshots while retaining separately held unsaved edit drafts.
The directory query excludes reserved rows named `backfill` after trimming spaces
and folding case. The directory API, chart and snapshot picker use that same
roster, including real Homies without tags or rankings.

Database refresh and Next data-cache freshness are distinct. A committed derived
row does not invalidate Next tags by itself. Preserve the affected data helper's
tags and invalidate after successful writes; use updateTag in server actions and
revalidateTag with the existing profile where appropriate. Stale-while-revalidate
is not immediate expiration.

[TCDB refresh](tcdb-refresh-strategy.md) owns raw snapshot triggers, derived ranking
refresh, and homie versus clan invalidation. Check actual writes and reads before
assuming a table refresh makes a page fresh. Preserve force-dynamic/noStore where
the route's contract requires it; avoid server self-fetches per
[hydration](hydration.md).

Public tag metadata is loaded once per request by `getTagMetadataSnapshot` in
`lib/tags-server.ts`, using React `cache()`. The root layout passes only href,
href kind, and clickability to `TagMetadataProvider`; tag consumers do not query
per tag or refetch on mount. Server batches reuse the same snapshot. Production
builds skip the read entirely. Runtime read failures log a warning and yield an
empty snapshot, so missing metadata follows the canonical archive fallback.
This snapshot contains no sessions or authorization capabilities.

Public traffic summaries use a five-minute Next data cache keyed by analytics
project and the exact current public-path allowlist. The public routes remain
dynamic; no sessions or capabilities enter this cache. Collector commits become
visible on the next cache refresh, rather than immediate tag invalidation. Build
reads are skipped. See [analytics rollout](analytics-rollout.md) for coverage and
public visibility rules.

Category snapshot readers share the `card-category-snapshots` cache tag with a
60-second TTL. Successful create/correct requests expire it immediately after
commit and invalidate category, Chronicle and Bricks layouts. A post-commit
freshness failure returns saved with `freshness: "pending"`; it is not a failed
mutation. See [category counts](card-category-counts.md).

The private whole-site report on `/mark2/admin/analytics` is a separate uncached
server read. Its helper rechecks the owner and strict capability before private queries;
only the resulting chart's day/views pairs cross to its client component. It does
not call the public cached reader or Vercel API. See
[private analytics reporting](analytics-rollout.md#private-whole-site-reporting-wu-1209).

Same-person aliases use the separate React request snapshot in
`lib/tag-aliases-server.ts`. It reads only `alias_of`, validates one-hop shape and
skips production-build reads. Tag metadata preserves source/target disabling while
using canonical routes. Direct edits appear on the next refreshed server request;
refresh a persistent browser layout snapshot. The Homies directory retains its
existing 300-second cache; direct DataGrip edits do not invalidate it automatically.
See [alias consumer coverage and rename ordering](tag-alias-resolution.md).

Identity lookup by input slug uses React request caching. Page rendering, artist
music and identity metadata reuse that lookup within one request; it is not a
cross-request identity or session cache. Canonical alias resolution retains its
existing request snapshot and freshness semantics.
