import { lostActs } from "./acts";
import { homeward } from "./paintings";

export default function FamLink({ slug }: { slug: string }) {
  const painting = Object.values(homeward).find((p) => p.fam === slug);
  if (!painting && slug !== "nikkigirl") return null;
  const act = painting && lostActs[painting.number - 1];
  return (
    <a
      className="link-blue underline underline-offset-4 focus-visible:outline-2"
      href={act ? `/unclejimmy/lost#${act.id}` : "/unclejimmy/lost"}
    >
      {act
        ? `lost. · Act ${act.numeral} · ${act.title}`
        : "lost. for nikkigirl"}
    </a>
  );
}
