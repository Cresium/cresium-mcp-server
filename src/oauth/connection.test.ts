import { describe, expect, it } from "bun:test";

import {
  Client,
  StreamableHTTPClientTransport,
  UnauthorizedError,
} from "@modelcontextprotocol/client";

import { callTool } from "../../test/support/call-tool.ts";
import { memoryOAuthClient } from "../../test/support/oauth-client.ts";
import { submitLogin } from "../../test/support/oauth-login.ts";
import { TEST_REDIRECT_URI } from "../../test/support/start-app.ts";
import { useTestbed } from "../../test/support/testbed.ts";
import type { MemoryOAuthClient } from "../../test/support/types.ts";
import type { Environment } from "../partner/types.ts";

const SECRET = "oauth-secret-that-must-never-be-logged";
const API_KEY = "0123456789abcdef0123456789abc017";
const COMPANY_ID = "44";

const testbed = useTestbed(SECRET);

function transportFor(
  environment: Environment,
  oauth: MemoryOAuthClient,
): StreamableHTTPClientTransport {
  return new StreamableHTTPClientTransport(
    new URL(`${testbed().app.url}/${environment}`),
    { authProvider: oauth.provider },
  );
}

async function connectWithOAuth(
  environment: Environment,
): Promise<{ client: Client; oauth: MemoryOAuthClient }> {
  const oauth = memoryOAuthClient(TEST_REDIRECT_URI);
  const firstTry = transportFor(environment, oauth);
  const unauthorized = new Client({ name: "oauth-test", version: "0" });
  const failure: unknown = await unauthorized.connect(firstTry).then(
    () => undefined,
    (error: unknown) => error,
  );
  expect(failure).toBeInstanceOf(UnauthorizedError);
  const authorizationUrl = oauth.authorizationUrl();
  if (!authorizationUrl) throw new Error("the client never asked to log in");
  const login = await submitLogin(testbed().app.url, authorizationUrl, {
    api_key: API_KEY,
    secret: SECRET,
    company_id: COMPANY_ID,
  });
  const location = new URL(login.headers.get("location") ?? "");
  await firstTry.finishAuth(location.searchParams);
  const client = new Client({ name: "oauth-test", version: "0" });
  await client.connect(transportFor(environment, oauth));
  return { client, oauth };
}

function refreshRequest(refreshToken: string): Promise<Response> {
  return fetch(`${testbed().app.url}/token`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refreshToken,
    }),
  });
}

describe("OAuth connection, driven by the MCP SDK client", () => {
  it("logs in with the partner's credentials and signs tool calls with them", async () => {
    const { client } = await connectWithOAuth("sandbox");
    const result = await callTool(client, "check_connection", {});
    await client.close();

    expect(result.isError).toBe(false);
    const call = testbed().sandbox.received.find(({ url }) =>
      url.startsWith("/v3/balance/wallets"),
    );
    expect(call?.signatureValid).toBe(true);
    expect(call?.headers.get("x-api-key")).toBe(API_KEY);
    expect(call?.headers.get("x-company-id")).toBe(COMPANY_ID);
    expect(testbed().app.logLines.join("\n")).not.toContain(SECRET);
  });

  it("refuses a sandbox token on /production", async () => {
    const { client, oauth } = await connectWithOAuth("sandbox");
    await client.close();
    const response = await fetch(`${testbed().app.url}/production`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${oauth.tokens()?.access_token}`,
        "content-type": "application/json",
      },
      body: "{}",
    });
    expect(response.status).toBe(401);
    expect(response.headers.get("www-authenticate")).toStartWith(
      'Bearer error="invalid_token"',
    );
  });

  it("renews the access token with the refresh token", async () => {
    const { client, oauth } = await connectWithOAuth("sandbox");
    await client.close();
    const response = await refreshRequest(oauth.tokens()?.refresh_token ?? "");
    const body = (await response.json()) as { access_token: string };
    expect(response.status).toBe(200);
    expect(body.access_token).toStartWith("v1.");
  });
});
