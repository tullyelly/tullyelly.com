import { buildRainbowColourList } from "@/lib/release-section-colours";

const colours = buildRainbowColourList(7);

// IDs belong to the original running order, including acts not yet authored.
export const lostActs = [
  { id: "act-i-nikkigirl", numeral: "I", title: "nikkigirl" },
  { id: "act-ii-unclejimmy", numeral: "II", title: "unclejimmy" },
  { id: "act-iii-x-man", numeral: "III", title: "X-MAN" },
  { id: "act-iv-noahkopia", numeral: "IV", title: "Noahkopia" },
  { id: "act-v-rent-free", numeral: "V", title: "Rent Free" },
  { id: "act-vi-lululemon", numeral: "VI", title: "Lululemon" },
  { id: "act-vii-transformer", numeral: "VII", title: "Transformer" },
].map((act, index) => ({ ...act, colour: colours[index] }));
