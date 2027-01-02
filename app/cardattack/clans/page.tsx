import { makeListGenerateMetadata } from "@/lib/seo/factories";
import { TCDB_CLAN_RANKINGS_PATH } from "@/lib/tcdb-clan-routes";
import {
  renderTcdbClanRankingsPage,
  type ClanSearchParams,
} from "./renderTcdbClanRankingsPage";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const generateMetadata = makeListGenerateMetadata({
  path: TCDB_CLAN_RANKINGS_PATH,
  title: "cardattack; clans",
  description:
    "CardAttack clan collections; review current cards, TCDb rankings, and collection growth.",
});

type PageProps = {
  searchParams: Promise<ClanSearchParams | undefined>;
};

export default async function Page({ searchParams }: PageProps) {
  return renderTcdbClanRankingsPage(searchParams);
}
