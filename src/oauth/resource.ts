import { ENVIRONMENTS } from "../partner/constants.ts";
import type { Environment } from "../partner/types.ts";

export function resourceUrl(baseUrl: string, environment: Environment): string {
  return `${baseUrl}/${environment}`;
}

export function environmentOfResource(
  baseUrl: string,
  resource: string,
): Environment | undefined {
  return ENVIRONMENTS.find(
    (environment) => resourceUrl(baseUrl, environment) === resource,
  );
}
