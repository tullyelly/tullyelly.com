import {
  count,
  dated,
  measured,
  nearest,
  ticks,
} from "@/components/charts/model";
test("preserves calendar distance and selects closely spaced snapshots", () => {
  const rows = ["2026-01-01", "2026-07-17", "2026-07-25"].map((id) =>
    dated(id, [measured(1, "card")]),
  );
  expect((rows[1].x - rows[0].x) / (rows[2].x - rows[1].x)).toBeCloseTo(
    197 / 8,
  );
  expect(nearest(rows, 0.96)).toBe(rows[1]);
  expect(ticks(rows, 2)).toEqual([rows[0].x, rows[2].x]);
  expect(rows[0].tick).toBe("Jan 1");
});
test("distinguishes zero, missing and unsafe counts", () => {
  expect(measured(0, "cards").text).toBe("0 cards");
  expect(measured(null, "cards").value).toBeNull();
  expect(measured(Number.MAX_SAFE_INTEGER + 1, "cards").value).toBeNull();
  expect(count(BigInt("9007199254740993"))).toBe("9,007,199,254,740,993");
});
