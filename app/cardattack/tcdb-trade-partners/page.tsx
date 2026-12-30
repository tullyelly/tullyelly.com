import DataPageShell from "@/components/layout/DataPageShell";
import DirectoryComparison from "@/components/layout/DirectoryComparison";
import OverviewProfileLink from "@/components/directory/OverviewProfileLink";
import { fmtDate } from "@/lib/datetime";

import { buildMetadata } from "@/lib/seo/builders";
import { canonicalFor } from "@/lib/seo/url";
import { listTcdbTradePartnersFromDb } from "@/lib/tcdb-trade-partners-db";
import TcdbTradePartnerListClient from "./_components/TcdbTradePartnerListClient";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const metadata = buildMetadata({
  title: "TCDb Trade Partners",
  description:
    "Trade history, card totals, interests, and completed sets for tullyelly TCDb trade partners.",
  canonical: canonicalFor("/cardattack/tcdb-trade-partners"),
  robots: { index: true, follow: true },
});

export default async function Page() {
  const partners = await listTcdbTradePartnersFromDb();
  return (
    <DataPageShell width="wide">
      <DirectoryComparison
        title="TCDb Trade Partners"
        description="Explore the people behind the trades and the sets they helped complete."
        statsLabel="Trading totals"
        stats={[
          { label: "Partners", value: partners.length },
          {
            label: "Trades",
            value: partners.reduce((sum, p) => sum + p.tradeCount, 0),
          },
          {
            label: "Cards sent",
            value: partners.reduce((sum, p) => sum + p.cardsSent, 0),
          },
          {
            label: "Cards received",
            value: partners.reduce((sum, p) => sum + p.cardsReceived, 0),
          },
        ]}
        comparison="Frequent partners"
        scope="Recorded trades per partner across the directory."
        unit="trades"
        visitKey="partner-trades"
        choices={partners.map((p) => ({
          id: String(p.id),
          name: p.tcdbUsername,
          value: p.tradeCount,
          details: (
            <>
              <OverviewProfileLink
                directory="/cardattack/tcdb-trade-partners"
                href={"/cardattack/tcdb-trade-partners/" + p.id}
              >
                Open {p.tcdbUsername} history
              </OverviewProfileLink>
              <p>
                {p.tradeCount} trades · {p.cardsSent} sent · {p.cardsReceived}{" "}
                received
              </p>
              <p>
                Latest trade{" "}
                {p.latestTradeDate ? fmtDate(p.latestTradeDate) : "unavailable"}
              </p>
            </>
          ),
        }))}
      />
      <section className="space-y-4" aria-labelledby="trade-partners-heading">
        <h2 className="sr-only" id="trade-partners-heading">
          Trade Partners
        </h2>
        <TcdbTradePartnerListClient rows={partners} />
      </section>
    </DataPageShell>
  );
}
