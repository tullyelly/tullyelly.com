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

test("server gallery labels use the folder itself or authored label", async () => {
  const george = await Carousel({ folder: "appleton-east/george" });
  const jeff = await Carousel({ folder: "appleton-east/jeff" });
  expect(george?.props.label).toBe("george");
  expect(george?.props.slides).toHaveLength(2);
  expect(jeff?.props.label).toBe("jeff");
  expect(jeff?.props.slides).toHaveLength(3);
  expect(
    (
      await Carousel({
        folder: "appleton-east/george",
        altPrefix: "Family portraits",
      })
    )?.props.label,
  ).toBe("Family portraits");
});

test.each(["bonnie", "i-got-next"])(
  "the %s carousel includes its own Dependabots artwork only",
  async (slug) => {
    const gallery = await Carousel({ folder: slug });
    const matches = gallery?.props.slides.filter((slide: { src: string }) =>
      slide.src.endsWith("/dependabots.webp"),
    );
    expect(matches).toEqual([
      {
        src: `/images/optimus/${slug}/dependabots.webp`,
        width: 1536,
        height: 1024,
        alt: "dependabots",
      },
    ]);
  },
);

test("descriptions follow filenames across folder order and preserve prefix fallback", async () => {
  const gallery = await Carousel({
    folder: "birthday-weekend/serve",
    altPrefix: "Game",
    descriptions: JSON.stringify({
      "serve-13.webp": { alt: "Ready", caption: "First point" },
      "../other.webp": { caption: "Ignore" },
      "missing.webp": { alt: "Ignore" },
    }),
  });
  expect(gallery?.props.slides[5]).toMatchObject({
    alt: "Ready",
    caption: "First point",
  });
  expect(gallery?.props.slides[0].alt).toMatch(/^Game:/);
  expect(JSON.stringify(gallery?.props.slides)).not.toContain("Ignore");
  expect(
    (
      await Carousel({
        folder: "birthday-weekend/serve",
        descriptions: "invalid",
      })
    )?.props.slides,
  ).toHaveLength(8);
});
