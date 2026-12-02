import { createServer } from "node:http";
import type { AddressInfo } from "node:net";

import {
  Client,
  StreamableHTTPClientTransport,
} from "@modelcontextprotocol/client";

import { loadConfig } from "../../src/config.ts";
import { createApp } from "../../src/http/app.ts";
import { captureLogger } from "./capture-logger.ts";
import type { AppUrls, RunningApp } from "./types.ts";

export const TEST_SEALING_KEY = Buffer.alloc(32, 7).toString("base64");
export const TEST_REDIRECT_URI = "http://localhost/oauth/callback";

export async function startApp(urls: AppUrls): Promise<RunningApp> {
  const server = createServer();
  server.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  const { port } = server.address() as AddressInfo;
  const url = `http://localhost:${port}`;
  const config = loadConfig({
    MCP_BASE_URL: url,
    CRESIUM_SANDBOX_API_URL: urls.sandbox,
    CRESIUM_PRODUCTION_API_URL: urls.production,
    CRESIUM_DOCS_URL: urls.docs,
    TOOL_TIMEOUT_MS: "5000",
    OAUTH_SEALING_KEY: TEST_SEALING_KEY,
    OAUTH_REDIRECT_URIS: TEST_REDIRECT_URI,
  });
  const { lines: logLines, logger } = captureLogger();
  server.on("request", createApp({ config, logger }));
  return {
    url,
    logLines,
    connect: async (environment, headers, options) => {
      const client = new Client({ name: "app-test", version: "0" }, options);
      await client.connect(
        new StreamableHTTPClientTransport(new URL(`${url}/${environment}`), {
          requestInit: { headers },
        }),
      );
      return client;
    },
    stop: () => {
      server.close();
    },
  };
}
