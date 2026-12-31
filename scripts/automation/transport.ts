import { experiencesEnvelope } from "./experiences-development";
import {
  experiencesCandidate,
  installedProfile,
  type InstalledDomain,
} from "./profiles";
/** Untrusted typed transport; no credential or mutable policy access. */
import { spawn } from "node:child_process";
import {
  automationEnvelopeSchema,
  BricksLogError,
} from "../../lib/bricks-logging";
import { cardattackEnvelopeSchema } from "../../lib/cardattack-memberships";
export async function invokeTypedRunner(
  domain: InstalledDomain | "experiences-dev",
  value: unknown,
): Promise<Record<string, unknown>> {
  if (
    domain !== "bricks" &&
    domain !== "cardattack" &&
    domain !== "experiences-dev"
  )
    throw new BricksLogError("INVALID_INPUT");
  const profile =
    domain === "experiences-dev"
      ? experiencesCandidate
      : installedProfile(domain);
  const request =
    domain === "experiences-dev"
      ? experiencesEnvelope.parse(value)
      : domain === "bricks"
        ? automationEnvelopeSchema.parse(value)
        : cardattackEnvelopeSchema.parse(value);
  return new Promise((resolve, reject) => {
    const child = spawn(
      "/usr/bin/sudo",
      ["-n", "-u", profile.service, "--", profile.launcher],
      {
        env: { PATH: "/usr/bin:/bin", LANG: "C.UTF-8", NODE_ENV: "production" },
        stdio: ["pipe", "pipe", "pipe"],
        cwd: "/",
      },
    );
    const chunks: Buffer[] = [];
    let bytes = 0;
    let oversized = false;
    const timer = setTimeout(() => {
      child.kill("SIGTERM");
      reject(new BricksLogError("RUNNER_TIMEOUT_RECONCILE"));
    }, 45000);
    child.stdout.on("data", (chunk) => {
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      bytes += buffer.length;
      if (bytes > profile.outputBytes) {
        oversized = true;
        child.kill("SIGTERM");
      } else {
        chunks.push(buffer);
      }
    });
    // Discard privileged diagnostics. Never echo stderr, causes or spawn arguments.
    child.stderr.resume();
    child.on("error", () => {
      clearTimeout(timer);
      reject(new BricksLogError("PROTECTED_RUNNER_UNAVAILABLE"));
    });
    child.stdin.on("error", () => undefined);
    child.on("close", () => {
      clearTimeout(timer);
      if (oversized) {
        reject(new BricksLogError("INVALID_RUNNER_RESPONSE"));
        return;
      }
      try {
        const result: unknown = JSON.parse(
          Buffer.concat(chunks).toString("utf8"),
        );
        if (!result || typeof result !== "object" || Array.isArray(result))
          throw new Error();
        resolve(result as Record<string, unknown>);
      } catch {
        reject(new BricksLogError("PROTECTED_RUNNER_UNAVAILABLE"));
      }
    });
    child.stdin.end(JSON.stringify(request) + "\n");
  });
}
