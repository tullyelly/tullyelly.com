import { destinationCopy } from "@/lib/menu/destination-copy";

it.each([
  ["/cardattack/homies", "Players on the cards"],
  ["/cardattack/clans", "Sports teams"],
  ["/theabbott/homies", "Music artists"],
  ["/theabbott/clans", "Music groups"],
  ["/unclejimmy/table-schema/?q=food", "Restaurant reviews"],
  ["/unclejimmy/bricks#sets", "LEGO builds"],
])("uses the exact destination for %s", (href, hint) => {
  expect(destinationCopy(href)?.hint).toBe(hint);
});

it.each([
  undefined,
  "/unknown",
  "/theabbott/homies/42",
  "https://example.org/cardattack",
])("leaves %s alone", (href) => expect(destinationCopy(href)).toBeUndefined());
