import { createHash } from "node:crypto";

import { PKCE_VERIFIER_PATTERN } from "./constants.ts";

export function verifiesChallenge(
  verifier: string,
  challenge: string,
): boolean {
  if (!PKCE_VERIFIER_PATTERN.test(verifier)) return false;
  const digest = createHash("sha256")
    .update(verifier, "ascii")
    .digest("base64url");
  return digest === challenge;
}
