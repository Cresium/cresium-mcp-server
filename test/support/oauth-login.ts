export const TEST_PKCE = {
  verifier: "a".repeat(43),
  challenge: "ZtNPunH49FD35FWYhT5Tv8I7vRKQJ8uxMaL0_9eHjNA",
} as const;

export function submitLogin(
  appUrl: string,
  authorizationUrl: URL,
  credentials: Readonly<Record<string, string>>,
): Promise<Response> {
  const form = new URLSearchParams(authorizationUrl.searchParams);
  for (const [name, value] of Object.entries(credentials)) {
    form.set(name, value);
  }
  return fetch(`${appUrl}/authorize`, {
    method: "POST",
    redirect: "manual",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      origin: appUrl,
    },
    body: form,
  });
}
