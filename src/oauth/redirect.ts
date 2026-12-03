import { LOOPBACK_HOSTNAMES } from "../constants.ts";

export function isLoopback(uri: string): boolean {
  if (!URL.canParse(uri)) return false;
  const { protocol, hostname } = new URL(uri);
  const isHttp = protocol === "http:" || protocol === "https:";
  return isHttp && LOOPBACK_HOSTNAMES.includes(hostname);
}

export function isAllowedRedirect(
  uri: string,
  allowlist: readonly string[],
): boolean {
  return allowlist.includes(uri) || isLoopback(uri);
}
