import { fireEvent, screen } from "@testing-library/react";

export function expectPageShare(path: string) {
  const original = Object.getOwnPropertyDescriptor(navigator, "share");
  const share = jest.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "share", {
    configurable: true,
    value: share,
  });
  try {
    fireEvent.click(screen.getByRole("button", { name: "Share this page" }));
    expect(share).toHaveBeenCalledWith(
      expect.objectContaining({ url: "https://www.tullyelly.com" + path }),
    );
  } finally {
    if (original) Object.defineProperty(navigator, "share", original);
    else Reflect.deleteProperty(navigator, "share");
  }
}
