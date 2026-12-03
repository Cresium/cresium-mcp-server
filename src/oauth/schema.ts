import * as z from "zod";

import { COMPANY_ID_PATTERN, ENVIRONMENTS } from "../partner/constants.ts";
import type { PartnerCredentials } from "../partner/types.ts";

const credentialsSchema = z.object({
  apiKey: z.string().min(1),
  secret: z.string().min(1),
  companyId: z.string().regex(COMPANY_ID_PATTERN),
}) satisfies z.ZodType<PartnerCredentials>;

const grantBase = {
  credentials: credentialsSchema,
  environment: z.enum(ENVIRONMENTS),
  clientId: z.string().min(1),
  grantedAt: z.number().int(),
  expiresAt: z.number().int(),
};

export const grantSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("code"),
    ...grantBase,
    redirectUri: z.string().min(1),
    codeChallenge: z.string().min(1),
  }),
  z.object({ kind: z.literal("access"), ...grantBase }),
  z.object({ kind: z.literal("refresh"), ...grantBase }),
]);
