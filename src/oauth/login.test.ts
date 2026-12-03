import { describe, expect, it } from "bun:test";

import { submitLogin, TEST_PKCE } from "../../test/support/oauth-login.ts";
import { TEST_REDIRECT_URI } from "../../test/support/start-app.ts";
import { useTestbed } from "../../test/support/testbed.ts";

const SECRET = "oauth-secret-that-must-never-be-logged";
const VALID_LOGIN = {
  api_key: "0123456789abcdef0123456789abc017",
  secret: SECRET,
  company_id: "44",
};

const testbed = useTestbed(SECRET);

describe("/authorize", () => {
  const params = new URLSearchParams({
    response_type: "code",
    client_id: "client-1",
    redirect_uri: TEST_REDIRECT_URI,
    code_challenge: TEST_PKCE.challenge,
    code_challenge_method: "S256",
    state: "s1",
    resource: "",
  });

  it("[GET] 400 - never redirects to an unknown callback", async () => {
    const unknown = new URLSearchParams(params);
    unknown.set("redirect_uri", "https://evil.example/cb");
    const response = await fetch(
      `${testbed().app.url}/authorize?${unknown.toString()}`,
      {
        redirect: "manual",
      },
    );
    expect(response.status).toBe(400);
  });

  it("[GET] 200 - shows the form for a terminal client's loopback callback", async () => {
    const terminal = new URLSearchParams(params);
    terminal.set("redirect_uri", "http://127.0.0.1:53682/callback");
    terminal.set("resource", `${testbed().app.url}/sandbox`);
    const response = await fetch(
      `${testbed().app.url}/authorize?${terminal.toString()}`,
    );
    expect(response.status).toBe(200);
    expect(await response.text()).toContain(
      "Conectá tu aplicación local con Cresium",
    );
  });

  it("[GET] 302 - sends invalid_target back when resource is missing", async () => {
    const response = await fetch(
      `${testbed().app.url}/authorize?${params.toString()}`,
      {
        redirect: "manual",
      },
    );
    const location = new URL(response.headers.get("location") ?? "");
    expect(response.status).toBe(302);
    expect(location.searchParams.get("error")).toBe("invalid_target");
    expect(location.searchParams.get("state")).toBe("s1");
  });

  it("[GET] 200 - names the environment and is not frameable", async () => {
    const valid = new URLSearchParams(params);
    valid.set("resource", `${testbed().app.url}/production`);
    const response = await fetch(
      `${testbed().app.url}/authorize?${valid.toString()}`,
    );
    expect(response.status).toBe(200);
    expect(await response.text()).toContain(
      "Producción · Datos y plata reales",
    );
    expect(response.headers.get("x-frame-options")).toBe("DENY");
  });

  const sandboxLogin = (): URL => {
    const url = new URL(`${testbed().app.url}/authorize`);
    url.search = params.toString();
    url.searchParams.set("resource", `${testbed().app.url}/sandbox`);
    return url;
  };

  it("[POST] 200 - shows Cresium's reason when it rejects the credentials", async () => {
    testbed().sandbox.reply({
      status: 401,
      body: '{"message":"Invalid signature"}',
    });
    const response = await submitLogin(
      testbed().app.url,
      sandboxLogin(),
      VALID_LOGIN,
    );
    const html = await response.text();
    expect(response.status).toBe(200);
    expect(html).toContain("no corresponde a esa");
    expect(html).not.toContain(SECRET);
    expect(testbed().app.logLines.join("\n")).not.toContain(SECRET);
  });

  it("[POST] 200 - does not blame the credentials when Cresium is down", async () => {
    testbed().sandbox.reply({ status: 503, body: '{"message":"unavailable"}' });
    const response = await submitLogin(
      testbed().app.url,
      sandboxLogin(),
      VALID_LOGIN,
    );
    const html = await response.text();
    expect(html).toContain("No pudimos validar las credenciales");
    expect(html).not.toContain("no corresponde");
  });

  it("[POST] 403 - refuses a form posted from another site", async () => {
    const response = await fetch(`${testbed().app.url}/authorize`, {
      method: "POST",
      redirect: "manual",
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        origin: "https://evil.example",
      },
      body: params,
    });
    expect(response.status).toBe(403);
  });
});
