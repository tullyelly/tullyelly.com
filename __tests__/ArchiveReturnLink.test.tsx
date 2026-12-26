import { render, screen } from "@testing-library/react";
import ArchiveReturnLink from "@/components/directory/ArchiveReturnLink";

it.each([
  ["", "Chronicles", "/shaolin"],
  ["//other.test/shaolin", "Chronicles", "/shaolin"],
  [
    "/shaolin?q=water&returnTo=/private",
    "Back to Chronicles",
    "/shaolin?q=water",
  ],
  [
    "/shaolin/tags/fam?page=2",
    "Back to tag archive",
    "/shaolin/tags/fam?page=2",
  ],
  [
    "/theabbott/crates?sort=name&other=ignored",
    "Back to Crates",
    "/theabbott/crates?sort=name",
  ],
])("validates the Chronicle footer for %s", (source, name, href) => {
  history.replaceState(
    null,
    "",
    "/shaolin/water?returnTo=" + encodeURIComponent(source),
  );
  render(<ArchiveReturnLink footer />);
  expect(screen.getByRole("link", { name })).toHaveAttribute("href", href);
});
