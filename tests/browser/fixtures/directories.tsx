import HomieDirectory from "@/app/cardattack/homies/_components/HomieDirectory";
import HomieOverview from "@/app/cardattack/homies/_components/HomieOverview";
import ClanDirectoryPage from "@/app/cardattack/clans/ClanDirectoryPage";
import SetCollectorLandingPage from "@/components/set-collector/SetCollectorLandingPage";
import DataPageShell from "@/components/layout/DataPageShell";

const people = [
  "Giannis Antetokounmpo",
  "Ray Allen",
  "Chris Webber",
  "Oscar Robertson",
  "Kareem Abdul-Jabbar",
  "Jrue Holiday",
  "Glenn Robinson",
  "Michael Redd",
  "Tony Kukoc",
  "Damian Lillard",
];
const teams = [
  "Milwaukee Bucks",
  "Green Bay Packers",
  "Milwaukee Brewers",
  "Chicago Bulls",
  "Sacramento Kings",
  "Detroit Red Wings",
  "San Antonio Spurs",
  "Chicago Cubs",
];
const sports = [
  "basketball",
  "football",
  "baseball",
  "basketball",
  "basketball",
  "hockey",
  "basketball",
  "baseball",
];
const slug = (name: string) => name.toLowerCase().replaceAll(" ", "-");
const ranking = (i: number) => ({
  ranking: i + 1,
  card_count: 1200 - i * 110,
  ranking_at: "2026-12-22",
  difference: 10,
  rank_delta: 1,
  diff_delta: 1,
  trend_rank: "up" as const,
  trend_overall: "up" as const,
  diff_sign_changed: false,
});
function Directory() {
  if (location.pathname.endsWith("clans")) {
    const data = teams.map((name, i) => ({
      ...ranking(i),
      ranking: [4, 2, 3, 1, 1, 6, 7, 8][i],
      clan_id: i + 1,
      name,
      slug: slug(name),
      sport: sports[i],
    }));
    const keys = [...new Set(sports)].sort((a, b) => a.localeCompare(b, "en"));
    const sportTotals = keys
      .map((sport) => ({
        sport,
        teams: data.filter((r) => r.sport === sport).length,
        leader: (() => {
          const group = data
            .filter((r) => r.sport === sport)
            .sort(
              (a, b) => a.ranking - b.ranking || a.name.localeCompare(b.name),
            );
          const best = group[0];
          return best
            ? {
                name: best.name,
                slug: best.slug,
                rank: best.ranking,
                tied:
                  group.filter((r) => r.ranking === best.ranking).length - 1,
              }
            : null;
        })(),
        cards: data.reduce(
          (sum, r) => sum + (r.sport === sport ? r.card_count : 0),
          0,
        ),
      }))
      .sort((a, b) => b.cards - a.cards);
    return (
      <ClanDirectoryPage
        scoreboard={{
          sports: keys,
          sportTotals,
          tracked_clans: data.length,
          total_current_cards: data.reduce((sum, r) => sum + r.card_count, 0),
          number_one_rankings: 2,
        }}
        data={{
          data,
          meta: { page: 1, pageSize: 20, total: data.length, totalPages: 1 },
        }}
      />
    );
  }
  if (location.pathname.endsWith("set-collector")) {
    return (
      <SetCollectorLandingPage
        rows={Array.from({ length: 32 }, (_, i) => {
          const releaseYear = 1990 + i;
          const manufacturer = ["Upper Deck", "Topps", "Panini", "Fleer"][
            i % 4
          ];
          const setName = releaseYear + " " + manufacturer;
          const missing = [1, 1, 2, 3, 4, 5, 5, 6, 7, 8, 9, 10, 0, 11, 12, 3][
            i % 16
          ];
          return {
            id: i + 1,
            setSlug: slug(setName),
            setName,
            releaseYear,
            manufacturer,
            tcdbSetUrl: "https://www.tcdb.com",
            categoryTag: sports[i % 8],
            totalCards: 500,
            snapshotCount: 1,
            cardsMissing: missing,
            cardsOwned: 500 - missing,
            percentComplete: (500 - missing) / 5,
            latestSnapshotDate: "2026-12-22",
          };
        })}
      />
    );
  }
  const rows = people.map((name, i) => ({
    ...ranking(i),
    ranking: i === 9 ? null : i + 1,
    id: i + 1,
    name,
    route_slug: slug(name),
    tag_slug: slug(name),
    drafted: 2000 + i,
    updated_at: null,
  }));
  const tagUsage = people.map((name, i) => ({
    tag: slug(name),
    cardCount: rows[i].card_count,
    rank: rows[i].ranking,
    measured: rows[i].ranking_at,
    name,
    count: [302, 106, 86, 74, 52, 48, 48, 36, 17, 1][i],
    chronicleCount: 10 - i,
    href: "/cardattack/homies/" + slug(name),
  }));
  return (
    <DataPageShell contentClassName="space-y-4">
      <HomieOverview rows={rows} tagUsage={tagUsage} />
      <section aria-labelledby="homie-directory-heading">
        <HomieDirectory initialRows={rows} canUpdate={false} />
      </section>
    </DataPageShell>
  );
}
export default function Directories() {
  return (
    <main
      className={`mx-auto px-4 pt-20 lg:pt-32 ${location.pathname.endsWith("set-collector") ? "max-w-[1184px]" : "max-w-[1016px]"}`}
    >
      <Directory />
    </main>
  );
}
