/** A cleanup candidate must have complete positive safety evidence. */
export function cleanupAllowed(input: {
  branch: string;
  defaultBranch: string;
  protected: boolean;
  active: boolean;
  openPr: boolean;
  comparison: string;
  actualSha: string;
  expectedSha: string;
}) {
  return (
    input.branch !== "main" &&
    input.branch !== input.defaultBranch &&
    !input.protected &&
    !input.active &&
    !input.openPr &&
    ["behind", "identical"].includes(input.comparison) &&
    /^[a-f0-9]{40}$/.test(input.actualSha) &&
    input.actualSha === input.expectedSha
  );
}
