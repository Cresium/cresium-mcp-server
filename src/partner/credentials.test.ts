import { describe, expect, it } from "bun:test";

import { INVALID_ACCESS_TOKEN } from "./constants.ts";
import { maskApiKey, readCredentials } from "./credentials.ts";
import type { PartnerCredentials } from "./types.ts";

const TOKEN_CREDENTIALS: PartnerCredentials = {
  apiKey: "token-key",
  secret: "token-secret",
  companyId: "7",
};
const noToken = () => undefined;

describe("readCredentials", () => {
  it("reads and trims the three headers", () => {
    const headers = new Headers({
      "x-api-key": " key ",
      "x-api-secret": "secret",
      "x-company-id": "44",
    });
    expect(readCredentials(headers, noToken)).toEqual({
      ok: true,
      credentials: { apiKey: "key", secret: "secret", companyId: "44" },
    });
  });

  it("lists every missing header", () => {
    const result = readCredentials(
      new Headers({ "x-api-key": "key" }),
      noToken,
    );
    expect(result).toEqual({
      ok: false,
      problems: [
        "falta el header x-api-secret",
        "falta el header x-company-id",
      ],
    });
  });

  it("rejects a company id that is not a number", () => {
    const headers = new Headers({
      "x-api-key": "key",
      "x-api-secret": "secret",
      "x-company-id": "44; drop",
    });
    expect(readCredentials(headers, noToken)).toEqual({
      ok: false,
      problems: ["x-company-id tiene que ser un número"],
    });
  });
});

describe("readCredentials with a bearer token", () => {
  it("takes the credentials the token opens to, ignoring the headers", () => {
    const headers = new Headers({
      authorization: "Bearer sealed",
      "x-api-key": "header-key",
    });
    const result = readCredentials(headers, (token) =>
      token === "sealed" ? TOKEN_CREDENTIALS : undefined,
    );
    expect(result).toEqual({ ok: true, credentials: TOKEN_CREDENTIALS });
  });

  it("rejects a token that does not open", () => {
    const headers = new Headers({ authorization: "Bearer forged" });
    expect(readCredentials(headers, noToken)).toEqual({
      ok: false,
      problems: [INVALID_ACCESS_TOKEN],
    });
  });
});

describe("maskApiKey", () => {
  it("keeps only the last four characters", () => {
    expect(maskApiKey("0123456789abcdef0123456789abc017")).toBe("****c017");
  });
});
