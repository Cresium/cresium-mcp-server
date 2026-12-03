import { createSecretKey } from "node:crypto";

import * as z from "zod";

import { LOG_LEVELS, LOOPBACK_HOSTNAMES } from "./constants.ts";
import { SEALING_KEY_BYTES } from "./oauth/constants.ts";
import type { Config } from "./types.ts";

function isHttpsOrLoopback(value: string): boolean {
  const url = new URL(value);
  return url.protocol === "https:" || LOOPBACK_HOSTNAMES.includes(url.hostname);
}

const httpsUrl = z.url({ protocol: /^https?$/ }).refine(isHttpsOrLoopback, {
  message: "must use https unless it points at localhost",
});

const secureUrl = httpsUrl.transform((value) => value.replace(/\/$/, ""));

const sealingKey = z
  .base64()
  .transform((value) => Buffer.from(value, "base64"))
  .refine((key) => key.length === SEALING_KEY_BYTES, {
    message: `must decode to ${SEALING_KEY_BYTES} bytes`,
  });

const redirectUris = z
  .string()
  .transform((value) => value.split(",").map((uri) => uri.trim()))
  .pipe(z.array(httpsUrl).min(1));

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(3000),
  MCP_BASE_URL: secureUrl,
  CRESIUM_SANDBOX_API_URL: secureUrl,
  CRESIUM_PRODUCTION_API_URL: secureUrl,
  CRESIUM_DOCS_URL: secureUrl,
  TOOL_TIMEOUT_MS: z.coerce.number().int().positive().default(60_000),
  LOG_LEVEL: z.enum(LOG_LEVELS).default("info"),
  OAUTH_SEALING_KEY: sealingKey,
  OAUTH_REDIRECT_URIS: redirectUris,
});

export function loadConfig(env: NodeJS.ProcessEnv): Config {
  const parsed = envSchema.safeParse(env);
  if (!parsed.success) {
    throw new Error(`Invalid environment:\n${z.prettifyError(parsed.error)}`);
  }
  const e = parsed.data;
  return {
    port: e.PORT,
    baseUrl: e.MCP_BASE_URL,
    apiUrls: {
      sandbox: e.CRESIUM_SANDBOX_API_URL,
      production: e.CRESIUM_PRODUCTION_API_URL,
    },
    docsUrl: e.CRESIUM_DOCS_URL,
    toolTimeoutMs: e.TOOL_TIMEOUT_MS,
    logLevel: e.LOG_LEVEL,
    oauth: {
      sealingKey: createSecretKey(e.OAUTH_SEALING_KEY),
      redirectUris: e.OAUTH_REDIRECT_URIS,
    },
  };
}
