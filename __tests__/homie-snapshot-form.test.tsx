import { Blob as NodeBlob, File as NodeFile } from "node:buffer";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import AddSnapshotButton from "@/app/cardattack/homies/_components/AddSnapshotButton";

const mockRefresh = jest.fn();
const mockToast = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: mockRefresh }),
}));
jest.mock("@/components/ui/use-toast", () => ({
  useToast: () => ({ toast: mockToast }),
}));
jest.mock("@/components/activity/activity-provider", () => ({
  useActivity: () => ({
    start: jest.fn(),
    update: jest.fn(),
    done: jest.fn(),
    error: jest.fn(),
  }),
}));
const original = global.fetch;
const post = jest.fn();
beforeEach(() => {
  jest.resetAllMocks();
  global.fetch = post;
});
afterEach(() => {
  global.fetch = original;
});
async function fill() {
  render(
    <AddSnapshotButton
      homieOptions={[{ value: 51, label: "Example" }]}
      defaultRankingDate="2027-01-01"
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Add Snapshot" }));
  fireEvent.focus(await screen.findByRole("combobox"));
  // Selecting a homie schedules picker effects and async form validation.
  await act(async () => {
    fireEvent.mouseDown(screen.getByRole("option", { name: "Example" }));
  });
  for (const [label, value] of [
    ["Card count", "20"],
    ["Ranking", "2"],
    ["Difference", "-3"],
  ]) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  }
  return screen.getByRole("button", { name: "Save Snapshot" });
}
test("duplicate submit sends once and keeps the entered values on conflict", async () => {
  let reply!: (response: unknown) => void;
  post.mockReturnValue(
    new Promise((resolve) => {
      reply = resolve;
    }),
  );
  const button = await fill();
  fireEvent.click(button);
  fireEvent.click(button);
  await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
  reply({
    status: 409,
    ok: false,
    json: async () => ({ error: "SNAPSHOT_ALREADY_EXISTS" }),
  });
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Nothing was overwritten",
  );
  expect((screen.getByLabelText("Card count") as HTMLInputElement).value).toBe(
    "20",
  );
  expect(mockRefresh).not.toHaveBeenCalled();
});
test("an unreadable success cannot be reported as a save", async () => {
  post.mockResolvedValue({
    status: 201,
    ok: true,
    json: async () => {
      throw Error();
    },
  });
  fireEvent.click(await fill());
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Check the Homies directory for Example on 2027-01-01",
  );
  expect(mockRefresh).not.toHaveBeenCalled();
});
test("a failed client refresh cannot turn a confirmed save into an error", async () => {
  post.mockResolvedValue({
    status: 201,
    ok: true,
    json: async () => ({ status: "ok", id: "81" }),
  });
  mockRefresh.mockImplementation(() => {
    throw Error();
  });
  fireEvent.click(await fill());
  await waitFor(() =>
    expect(mockToast).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Snapshot added",
        description: expect.stringContaining("Do not submit again"),
      }),
    ),
  );
});

// The shared Jest undici shim replaces these with undefined on this Node version.
// Restore constructors only in this form fixture; do not alter global DB/test guards.
const originalBlob = Object.getOwnPropertyDescriptor(globalThis, "Blob");
const originalFile = Object.getOwnPropertyDescriptor(globalThis, "File");
beforeAll(() => {
  Object.defineProperty(globalThis, "Blob", {
    configurable: true,
    writable: true,
    value: NodeBlob,
  });
  Object.defineProperty(globalThis, "File", {
    configurable: true,
    writable: true,
    value: NodeFile,
  });
});
afterAll(() => {
  if (originalBlob) Object.defineProperty(globalThis, "Blob", originalBlob);
  if (originalFile) Object.defineProperty(globalThis, "File", originalFile);
});
