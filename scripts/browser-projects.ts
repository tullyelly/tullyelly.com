// Imported without loading the connected config or its environment.
export const connectedSpecs = {
  testMatch: ["e2e/**/*.spec.ts", "tests/**/*.spec.ts"],
  testIgnore: ["**/tests/browser/**"],
};
export const navigationProjects = [
  "lost",
  "facelift",
  "chart-sizing",
  "reading-return",
  "optimus",
  "stones",
].map((name) => ({ name, testMatch: name + ".spec.ts" }));
