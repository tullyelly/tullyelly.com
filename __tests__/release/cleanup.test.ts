import { cleanupAllowed } from "../../scripts/release/cleanup";
const safe = {
  branch: "feature/merged",
  defaultBranch: "main",
  protected: false,
  active: false,
  openPr: false,
  comparison: "behind",
  actualSha: "a".repeat(40),
  expectedSha: "a".repeat(40),
};
test("permits exact merged tip", () => expect(cleanupAllowed(safe)).toBe(true));
test.each([
  { branch: "main" },
  { branch: "trunk", defaultBranch: "trunk" },
  { protected: true },
  { active: true },
  { openPr: true },
  { comparison: "ahead" },
  { comparison: "diverged" },
  { comparison: "unknown" },
  { actualSha: "b".repeat(40) },
  { actualSha: "invalid", expectedSha: "invalid" },
])("fails closed for unsafe evidence %j", (override) =>
  expect(cleanupAllowed({ ...safe, ...override })).toBe(false),
);
