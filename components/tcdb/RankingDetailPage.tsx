import ShareButton from "@/components/share/ShareButton";
import type { ReactNode } from "react";
import Link from "next/link";
import DirectoryReturnLink from "@/components/directory/DirectoryReturnLink";
import { Card } from "@ui";
import FullBleedPage from "@/components/layout/FullBleedPage";
import TrendPill from "@/components/tcdb/TrendPill";
import { fmtDate } from "@/lib/datetime";
import { tcdbTradePageThemeVars } from "@/lib/tcdb-theme";
import { cn } from "@/lib/utils";

type RankingDetailField = {
  label: string;
  value: ReactNode;
};

type RankingDetailFieldGroup = {
  title?: string;
  fields: RankingDetailField[];
  content?: ReactNode;
};

type RankingDetailPageProps = {
  title: string;
  sharePath?: string;
  eyebrow: string;
  fields?: RankingDetailField[];
  fieldGroups?: RankingDetailFieldGroup[];
  navigation?: ReactNode;
  children?: ReactNode;
  listHref?: string;
  listLabel?: string;
  topHref?: string;
  topLabel?: string;
  summaryLayout?: "default" | "compact";
  summaryContent?: ReactNode;
};

const integerFormatter = new Intl.NumberFormat("en-US");
const signedFormatter = new Intl.NumberFormat("en-US", {
  signDisplay: "always",
});

const topLinkClassName =
  "inline-flex h-12 shrink-0 items-center rounded-full border border-white bg-white px-4 text-sm font-semibold leading-none text-[color:var(--trade-blue)] shadow-sm transition hover:bg-[color:var(--trade-blue-soft)]";
const headerMetaClassName =
  "inline-flex min-h-10 max-w-full [overflow-wrap:anywhere] items-center rounded-full border border-white/35 px-4 text-sm font-semibold uppercase leading-none text-white/80";
const summaryLabelClassName =
  "text-[0.68rem] font-semibold uppercase leading-tight opacity-75 md:text-[0.72rem] xl:whitespace-nowrap";

function renderSummaryLabel(label: string) {
  if (label === "TCDb Rank") {
    return (
      <>
        <span className="normal-case">TCDb</span> RANK
      </>
    );
  }

  return label;
}

export function formatRankingNumber(value: number | null | undefined): string {
  if (value == null) return "Not available";
  return integerFormatter.format(value);
}

export function formatRankingSigned(value: number | null | undefined): string {
  if (value === null || value === undefined) return "Not available";
  return signedFormatter.format(value);
}

export function formatRankingDate(value: string | null | undefined): string {
  return value ? fmtDate(value, "America/Chicago", "long") : "Not available";
}

export function formatBoolean(value: boolean): string {
  return value ? "Yes" : "No";
}

export function rankingTrendField(trend: "up" | "down" | "flat") {
  return <TrendPill trend={trend} />;
}

export default function RankingDetailPage({
  title,
  sharePath,
  eyebrow,
  fields,
  fieldGroups,
  navigation,
  children,
  listHref,
  listLabel,
  topHref = "/cardattack/homies",
  topLabel = "Back to homies",
  summaryLayout = "default",
  summaryContent,
}: RankingDetailPageProps) {
  const groups =
    fieldGroups && fieldGroups.length > 0
      ? fieldGroups
      : [{ fields: fields ?? [], content: summaryContent }];
  const listLink =
    listHref && listLabel ? { href: listHref, label: listLabel } : null;
  const isCompactSummary = summaryLayout === "compact";

  return (
    <FullBleedPage width="wide">
      <div
        className="space-y-4 px-1 py-4 md:px-2"
        style={tcdbTradePageThemeVars}
      >
        <section className="overflow-hidden rounded-[28px] bg-[linear-gradient(135deg,var(--trade-rust)_0%,var(--trade-rust-deep)_100%)] text-[color:var(--trade-off-white)] shadow-sm">
          <div className="grid min-w-0 gap-4 px-4 py-5 md:grid-cols-[auto_minmax(0,1fr)_minmax(0,30%)] md:items-center md:px-6">
            <div className="flex min-w-0 justify-start">
              <DirectoryReturnLink
                directory={topHref}
                className={`${topLinkClassName} m-0`}
              >
                {topLabel}
              </DirectoryReturnLink>
            </div>
            <div className="min-w-0">
              <h1 className="!m-0 min-w-0 [overflow-wrap:anywhere] text-2xl font-semibold leading-tight md:text-4xl">
                {title}
              </h1>
            </div>
            <div className="flex min-w-0 flex-wrap items-center gap-3">
              <span className={headerMetaClassName}>{eyebrow}</span>
              {sharePath ? (
                <ShareButton
                  path={sharePath}
                  title={title}
                  className={topLinkClassName}
                />
              ) : null}
              {listLink ? (
                <Link
                  href={listLink.href}
                  className={`${topLinkClassName} whitespace-nowrap`}
                >
                  {listLink.label}
                </Link>
              ) : null}
            </div>
          </div>
        </section>
        {navigation}

        <div className="space-y-5">
          {groups.map((group, index) => (
            <Card
              as="section"
              id={`collection-summary-${index}`}
              key={group.title ?? index}
              className="border-[color:var(--trade-border)] bg-[color:var(--trade-off-white)]"
            >
              {group.title ? (
                <h2 className="mb-3 text-xl font-semibold text-[color:var(--trade-charcoal)]">
                  {group.title}
                </h2>
              ) : null}
              <dl
                className={cn(
                  "grid gap-px overflow-hidden rounded-xl border border-[color:var(--trade-border)] bg-[color:var(--trade-border)] sm:grid-cols-2",
                  isCompactSummary ? "xl:grid-cols-6" : "xl:grid-cols-5",
                )}
              >
                {group.fields.map((field) => (
                  <div
                    key={field.label}
                    className={cn(
                      "min-w-0 bg-[color:var(--trade-off-white)] px-3.5 py-3 md:px-4 md:py-3.5",
                      isCompactSummary ? "xl:px-3" : null,
                    )}
                  >
                    <dt className={summaryLabelClassName}>
                      {renderSummaryLabel(field.label)}
                    </dt>
                    <dd className="mt-2 flex min-h-[2.25rem] min-w-0 items-center text-sm font-semibold leading-snug text-[color:var(--trade-charcoal)]">
                      {field.value}
                    </dd>
                  </div>
                ))}
              </dl>
              {group.content ? (
                <div className="mt-4 border-t border-[color:var(--trade-border)] pt-4">
                  {group.content}
                </div>
              ) : null}
            </Card>
          ))}
          {children}
        </div>
      </div>
    </FullBleedPage>
  );
}
