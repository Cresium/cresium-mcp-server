import type { KeyObject } from "node:crypto";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

import {
  SEAL_CIPHER,
  SEAL_IV_BYTES,
  SEAL_TAG_BYTES,
  SEALED_TOKEN_VERSION,
} from "./constants.ts";
import { grantSchema } from "./schema.ts";
import type { Grant, GrantKind, GrantOf, Sealer } from "./types.ts";

const TOKEN_PREFIX = `${SEALED_TOKEN_VERSION}.`;

function additionalData(kind: GrantKind): Buffer {
  return Buffer.from(`${SEALED_TOKEN_VERSION}|${kind}`);
}

function decrypt(key: KeyObject, kind: GrantKind, token: string): unknown {
  if (!token.startsWith(TOKEN_PREFIX)) return;
  const sealed = Buffer.from(token.slice(TOKEN_PREFIX.length), "base64url");
  const iv = sealed.subarray(0, SEAL_IV_BYTES);
  const tag = sealed.subarray(SEAL_IV_BYTES, SEAL_IV_BYTES + SEAL_TAG_BYTES);
  const body = sealed.subarray(SEAL_IV_BYTES + SEAL_TAG_BYTES);
  try {
    const decipher = createDecipheriv(SEAL_CIPHER, key, iv);
    decipher.setAAD(additionalData(kind));
    decipher.setAuthTag(tag);
    const plain = Buffer.concat([decipher.update(body), decipher.final()]);
    return JSON.parse(plain.toString("utf8"));
  } catch {
    return;
  }
}

function isGrantOf<K extends GrantKind>(
  kind: K,
  grant: Grant,
): grant is GrantOf<K> {
  return grant.kind === kind;
}

export function createSealer(key: KeyObject): Sealer {
  return {
    seal: (grant) => {
      const iv = randomBytes(SEAL_IV_BYTES);
      const cipher = createCipheriv(SEAL_CIPHER, key, iv);
      cipher.setAAD(additionalData(grant.kind));
      const body = Buffer.concat([
        cipher.update(JSON.stringify(grant), "utf8"),
        cipher.final(),
      ]);
      const sealed = Buffer.concat([iv, cipher.getAuthTag(), body]);
      return `${TOKEN_PREFIX}${sealed.toString("base64url")}`;
    },
    open: (kind, token, now) => {
      const parsed = grantSchema.safeParse(decrypt(key, kind, token));
      if (!parsed.success) return;
      const grant = parsed.data;
      const isLive = grant.expiresAt > now;
      return isGrantOf(kind, grant) && isLive ? grant : undefined;
    },
  };
}
