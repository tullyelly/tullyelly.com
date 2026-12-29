import {
  passageHref,
  type Passages,
  type SearchBlock,
} from "../chronicle-passages";
import { normalize } from "./matching";

// Normalization can collapse punctuation and combining marks. Translate the
// matching word position back to the authored text before clipping the excerpt.
function excerptAt(text: string, folded: string, index: number) {
  if (text.length <= 180) return text;
  const word = folded.slice(0, index).split(" ").length - 1;
  let position = 0;
  let offset = 0;
  for (const token of text.matchAll(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*/gu)) {
    if (position++ === word) {
      offset = token.index;
      break;
    }
  }
  const start = offset < 62 ? 0 : text.lastIndexOf(" ", offset - 62) + 1;
  const end = start + 180;
  return (
    (start ? "…" : "") + text.slice(start, end) + (end < text.length ? "…" : "")
  );
}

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
      excerpt = excerptAt(block.text, text, index);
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
