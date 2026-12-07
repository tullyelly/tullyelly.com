import { parseDateish } from "@/lib/datetime";

export {
  fmtDate as formatDateOnly,
  fmtDateTime as formatDateTimeChicago,
} from "@/lib/datetime";

export function asDateString(value: unknown): string | null {
  if (!value) return null;
  if (typeof value === "string") return value.slice(0, 10);
  if (value instanceof Date) {
    const date = parseDateish(value);
    if (!date) return null;
    // pg decodes SQL DATE at host-local midnight. Extract that calendar date
    // before display formatting; converting to UTC can move it to another day.
    const year = String(date.getFullYear()).padStart(4, "0");
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }
  return null;
}

// Heuristic: does the key likely represent a timestamp?
export function isTimestampKey(key: string): boolean {
  return /(_at|_date|date|time)$/i.test(key);
}
