import { InfinityStone } from "@/components/stones/InfinityStone";
import { readStone } from "@/lib/stone-reader";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";
const title = "Infinity Stone";
const description = "A collectible from tullyelly.";
export const metadata: Metadata = {
  title,
  description,
  referrer: "no-referrer",
  robots: { index: false, follow: false, noarchive: true },
  openGraph: { title, description },
  twitter: { card: "summary", title, description },
};
const messages = {
  missing: "This card is unavailable.",
  retired: "This card has been retired.",
  outage: "Cards are temporarily unavailable. Please try again later.",
};
export default async function StonePage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const gift = await readStone(code);
  return (
    <section
      data-recent-history-exclude
      aria-label={title}
      className="mx-auto max-w-md px-4 py-8"
    >
      {gift.state === "ready" ? (
        <InfinityStone
          key={
            "serial" in gift.card.certificate
              ? gift.card.certificate.serial
              : gift.card.certificate.sample
          }
          card={gift.card}
          destination={gift.destination}
        />
      ) : (
        <p>{messages[gift.state]}</p>
      )}
    </section>
  );
}
