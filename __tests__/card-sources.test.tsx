import { render, screen } from "@testing-library/react";
import { randomUUID } from "node:crypto";
import { cardHistory, CardSources } from "@/components/experiences/CardSources";
test.each(["homie", "clan", "category", "set"] as const)(
  "one %s measurement with two sources, reachable from either side",
  (kind) => {
    const measurement = {
      id: "8",
      public: true,
      name: "Collection",
      slug: "example",
      on: "2026-05-16",
      balance: 108,
      kind,
    };
    const shop = {
      public: true,
      name: "Great Lakes",
      slug: "great-lakes",
      id: "1",
      on: "2026-05-12",
      kind: "lcs" as const,
    };
    const trade = {
      ...shop,
      kind: "trade" as const,
      slug: "899599",
      id: "2",
      name: "Trade",
    };
    const first = {
      measurement,
      source: shop,
      quantity: 5,
      batch: randomUUID(),
      confirmed: true,
    };
    const rows = [
      first,
      first,
      { ...first, batch: randomUUID(), quantity: 3, source: trade },
      { ...first, batch: randomUUID(), source: { ...shop, public: false } },
    ];
    const projected = cardHistory(rows, measurement);
    expect(projected).toHaveLength(1);
    expect(
      [...projected[0].sources.values()].reduce(
        (n, s) => n + (s.quantity ?? 0),
        0,
      ),
    ).toBe(8);
    for (const source of [shop, trade])
      expect(cardHistory(rows, source)[0].sources.size).toBe(1);
    render(<CardSources rows={projected} />);
    expect(screen.getAllByRole("link")).toHaveLength(3);
    expect(screen.getByText(/108 owned/)).toBeTruthy();
  },
);
