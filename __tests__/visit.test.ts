import { readVisit, saveVisit } from "@/components/nav/visit";
it("keeps independent public values in a visit without adding steps or losing router state", () => {
  history.replaceState({ __NA: true }, "", "/one");
  const length = history.length;
  saveVisit("gallery:a", "/images/a.webp");
  saveVisit("gallery:b", "/images/b.webp");
  expect(history.length).toBe(length);
  expect(history.state.__NA).toBe(true);
  expect(readVisit("gallery:a")).toBe("/images/a.webp");
  expect(readVisit("gallery:b")).toBe("/images/b.webp");
  history.pushState(null, "", "/one");
  expect(readVisit("gallery:a")).toBeUndefined();
});

it("survives a router merge and a repeated URL with session storage denied", async () => {
  const blocked = jest
    .spyOn(Storage.prototype, "setItem")
    .mockImplementation(() => {
      throw Error("blocked");
    });
  try {
    saveVisit("chart", "2026-12-26");
    history.replaceState({ ...history.state, __NA: true }, "");
    history.pushState(null, "", location.href);
    expect(readVisit("chart")).toBeUndefined();
    const returned = new Promise((resolve) =>
      window.addEventListener("popstate", resolve, { once: true }),
    );
    history.back();
    await returned;
    expect(readVisit("chart")).toBe("2026-12-26");
  } finally {
    blocked.mockRestore();
  }
});
