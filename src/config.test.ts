import { describe, expect, it } from "bun:test";

import { loadConfig } from "./config.ts";

const VALID = {
  MCP_BASE_URL: "https://mcp.cresium.app/",
  CRESIUM_SANDBOX_API_URL: "https://api.develop.cresium.app",
  CRESIUM_PRODUCTION_API_URL: "https://api.cresium.app/",
  CRESIUM_DOCS_URL: "https://docs.cresium.com",
  OAUTH_SEALING_KEY: Buffer.alloc(32, 1).toString("base64"),
  OAUTH_REDIRECT_URIS:
    "https://claude.ai/api/mcp/auth_callback, https://chatgpt.com/connector_platform_oauth_redirect",
};

describe("loadConfig", () => {
  it("maps each environment to its API and trims trailing slashes", () => {
    const config = loadConfig(VALID);
    expect(config.baseUrl).toBe("https://mcp.cresium.app");
    expect(config.apiUrls).toEqual({
      sandbox: "https://api.develop.cresium.app",
      production: "https://api.cresium.app",
    });
  });

  it("requires every Cresium URL instead of defaulting it", () => {
    const { CRESIUM_PRODUCTION_API_URL: _omitted, ...rest } = VALID;
    expect(() => loadConfig(rest)).toThrow(/CRESIUM_PRODUCTION_API_URL/);
  });

  it("refuses plain http outside localhost, so credentials never travel unencrypted", () => {
    expect(() =>
      loadConfig({
        ...VALID,
        CRESIUM_SANDBOX_API_URL: "http://api.develop.cresium.app",
      }),
    ).toThrow(/https/);
  });

  it("keeps the OAuth redirect URIs exactly as configured", () => {
    expect(loadConfig(VALID).oauth.redirectUris).toEqual([
      "https://claude.ai/api/mcp/auth_callback",
      "https://chatgpt.com/connector_platform_oauth_redirect",
    ]);
  });

  it("refuses a sealing key that is not 32 bytes", () => {
    expect(() =>
      loadConfig({
        ...VALID,
        OAUTH_SEALING_KEY: Buffer.alloc(16).toString("base64"),
      }),
    ).toThrow(/OAUTH_SEALING_KEY/);
  });
});
