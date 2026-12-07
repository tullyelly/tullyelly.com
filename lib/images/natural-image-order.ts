const collator = new Intl.Collator("en", {
  numeric: true,
  sensitivity: "variant",
});
const lexical = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

export function naturalImageOrder(a: string, b: string): number {
  const left = a.split("/");
  const right = b.split("/");
  for (let index = 0; index < Math.min(left.length, right.length); index++) {
    const order =
      collator.compare(left[index], right[index]) ||
      lexical(left[index], right[index]);
    if (order) return order;
  }
  return left.length - right.length;
}
