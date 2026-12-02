import { createSecretKey } from "node:crypto";

import { describe, expect, it } from "bun:test";

import { createSealer } from "./seal.ts";
import type { GrantOf } from "./types.ts";

const sealer = createSealer(createSecretKey(Buffer.alloc(32, 3)));
const NOW = 1_700_000_000_000;
const ACCESS: GrantOf<"access"> = {
  kind: "access",
  credentials: { apiKey: "key", secret: "secret", companyId: "44" },
  environment: "sandbox",
  clientId: "client-1",
  grantedAt: NOW,
  expiresAt: NOW + 1000,
};

describe("createSealer", () => {
  it("opens what it sealed, without the secret in plain text", () => {
    const token = sealer.seal(ACCESS);
    expect(token).not.toContain("secret");
    expect(sealer.open("access", token, NOW)).toEqual(ACCESS);
  });

  it("refuses a token with one character changed", () => {
    const token = sealer.seal(ACCESS);
    const last = token.at(-1) === "A" ? "B" : "A";
    expect(
      sealer.open("access", `${token.slice(0, -1)}${last}`, NOW),
    ).toBeUndefined();
  });

  it("refuses an access token opened as a refresh token", () => {
    expect(sealer.open("refresh", sealer.seal(ACCESS), NOW)).toBeUndefined();
  });

  it("refuses an expired token", () => {
    expect(
      sealer.open("access", sealer.seal(ACCESS), NOW + 1000),
    ).toBeUndefined();
  });

  it("refuses a token sealed with another key", () => {
    const other = createSealer(createSecretKey(Buffer.alloc(32, 4)));
    expect(sealer.open("access", other.seal(ACCESS), NOW)).toBeUndefined();
  });
});
