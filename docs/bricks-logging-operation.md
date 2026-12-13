# Cipher Bricks production operation; WU-1409

This implements the rated, existing-schema save path from the
[log-bricks skill](../.agents/skills/log-bricks/SKILL.md). It is **not enabled or
accepted in production** until the owner setup and real-log observation below
succeed. WU-1409 remains open. No migration, grant, new database role, web endpoint,
Vercel deployment or per-build SQL is required by this implementation.

## Callable from the photo environment

Cipher in this checkout has an execution tool and can invoke the operation itself;
James does not run the command for each build. The one-call adapter accepts JSON
on stdin, never shell-generated SQL, credentials, URLs or actor claims:

```sh
NODE_ENV=production npm run --silent bricks:log -- save <<'JSON'
{"legoId":"30732","setName":"Alex's Campfire Conflict","tag":"minecraft","pieceCount":31,"reviewScore":7.9,"buildDate":"2026-12-13","bags":"1","status":"finished"}
JSON
```

The example is **not authorization to insert a test row**. After enablement James
must authorize the real pending build; Cipher owns invocation, post-commit readback,
safe replay and MDX placement. The implementation also exposes three typed local
MCP tools: `bricks_log_build`, `bricks_read_build`, `bricks_preview_build`.
Both adapters share [the transaction](../lib/bricks-logging.ts) and
[runtime authorization](../scripts/bricks-runtime.ts). The MCP adapter uses the
[standard stdio transport](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports).
No HTTP listener or dev server starts.

For hosts with local MCP support, the optional owner-installed entry is:

```toml
[mcp_servers.bricks]
command = "node"
args = ["--import", "tsx", "/home/giannis/shaolin/tullyelly/scripts/bricks-mcp.ts"]
cwd = "/home/giannis/shaolin/tullyelly"

[mcp_servers.bricks.env]
NODE_ENV = "production"
```

This entry belongs in the owner's host configuration, not the existing Neon
read-only entry. Restart/reload that MCP client once and verify `tools/list`
shows the three Bricks tools. This session's execution-tool adapter needs no MCP
registration or reload. Remote ChatGPT/Owen sessions without this checkout or a
local execution/MCP host cannot invoke it; their shared tool path is WU-1408.
Do not claim this local adapter is available in those environments.

## One-time owner actions

The initial checkout has a database URL in `.env.local`, but it **does not match**
the approved production host/database/application role. The release-dispatch
environment contains no database URL. No credentials were printed or copied, and
no environment file was changed. Missing production configuration is a real
acceptance blocker; an MCP registration alone cannot fix it.

1. **Approve this concrete implementation and the narrow configuration exception.**
   Review WU-1409's commit/PR and the operation digest printed by
   `npm run --silent bricks:log -- digest`. The standing instruction currently
   prohibits changes to database URLs/environment files. James must explicitly
   approve the following exception once before anyone configures this adapter:

   > For WU-1409's reviewed local Bricks operation only, I authorize owner-controlled
   > local configuration using the existing production application connection,
   > without changing existing development, production or release environments.
   > Cipher may use the enabled typed operation for my explicit log-bricks requests.
   > Other database writes and credential retrieval remain prohibited.

   This is a proposed owner authorization, not an already-granted exception.
   The standing `log-bricks` rule itself needs no per-request change. Protected
   review/publication/release rules remain in force for any site release.

2. **Make the existing production application connection available privately to
   the local owner process.** James chooses an existing suitable private env file
   or configures an owner-only file through his existing secret tooling, outside
   chat. It contains `DATABASE_URL` for the existing `tullyelly_admin` connection;
   it must be owned by his Unix UID, mode `0600`, at an absolute, non-symlink path.
   Do not paste credentials, retrieve them through connectors, create roles,
   reset passwords, request a new DataGrip connection, reuse analytics test
   settings or modify `.env.local` to make this work. Cipher must not perform
   credential provisioning. The owner may reuse existing credentials; the
   operation requires no newly issued secret. If no such authorized access is
   available, stop here and keep production acceptance pending.
3. **Enable the reviewed operation once.** Cipher can prepare the nonsecret
   policy before approval using `npm run --silent bricks:configure -- prepare
--connection-file /absolute/existing/private/env`. After explicit owner approval,
   the owner, or Cipher when separately authorized to write this owner config,
   invokes `npm run --silent bricks:configure -- enable --connection-file
/absolute/existing/private/env --reviewed-digest <reviewed-digest>`.
   This writes `~/.config/tullyelly/bricks-logging.json`, mode `0600`, in a `0700`
   directory. It records the real Unix UID/name, existing private config path,
   enabled flag and digest of the reviewed operation files. It never reads or
   transfers credentials and does not connect to a database. It is not automatic
   installation or authorization merely because this document contains a command.
4. **Verify and authorize the real log.** Cipher invokes the read operation first
   for `30732`/`2026-12-13`. It must identify the approved target and return actual
   rows or a verified absence. James then authorizes the still-pending real build
   after enablement. Cipher saves, verifies, reads again and replays the identical
   request once to prove `reused` with the same IDs and no added activity. Capture
   the actual receipt and MDX result in WU-1409. Keep the story open until this
   succeeds. The earlier request supplies the facts, but the ticket explicitly
   requires post-enablement authorization for the real acceptance demonstration.

These actions happen once per local owner installation. No recurring setup or
manual SQL is part of logging. A change to a digested implementation file requires
review and renewed enablement. A renewed secret uses the existing private config
path, then restarts the adapter; never transfer it through chat. An optional MCP
registration is once per host, not once per build.

**Disable immediately:** remove the owner policy file, set its `enabled` to `false`,
or launch with `BRICKS_LOGGING_DISABLED=true`. Every operation re-reads the policy;
the save checks it again immediately before commit. Already committed facts remain.
Disabling an MCP entry alone does not disable the execution-tool adapter; the
policy/disable switch does. No rollback, delete or production reset is performed.

## Authorization and target boundary

The authenticated principal is the local OS owner session. A private owner policy
delegates this one operation to Cipher running under that UID. Each call validates
current UID/name, directory/file owner and permissions, refuses symlinks and root,
re-reads enablement and compares the reviewed source digest. Neither a tool
argument nor an arbitrary environment actor string supplies identity. This is
local delegated owner authority; it is not a NextAuth session, remote OAuth or a
way for another Unix user to log builds. Processes already running as the owner
share that authority; the owner must trust that local agent host.

The runtime loads only `DATABASE_URL` internally from the owner-selected private
file. The URL never enters a tool argument, output, receipt or audit event. It
requires `NODE_ENV=production`, rejects build/test/skip modes and checks a
Neon-hosted URL, database and application role before opening the shared pool.
Full endpoint hostnames stay in the owner's private connection configuration,
consistent with the repository's secret-scanning policy.
On the transaction connection it verifies `current_database()`, the Neon branch
setting and `current_user` before any write. Missing identities fail closed.
The endpoint was independently verified read-only through Neon metadata on
December 13, 2026: project `rough-bush-94516855`, branch
`br-withered-snow-aea0yck6`, endpoint `ep-jolly-flower-ae4bmy06`.
The actual server's fixed branch/database identity authorizes the target, rather
than a hostname supplied in a log request. Direct and pooled connections are
supported. Changing the approved branch/database requires code review and
re-enablement; no arbitrary target input exists in either adapter.

The existing pool preserves URL guards and uses one connected client for the
transaction. Parameters bind all data, including apostrophes and decimal scores.
A stable `bricks:lego:<public ID>` advisory lock serializes cooperating callers.
Unique keys and re-reading handle external insert races. Curated metadata and
scores survive reuse. Supplied contradictory identity metadata stops saving.
An identical day is a no-op; only a user-confirmed conflicting daily total can
update `bags`, with `replace.expectedBags` matching the locked observed value.
Never infer that confirmation from an error or add bags automatically.

The only writes are the permitted header/day insert or same-day bags update.
The existing audit stamp triggers stay active. Structured stderr events use the
existing console facility for actor, action, set/date, outcome and observed IDs;
no additional audit table write, receipt table or completion column is introduced.
These local logs are not durable exactly-once receipts. PostgreSQL integration,
backup/restore coverage and multi-host shared invocation are not proven by mocks.

## Recovery and Chronicle result

Use `bricks_read_build` or `NODE_ENV=production npm run --silent bricks:log -- read`
with `{"legoId":"30732","buildDate":"2026-12-13"}` on stdin after a timeout,
`COMMIT_UNCERTAIN_READ_BEFORE_RETRY`, `COMMITTED_READBACK_UNAVAILABLE` or other
unresolved error. Compare persisted state before retrying. A commit error never
causes an automatic second insert. Identical persisted facts permit a no-op replay;
conflicts need a fresh confirmed daily value. Never replay a successful write to
repair MDX. Readback after commit uses a separate read-only transaction.

The operation returns actual header/day IDs, metadata, decimal score, date, bags,
created/reused/updated outcome, and confirmed narrative status. It also returns
complete escaped MDX separately. There is no stored completion field. An absent
or unwritable Chronicle cannot break the transaction; the result remains copy-ready.
The caller follows the skill's `requestDate`/`selectChronicle` exact-date selection,
re-reads the local draft and adds only the matching section. A preview generates
draft MDX without loading configuration or connecting to a database. Backdated
placement in a later Chronicle requires an explicit destination and `bricksDate`.

## Verification and acceptance record

Run `npm run test:bricks` for safe stateful fixtures and a real stdio subprocess
preview. Fixtures cover apostrophe/decimal round-trip, identical and concurrent
submissions, existing curated scores, partial progress then finish, prior dates,
conflicting totals, invalid inputs, denied owner, wrong target, rollback, lost
commit, failed committed readback, MDX recovery, owner configuration modes,
symlinks, source digest, and MCP discovery/typed calls. No live database is touched.
Fixture concurrency models lock/unique behavior; it is not a live PostgreSQL
concurrency proof. `npm run verify:agent` remains the required review baseline.

Production acceptance is pending: private connection setup, explicit enablement,
fresh real-log authorization, committed readback and safe replay from James's
actual Cipher environment. No live test insertion or Done transition is authorized
by the fixture, this guide or implementation work alone.
