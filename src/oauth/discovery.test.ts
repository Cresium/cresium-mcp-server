import { describe, expect, it } from "bun:test";

import { useTestbed } from "../../test/support/testbed.ts";

const SECRET = "oauth-secret-that-must-never-be-logged";
const API_KEY = "0123456789abcdef0123456789abc017";

const testbed = useTestbed(SECRET);

describe("discovery", () => {
  it("[POST] /sandbox - 401 - points at the resource metadata", async () => {
    const response = await fetch(`${testbed().app.url}/sandbox`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{}",
    });
    expect(response.status).toBe(401);
    expect(response.headers.get("www-authenticate")).toBe(
      `Bearer resource_metadata="${testbed().app.url}/.well-known/oauth-protected-resource/sandbox"`,
    );
  });

  it("[POST] /sandbox - 401 - a header client missing one header is not sent to OAuth", async () => {
    const response = await fetch(`${testbed().app.url}/sandbox`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": API_KEY },
      body: "{}",
    });
    expect(response.status).toBe(401);
    expect(response.headers.get("www-authenticate")).toBeNull();
  });

  it("[GET] /.well-known/oauth-protected-resource/production - names its resource", async () => {
    const response = await fetch(
      `${testbed().app.url}/.well-known/oauth-protected-resource/production`,
    );
    const body = (await response.json()) as Record<string, unknown>;
    expect(body["resource"]).toBe(`${testbed().app.url}/production`);
    expect(body["authorization_servers"]).toEqual([testbed().app.url]);
  });

  it("[GET] /.well-known/oauth-authorization-server - declares issuer and PKCE", async () => {
    const response = await fetch(
      `${testbed().app.url}/.well-known/oauth-authorization-server`,
    );
    const body = (await response.json()) as Record<string, unknown>;
    expect(body["issuer"]).toBe(testbed().app.url);
    expect(body["response_types_supported"]).toEqual(["code"]);
    expect(body["code_challenge_methods_supported"]).toEqual(["S256"]);
  });
});
