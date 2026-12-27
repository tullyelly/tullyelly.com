jest.mock("server-only", () => ({}));
import { getOptimusImageMetadata } from "@/lib/images/optimus-image-metadata";
import { render, screen } from "@testing-library/react";

const mdxImageMock = jest.fn(({ src, alt }: { src: string; alt: string }) => (
  <div data-testid="resolved-image" data-src={src} data-alt={alt} />
));
jest.mock("@/mdx-components", () => ({
  MdxImage: (props: { src: string; alt: string }) => mdxImageMock(props),
}));

import ChronicleImage, {
  resolveChronicleImageSource,
} from "@/components/chronicles/ChronicleImage";

describe("ChronicleImage", () => {
  beforeEach(() => mdxImageMock.mockClear());

  it("resolves an existing relative image through its Chronicle slug", () => {
    render(
      <ChronicleImage
        chronicleSlug="3am"
        src="964402/1-964402.webp"
        alt="Trade cards"
      />,
    );
    expect(screen.getByTestId("resolved-image")).toHaveAttribute(
      "data-src",
      "/images/optimus/3am/964402/1-964402.webp",
    );
  });

  it("preserves an existing root-relative image source", () => {
    render(
      <ChronicleImage
        chronicleSlug="another-chronicle"
        src="/images/optimus/avenue-q/selfie.webp"
        alt="Mom and Sarah"
      />,
    );
    expect(screen.getByTestId("resolved-image")).toHaveAttribute(
      "data-src",
      "/images/optimus/avenue-q/selfie.webp",
    );
    expect(screen.getByTestId("resolved-image")).toHaveAttribute(
      "data-alt",
      "Mom and Sarah",
    );
  });

  it("uses the standardized administrator message for missing images", () => {
    render(
      <ChronicleImage
        chronicleSlug="tcdb-partners"
        src="definitely-missing.webp"
        alt="Missing image"
      />,
    );
    expect(
      screen.getByText(
        "Image unavailable: Missing image. Please contact the site administrator.",
      ),
    ).toBeInTheDocument();
    expect(mdxImageMock).not.toHaveBeenCalled();
  });

  it("rejects unsafe relative paths without throwing", () => {
    expect(
      resolveChronicleImageSource("tcdb-partners", "../x.webp"),
    ).toBeNull();
  });
});

test("encoded spaces resolve to the same image dimensions while preserving the public URL", () => {
  const literal = "/images/optimus/roadwork rappin.webp";
  const encoded = "/images/optimus/roadwork%20rappin.webp";
  expect(resolveChronicleImageSource("any", encoded)).toBe(encoded);
  expect(resolveChronicleImageSource("any", literal)).toBe(literal);
  expect(getOptimusImageMetadata(encoded)).toEqual({
    width: 1200,
    height: 1200,
  });
  expect(getOptimusImageMetadata(encoded)).toEqual(
    getOptimusImageMetadata(literal),
  );
  render(<ChronicleImage chronicleSlug="any" src={encoded} alt="Roadwork" />);
  expect(screen.getByTestId("resolved-image")).toHaveAttribute(
    "data-src",
    encoded,
  );
  expect(
    resolveChronicleImageSource("any", "/images/optimus/%2e%2e/missing.webp"),
  ).toBeNull();
});

test("the same relative Markdown filename retains its full Chronicle identity", () => {
  for (const slug of ["bonnie", "i-got-next"]) {
    const src = resolveChronicleImageSource(slug, "dependabots.webp");
    expect(src).toBe(`/images/optimus/${slug}/dependabots.webp`);
    expect(getOptimusImageMetadata(src!)).toEqual({
      width: 1536,
      height: 1024,
    });
  }
  expect(
    resolveChronicleImageSource("unmapped-post", "dependabots.webp"),
  ).toBeNull();
});
