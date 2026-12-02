import {
  BEARER_PATTERN,
  COMPANY_ID_PATTERN,
  CREDENTIAL_HEADERS,
  INVALID_ACCESS_TOKEN,
  VISIBLE_API_KEY_CHARS,
} from "./constants.ts";
import type { AccessTokenReader, CredentialsResult } from "./types.ts";

function readHeaderCredentials(headers: Headers): CredentialsResult {
  const apiKey = headers.get(CREDENTIAL_HEADERS.apiKey)?.trim() ?? "";
  const secret = headers.get(CREDENTIAL_HEADERS.secret)?.trim() ?? "";
  const companyId = headers.get(CREDENTIAL_HEADERS.companyId)?.trim() ?? "";

  const problems = [
    ...(apiKey ? [] : [`falta el header ${CREDENTIAL_HEADERS.apiKey}`]),
    ...(secret ? [] : [`falta el header ${CREDENTIAL_HEADERS.secret}`]),
    ...(companyId ? [] : [`falta el header ${CREDENTIAL_HEADERS.companyId}`]),
    ...(companyId && !COMPANY_ID_PATTERN.test(companyId)
      ? [`${CREDENTIAL_HEADERS.companyId} tiene que ser un número`]
      : []),
  ];
  if (problems.length > 0) return { ok: false, problems };
  return { ok: true, credentials: { apiKey, secret, companyId } };
}

export function readCredentials(
  headers: Headers,
  readAccessToken: AccessTokenReader,
): CredentialsResult {
  const [, token] =
    BEARER_PATTERN.exec(headers.get(CREDENTIAL_HEADERS.authorization) ?? "") ??
    [];
  if (token == null) return readHeaderCredentials(headers);
  const credentials = readAccessToken(token);
  return credentials
    ? { ok: true, credentials }
    : { ok: false, problems: [INVALID_ACCESS_TOKEN] };
}

/** Shows only the last characters of an API key, so logs can tell keys apart without exposing them. */
export function maskApiKey(apiKey: string): string {
  return `****${apiKey.slice(-VISIBLE_API_KEY_CHARS)}`;
}
