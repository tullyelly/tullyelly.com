import { lostActs } from "./acts";
import { homeward } from "./paintings";

export default function FamLink({ slug }: { slug: string }) {
  const painting = Object.values(homeward).find((p) => p.fam === slug);
  if (!painting) return null;
  const act = lostActs[painting.number - 1];
  return (
    <a
      className="link-blue underline underline-offset-4 focus-visible:outline-2"
      href={`/unclejimmy/lost#${act.id}`}
    >
      lost. · Act {act.numeral} · {act.title}
    </a>
  );
}
