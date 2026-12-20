import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { occtOutsideBrowserStatus } from "./occtSupport.js";
import {
  MCP_TOOL_NAMES,
  OPERATION_DEFS,
  isHelpResult,
  runOperation,
} from "./operations.js";
import { DrawingSession } from "./session.js";

function textResult(payload: unknown, isError = false) {
  const text =
    typeof payload === "string" ? payload : JSON.stringify(payload, null, 2);
  return {
    content: [
      {
        type: "text" as const,
        text,
      },
    ],
    ...(isError ? { isError: true } : {}),
  };
}

export function createCadToolServer(session = new DrawingSession()): McpServer {
  const occt = occtOutsideBrowserStatus();
  const server = new McpServer({
    name: "cad-core-agent",
    version: "0.1.0",
  });

  for (const name of MCP_TOOL_NAMES) {
    const def = OPERATION_DEFS[name];
    server.tool(name, def.description, def.schema, async (args) => {
      try {
        const result = runOperation(session, name, args);
        if (isHelpResult(result)) {
          return textResult(result.grammar);
        }
        if (result.op === "export_drawing" && !occt.available) {
          return textResult({
            ...result,
            occt: { step: false, solid3d: false, reason: occt.reason },
          });
        }
        return textResult(result);
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err);
        return textResult({ error: message }, true);
      }
    });
  }

  return server;
}

export function mcpToolNames(): string[] {
  return [...MCP_TOOL_NAMES];
}
