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

it("survives a router replacement and isolates repeated URLs with storage denied", () => {
  const nav = { currentEntry: { key: "first" } };
  Object.defineProperty(window, "navigation", {
    configurable: true,
    value: nav,
  });
  const blocked = jest
    .spyOn(Storage.prototype, "setItem")
    .mockImplementation(() => {
      throw Error("blocked");
    });
  try {
    saveVisit("chart", "2026-12-26");
    history.replaceState({ __NA: true }, "");
    nav.currentEntry.key = "second";
    expect(readVisit("chart")).toBeUndefined();
    nav.currentEntry.key = "first";
    expect(readVisit("chart")).toBe("2026-12-26");
  } finally {
    blocked.mockRestore();
    Reflect.deleteProperty(window, "navigation");
  }
});
