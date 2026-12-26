import { csv } from "@/components/charts/export";
import { dated } from "@/components/charts/model";
test("quotes labels, neutralizes spreadsheet expressions and preserves exact counts and unknowns", () => {
  const text = csv({
    title: "=SUM(A1)",
    scope: 'Public, "test"',
    series: [{ name: "Views", unit: "views" }],
    rows: [
      dated("2026-01-01", [
        {
          value: null,
          text: "Oversized",
          raw: "9007199254740993",
          status: "Outside plot",
        },
      ]),
      dated("2026-01-02", [
        { value: null, text: "Unverified", status: "Unverified" },
      ]),
    ],
  });
  expect(text).toContain("'=SUM(A1)");
  expect(text).toContain('Public, ""test""');
  expect(text).toContain('"9007199254740993","Outside plot"');
  expect(text).toContain('"","Unverified"');
  expect(text.split("\r\n")).toHaveLength(3);
});
import { previousPeriod } from "@/components/analytics/TrafficChart";
test("previous periods require an equally long adjacent calendar window", () => {
  const rows = [1, 2, 3, 4].map((n) => dated("2026-01-0" + n, []));
  expect(previousPeriod(rows, 2)).toEqual(rows.slice(0, 2));
  expect(previousPeriod(rows, 3)).toEqual([]);
  expect(previousPeriod([rows[0], rows[2]], 1)).toEqual([]);
});
