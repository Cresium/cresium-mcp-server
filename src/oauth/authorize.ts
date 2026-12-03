import type { Logger } from "pino";

import { checkConnection } from "../api/connection.ts";
import { BAD_REQUEST_STATUS, FOUND_STATUS, OK_STATUS } from "../constants.ts";
import { AUTH_PROBLEMS } from "../cresium/constants.ts";
import { UserFacingError } from "../errors.ts";
import { COMPANY_ID_PATTERN } from "../partner/constants.ts";
import type { PartnerCredentials, PartnerSession } from "../partner/types.ts";
import {
  CHECK_FAILED,
  CODE_TTL_MS,
  COMPANY_ID_INVALID,
  FORM_FIELDS,
  NO_STORE_HEADERS,
  PAGE_HEADERS,
} from "./constants.ts";
import { renderAuthorizePage, renderRejectedPage } from "./page.ts";
import { readAuthorizationRequest, redirectWithParams } from "./request.ts";
import type { AuthorizationRequest, OAuthDeps } from "./types.ts";

function page(html: string, status: number): Response {
  return new Response(html, { status, headers: PAGE_HEADERS });
}

function redirect(location: string): Response {
  return new Response(null, {
    status: FOUND_STATUS,
    headers: { ...NO_STORE_HEADERS, Location: location },
  });
}

function readFormCredentials(form: URLSearchParams): PartnerCredentials {
  return {
    apiKey: form.get(FORM_FIELDS.apiKey)?.trim() ?? "",
    secret: form.get(FORM_FIELDS.secret)?.trim() ?? "",
    companyId: form.get(FORM_FIELDS.companyId)?.trim() ?? "",
  };
}

async function credentialsProblem(
  { config, logger }: OAuthDeps,
  request: AuthorizationRequest,
  credentials: PartnerCredentials,
): Promise<string | undefined> {
  if (!COMPANY_ID_PATTERN.test(credentials.companyId)) {
    return COMPANY_ID_INVALID;
  }
  const session: PartnerSession = {
    environment: request.environment,
    apiBaseUrl: config.apiUrls[request.environment],
    credentials,
  };
  const checkLogger: Logger = logger.child({
    environment: request.environment,
    companyId: credentials.companyId,
  });
  try {
    await checkConnection({
      session,
      logger: checkLogger,
      signal: AbortSignal.timeout(config.toolTimeoutMs),
    });
    return;
  } catch (error) {
    checkLogger.warn({ err: error }, "oauth credentials rejected");
    const reason = error instanceof UserFacingError ? error.message : "";
    const problem = AUTH_PROBLEMS.find(({ match }) => reason.includes(match));
    return problem?.formHint ?? CHECK_FAILED;
  }
}

export function createAuthorizeEndpoint(
  deps: OAuthDeps,
): (request: Request) => Promise<Response> {
  const { config, sealer } = deps;
  return async (httpRequest) => {
    const isPost = httpRequest.method === "POST";
    const params = isPost
      ? new URLSearchParams(await httpRequest.text())
      : new URL(httpRequest.url).searchParams;
    const result = readAuthorizationRequest(params, config);
    switch (result.kind) {
      case "unsafeRedirect":
        return page(renderRejectedPage(result.message), BAD_REQUEST_STATUS);
      case "redirectError":
        return redirect(
          redirectWithParams(result.redirectUri, {
            ...result.error.toResponseObject(),
            state: result.state,
          }),
        );
      case "valid":
        break;
    }
    const { request } = result;
    if (!isPost) return page(renderAuthorizePage({ request }), OK_STATUS);

    const credentials = readFormCredentials(params);
    const problem = await credentialsProblem(deps, request, credentials);
    if (problem) {
      return page(
        renderAuthorizePage({
          request,
          problem,
          apiKey: credentials.apiKey,
          companyId: credentials.companyId,
        }),
        OK_STATUS,
      );
    }
    const now = Date.now();
    const code = sealer.seal({
      kind: "code",
      credentials,
      environment: request.environment,
      clientId: request.clientId,
      redirectUri: request.redirectUri,
      codeChallenge: request.codeChallenge,
      grantedAt: now,
      expiresAt: now + CODE_TTL_MS,
    });
    return redirect(
      redirectWithParams(request.redirectUri, { code, state: request.state }),
    );
  };
}
