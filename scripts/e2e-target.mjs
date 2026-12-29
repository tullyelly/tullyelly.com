import dotenv from "dotenv";

// Only the owner-operated local fixture. No URL normalization, alternate hosts,
// options (including pg host overrides), or implicit pg defaults.
export function testTarget(env, file = {}) {
  const url = env.TEST_DATABASE_URL ?? file.TEST_DATABASE_URL;
  if (
    typeof url !== "string" ||
    !/^postgres(?:ql)?:\/\/tullyelly_ci:[A-Za-z0-9._~-]+@127\.0\.0\.1:5432\/tullyelly_test$/.test(
      url,
    ) ||
    [file.TEST_DATABASE_URL, env.DATABASE_URL, file.DATABASE_URL].some(
      (candidate) => candidate !== undefined && candidate !== url,
    )
  )
    throw new Error("Refusing unverified or conflicting E2E database target.");
  return url;
}

export function loadTarget(env, seed = false) {
  if (seed && env.SKIP_DB === "true") return null;
  const { parsed = {}, error } = dotenv.config({
    path: ".env.test",
    processEnv: {},
    quiet: true,
  });
  if (error && error.code !== "ENOENT")
    throw new Error("Cannot read E2E configuration.");
  if (seed && parsed.SKIP_DB === "true") return null;
  const url = testTarget(env, parsed);
  dotenv.populate(env, parsed);
  env.TEST_DATABASE_URL = env.DATABASE_URL = url;
  return url;
}
