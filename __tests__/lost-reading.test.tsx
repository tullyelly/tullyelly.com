import { render, screen } from "@testing-library/react";
import LostReading from "@/app/unclejimmy/lost/Reading";
import { lostActs } from "@/app/unclejimmy/lost/acts";
import { metadata } from "@/app/unclejimmy/lost/page";

describe("lost's original running order", () => {
  it("reserves stable named anchors and the full spectrum independently of authored acts", () => {
    expect(lostActs.map(({ id, colour }) => [id, colour])).toEqual([
      ["act-i-nikkigirl", "#FF0000"],
      ["act-ii-unclejimmy", "#FF7F00"],
      ["act-iii-x-man", "#FFFF00"],
      ["act-iv-noahkopia", "#00FF00"],
      ["act-v-rent-free", "#0000FF"],
      ["act-vi-lululemon", "#4B0082"],
      ["act-vii-transformer", "#8F00FF"],
    ]);
    render(<LostReading />);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(
      screen.getAllByRole("heading", { level: 2 }).map((h) => h.id),
    ).toEqual(["act-iv-noahkopia", "act-v-rent-free"]);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
  });

  it("uses the permanent canonical and gift title", () => {
    expect(metadata.title).toBe("lost. for nikkigirl");
    expect(metadata.alternates?.canonical).toBe(
      "https://tullyelly.com/unclejimmy/lost",
    );
  });

  it("puts the surviving cue and promise before the single complete concert frame", () => {
    const { container } = render(<LostReading />);
    const cue = screen.getByText("Uncle Jimmy, you are up……");
    const promise = screen.getByText(
      "yes, I am taking him to the tour when it comes through Milwaukee.",
    );
    const concert = screen.getByAltText(
      /Noah, Dad and Bonnibel in matching green/,
    );
    expect(
      cue.compareDocumentPosition(promise) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      promise.compareDocumentPosition(concert) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      container.querySelectorAll('img[alt^="Noah, Dad and Bonnibel"]'),
    ).toHaveLength(1);
    expect(concert).toHaveAttribute("width", "1920");
    expect(concert).toHaveAttribute("height", "1446");
    expect(screen.getByText("February 6, 2025")).toHaveAttribute(
      "datetime",
      "2025-02-06",
    );
    expect(container.querySelector("iframe")).toBeNull();
    expect(container.querySelector("a")).toBeNull();
  });
});
