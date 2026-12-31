import { lcsCatalog } from "../scripts/automation/lcs-gate";
import { listenCapture } from "../scripts/automation/listen";
import { buildCapture } from "../scripts/automation/build-capture";
import { playCapture } from "../scripts/automation/play";
import { postalCapture } from "../scripts/automation/postal";
import { antiqueCapture } from "../scripts/automation/antique";
import { mealCapture } from "../scripts/automation/meal";
import { randomUUID } from "node:crypto";
import { shopCapture } from "../scripts/automation/shop";
import { tradeCapture } from "../scripts/automation/trade";
import { linkCapture } from "../scripts/automation/snapshot-link";
import { setCapture } from "../scripts/automation/set-progress";
import type { ProtectedContext } from "../scripts/automation/engine";
const on = "2026-05-14",
  subject = randomUUID();
const examples = [
  [
    listenCapture,
    "listen",
    { subject, on, key: "album", action: "listen", stop: 1 },
  ],
  [
    buildCapture,
    "build",
    { subject, on, legoId: "21266", bags: "1", status: "in-progress" },
  ],
  [playCapture, "play", { subject, on, action: "session", stop: 1 }],
  [
    postalCapture,
    "postal",
    { subject, on, stop: 1, citySlug: "menasha", state: "WI" },
  ],
  [
    antiqueCapture,
    "antique",
    { subject, on, stop: 1, action: "visit", purchased: false },
  ],
  [
    mealCapture,
    "meal",
    { subject, on, stop: 1, diners: [{ who: "owner", score: 7 }] },
  ],
  [
    shopCapture,
    "lcs",
    { subject, on, stop: 1, venue: "hobby", notes: "owner's visit" },
  ],
  [
    tradeCapture,
    "trade",
    {
      subject,
      on,
      stop: 2,
      tradeId: "899599",
      partner: "3",
      action: "finished",
    },
  ],
  [
    setCapture,
    "sets",
    {
      subject,
      on,
      stop: 1,
      slug: "edition-a",
      capacity: 10,
      expected: 8,
      baseId: 9,
      mode: "add",
      value: 2,
    },
  ],
  [
    linkCapture,
    "link",
    {
      on,
      snapshot: "8",
      owner: "7",
      family: "homie",
      lot: "1",
      key: "box",
      quantity: 5,
      balance: 108,
      expectedLinks: 0,
    },
  ],
] as const;
for (const [adapter, key, input] of examples) {
  test(
    key + " verifies a lost reply without repeating the write or creating MDX",
    async () => {
      const requestId = randomUUID(),
        id = randomUUID(),
        raw = {
          requestId,
          operation:
            (key === "meal" ||
            key === "antique" ||
            key === "postal" ||
            key === "listen" ||
            key === "build" ||
            key === "play"
              ? "experience."
              : "card.") +
            key +
            ".save.v1",
          input,
        };
      let checks = 0,
        commits = 0;
      let saves = 0,
        receipt: Record<string, unknown> | null = null,
        verified = true;
      const context: ProtectedContext = {
        development: true,
        authorize: jest.fn(),
        audit: jest.fn(),
        checkArtifact: jest.fn(),
        inspect: async () => ({}),
        open: async () => ({
          end: async () => {},
          async query(sql, args) {
            if (sql === lcsCatalog) {
              checks++;
              return { rows: [{ verified: true }] };
            }
            if (sql === "SELECT xp_lcs_api.health_v1() AS result")
              return {
                rows: [
                  {
                    result: {
                      operation: "card.lcs.save.v1",
                      database: "tullyelly_db",
                      branch: "br-crimson-fog-ae22ws22",
                      login: "xp_lcs_runtime_dev",
                      enabled: true,
                      expiresAt: new Date(Date.now() + 60000).toISOString(),
                    },
                  },
                ],
              };
            if (
              sql ===
              "SELECT xp_lcs_api.commit_check_v1($1::uuid,$2::text) AS allowed"
            ) {
              expect(args).toEqual([requestId, receipt?.fingerprint]);
              commits++;
              return { rows: [{ allowed: true }] };
            }

            if (
              sql.startsWith("SELECT dojo.") ||
              sql.startsWith("SELECT xp_lcs_api.")
            ) {
              expect(sql).toBe(
                key === "lcs"
                  ? "SELECT xp_lcs_api.save_v1($1::uuid,$2::jsonb,$3::text) AS result"
                  : "SELECT dojo.xp_" +
                      key +
                      "_save_v1($1::uuid,$2::jsonb,$3::text) AS result",
              );
              saves++;
              receipt = {
                ok: true,
                outcome: "saved",
                requestId,
                id,
                on,
                lot: null,
                fingerprint: args?.[2],
              };
              return { rows: [{ result: receipt }] };
            }
            if (sql === "COMMIT" && saves === 1 && verified) {
              verified = false;
              throw Error("lost reply");
            }
            if (
              key === "lcs"
                ? sql ===
                  "SELECT receipt,verified FROM xp_lcs_api.read_v1($1::uuid,$2::jsonb)"
                : sql.startsWith("SELECT r.response")
            )
              return { rows: [{ receipt, verified: true }] };
            return { rows: [] };
          },
        }),
      };
      expect(
        adapter.envelope.safeParse({
          ...raw,
          input: { ...input, sql: "unexpected" },
        }).success,
      ).toBe(false);
      await expect(
        adapter.execute({ ...context, development: false }, raw),
      ).rejects.toThrow("DEVELOPMENT_ONLY");
      await expect(adapter.execute(context, raw)).resolves.toMatchObject({
        persisted: true,
        receipt: { id },
      });
      expect(saves).toBe(1);
      if (key === "lcs") {
        expect(checks).toBeGreaterThanOrEqual(3);
        expect(commits).toBe(1);
      } else expect(checks).toBe(0);
    },
  );
}

test("keep pay-it-forward trade IDs as text and separate sorting from a receipt", () => {
  const input = {
    subject,
    on,
    stop: 1,
    partner: "4",
    action: "finished",
    tradeId: "pif4",
  };
  const valid = (change: object) =>
    tradeCapture.envelope.safeParse({
      operation: "card.trade.save.v1",
      requestId: randomUUID(),
      input: { ...input, ...change },
    }).success;
  expect(valid({})).toBe(true);
  expect(valid({ tradeId: 4 })).toBe(false);
  expect(valid({ acquisition: { key: "second" } })).toBe(false);
  expect(valid({ action: "received", acquisition: { key: "box" } })).toBe(true);
});
