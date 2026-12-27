import { render, screen } from "@testing-library/react";
import HomieTagUsageSummary from "@/app/cardattack/homies/_components/HomieTagUsageSummary";

describe("HomieTagUsageSummary", () => {
  it("links the only homie even when there are no comparison bars", () => {
    render(
      <HomieTagUsageSummary
        rows={[
          {
            tag: "freak",
            name: "Giannis Antetokounmpo",
            count: 12,
            chronicleCount: 7,
            href: "/cardattack/homies/freak",
          },
        ]}
      />,
    );

    expect(screen.getByRole("link", { name: "#freak" })).toHaveAttribute(
      "href",
      "/cardattack/homies/freak",
    );
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.queryByText("Mentions by tag")).not.toBeInTheDocument();
  });
});
