import { render, screen } from "@testing-library/react";
import YouTubeVideo, {
  type YouTubeVideoProps,
} from "@/components/mdx/YouTubeVideo";

describe("YouTubeVideo", () => {
  it.each([true, false, 42, {}, [], null])(
    "ignores non-string MDX titles (%p) while preserving the embed and artist",
    (value) => {
      const props = {
        id: "1eWdbMBYlH4",
        tag: "doom",
        song: value,
        album: value,
      } as unknown as YouTubeVideoProps;

      render(<YouTubeVideo {...props} />);

      expect(screen.getByTitle("DOOM")).toBeInTheDocument();
      expect(screen.getByText("DOOM")).toBeInTheDocument();
      expect(screen.queryByText("song:")).not.toBeInTheDocument();
      expect(screen.queryByText("album:")).not.toBeInTheDocument();
    },
  );

  it("keeps the existing embed behavior intact", () => {
    const { container } = render(
      <YouTubeVideo
        id="gSJeHDlhYls"
        orientation="portrait"
        loop
        className="custom-video"
      />,
    );

    const iframe = screen.getByTitle("YouTube video player");
    expect(iframe).toHaveAttribute(
      "src",
      expect.stringContaining(
        "https://www.youtube-nocookie.com/embed/gSJeHDlhYls?",
      ),
    );
    expect(iframe).toHaveAttribute("src", expect.stringContaining("loop=1"));
    expect(iframe).toHaveAttribute(
      "src",
      expect.stringContaining("playlist=gSJeHDlhYls"),
    );
    expect(iframe).toHaveAttribute(
      "src",
      expect.stringContaining("modestbranding=1"),
    );
    expect(iframe).toHaveAttribute("src", expect.stringContaining("rel=0"));
    expect(container.firstElementChild).toHaveClass(
      "mx-auto",
      "max-w-[360px]",
      "aspect-[9/16]",
      "custom-video",
    );
  });

  it("renders only artist metadata when only a tag is provided", () => {
    const { container } = render(<YouTubeVideo id="gSJeHDlhYls" tag="doom" />);

    const artist = screen.getByText("DOOM");
    expect(artist).toBeInTheDocument();
    expect(artist).toHaveAttribute("data-person-tag", "doom");
    expect(screen.queryByText("song:")).not.toBeInTheDocument();
    expect(screen.queryByText("album:")).not.toBeInTheDocument();
    expect(container.childElementCount).toBe(2);
  });

  it("renders artist, song, and album metadata when provided", () => {
    render(
      <YouTubeVideo
        id="gSJeHDlhYls"
        tag="doom"
        song="Doomsday"
        album="Operation: Doomsday"
      />,
    );

    const iframe = screen.getByTitle("Doomsday; DOOM");
    expect(iframe).toHaveAttribute(
      "src",
      expect.stringContaining(
        "https://www.youtube-nocookie.com/embed/gSJeHDlhYls?",
      ),
    );

    const artist = screen.getByText("DOOM");
    expect(artist).toBeInTheDocument();
    expect(artist).toHaveAttribute("data-person-tag", "doom");
    expect(screen.getByText("song:")).toBeInTheDocument();
    expect(screen.getByText("Doomsday")).toBeInTheDocument();
    expect(screen.getByText("album:")).toBeInTheDocument();
    expect(screen.getByText("Operation: Doomsday")).toBeInTheDocument();
  });

  it("uses resolved tag metadata for the artist label and link", () => {
    render(
      <YouTubeVideo
        id="nKkgSp39HO8"
        tag="showbiz-and-ag"
        displayName="Showbiz & A.G."
        href="/authored-override"
        metadata={{
          href: "/theabbott/clans/showbiz-and-ag",
          hrefKind: "tag",
          isClickable: true,
        }}
      />,
    );

    const artist = screen.getByRole("link", { name: "Showbiz & A.G." });
    expect(artist).toHaveAttribute("data-person-tag", "showbiz-and-ag");
    expect(artist).toHaveAttribute("href", "/theabbott/clans/showbiz-and-ag");
  });

  it("does not render a metadata wrapper when metadata props are omitted", () => {
    const { container } = render(<YouTubeVideo id="gSJeHDlhYls" />);

    expect(screen.getByTitle("YouTube video player")).toBeInTheDocument();
    expect(screen.queryByText("DOOM")).not.toBeInTheDocument();
    expect(screen.queryByText("song:")).not.toBeInTheDocument();
    expect(screen.queryByText("album:")).not.toBeInTheDocument();
    expect(container.childElementCount).toBe(1);
  });
});

test("titles distinguish songs and handle partial metadata", () => {
  render(
    <>
      <YouTubeVideo id="doom" tag="doom" song="Vomitspit" />
      <YouTubeVideo
        id="beatles"
        tag="the-beatles"
        displayName="The Beatles"
        song="Please Please Me"
      />
      <YouTubeVideo id="album" album=" Album only " />
      <YouTubeVideo id="song" song=" Song only " />
      <YouTubeVideo id="blank" song=" " album=" " />
    </>,
  );
  for (const title of [
    "Vomitspit; DOOM",
    "Please Please Me; The Beatles",
    "Album only",
    "Song only",
    "YouTube video player",
  ])
    expect(screen.getByTitle(title)).toBeInTheDocument();
});
