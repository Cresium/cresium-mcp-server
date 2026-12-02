export const SEALING_KEY_BYTES = 32;
export const SEAL_IV_BYTES = 12;
export const SEAL_TAG_BYTES = 16;
export const SEAL_CIPHER = "aes-256-gcm";
export const SEALED_TOKEN_VERSION = "v1";

export const GRANT_KINDS = ["code", "access", "refresh"] as const;
