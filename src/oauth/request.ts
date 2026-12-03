import { OAuthError, OAuthErrorCode } from "@modelcontextprotocol/server";

import type { Config } from "../types.ts";
import {
  PKCE_CHALLENGE_PATTERN,
  PKCE_METHOD,
  RESPONSE_TYPE,
  UNKNOWN_CLIENT,
} from "./constants.ts";
import { isAllowedRedirect } from "./redirect.ts";
import { environmentOfResource } from "./resource.ts";
import type { AuthorizationRequestResult } from "./types.ts";

export function readAuthorizationRequest(
  params: URLSearchParams,
  { baseUrl, oauth }: Pick<Config, "baseUrl" | "oauth">,
): AuthorizationRequestResult {
  const clientId = params.get("client_id") ?? "";
  const redirectUri = params.get("redirect_uri") ?? "";
  const isKnownRedirect = isAllowedRedirect(redirectUri, oauth.redirectUris);
  if (!clientId || !isKnownRedirect) {
    return {
      kind: "unsafeRedirect",
      message: UNKNOWN_CLIENT,
    };
  }
  const state = params.get("state");
  const reject = (
    code: OAuthErrorCode,
    message: string,
  ): AuthorizationRequestResult => ({
    kind: "redirectError",
    redirectUri,
    state,
    error: new OAuthError(code, message),
  });

  if (params.get("response_type") !== RESPONSE_TYPE) {
    return reject(
      OAuthErrorCode.UnsupportedResponseType,
      "response_type must be code",
    );
  }
  const codeChallenge = params.get("code_challenge") ?? "";
  const isS256 = params.get("code_challenge_method") === PKCE_METHOD;
  if (!isS256 || !PKCE_CHALLENGE_PATTERN.test(codeChallenge)) {
    return reject(OAuthErrorCode.InvalidRequest, "PKCE with S256 is required");
  }
  const resource = params.get("resource") ?? "";
  const environment = environmentOfResource(baseUrl, resource);
  if (!environment) {
    return reject(
      OAuthErrorCode.InvalidTarget,
      "resource must be this server's /sandbox or /production URL",
    );
  }
  return {
    kind: "valid",
    request: {
      clientId,
      redirectUri,
      codeChallenge,
      state,
      resource,
      environment,
    },
  };
}

export function redirectWithParams(
  redirectUri: string,
  params: Readonly<Record<string, string | null | undefined>>,
): string {
  const url = new URL(redirectUri);
  for (const [name, value] of Object.entries(params)) {
    if (value != null) url.searchParams.set(name, value);
  }
  return url.href;
}
