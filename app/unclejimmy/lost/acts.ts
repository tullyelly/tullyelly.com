import { buildRainbowColourList } from "@/lib/release-section-colours";

const colours = buildRainbowColourList(7);

// IDs belong to the original running order.
export const lostActs = [
  {
    id: "act-i-nikkigirl",
    numeral: "I",
    title: "nikkigirl",
    speaker: "nikkigirl",
  },
  {
    id: "act-ii-unclejimmy",
    numeral: "II",
    title: "unclejimmy",
    speaker: "Uncle Jimmy",
  },
  { id: "act-iii-x-man", numeral: "III", title: "X-MAN", speaker: "Emma" },
  {
    id: "act-iv-noahkopia",
    numeral: "IV",
    title: "Noahkopia",
    speaker: "Emma",
  },
  {
    id: "act-v-rent-free",
    numeral: "V",
    title: "Rent Free",
    speaker: "Uncle Jimmy",
  },
  {
    id: "act-vi-lululemon",
    numeral: "VI",
    title: "Lululemon",
    speaker: "Emma",
  },
  {
    id: "act-vii-transformer",
    numeral: "VII",
    title: "Transformer",
    speaker: "Emma",
  },
].map((act, index) => ({ ...act, colour: colours[index] }));
