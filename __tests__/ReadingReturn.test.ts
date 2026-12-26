import { listenForReadingReturn } from "@/components/nav/ReadingReturn";
import { fireEvent } from "@testing-library/react";

beforeEach(() => {
  jest.useFakeTimers();
  history.replaceState(null, "", "/story");
  document.body.innerHTML =
    '<main><a href="/fam">A</a><a href="/fam">B</a><a href="/next">Next</a></main>';
  jest.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
    top: 300,
    left: 10,
    bottom: 320,
    right: 40,
    width: 30,
    height: 20,
  } as DOMRect);
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
  document.body.innerHTML = "";
});
it.each([0, 1])(
  "marks only the exact occurrence for click detail %i",
  (detail) => {
    const cleanup = listenForReadingReturn();
    const link = document.links[1];
    const focus = jest.spyOn(link, "focus");
    const cancel = jest.fn();
    const animate = jest.fn(() => ({ cancel }));
    Object.defineProperty(link, "animate", { value: animate });
    const markup = document.body.innerHTML;
    link.onclick = (e) => e.preventDefault();
    fireEvent.click(link, { detail });
    window.dispatchEvent(new PopStateEvent("popstate"));
    jest.advanceTimersByTime(40);
    expect(document.body.innerHTML).toBe(markup);
    expect(animate).toHaveBeenCalledTimes(1);
    if (!detail) expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    else expect(focus).not.toHaveBeenCalled();
    jest.advanceTimersByTime(2100);
    expect(cancel).toHaveBeenCalledTimes(1);
    cleanup();
    jest.useRealTimers();
  },
);
it("cancels on reader intent", () => {
  const cleanup = listenForReadingReturn();
  const link = document.links[1];
  const animate = jest.fn();
  Object.defineProperty(link, "animate", { value: animate });
  link.onclick = (e) => e.preventDefault();
  fireEvent.click(link);
  window.dispatchEvent(new PopStateEvent("popstate"));
  fireEvent.wheel(window);
  jest.advanceTimersByTime(100);
  expect(animate).not.toHaveBeenCalled();
  cleanup();
  jest.useRealTimers();
});
it("continues at a unique visible neighbor when the original disappears", () => {
  const cleanup = listenForReadingReturn();
  const link = document.links[1];
  link.onclick = (e) => e.preventDefault();
  fireEvent.click(link);
  document.links[0].remove();
  link.remove();
  window.dispatchEvent(new PopStateEvent("popstate"));
  jest.advanceTimersByTime(2100);
  expect(document.activeElement).toBe(document.links[0]);
  expect(document.activeElement).not.toHaveAttribute("style");
  cleanup();
  jest.useRealTimers();
});
it("recognizes Enter when the browser supplies a nonzero click count", () => {
  const cleanup = listenForReadingReturn();
  const link = document.links[1];
  link.onclick = (e) => e.preventDefault();
  fireEvent.keyDown(link, { key: "Enter" });
  fireEvent.click(link, { detail: 1 });
  window.dispatchEvent(new PopStateEvent("popstate"));
  jest.advanceTimersByTime(60);
  expect(document.activeElement).toBe(link);
  cleanup();
  jest.useRealTimers();
});

it("corrects one confirmed drift after native traversal and leaves a good return alone", () => {
  const cleanup = listenForReadingReturn();
  const link = document.links[1];
  link.onclick = (e) => e.preventDefault();
  const scroll = jest.spyOn(window, "scrollTo").mockImplementation(() => {});
  jest
    .spyOn(document.documentElement, "scrollHeight", "get")
    .mockReturnValue(3000);
  fireEvent.click(link);
  window.dispatchEvent(new PopStateEvent("popstate"));
  jest.advanceTimersByTime(80);
  expect(scroll).not.toHaveBeenCalled();
  jest.spyOn(link, "getBoundingClientRect").mockReturnValue({
    top: 537,
    left: 10,
    bottom: 557,
    right: 40,
    width: 30,
    height: 20,
  } as DOMRect);
  window.dispatchEvent(new PopStateEvent("popstate"));
  jest.advanceTimersByTime(80);
  expect(scroll).toHaveBeenCalledTimes(1);
  expect(scroll).toHaveBeenCalledWith({ top: 237, behavior: "instant" });
  cleanup();
  jest.useRealTimers();
});
