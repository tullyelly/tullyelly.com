import "server-only";

import { sql } from "@/lib/db";
import { isNextBuild } from "@/lib/env";
import { isDbSkipEnabled } from "@/lib/escape-hatches";

type UspsSummaryRow = {
  city_slug: string;
  city_name: string;
  state: string;
  rating: number | string;
  first_visit_date: string | null;
  latest_visit_date: string | null;
  visit_count: number | string;
};

type UspsDayRow = {
  visit_date: string;
};

export type UspsSummary = {
  citySlug: string;
  cityName: string;
  state: string;
  rating: number;
  firstVisitDate?: string;
  latestVisitDate?: string;
  visitCount: number;
};

export type UspsDay = {
  visitDate: string;
};

export function normalizeUspsCitySlug(citySlug: string): string {
  return citySlug
    .trim()
    .replace(/^\/+/g, "")
    .replace(/\/+$/g, "")
    .toLowerCase();
}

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

function toRating(value: number | string): number {
  const parsed = toMaybeNumber(value);

  if (parsed === undefined || parsed < 1 || parsed > 10) {
    throw new Error("USPS DB row is missing a valid rating.");
  }

  return parsed;
}

function shouldSkipUspsDb(): boolean {
  return (
    isNextBuild() ||
    isDbSkipEnabled() ||
    process.env.JEST_WORKER_ID !== undefined ||
    process.env.NODE_ENV === "test"
  );
}

async function withUspsDbFallback<T>(
  query: () => Promise<T>,
  fallback: T,
  propagateFailure = false,
): Promise<T> {
  if (shouldSkipUspsDb()) {
    return fallback;
  }

  try {
    return await query();
  } catch (error) {
    if (propagateFailure) throw error;
    return fallback;
  }
}

function toUspsSummary(row: UspsSummaryRow): UspsSummary {
  const firstVisitDate = toOptionalString(row.first_visit_date);
  const latestVisitDate = toOptionalString(row.latest_visit_date);

  return {
    citySlug: row.city_slug,
    cityName: row.city_name,
    state: row.state,
    rating: toRating(row.rating),
    visitCount: toInteger(row.visit_count),
    ...(firstVisitDate ? { firstVisitDate } : {}),
    ...(latestVisitDate ? { latestVisitDate } : {}),
  };
}

export async function listUspsSummariesFromDb(options?: {
  limit: number;
  propagateFailure?: boolean;
}): Promise<UspsSummary[]> {
  return withUspsDbFallback(
    async () => {
      const rows = await sql<UspsSummaryRow>`
      SELECT
        slug AS city_slug,
        title AS city_name,
        state,
        rating,
        TO_CHAR(MIN(visit_date), 'YYYY-MM-DD') AS first_visit_date,
        TO_CHAR(MAX(visit_date), 'YYYY-MM-DD') AS latest_visit_date,
        COUNT(visit_date) AS visit_count
      FROM dojo.v_experience_visits
      WHERE kind = 'usps'
      GROUP BY
        slug,
        title,
        state,
        rating
      ORDER BY
        MAX(visit_date) DESC NULLS LAST,
        state ASC,
        title ASC,
        slug ASC
      LIMIT ${options?.limit ?? null}
    `;

      return rows.map(toUspsSummary);
    },
    [],
    options?.propagateFailure,
  );
}

export async function getUspsSummaryFromDb(
  citySlug: string,
): Promise<UspsSummary | null> {
  const normalizedCitySlug = normalizeUspsCitySlug(citySlug);

  if (!normalizedCitySlug) {
    return null;
  }

  return withUspsDbFallback(async () => {
    const [row] = await sql<UspsSummaryRow>`
      SELECT
        slug AS city_slug,
        title AS city_name,
        state,
        rating,
        TO_CHAR(MIN(visit_date), 'YYYY-MM-DD') AS first_visit_date,
        TO_CHAR(MAX(visit_date), 'YYYY-MM-DD') AS latest_visit_date,
        COUNT(visit_date) AS visit_count
      FROM dojo.v_experience_visits
      WHERE kind = 'usps'
        AND slug = ${normalizedCitySlug}
      GROUP BY
        slug,
        title,
        state,
        rating
      LIMIT 1
    `;

    return row ? toUspsSummary(row) : null;
  }, null);
}

export async function listUspsDaysFromDb(citySlug: string): Promise<UspsDay[]> {
  const normalizedCitySlug = normalizeUspsCitySlug(citySlug);

  if (!normalizedCitySlug) {
    return [];
  }

  return withUspsDbFallback(async () => {
    const rows = await sql<UspsDayRow>`
      SELECT
        TO_CHAR(visit_date, 'YYYY-MM-DD') AS visit_date
      FROM dojo.v_experience_visits
      WHERE kind = 'usps'
        AND slug = ${normalizedCitySlug}
        AND visit_date IS NOT NULL
      ORDER BY visit_date ASC
    `;

    return rows.map((row) => ({
      visitDate: row.visit_date,
    }));
  }, []);
}
