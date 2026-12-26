import type { Passages } from "@/lib/chronicle-passages";

// Inject only the generated fixture metadata, never raw or compiled MDX.
declare const STORY_FIXTURE: {
  title: string;
  url: string;
  date: string;
  summary: string;
  passages: Passages;
};
export const allPosts = [STORY_FIXTURE];
