import { readFileSync } from "node:fs";
import { render, screen } from "@testing-library/react";
import SmartLink, { resolveSmartLink } from "@/components/mdx/SmartLink";
import { isSameRoute } from "@/components/nav/sameRoute";
it("keeps PrestonPlayz site links local", () => {
  const links =
    readFileSync("content/chronicles/prestonplayz.mdx", "utf8").match(
      /https?:\/\/(?:www\.)?tullyelly\.com[^)]*/g,
    ) ?? [];
  expect(links).toHaveLength(15);
  for (const href of links)
    expect(resolveSmartLink(href)?.href).toBe(
      new URL(href).pathname + new URL(href).search + new URL(href).hash,
    );
  expect(resolveSmartLink("//www.tullyelly.com/a?q=2#b")?.href).toBe(
    "/a?q=2#b",
  );
  expect(isSameRoute("/a", "/a#b")).toBe(false);
});
it.each([
  "javascript:alert(1)",
  "https://",
  "//user@tullyelly.com",
  "https://tullyelly.com//evil.test",
  "///evil.test",
])("rejects %s", (href) => expect(resolveSmartLink(href)).toBeNull());
it("retains native intent", () => {
  render(
    <>
      <SmartLink href="//tullyelly.com.evil.test">outside</SmartLink>
      <SmartLink href="/a" target="_blank">
        new
      </SmartLink>
      <SmartLink href="/a" download>
        save
      </SmartLink>
    </>,
  );
  for (const name of ["outside", "new"])
    expect(screen.getByText(name)).toHaveAttribute(
      "rel",
      "noopener noreferrer",
    );
  expect(screen.getByText("save")).toHaveAttribute("download");
  for (const href of ["tel:123", "mailto:a@example.com", "../post", "#here"])
    expect(resolveSmartLink(href)?.href).toBe(href);
});
