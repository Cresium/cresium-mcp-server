import type { OAuthError } from "@modelcontextprotocol/server";
import type { Logger } from "pino";
import type * as z from "zod";

import type { Environment } from "../partner/types.ts";
import type { Config } from "../types.ts";

import type { GRANT_KINDS } from "./constants.ts";
import type { grantSchema } from "./schema.ts";

export type GrantKind = (typeof GRANT_KINDS)[number];

export type Grant = z.infer<typeof grantSchema>;

export type GrantOf<K extends GrantKind> = Extract<Grant, { kind: K }>;

export interface Sealer {
  seal(grant: Grant): string;
  open<K extends GrantKind>(
    kind: K,
    token: string,
    now: number,
  ): GrantOf<K> | undefined;
}

export interface AuthorizationRequest {
  readonly clientId: string;
  readonly redirectUri: string;
  readonly codeChallenge: string;
  readonly state: string | null;
  readonly resource: string;
  readonly environment: Environment;
}

export type AuthorizationRequestResult =
  | { readonly kind: "valid"; readonly request: AuthorizationRequest }
  | { readonly kind: "unsafeRedirect"; readonly message: string }
  | {
      readonly kind: "redirectError";
      readonly redirectUri: string;
      readonly state: string | null;
      readonly error: OAuthError;
    };

export interface AuthorizePageRequest {
  readonly request: AuthorizationRequest;
  readonly problem?: string;
  readonly apiKey?: string;
  readonly companyId?: string;
}

export interface OAuthDeps {
  readonly config: Config;
  readonly logger: Logger;
  readonly sealer: Sealer;
}

export interface IssueTokensRequest {
  readonly grant: Grant;
  readonly refreshToken: string;
  readonly now: number;
}
