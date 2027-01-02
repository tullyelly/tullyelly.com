import { buildMetadata } from "./builders";
import type { OgImageInput } from "./types";
export function buildChronicleMetadata(input: {
  title: string;
  summary: string;
  canonical?: string;
  ogImage?: OgImageInput;
}) {
  return buildMetadata({
    ...input,
    description: input.summary,
    type: "article",
    preview: "Shaolin Chronicles",
  });
}
