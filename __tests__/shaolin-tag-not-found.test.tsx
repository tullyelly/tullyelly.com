import { render, screen } from "@testing-library/react";
import ShaolinNotFound from "@/app/shaolin/not-found";
import TagNotFound from "@/app/shaolin/tags/not-found";

describe("Shaolin not-found states", () => {
  it("returns a missing tag to the Chronicle tag directory", () => {
    render(<TagNotFound />);
    expect(
      screen.getByRole("heading", { name: "Tag not found" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Back to Chronicle tags" }),
    ).toHaveAttribute("href", "/shaolin/tags");
  });

  it("continues returning a missing Chronicle to the Chronicle archive", () => {
    render(<ShaolinNotFound />);
    expect(
      screen.getByRole("link", { name: "Back to chronicles" }),
    ).toHaveAttribute("href", "/shaolin");
  });
});

test("not-found search is a labeled native GET form", () => {
  render(<ShaolinNotFound />);
  const input = screen.getByRole("searchbox", { name: "Search the site" });
  expect(input).toHaveAttribute("name", "q");
  expect(input.closest("form")).toHaveAttribute("action", "/search");
  expect(input.closest("form")).toHaveAttribute("method", "get");
  expect(screen.getByRole("button", { name: "Search" })).toHaveAttribute(
    "type",
    "submit",
  );
});
