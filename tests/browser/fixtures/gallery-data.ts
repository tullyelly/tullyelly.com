import { fmtDate } from "@/lib/datetime";

export type Point = {
  day: number;
  label: string;
  value: number | null;
  rank?: number | null;
  received?: number;
  trades?: [number, number];
  reason?: string;
  oversized?: string;
};

const day = 86400000;
const date = (offset: number) =>
  fmtDate(Date.UTC(2026, 0, 1, 12) + offset * day, "UTC");
export const count = new Intl.NumberFormat("en-US").format;

function snapshots(
  days: number[],
  values: number[],
  ranks: (number | null)[],
): Point[] {
  return days.map((day, i) => ({
    day,
    label: date(day),
    value: values[i],
    rank: ranks[i],
  }));
}

export const giannis = snapshots(
  [0, 197, 205, 232, 248, 264, 278, 302, 314, 333, 344, 358],
  [921, 954, 968, 972, 979, 984, 986, 1004, 1008, 1011, 1018, 1027],
  Array(12).fill(1),
);
export const bucks = snapshots(
  [0, 67, 125, 197, 241, 304, 358],
  [1604, 1658, 1794, 1831, 1860, 1908, 1984],
  [12, 9, 10, null, 7, 6, 4],
);
export const baseball = snapshots([358], [124], [18]);
export const category = snapshots(
  [12, 76, 127, 180, 226, 273, 312, 358],
  [8402, 8604, 8771, 9050, 9301, 9511, 9580, 9821],
  [24, 21, 22, 19, null, 17, 15, 12],
);

export const weeks: Point[] = [3, 5, 0, 4, 7, 3, 5, 9, 6, 2].map((value, i) => {
  const day = 298 + 7 * i;
  return {
    day,
    value,
    label:
      date(day) +
      " to " +
      date(day + 6) +
      (i === 9 ? " (partial through Dec 30)" : ""),
  };
});

export const trades: Point[] = [12, 0, 24, 8, 0, 36, 14, 6, 18, 4].map(
  (value, i) => {
    const received = [4, 0, 6, 13, 18, 10, 7, 22, 8, 12][i];
    return {
      day: i,
      label: date(350 + i),
      value,
      received,
      trades: [Math.ceil(value / 12), Math.ceil(received / 10)],
    };
  },
);

export function archive(size: 90 | 366): Point[] {
  return Array.from({ length: size }, (_, i) => {
    const day = 365 - size + i;
    const label = date(day);
    const offset = size - i;
    const reason =
      offset === 6
        ? "Unavailable"
        : offset === 12
          ? "Outside plot precision"
          : [17, 18, 19, 21, 22, 45, 46].includes(offset)
            ? "Unverified"
            : undefined;
    return {
      day,
      label,
      reason,
      oversized: offset === 12 ? "9007199254740993" : undefined,
      value: reason
        ? null
        : offset === 9
          ? 0
          : Math.round(
              300 +
                80 * Math.sin(i / 5) +
                (i % 7) * 24 +
                (i % 31 === 0 ? 240 : 0),
            ),
    };
  });
}

export const tags: [string, number, number][] = [
  ["Giannis Antetokounmpo", 87, 52],
  ["Khris Middleton", 56, 37],
  ["Damian Lillard", 42, 28],
  ["Thanasis Antetokounmpo", 29, 21],
  ["Jrue Holiday", 25, 18],
  ["Brook Lopez", 19, 15],
  ["Bobby Portis", 16, 10],
  ["Ray Allen", 14, 9],
  ["Kareem Abdul-Jabbar", 11, 7],
  ["Donte DiVincenzo", 3, 2],
];
export const squad: [string, number][] = [
  ["Lulu", 42],
  ["Cipher", 17],
  ["The neighborhood basketball committee", 8],
  ["James", 5],
  ["Uncle Jimmy", 5],
  ["No identity", 1],
];
