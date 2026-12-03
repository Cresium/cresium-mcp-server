import { describe, expect, it } from "bun:test";

import { createSecretKey } from "node:crypto";

import { TEST_PKCE } from "../../test/support/oauth-login.ts";
import {
  TEST_REDIRECT_URI,
  TEST_SEALING_KEY,
} from "../../test/support/start-app.ts";
import { useTestbed } from "../../test/support/testbed.ts";
import { createSealer } from "./seal.ts";

const SECRET = "oauth-secret-that-must-never-be-logged";
const API_KEY = "0123456789abcdef0123456789abc017";
const COMPANY_ID = "44";
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60_000;

const testbed = useTestbed(SECRET);

const sealer = createSealer(
  createSecretKey(Buffer.from(TEST_SEALING_KEY, "base64")),
);

function tokenRequest(fields: Record<string, string>): Promise<Response> {
  return fetch(`${testbed().app.url}/token`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(fields),
  });
}

function sealedCode(overrides: { expiresAt?: number } = {}): string {
  const now = Date.now();
  return sealer.seal({
    kind: "code",
    credentials: { apiKey: API_KEY, secret: SECRET, companyId: COMPANY_ID },
    environment: "sandbox",
    clientId: "client-1",
    redirectUri: TEST_REDIRECT_URI,
    codeChallenge: TEST_PKCE.challenge,
    grantedAt: now,
    expiresAt: overrides.expiresAt ?? now + 60_000,
  });
}

const CODE_EXCHANGE = {
  grant_type: "authorization_code",
  client_id: "client-1",
  redirect_uri: TEST_REDIRECT_URI,
  code_verifier: TEST_PKCE.verifier,
};

describe("[POST] /token", () => {
  it("200 - exchanges a code for tokens bound to sandbox", async () => {
    const response = await tokenRequest({
      ...CODE_EXCHANGE,
      code: sealedCode(),
    });
    const body = (await response.json()) as { access_token: string };
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(
      sealer.open("access", body.access_token, Date.now())?.environment,
    ).toBe("sandbox");
  });

  it("400 - rejects a verifier that does not match the challenge", async () => {
    const response = await tokenRequest({
      ...CODE_EXCHANGE,
      code: sealedCode(),
      code_verifier: "b".repeat(43),
    });
    expect(response.status).toBe(400);
    expect(((await response.json()) as { error: string }).error).toBe(
      "invalid_grant",
    );
  });

  it("400 - rejects an expired code", async () => {
    const response = await tokenRequest({
      ...CODE_EXCHANGE,
      code: sealedCode({ expiresAt: Date.now() - 1 }),
    });
    expect(response.status).toBe(400);
  });

  it("400 - rejects a redirect URI other than the one the code was issued for", async () => {
    const response = await tokenRequest({
      ...CODE_EXCHANGE,
      code: sealedCode(),
      redirect_uri: "http://localhost/other",
    });
    expect(response.status).toBe(400);
  });

  it("400 - rejects a sandbox code exchanged for /production", async () => {
    const response = await tokenRequest({
      ...CODE_EXCHANGE,
      code: sealedCode(),
      resource: `${testbed().app.url}/production`,
    });
    expect(((await response.json()) as { error: string }).error).toBe(
      "invalid_target",
    );
  });

  it("200 - never extends access past 30 days from the login", async () => {
    const now = Date.now();
    const refreshToken = sealer.seal({
      kind: "refresh",
      credentials: { apiKey: API_KEY, secret: SECRET, companyId: COMPANY_ID },
      environment: "sandbox",
      clientId: "client-1",
      grantedAt: now - THIRTY_DAYS_MS + 10_000,
      expiresAt: now + THIRTY_DAYS_MS,
    });
    const response = await tokenRequest({
      grant_type: "refresh_token",
      refresh_token: refreshToken,
    });
    const body = (await response.json()) as { expires_in: number };
    expect(body.expires_in).toBeGreaterThanOrEqual(9);
    expect(body.expires_in).toBeLessThanOrEqual(10);
  });

  it("400 - rejects an access token presented as a refresh token", async () => {
    const tokens = (await (
      await tokenRequest({ ...CODE_EXCHANGE, code: sealedCode() })
    ).json()) as { access_token: string };
    const response = await tokenRequest({
      grant_type: "refresh_token",
      refresh_token: tokens.access_token,
    });
    expect(response.status).toBe(400);
  });
});
