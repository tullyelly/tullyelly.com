/** @jest-environment node */
import Carousel from "@/components/media/FolderImageCarousel.server";
import { naturalImageOrder } from "@/lib/images/natural-image-order";
jest.mock("server-only", () => ({}));
jest.mock("@/components/media/FolderImageCarousel", () => ({
  __esModule: true,
  default: () => null,
}));

test("birthday serve carousel passes natural order to both thumbnail and viewer", async () => {
  const element = await Carousel({ folder: "birthday-weekend/serve" });
  const sources = element?.props.slides.map(
    (slide: { src: string }) => slide.src,
  );
  expect(sources).toEqual(
    [2, 3, 4, 5, 8, 13, 18, 27].map(
      (number) => `/images/optimus/birthday-weekend/serve/serve-${number}.webp`,
    ),
  );
});

test("numeric ties are deterministic and nested paths stay grouped", () => {
  expect(
    ["b/1.webp", "a/10.webp", "a/2.webp", "a/02.webp"].sort(naturalImageOrder),
  ).toEqual(["a/02.webp", "a/2.webp", "a/10.webp", "b/1.webp"]);
});
