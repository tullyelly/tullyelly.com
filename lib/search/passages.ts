import {
  passageHref,
  type Passages,
  type SearchBlock,
} from "../chronicle-passages";
import { normalize } from "./matching";

const normalized = new WeakMap<SearchBlock, string>();
export function findPassages(
  data: Passages | undefined,
  url: string,
  query: string,
) {
  const targets = new Set<string>();
  let excerpt = "";
  let exact = false;
  for (const block of data?.search ?? []) {
    let text = normalized.get(block);
    if (text === undefined) {
      text = normalize(block.text);
      normalized.set(block, text);
    }
    const index = (" " + text + " ").indexOf(" " + query + " ");
    if (index < 0) continue;
    const reference = Boolean(block.reference && text === query);
    if (!excerpt || reference) {
      const start = Math.max(0, index - 62);
      excerpt =
        (start ? "…" : "") +
        block.text.slice(start, start + 180) +
        (block.text.length > start + 180 ? "…" : "");
    }
    exact ||= reference;
    if (
      block.ordinal &&
      data?.sections[block.ordinal - 1]?.ordinal === block.ordinal
    )
      targets.add(passageHref(url, block.ordinal));
  }
  return { excerpt, exact, passages: [...targets] };
}
