import type { Post } from "contentlayer/generated";
import type { Passages } from "@/lib/chronicle-passages";
import type { ImageSlide } from "@/lib/images/image-slide";
// Only public metadata, no raw or compiled MDX.
declare const STORY_FIXTURE: (Omit<Post, "passages"> & {
  passages: Passages;
})[];
declare const SLIDES: ImageSlide[];
export const allPosts = STORY_FIXTURE;
export const slides = SLIDES;
