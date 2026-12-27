import { publicDirectoryUrl } from "@/lib/public-directory";
const origin = "https://example.org";
function share(path: string, search: string, pathname = path) {
  return publicDirectoryUrl(
    { path, total: 55, options: ["basketball"] },
    { origin, pathname, search },
  );
}
test("only supported public values survive, with encoded text and a reachable page", () => {
  const path = "/cardattack/set-collector";
  expect(
    share(
      path,
      "?q=A%26B+%23%2B&category=basketball&sort=progress&pageSize=25&page=999&returnTo=/admin&draft=1&session=x&utm_source=z&trend=down",
    ),
  ).toBe(
    origin + path + "?q=A%26B+%23%2B&sort=progress&category=basketball&page=3",
  );
  expect(
    share(path, "?q=%FF&sort=invalid&category=unknown&page=2.5&pageSize=20"),
  ).toBe(origin + path);
  expect(share(path, "?sort=default&pageSize=25&page=1")).toBe(origin + path);
  expect(share("/cardattack/hof", "?view=inductions&sort=name")).toBe(
    origin + "/cardattack/hof?view=inductions&sort=name",
  );
  expect(
    share("/cardattack/clans", "?sport=basketball&trend=up&pageSize=20&page=3"),
  ).toBe(origin + "/cardattack/clans?trend=up&sport=basketball&page=3");
});
test("rejects unrelated, external, private and malformed routes", () => {
  for (const path of [
    "//evil.test",
    "https://evil.test",
    "/admin",
    "/shaolin/tags/%zz",
    "/shaolin/tags/%2f",
    "/shaolin/tags/..",
  ])
    expect(share(path, "")).toBeNull();
  expect(share("/shaolin", "", "/admin")).toBeNull();
});
