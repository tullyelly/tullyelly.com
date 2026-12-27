type Destination = {
  hint: string;
  synonyms?: readonly string[];
};

// Look up only an existing destination. Visibility belongs to the menu loader.
const vocabulary: Readonly<Record<string, Destination>> = {
  "/shaolin": { hint: "Stories from the dojo", synonyms: ["blog", "journal"] },
  "/mark2": { hint: "Plans and prototypes" },
  "/mark2/shaolin-scrolls": { hint: "Release dates and status" },
  "/cardattack": {
    hint: "Trading cards and trades",
    synonyms: ["trading cards", "sports cards", "card collecting"],
  },
  "/cardattack/homies": {
    hint: "Players on the cards",
    synonyms: ["athletes", "players"],
  },
  "/cardattack/clans": { hint: "Sports teams", synonyms: ["teams"] },
  "/cardattack/categories": { hint: "Card counts and rankings" },
  "/cardattack/hof": { hint: "Trade partners who finished sets" },
  "/theabbott": {
    hint: "Music and artists",
    synonyms: ["music", "hip-hop", "rap"],
  },
  "/theabbott/crates": {
    hint: "Albums and songs",
    synonyms: ["records", "tracks"],
  },
  "/theabbott/homies": {
    hint: "Music artists",
    synonyms: ["musicians", "rappers", "singers"],
  },
  "/theabbott/clans": { hint: "Music groups", synonyms: ["bands"] },
  "/unclejimmy": { hint: "Family, hobbies and reviews" },
  "/unclejimmy/fam": { hint: "People and family stories" },
  "/unclejimmy/squads": { hint: "Groups and their members" },
  "/unclejimmy/table-schema": {
    hint: "Restaurant reviews",
    synonyms: ["dining", "food reviews", "places to eat"],
  },
  "/unclejimmy/call-a-save-point": {
    hint: "Video game reviews",
    synonyms: ["video games", "gaming", "videogames"],
  },
  "/unclejimmy/bricks": {
    hint: "LEGO builds",
    synonyms: ["LEGO", "brick sets"],
  },
  "/unclejimmy/golden-age": {
    hint: "Antique shop reviews",
    synonyms: ["antiques"],
  },
  "/tullyelly": { hint: "Site experiments and history" },
  "/tullyelly/ruins": { hint: "Past homepages" },
  "/credits": { hint: "Credits and thanks" },
};

export function destinationCopy(href?: string): Destination | undefined {
  const path = href?.split(/[?#]/, 1)[0].replace(/\/$/, "");
  return path?.startsWith("/") ? vocabulary[path] : undefined;
}
