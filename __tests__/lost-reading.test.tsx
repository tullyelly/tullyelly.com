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
});
