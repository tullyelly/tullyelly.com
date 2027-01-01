/** Compiled allowlist. Never source paths, schemas or service names from a request. */
import { z } from "zod";
export const installedDomain = z.enum(["bricks", "cardattack"]);
export type InstalledDomain = z.infer<typeof installedDomain>;
const profiles = {
  bricks: {
    runner: "scripts/automation/protected-runner.ts",
    config: "/etc/tullyelly-automation/bricks.json",
    secret: "/etc/tullyelly-automation/bricks-secret.json",
    audit: "/var/log/tullyelly-automation/bricks.jsonl",
    api: "automation_api",
    privateSchema: "automation_private",
    health: "SELECT automation_api.health_v1() AS result",
    migrations: [
      "db/migrations/105_bricks_automation_boundary.sql",
      "db/migrations/106_bricks_application_policy.sql",
      "db/migrations/126_protected_dependencies.sql",
    ],
    routines: 7,
    inputBytes: 16384,
    outputBytes: 32768,
  },
  cardattack: {
    runner: "scripts/automation/cardattack-runner.ts",
    config: "/etc/tullyelly-cardattack/policy.json",
    secret: "/etc/tullyelly-cardattack/secret.json",
    audit: "/var/log/tullyelly-cardattack/attempts.jsonl",
    api: "cardattack_api",
    privateSchema: "cardattack_private",
    health: "SELECT cardattack_api.health_v1() AS result",
    migrations: [
      "db/migrations/109_cardattack_membership_boundary.sql",
      "db/migrations/126_protected_dependencies.sql",
    ],
    routines: 8,
    inputBytes: 131072,
    outputBytes: 4194304,
  },
} as const satisfies Record<InstalledDomain, object>;
export function installedProfile(value: unknown) {
  const domain = installedDomain.parse(value);
  const service = `tullyelly-${domain}`;
  return {
    ...profiles[domain],
    domain,
    service,
    launcher: `/usr/local/sbin/${service}`,
  };
}
export function checkEnrollment(value: unknown, now = Date.now()) {
  if (
    typeof value !== "string" ||
    !Number.isFinite(Date.parse(value)) ||
    Date.parse(value) <= now
  )
    throw new Error("DATABASE_SECURITY_NOT_READY");
}

// Deliberately absent from installedDomain and the production installer.
export const experiencesCandidate = {
  domain: "experiences-dev",
  service: "tullyelly-experiences-dev",
  runner: "scripts/automation/experiences-runner.ts",
  config: "/etc/tullyelly-experiences-dev/policy.json",
  secret: "/etc/tullyelly-experiences-dev/secret.json",
  audit: "/var/lib/tullyelly-experiences-dev/attempts.jsonl",
  api: "experiences_api",
  privateSchema: "experiences_private",
  health: "",
  launcher: "/usr/local/sbin/tullyelly-experiences-dev",
  outputBytes: 32768,
  inputBytes: 16384,
} as const;
export function requireDevelopmentPolicy(
  policy: {
    environment: string;
    developmentProofEnabled: boolean;
    actorId: string;
    expiresAt: string;
  },
  now = Date.now(),
) {
  const remaining = Date.parse(policy.expiresAt) - now;
  if (
    policy.environment !== "development" ||
    policy.developmentProofEnabled !== true ||
    policy.actorId !== "3139edc3-2957-4804-aabc-814070eab5d2" ||
    !(remaining > 0 && remaining <= 90 * 86400000)
  )
    throw Error("GROUP_DEVELOPMENT_POLICY");
}
