import { fireEvent, render, screen } from "@testing-library/react";
import { InfinityStone } from "@/components/stones/InfinityStone";
import { sampleCard } from "../tests/browser/fixtures/stone-card";
import remote from "@/lib/images/optimus-remote.json";

test("sample certificate is separate from the edition and reserves intrinsic dimensions", () => {
  render(<InfinityStone card={sampleCard} />);
  expect(screen.getByText("1/1")).toBeVisible();
  expect(screen.getByText(/Sample · DEMO-017/)).toBeVisible();
  const image = screen.getByAltText(sampleCard.artwork.alt);
  expect(image).toHaveAttribute("width", "640");
  expect(image).toHaveAttribute("height", "800");
  fireEvent.error(image);
  expect(screen.getByText("Artwork unavailable")).toBeVisible();
  expect(screen.getByText(sampleCard.artwork.alt)).toBeVisible();
});
test("uses logical paths for remote images and rejects outside URLs", () => {
  const art = {
    ...sampleCard.artwork,
    src: remote[0].src,
    focal: { x: 35, y: 75 },
  };
  const { rerender } = render(
    <InfinityStone card={{ ...sampleCard, artwork: art }} />,
  );
  expect(
    decodeURIComponent(screen.getByRole("img").getAttribute("src")!),
  ).toContain(art.src);
  expect(screen.getByRole("img")).toHaveStyle({ objectPosition: "35% 75%" });
  rerender(
    <InfinityStone
      card={{
        ...sampleCard,
        artwork: { ...art, src: "https://example.org/number.webp" },
      }}
    />,
  );
  expect(screen.queryByRole("img")).toBeNull();
});
