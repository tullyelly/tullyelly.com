import { createInterface } from "node:readline";
import { pathToFileURL } from "node:url";
import { z } from "zod";
import { bricksLogSchema } from "../lib/bricks-logging";
import {
  bricksReadSchema,
  invokeBricksOperation,
  safeBricksError,
  closeBricksRuntime,
} from "./bricks-runtime";

const toolDefinitions = [
  {
    name: "bricks_log_build",
    description:
      "Save an explicitly requested rated LEGO build to approved production. Ask for missing status/activity/new-set score first. Reconcile conflicts; never blindly increment. Completion is narrative only. No publication.",
    inputSchema: z.toJSONSchema(
      bricksLogSchema.extend({ requestId: z.string().uuid().optional() }),
    ),
    annotations: {
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: "bricks_read_build",
    description:
      "Read the approved production LEGO header/day before retrying an uncertain save. Never writes.",
    inputSchema: z.toJSONSchema(bricksReadSchema),
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "bricks_preview_build",
    description:
      "Return draft Bricks MDX without opening a database connection.",
    inputSchema: z.toJSONSchema(bricksLogSchema),
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
];

export function createBricksMcpHandler(invoke = invokeBricksOperation) {
  let initialized = false;
  return async (message: unknown) => {
    const parsed = z
      .object({
        jsonrpc: z.literal("2.0"),
        id: z.union([z.string(), z.number()]).optional(),
        method: z.string(),
        params: z.record(z.string(), z.unknown()).optional(),
      })
      .safeParse(message);
    if (!parsed.success)
      return {
        jsonrpc: "2.0",
        id: null,
        error: { code: -32600, message: "Invalid request" },
      };
    const request = parsed.data;
    if (request.id === undefined) return null;
    const response = (result: unknown) => ({
      jsonrpc: "2.0",
      id: request.id,
      result,
    });
    const failure = (code: number, message: string) => ({
      jsonrpc: "2.0",
      id: request.id,
      error: { code, message },
    });
    if (request.method === "initialize") {
      initialized = true;
      const requested = request.params?.protocolVersion;
      return response({
        protocolVersion: ["2025-11-25", "2025-06-18", "2024-11-05"].includes(
          String(requested),
        )
          ? requested
          : "2025-11-25",
        capabilities: { tools: {} },
        serverInfo: { name: "tullyelly-bricks", version: "1.0.0" },
      });
    }
    if (!initialized) return failure(-32000, "Initialize first");
    if (request.method === "ping") return response({});
    if (request.method === "tools/list")
      return response({ tools: toolDefinitions });
    if (request.method !== "tools/call")
      return failure(-32601, "Method not found");
    const name = request.params?.name;
    const mode =
      name === "bricks_log_build"
        ? "save"
        : name === "bricks_read_build"
          ? "read"
          : name === "bricks_preview_build"
            ? "preview"
            : undefined;
    if (!mode) return failure(-32602, "Unknown tool");
    try {
      const result = await invoke(mode, request.params?.arguments);
      return response({
        content: [{ type: "text", text: JSON.stringify(result) }],
        structuredContent: result,
        isError: false,
      });
    } catch (error) {
      return response({
        content: [
          { type: "text", text: JSON.stringify(safeBricksError(error)) },
        ],
        isError: true,
      });
    }
  };
}

async function main() {
  const handle = createBricksMcpHandler();
  for await (const line of createInterface({
    input: process.stdin,
    crlfDelay: Infinity,
  })) {
    let response: unknown;
    try {
      if (Buffer.byteLength(line) > 32768) throw new Error();
      response = await handle(JSON.parse(line));
    } catch {
      response = {
        jsonrpc: "2.0",
        id: null,
        error: { code: -32700, message: "Parse error" },
      };
    }
    if (response) process.stdout.write(`${JSON.stringify(response)}\n`);
  }
  await closeBricksRuntime();
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  void main();
