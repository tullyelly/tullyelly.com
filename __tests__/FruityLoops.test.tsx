import { useHasReducedMotion } from "@/hooks/use-has-reduced-motion";
jest.mock("@/hooks/use-has-reduced-motion", () => ({
  useHasReducedMotion: jest.fn().mockReturnValue(false),
}));
import { fireEvent, render, screen } from "@testing-library/react";

import FruityLoops from "@/components/FruityLoops";

describe("FruityLoops", () => {
  it("matches markdown image desktop width behavior while keeping full-width rendering", () => {
    const { container } = render(<FruityLoops loop="examples/example.webp" />);

    const wrapper = container.firstElementChild as HTMLDivElement;
    expect(wrapper).toHaveClass("mx-auto", "w-full", "md:max-w-[520px]");

    const image = screen.getByAltText("looped animation");
    expect(image).toHaveAttribute("loading", "lazy");
    expect(image).toHaveClass("w-full");
    expect(image).not.toHaveClass("max-w-3xl");
  });

  it("resolves reusable Fruity Loops assets", () => {
    render(<FruityLoops loop="wu-tang" />);

    expect(screen.getByAltText("looped animation")).toHaveAttribute(
      "src",
      "/images/optimus/fruity-loops/wu-tang.webp",
    );
  });

  it("resolves another shared Fruity Loops asset", () => {
    render(<FruityLoops loop="67-kid" />);

    const image = screen.getByAltText("looped animation");
    expect(image).toHaveAttribute(
      "src",
      "/images/optimus/fruity-loops/67-kid.webp",
    );
    expect(image).toHaveAttribute("width", "480");
    expect(image).toHaveAttribute("height", "480");
    expect(image).toHaveAttribute("sizes", "(max-width: 768px) 100vw, 520px");
    expect(image).toHaveAttribute("decoding", "async");
  });

  it("resolves one-off relative Optimus assets without changing the extension", () => {
    render(<FruityLoops loop="aau-nationals/wu-tang.webp" alt="wu-tang" />);

    expect(screen.getByAltText("wu-tang")).toHaveAttribute(
      "src",
      "/images/optimus/aau-nationals/wu-tang.webp",
    );
  });

  it("resolves one-off Optimus assets", () => {
    render(<FruityLoops loop="tcdb/serve.webp" />);

    expect(screen.getByAltText("looped animation")).toHaveAttribute(
      "src",
      "/images/optimus/tcdb/serve.webp",
    );
  });

  it("preserves the supplied extension for slash-containing sources", () => {
    render(<FruityLoops loop="examples/animation.gif" />);

    expect(screen.getByAltText("looped animation")).toHaveAttribute(
      "src",
      "/images/optimus/examples/animation.gif",
    );
  });
});

test("reduced motion loops remain independent and unloaded until activated", () => {
  jest.mocked(useHasReducedMotion).mockReturnValue(true);
  const { container } = render(
    <>
      <FruityLoops loop="wu-tang" alt="Wu Tang" />
      <FruityLoops loop="tcdb/serve.webp" alt="Serve" />
    </>,
  );
  expect(container.querySelector("img")).toBeNull();
  fireEvent.click(
    screen.getByRole("button", { name: "Play animation: Wu Tang" }),
  );
  expect(screen.getByAltText("Wu Tang")).toHaveAttribute(
    "src",
    "/images/optimus/fruity-loops/wu-tang.webp",
  );
  expect(
    screen.getByRole("button", { name: "Play animation: Serve" }),
  ).toBeInTheDocument();
  expect(container.querySelectorAll("img")).toHaveLength(1);
  jest.mocked(useHasReducedMotion).mockReturnValue(false);
});
