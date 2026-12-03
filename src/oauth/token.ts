import type { OAuthTokens } from "@modelcontextprotocol/server";
import { OAuthError, OAuthErrorCode } from "@modelcontextprotocol/server";

import {
  ACCESS_TOKEN_TTL_MS,
  AUTHORIZATION_CODE_GRANT,
  GRANT_MAX_AGE_MS,
  MS_PER_SECOND,
  NO_STORE_HEADERS,
  OFFLINE_ACCESS_SCOPE,
  REFRESH_TOKEN_GRANT,
} from "./constants.ts";
import { oauthErrorResponse } from "./http.ts";
import { verifiesChallenge } from "./pkce.ts";
import { environmentOfResource } from "./resource.ts";
import type { Grant, IssueTokensRequest, OAuthDeps, Sealer } from "./types.ts";

function sealDerived(
  sealer: Sealer,
  from: Grant,
  {
    kind,
    expiresAt,
  }: { readonly kind: "access" | "refresh"; readonly expiresAt: number },
): string {
  return sealer.seal({
    kind,
    credentials: from.credentials,
    environment: from.environment,
    clientId: from.clientId,
    grantedAt: from.grantedAt,
    expiresAt,
  });
}

function invalidGrant(message: string): OAuthError {
  return new OAuthError(OAuthErrorCode.InvalidGrant, message);
}

function issueTokens(
  sealer: Sealer,
  { grant, refreshToken, now }: IssueTokensRequest,
): OAuthTokens {
  const expiresAt = Math.min(
    now + ACCESS_TOKEN_TTL_MS,
    grant.grantedAt + GRANT_MAX_AGE_MS,
  );
  const accessToken = sealDerived(sealer, grant, { kind: "access", expiresAt });
  return {
    access_token: accessToken,
    token_type: "Bearer",
    expires_in: Math.floor((expiresAt - now) / MS_PER_SECOND),
    refresh_token: refreshToken,
    scope: OFFLINE_ACCESS_SCOPE,
  };
}

function assertSameResource(
  baseUrl: string,
  grant: Grant,
  resource: string | null,
): void {
  if (resource == null) return;
  if (environmentOfResource(baseUrl, resource) !== grant.environment) {
    throw new OAuthError(
      OAuthErrorCode.InvalidTarget,
      "resource does not match the grant",
    );
  }
}

function assertSameClient(grant: Grant, clientId: string | null): void {
  if (clientId != null && clientId !== grant.clientId) {
    throw invalidGrant("client_id does not match the grant");
  }
}

function exchangeCode(
  { config, sealer }: OAuthDeps,
  form: URLSearchParams,
  now: number,
): OAuthTokens {
  const code = sealer.open("code", form.get("code") ?? "", now);
  if (!code) throw invalidGrant("code is invalid or expired");
  if (form.get("redirect_uri") !== code.redirectUri) {
    throw invalidGrant("redirect_uri does not match the authorization request");
  }
  assertSameClient(code, form.get("client_id"));
  assertSameResource(config.baseUrl, code, form.get("resource"));
  if (!verifiesChallenge(form.get("code_verifier") ?? "", code.codeChallenge)) {
    throw invalidGrant("code_verifier does not match the code_challenge");
  }
  const refreshToken = sealDerived(sealer, code, {
    kind: "refresh",
    expiresAt: code.grantedAt + GRANT_MAX_AGE_MS,
  });
  return issueTokens(sealer, { grant: code, refreshToken, now });
}

function refresh(
  { config, sealer }: OAuthDeps,
  form: URLSearchParams,
  now: number,
): OAuthTokens {
  const refreshToken = form.get("refresh_token") ?? "";
  const grant = sealer.open("refresh", refreshToken, now);
  if (!grant) throw invalidGrant("refresh_token is invalid or expired");
  assertSameClient(grant, form.get("client_id"));
  assertSameResource(config.baseUrl, grant, form.get("resource"));
  return issueTokens(sealer, { grant, refreshToken, now });
}

export function createTokenEndpoint(
  deps: OAuthDeps,
): (request: Request) => Promise<Response> {
  return async (request) => {
    try {
      const form = new URLSearchParams(await request.text());
      const now = Date.now();
      const grantType = form.get("grant_type");
      if (grantType === AUTHORIZATION_CODE_GRANT) {
        return Response.json(exchangeCode(deps, form, now), {
          headers: NO_STORE_HEADERS,
        });
      }
      if (grantType === REFRESH_TOKEN_GRANT) {
        return Response.json(refresh(deps, form, now), {
          headers: NO_STORE_HEADERS,
        });
      }
      throw new OAuthError(
        OAuthErrorCode.UnsupportedGrantType,
        "grant_type must be authorization_code or refresh_token",
      );
    } catch (error) {
      return oauthErrorResponse(error);
    }
  };
}
