import { describe, expect, it } from "bun:test";

import { useTestbed } from "../../test/support/testbed.ts";

const testbed = useTestbed("register-secret");

describe("[POST] /register", () => {
  it("400 - refuses a redirect URI outside the allowlist", async () => {
    const response = await fetch(`${testbed().app.url}/register`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ redirect_uris: ["https://evil.example/cb"] }),
    });
    const body = (await response.json()) as { error: string };
    expect(response.status).toBe(400);
    expect(body.error).toBe("invalid_redirect_uri");
  });

  it("201 - accepts a terminal client's loopback callback on any port", async () => {
    const response = await fetch(`${testbed().app.url}/register`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        redirect_uris: ["http://localhost:53682/callback"],
      }),
    });
    expect(response.status).toBe(201);
  });

  it("400 - refuses a host that only starts with localhost", async () => {
    const response = await fetch(`${testbed().app.url}/register`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        redirect_uris: ["http://localhost.evil.example:53682/callback"],
      }),
    });
    expect(response.status).toBe(400);
  });
});
