export const SEALING_KEY_BYTES = 32;
export const SEAL_IV_BYTES = 12;
export const SEAL_TAG_BYTES = 16;
export const SEAL_CIPHER = "aes-256-gcm";
export const SEALED_TOKEN_VERSION = "v1";

export const GRANT_KINDS = ["code", "access", "refresh"] as const;

export const OAUTH_PATHS = {
  authorize: "/authorize",
  token: "/token",
  register: "/register",
} as const;

export const PKCE_METHOD = "S256";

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

export const NO_STORE_HEADERS = {
  "Cache-Control": "no-store",
  Pragma: "no-cache",
} as const;
