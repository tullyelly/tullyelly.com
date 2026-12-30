export function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export function scoreFields(
  title: string,
  keywords: string[],
  context: string[],
  needle: string,
) {
  const name = normalize(title);
  if (name === needle) return 120;
  const terms = keywords.map(normalize);
  if (terms.includes(needle)) return 100;
  const words = needle.split(" ");
  const phrase = " " + needle + " ";
  if ((" " + name + " ").includes(phrase)) return 90;
  if (terms.some((term) => (" " + term + " ").includes(phrase))) return 80;
  const fields = [name, ...terms, ...context.map(normalize)];
  if (fields.some((field) => (" " + field + " ").includes(phrase))) return 60;
  const tokens = fields.join(" ").split(" ");
  return words.every((word) =>
    tokens.some((token) =>
      /\d/.test(word) ? token === word : token.startsWith(word),
    ),
  )
    ? 40
    : 0;
}

// Only unambiguous one-edit corrections in a small public vocabulary.
export function correctionFor(query: string, vocabulary: string[]) {
  if (!/^[a-z]{5,24}$/.test(query)) return;
  const candidates = new Map<string, string>();
  for (const value of vocabulary) {
    for (const word of value.split(/[\s-]+/)) {
      const token = normalize(word);
      if (token === query) return;
      if (Math.abs(token.length - query.length) > 1 || !/^[a-z]+$/.test(token))
        continue;
      let i = 0;
      while (token[i] === query[i]) i++;
      if (
        token.slice(i + Number(token.length >= query.length)) ===
        query.slice(i + Number(query.length >= token.length))
      ) {
        candidates.set(token, word);
        if (candidates.size > 1) return;
      }
    }
  }
  return candidates.values().next().value;
}
