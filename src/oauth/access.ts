import type { AccessTokenReader, Environment } from "../partner/types.ts";
import type { Sealer } from "./types.ts";

export function createAccessTokenReader(
  sealer: Sealer,
  environment: Environment,
): AccessTokenReader {
  return (token) => {
    const grant = sealer.open("access", token, Date.now());
    return grant?.environment === environment ? grant.credentials : undefined;
  };
}
