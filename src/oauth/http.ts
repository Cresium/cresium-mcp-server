import { OAuthError } from "@modelcontextprotocol/server";

import { BAD_REQUEST_STATUS } from "../constants.ts";
import { NO_STORE_HEADERS } from "./constants.ts";

export function oauthErrorResponse(error: unknown): Response {
  if (!(error instanceof OAuthError)) throw error;
  return Response.json(error.toResponseObject(), {
    status: BAD_REQUEST_STATUS,
    headers: NO_STORE_HEADERS,
  });
}
