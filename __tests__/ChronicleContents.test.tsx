import { render, screen, fireEvent } from "@testing-library/react";
import { ChronicleContents } from "@/components/chronicles/ChronicleContents";

test("only multiple sections offer ordered native jumps", () => {
  const first = { ordinal: 1, persona: "cardattack" as const };
  const { rerender, container } = render(
    <ChronicleContents sections={[first]} />,
  );
  expect(container).toBeEmptyDOMElement();
  rerender(
    <ChronicleContents
      sections={[first, { ...first, ordinal: 2, trade: "880998" }]}
    />,
  );
  const summary = screen.getByText("In this Chronicle");
  expect(summary.parentElement).not.toHaveAttribute("open");
  fireEvent.click(summary);
  expect(
    screen.getByRole("link", { name: /Section 2.*880998/ }),
  ).toHaveAttribute("href", "#release-section-2");
});
