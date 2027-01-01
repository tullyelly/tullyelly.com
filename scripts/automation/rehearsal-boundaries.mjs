// Render a SELECT over literal timestamps. No login, writer call or clock changes.
import { readFileSync } from "node:fs";
import { hash } from "../manual-migration.mjs";

const migration = readFileSync(
  "db/migrations/132_experiences_session_guard.sql",
  "utf8",
);
if (
  hash(migration) !==
  "0abf6438e6c5650aa38c0de9c260c3ade8dcf316016435bb11090127c203224a"
)
  throw Error("Unreviewed session guard");
const guard = migration
  .split("CREATE OR REPLACE FUNCTION experiences_private.guard_v1(")[1]
  .split("$body$;")[0];
function predicate(expression) {
  const [value] = guard.match(expression) ?? [];
  if (!value) throw Error("Missing guard predicate");
  return value
    .replaceAll("clock_timestamp()", "checked")
    .replaceAll("transaction_timestamp()", "opened");
}
const valid = predicate(
  /g\.issued_at<=clock_timestamp\(\) AND g\.expires_at>clock_timestamp\(\)/,
);
const deadline = predicate(/r\.rolvaliduntil=g\.expires_at/);
const fresh = predicate(
  /o\.approved_at BETWEEN g\.issued_at AND transaction_timestamp\(\)/,
);
console.log(`WITH cases(label,issued,approved,started,observed,expires,role_end,expected) AS (VALUES
 ('fresh',0,1,2,3,4,4,true),
 ('approval instant',0,1,1,2,4,4,true),
 ('stale transaction',0,2,1,3,4,4,false),
 ('expired at check',0,1,2,4,4,4,false),
 ('expired after opening',0,1,2,5,4,4,false),
 ('future issuance',4,4,4,3,6,6,false),
 ('approval predates issuance',1,0,2,3,4,4,false),
 ('role deadline changed',0,1,2,3,4,5,false),
 ('no approval',0,NULL,2,3,4,4,false)
), times AS (
 SELECT *,t+issued*u issued_at,t+approved*u approved_at,t+started*u opened,
 t+observed*u checked,t+expires*u expires_at,t+role_end*u rolvaliduntil
 FROM cases CROSS JOIN (SELECT timestamptz '2027-01-01 00:00:00+00' t,interval '1 microsecond' u) origin
), results AS (
 SELECT label,expected,(${valid} AND ${deadline} AND ${fresh}) IS TRUE AS accepted
 FROM times g CROSS JOIN LATERAL (SELECT g.rolvaliduntil) r CROSS JOIN LATERAL (SELECT g.approved_at) o
)
SELECT count(*) AS tested,coalesce(array_agg(label) FILTER (WHERE accepted IS DISTINCT FROM expected),'{}') AS failures FROM results`);
