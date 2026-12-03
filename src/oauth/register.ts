import { randomUUID } from "node:crypto";

import { OAuthError, OAuthErrorCode } from "@modelcontextprotocol/server";
import * as z from "zod";

import { CREATED_STATUS } from "../constants.ts";
import {
  GRANT_TYPES,
  MS_PER_SECOND,
  NO_STORE_HEADERS,
  RESPONSE_TYPE,
  TOKEN_ENDPOINT_AUTH_METHOD,
} from "./constants.ts";
import { oauthErrorResponse } from "./http.ts";
import { isAllowedRedirect } from "./redirect.ts";
import type { OAuthDeps } from "./types.ts";

const registrationSchema = z.object({
  redirect_uris: z.array(z.string()).min(1),
  client_name: z.string().optional(),
});

async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new OAuthError(OAuthErrorCode.InvalidRequest, "body must be JSON");
  }
}

export function createRegisterEndpoint({
  config,
}: OAuthDeps): (request: Request) => Promise<Response> {
  return async (request) => {
    try {
      const parsed = registrationSchema.safeParse(await readJson(request));
      if (!parsed.success) {
        throw new OAuthError(
          OAuthErrorCode.InvalidClientMetadata,
          "redirect_uris is required",
        );
      }
      const { redirect_uris: redirectUris, client_name: clientName } =
        parsed.data;
      const unknown = redirectUris.filter(
        (uri) => !isAllowedRedirect(uri, config.oauth.redirectUris),
      );
      if (unknown.length > 0) {
        throw new OAuthError(
          OAuthErrorCode.InvalidRedirectUri,
          `redirect_uri not allowed: ${unknown.join(", ")}`,
        );
      }
      return Response.json(
        {
          client_id: randomUUID(),
          client_id_issued_at: Math.floor(Date.now() / MS_PER_SECOND),
          client_name: clientName,
          redirect_uris: redirectUris,
          grant_types: [...GRANT_TYPES],
          response_types: [RESPONSE_TYPE],
          token_endpoint_auth_method: TOKEN_ENDPOINT_AUTH_METHOD,
        },
        { status: CREATED_STATUS, headers: NO_STORE_HEADERS },
      );
    } catch (error) {
      return oauthErrorResponse(error);
    }
  };
}
