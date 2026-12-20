#!/usr/bin/env node
import { fileURLToPath } from "node:url";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { isMcpStdioInvocation, runCli } from "./cli.js";
import { createCadToolServer } from "./server.js";
import { DrawingSession } from "./session.js";

export { createCadToolServer, mcpToolNames } from "./server.js";
export { DrawingSession } from "./session.js";
export { occtOutsideBrowserStatus } from "./occtSupport.js";
export { HELP_TEXT, ALL_OPERATIONS, DRAWING_OPERATIONS } from "./spec.js";
export { runOperation, MCP_TOOL_NAMES, CLI_COMMAND_NAMES } from "./operations.js";
export {
  buildOperationCheckReport,
  OPERATION_CHECK_KEYS,
} from "./checks.js";
export { parseCliArgs, runCli, isMcpStdioInvocation } from "./cli.js";

async function startMcp(): Promise<void> {
  const server = createCadToolServer(new DrawingSession());
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  if (isMcpStdioInvocation(argv)) {
    await startMcp();
    return;
  }
  const code = runCli(argv);
  if (code !== 0) process.exit(code);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((err: unknown) => {
    const message = err instanceof Error ? err.message : String(err);
    console.error(message);
    process.exit(1);
  });
}
