import type { Passage } from "@/lib/chronicle-passages";
import { getReleaseSectionAnchorId } from "@/lib/release-section-anchor";

export function ChronicleContents({ sections = [] }: { sections?: Passage[] }) {
  if (sections.length < 2) return null;
  return (
    <details className="my-4 rounded-lg border px-3 text-sm">
      <summary className="cursor-pointer py-3 font-semibold focus-visible:outline">
        In this Chronicle
      </summary>
      <nav aria-label="In this Chronicle">
        <ol className="list-decimal pb-2 pl-6">
          {sections.map(({ ordinal, heading, trade, persona }) => (
            <li key={ordinal}>
              <a
                className="link-blue block break-words py-2 focus-visible:outline"
                href={"#" + getReleaseSectionAnchorId(ordinal)}
              >
                <span className="sr-only">Section {ordinal}, </span>
                {persona}
                {trade ? " · Trade #" + trade : heading ? " · " + heading : ""}
              </a>
            </li>
          ))}
        </ol>
      </nav>
    </details>
  );
}
