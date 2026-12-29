import { appendFileSync } from "node:fs";
import { observeProduction, teamId } from "./release/production-identity.mjs";

const token = process.env.VERCEL_RELEASE_READ_TOKEN;
delete process.env.VERCEL_RELEASE_READ_TOKEN;
try {
  if (!token) throw new Error();
  const signal = AbortSignal.timeout(15000);
  const sha = await observeProduction(async (path) => {
    const response = await fetch(
      `https://api.vercel.com${path}?teamId=${teamId}`,
      {
        headers: { Authorization: `Bearer ${token}` },
        redirect: "error",
        cache: "no-store",
        signal,
      },
    );
    if (response.status !== 200) throw new Error();
    return response.json();
  });
  appendFileSync(process.env.GITHUB_OUTPUT, `sha=${sha}\n`);
} catch {
  console.error(
    "Production identity unavailable. CI will require full validation without a verified baseline.",
  );
  process.exitCode = 1;
}
