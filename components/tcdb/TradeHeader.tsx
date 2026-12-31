import ShareButton from "@/components/share/ShareButton";
import DirectoryReturnLink from "@/components/directory/DirectoryReturnLink";
const topLinkClassName =
  "inline-flex items-center rounded-full border border-white bg-white px-3 py-1.5 text-sm font-semibold leading-snug text-[color:var(--trade-blue)] shadow-sm transition hover:bg-[color:var(--trade-blue-soft)]";

export default function TradeHeader({ tradeId }: { tradeId: string }) {
  const title = `TCDb Trade ${tradeId}`;
  return (
    <div className="space-y-2 md:grid md:grid-cols-[1fr_minmax(0,1.5fr)_1fr] md:items-center md:gap-x-4 md:space-y-0">
      <DirectoryReturnLink
        directory="/cardattack/tcdb-trades"
        className={`${topLinkClassName} whitespace-nowrap md:justify-self-start`}
      >
        ← Back to TCDb trades
      </DirectoryReturnLink>
      <h1 className="!m-0 min-w-0 break-words text-[1.275rem] font-bold leading-none md:px-4 md:text-center md:text-[1.575rem]">
        {title}
      </h1>

      <ShareButton
        path={`/cardattack/tcdb-trades/${tradeId}`}
        title={title}
        className={`${topLinkClassName} md:justify-self-end`}
      />
    </div>
  );
}
