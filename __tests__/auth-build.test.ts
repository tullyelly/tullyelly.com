/** @jest-environment node */
jest.mock("@prisma/adapter-pg", () => ({
  PrismaPg: jest.fn(() => ({ fixture: true })),
}));
jest.mock("@prisma/client", () => ({ PrismaClient: jest.fn(() => ({})) }));
jest.mock("@next-auth/prisma-adapter", () => ({
  PrismaAdapter: jest.fn(() => ({ fixture: true })),
}));
jest.mock("@/app/_auth/policy", () => ({
  getEffectiveFeatures: jest.fn(),
  getAuthzRevision: jest.fn(),
}));
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaAdapter } from "@next-auth/prisma-adapter";

const originalEnvironment = {
  NODE_ENV: process.env.NODE_ENV,
  NEXT_PHASE: process.env.NEXT_PHASE,
  SKIP_DB: process.env.SKIP_DB,
  DATABASE_URL: process.env.DATABASE_URL,
};
afterEach(() => {
  Object.assign(process.env, originalEnvironment);
  for (const [key, value] of Object.entries(originalEnvironment))
    if (value === undefined) delete process.env[key];
  jest.clearAllMocks();
});
test("production build imports auth without constructing Prisma and denies explicit database access", () => {
  Object.assign(process.env, {
    NODE_ENV: "production",
    NEXT_PHASE: "phase-production-build",
    SKIP_DB: "true",
  });
  jest.isolateModules(() => {
    const { authOptions, getPrisma } =
      jest.requireActual<typeof import("@/auth")>("@/auth");
    expect(authOptions.adapter).toBeUndefined();
    expect(() => getPrisma()).toThrow(
      "Prisma access disabled during Next.js production build.",
    );
  });
  expect(PrismaPg).not.toHaveBeenCalled();
  expect(PrismaClient).not.toHaveBeenCalled();
  expect(PrismaAdapter).not.toHaveBeenCalled();
});
test("production runtime retains its database auth adapter even if SKIP_DB was configured", () => {
  Object.assign(process.env, {
    NODE_ENV: "production",
    SKIP_DB: "true",
    DATABASE_URL: "postgresql://fixture:fixture@127.0.0.1:5432/auth_fixture",
  });
  delete process.env.NEXT_PHASE;
  jest.isolateModules(() => {
    const { authOptions, getPrisma } =
      jest.requireActual<typeof import("@/auth")>("@/auth");
    expect(authOptions.adapter).toBeDefined();
    expect(getPrisma()).toBe(getPrisma());
    expect(authOptions.session?.strategy).toBe("jwt");
  });
  expect(PrismaPg).toHaveBeenCalledTimes(1);
  expect(PrismaPg).toHaveBeenCalledWith(
    {
      connectionString: process.env.DATABASE_URL,
      connectionTimeoutMillis: 5_000,
    },
    { schema: "auth" },
  );
  expect(PrismaClient).toHaveBeenCalledWith({ adapter: { fixture: true } });
  expect(PrismaClient).toHaveBeenCalledTimes(1);
  expect(PrismaAdapter).toHaveBeenCalledTimes(1);
});

test("runtime without DATABASE_URL fails before constructing a PostgreSQL adapter", () => {
  Object.assign(process.env, { NODE_ENV: "production", SKIP_DB: "true" });
  delete process.env.NEXT_PHASE;
  delete process.env.DATABASE_URL;
  jest.isolateModules(() => {
    expect(() => jest.requireActual("@/auth")).toThrow(
      "DATABASE_URL is required for Prisma authentication.",
    );
  });
  expect(PrismaPg).not.toHaveBeenCalled();
  expect(PrismaClient).not.toHaveBeenCalled();
});
