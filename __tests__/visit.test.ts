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
