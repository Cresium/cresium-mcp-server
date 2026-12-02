import type { Logger } from "pino";
import type * as z from "zod";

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

export interface OAuthDeps {
  readonly config: Config;
  readonly logger: Logger;
  readonly sealer: Sealer;
}
