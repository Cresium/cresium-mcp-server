export const SEALING_KEY_BYTES = 32;
export const SEAL_IV_BYTES = 12;
export const SEAL_TAG_BYTES = 16;
export const SEAL_CIPHER = "aes-256-gcm";
export const SEALED_TOKEN_VERSION = "v1";

export const GRANT_KINDS = ["code", "access", "refresh"] as const;

export const CODE_TTL_MS = 60_000;
export const ACCESS_TOKEN_TTL_MS = 60 * 60_000;
export const GRANT_MAX_AGE_MS = 30 * 24 * 60 * 60_000;

export const OAUTH_PATHS = {
  authorize: "/authorize",
  token: "/token",
  register: "/register",
} as const;

export const FORM_FIELDS = {
  apiKey: "api_key",
  secret: "secret",
  companyId: "company_id",
} as const;

export const PKCE_METHOD = "S256";
export const PKCE_VERIFIER_PATTERN = /^[A-Za-z0-9\-._~]{43,128}$/;
export const PKCE_CHALLENGE_PATTERN = /^[A-Za-z0-9\-_]{43}$/;

export const AUTHORIZATION_CODE_GRANT = "authorization_code";
export const REFRESH_TOKEN_GRANT = "refresh_token";
export const GRANT_TYPES = [
  AUTHORIZATION_CODE_GRANT,
  REFRESH_TOKEN_GRANT,
] as const;
export const RESPONSE_TYPE = "code";
export const TOKEN_ENDPOINT_AUTH_METHOD = "none";
export const OFFLINE_ACCESS_SCOPE = "offline_access";

export const MS_PER_SECOND = 1000;

export const CHECK_FAILED =
  "No pudimos validar las credenciales con Cresium. Probá de nuevo en unos minutos.";
export const CONTACT_EMAIL = "info@cresium.com";
export const COMPANY_ID_INVALID = "El company ID tiene que ser un número.";
export const UNKNOWN_CLIENT =
  "El pedido de conexión no vino de un cliente conocido.";

export const NO_STORE_HEADERS = {
  "Cache-Control": "no-store",
  Pragma: "no-cache",
} as const;

export const PAGE_HEADERS = {
  ...NO_STORE_HEADERS,
  "Content-Type": "text/html; charset=utf-8",
  "Content-Security-Policy":
    "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "same-origin",
} as const;
