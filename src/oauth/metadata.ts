import type { OAuthMetadata } from "@modelcontextprotocol/server";
import { oauthMetadataResponse } from "@modelcontextprotocol/server";

import { NOT_FOUND_STATUS } from "../constants.ts";
import { ENVIRONMENTS } from "../partner/constants.ts";
import {
  GRANT_TYPES,
  OAUTH_PATHS,
  OFFLINE_ACCESS_SCOPE,
  PKCE_METHOD,
  RESPONSE_TYPE,
  TOKEN_ENDPOINT_AUTH_METHOD,
} from "./constants.ts";
import { resourceUrl } from "./resource.ts";

function authorizationServerMetadata(baseUrl: string): OAuthMetadata {
  return {
    issuer: baseUrl,
    authorization_endpoint: `${baseUrl}${OAUTH_PATHS.authorize}`,
    token_endpoint: `${baseUrl}${OAUTH_PATHS.token}`,
    registration_endpoint: `${baseUrl}${OAUTH_PATHS.register}`,
    response_types_supported: [RESPONSE_TYPE],
    grant_types_supported: [...GRANT_TYPES],
    code_challenge_methods_supported: [PKCE_METHOD],
    token_endpoint_auth_methods_supported: [TOKEN_ENDPOINT_AUTH_METHOD],
    scopes_supported: [OFFLINE_ACCESS_SCOPE],
    client_id_metadata_document_supported: true,
  };
}

export function createMetadataEndpoint(
  baseUrl: string,
): (request: Request) => Promise<Response> {
  const oauthMetadata = authorizationServerMetadata(baseUrl);
  const resources = ENVIRONMENTS.map((environment) => ({
    oauthMetadata,
    resourceServerUrl: new URL(resourceUrl(baseUrl, environment)),
    scopesSupported: [OFFLINE_ACCESS_SCOPE],
  }));
  return (request) => {
    for (const options of resources) {
      const response = oauthMetadataResponse(request, options);
      if (response) return Promise.resolve(response);
    }
    return Promise.resolve(new Response(null, { status: NOT_FOUND_STATUS }));
  };
}
