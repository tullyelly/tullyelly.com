import { fireEvent, render, screen } from "@testing-library/react";
import TagPills from "@/components/tags/TagPills";

const tags = ["first", "second", "third", "fourth", "last"];
const names = { first: "Matched" };

it("preserves caller order, count, focus and independent limits", () => {
  render(
    <>
      <TagPills tags={tags} tagDisplayNames={names} />
      <TagPills tags={tags} tagDisplayNames={names} limit={2} />
    </>,
  );
  const [button, other] = screen.getAllByRole("button");
  expect(button).toHaveTextContent("+2");
  button.focus();
  fireEvent.click(button);
  expect(button).toHaveFocus();
  expect(button).toHaveAccessibleName("Show fewer tags");
  expect(
    Array.from(button.parentElement!.children, (item) => item.textContent),
  ).toEqual([
    "#Matched",
    "#second",
    "#third",
    "#fourth",
    "#last",
    "Show fewer",
  ]);
  expect(other).toHaveTextContent("+3");
  expect(other).toHaveAttribute("aria-expanded", "false");
  fireEvent.click(button);
  expect(button.parentElement!.lastElementChild).toBe(button);
  expect(screen.queryByText("#last")).toBeNull();
});

it("drops the control when updated tags fit", () => {
  const { rerender } = render(<TagPills tags={tags} tagDisplayNames={names} />);
  fireEvent.click(screen.getByRole("button"));
  rerender(<TagPills tags={tags.slice(0, 3)} tagDisplayNames={names} />);
  expect(screen.queryByRole("button")).toBeNull();
  expect(screen.getAllByRole("link")).toHaveLength(3);
});
