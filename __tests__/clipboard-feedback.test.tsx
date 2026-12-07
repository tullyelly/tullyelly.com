import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { CodePanel } from "@/components/mdx/code-panel";
import { CopyButton } from "@/components/profile/CopyButton";
const original = Object.getOwnPropertyDescriptor(navigator, "clipboard");
afterEach(() => {
  if (original) Object.defineProperty(navigator, "clipboard", original);
  else Reflect.deleteProperty(navigator, "clipboard");
});
test.each(["code", "id"])(
  "%s only reports successful clipboard writes and recovers after failures",
  async (kind) => {
    const value = kind === "code" ? "const example = 1;" : "user-123";
    const write = jest.fn().mockRejectedValue(new Error("denied"));
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: undefined,
    });
    render(
      kind === "code" ? (
        <CodePanel code={value} />
      ) : (
        <>
          <span>{value}</span>
          <CopyButton value={value} label="Copy user id" />
        </>
      ),
    );
    const button = screen.getByRole("button", {
      name: kind === "code" ? "Copy" : "Copy user id",
    });
    fireEvent.click(button);
    expect(await screen.findByRole("status")).toHaveTextContent(/manually/);
    expect(screen.queryByText("Copied")).not.toBeInTheDocument();
    expect(screen.getByText(value)).toBeVisible();
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: write },
    });
    fireEvent.click(button);
    await waitFor(() => expect(write).toHaveBeenCalledWith(value));
    expect(screen.queryByText("Copied")).not.toBeInTheDocument();
    write.mockResolvedValue(undefined);
    fireEvent.click(button);
    await screen.findByText("Copied");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  },
);
