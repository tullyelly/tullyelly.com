import "server-only";

import { isNextBuild } from "@/lib/env";
import { queryRows } from "@/lib/db";
import { isDbSkipEnabled } from "@/lib/escape-hatches";
import { reviewIdentity, type ReviewType } from "@/lib/review-types";

type ReviewSummaryRow = {
  external_id: string;
  name: string | null;
  url: string | null;
  average_rating: string | number | null;
  visit_count: string | number;
  latest_post_date: string | null;
};

type ReviewReferenceRow = {
  post_slug: string;
  post_url: string;
  post_date: string;
  post_title: string;
  section_ordinal: string | number;
  rating_raw: string | null;
  rating_numeric: string | number | null;
};

export type ReviewDbSummary = {
  externalId: string;
  name?: string;
  url?: string;
  averageRating?: number;
  visitCount: number;
  latestPostDate?: string;
};

export type ReviewDbReference = {
  postSlug: string;
  postUrl: string;
  postDate: string;
  postTitle: string;
  sectionOrdinal: number;
  ratingRaw?: string;
  ratingNumeric?: number;
};

function toInteger(value: number | string): number {
  return typeof value === "number" ? value : Number.parseInt(value, 10);
}

function toMaybeNumber(value: number | string | null): number | undefined {
  if (value === null || value === undefined) {
    return undefined;
  }

  const parsed =
    typeof value === "number" ? value : Number.parseFloat(String(value));

  return Number.isNaN(parsed) ? undefined : parsed;
}

function toOptionalString(value: string | null): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }

  const trimmed = value.trim();
  return trimmed ? trimmed : undefined;
}

function shouldSkipReviewDb(): boolean {
  return (
    isNextBuild() ||
    isDbSkipEnabled() ||
    process.env.JEST_WORKER_ID !== undefined ||
    process.env.NODE_ENV === "test"
  );
}

async function withReviewDbFallback<T>(
  query: () => Promise<T>,
  fallback: T,
): Promise<T> {
  if (shouldSkipReviewDb()) {
    return fallback;
  }

  try {
    return await query();
  } catch {
    return fallback;
  }
}

function toReviewDbSummary(row: ReviewSummaryRow): ReviewDbSummary {
  return {
    externalId: row.external_id,
    visitCount: toInteger(row.visit_count),
    ...(toOptionalString(row.name) ? { name: toOptionalString(row.name) } : {}),
    ...(toOptionalString(row.url) ? { url: toOptionalString(row.url) } : {}),
    ...(toMaybeNumber(row.average_rating) !== undefined
      ? { averageRating: toMaybeNumber(row.average_rating) }
      : {}),
    ...(toOptionalString(row.latest_post_date)
      ? { latestPostDate: toOptionalString(row.latest_post_date) }
      : {}),
  };
}

function toReviewDbReference(row: ReviewReferenceRow): ReviewDbReference {
  return {
    postSlug: row.post_slug,
    postUrl: row.post_url,
    postDate: row.post_date,
    postTitle: row.post_title,
    sectionOrdinal: toInteger(row.section_ordinal),
    ...(toOptionalString(row.rating_raw)
      ? { ratingRaw: toOptionalString(row.rating_raw) }
      : {}),
    ...(toMaybeNumber(row.rating_numeric) !== undefined
      ? { ratingNumeric: toMaybeNumber(row.rating_numeric) }
      : {}),
  };
}

// Only cited, published passages represent existing review references. Preserve
// the original ordinal even where the physical passage has a different ordinal.
const reviewRows = `
  WITH reviews AS (
    SELECT s.canonical AS external_id, s.display_name AS name, s.url,
           r.post_slug, r.post_url, r.post_date, r.post_title,
           r.section_ordinal, r.rating_raw, r.rating_numeric
    FROM dojo.xp_subject s
    LEFT JOIN (
      SELECT c.subject, d.slug AS post_slug, d.url AS post_url,
             d.published_on AS post_date, d.title AS post_title,
             c.original_ordinal AS section_ordinal,
             h.raw_score AS rating_raw, h.score AS rating_numeric
      FROM dojo.xp_citation c
      JOIN dojo.xp_passage p ON p.id=c.passage AND p.verified
      JOIN dojo.xp_document d ON d.id=p.document AND d.status='published'
        AND d.published_on <= (now() AT TIME ZONE 'America/Chicago')::date
      LEFT JOIN dojo.xp_historical_score h ON h.subject=c.subject
        AND h.source_table='review_reference' AND h.source_id=c.reference_id
    ) r ON r.subject=s.id
    WHERE s.kind=$1 AND s.kind IN ('table-schema','save-point','golden-age')
      AND s.public AND s.retired_at IS NULL
  )`;

const summaries = `${reviewRows}
  SELECT external_id, name, url,
         ROUND(AVG(rating_numeric)::numeric, 2) AS average_rating,
         COUNT(post_slug) AS visit_count,
         TO_CHAR(MAX(post_date), 'YYYY-MM-DD') AS latest_post_date
  FROM reviews`;

export async function listReviewSummariesFromDb(
  reviewType: ReviewType,
): Promise<ReviewDbSummary[]> {
  return withReviewDbFallback(async () => {
    const rows = await queryRows<ReviewSummaryRow>(
      `${summaries}
       GROUP BY external_id, name, url
       ORDER BY MAX(post_date) DESC NULLS LAST, external_id DESC`,
      [reviewType],
    );

    return rows.map(toReviewDbSummary);
  }, []);
}

export async function getReviewSummaryFromDb(
  reviewType: ReviewType,
  externalId: string | number,
): Promise<ReviewDbSummary | null> {
  const normalizedExternalId = reviewIdentity(reviewType, externalId).canonical;
  if (!normalizedExternalId) {
    return null;
  }

  return withReviewDbFallback(async () => {
    const [row] = await queryRows<ReviewSummaryRow>(
      `${summaries}
       WHERE external_id=$2
       GROUP BY external_id, name, url`,
      [reviewType, normalizedExternalId],
    );

    return row ? toReviewDbSummary(row) : null;
  }, null);
}

export async function listReviewReferencesFromDb(
  reviewType: ReviewType,
  externalId: string | number,
): Promise<ReviewDbReference[]> {
  const normalizedExternalId = reviewIdentity(reviewType, externalId).canonical;
  if (!normalizedExternalId) {
    return [];
  }

  return withReviewDbFallback(async () => {
    const rows = await queryRows<ReviewReferenceRow>(
      `${reviewRows}
       SELECT post_slug, post_url, TO_CHAR(post_date, 'YYYY-MM-DD') AS post_date,
              post_title, section_ordinal, rating_raw, rating_numeric
       FROM reviews
       WHERE external_id=$2 AND post_slug IS NOT NULL
       ORDER BY post_date ASC, section_ordinal ASC`,
      [reviewType, normalizedExternalId],
    );

    return rows.map(toReviewDbReference);
  }, []);
}
