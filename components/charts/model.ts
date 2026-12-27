import type { ReactNode } from "react";
import { fmtDate, parseDateish } from "@/lib/datetime";

export const count = new Intl.NumberFormat("en-US").format;
export type Reading = {
  value: number | null;
  text: string;
  status?: string;
  raw?: string;
};
export type Observation = {
  id: string;
  label: string;
  selectedLink?: ReactNode;
  x: number;
  tick: string;
  values: Reading[];
};
export type Series = { name: string; unit: string; secondary?: boolean };
export function dated(id: string, values: Reading[]): Observation {
  const date = parseDateish(id);
  if (!date) throw Error("Invalid observation date");
  return {
    id,
    label: fmtDate(date, "UTC"),
    x: date.getTime(),
    tick: fmtDate(date, "UTC").split(",")[0].replace(" 0", " "),
    values,
  };
}
export function measured(value: number | null, unit: string): Reading {
  return value === null || !Number.isSafeInteger(value)
    ? { value: null, text: "Not recorded", status: "Not recorded" }
    : { value, text: count(value) + " " + unit };
}
export function nearest(rows: Observation[], fraction: number) {
  const target = rows[0].x + fraction * (rows[rows.length - 1].x - rows[0].x);
  return rows.reduce((best, row) =>
    Math.abs(row.x - target) < Math.abs(best.x - target) ? row : best,
  );
}
export function ticks(rows: Observation[], capacity: number) {
  const size = Math.min(capacity, rows.length);
  return Array.from(
    { length: size },
    (_, i) =>
      rows[Math.round((i * (rows.length - 1)) / Math.max(1, size - 1))].x,
  );
}
