#!/usr/bin/env node
import { fileURLToPath } from "node:url";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createCadToolServer } from "./server.js";
import { DrawingSession } from "./session.js";

export { createCadToolServer } from "./server.js";
export { DrawingSession } from "./session.js";
export { occtOutsideBrowserStatus } from "./occtSupport.js";

async function main(): Promise<void> {
  const server = createCadToolServer(new DrawingSession());
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((err: unknown) => {
    const message = err instanceof Error ? err.message : String(err);
    console.error(message);
    process.exit(1);
  });
}
