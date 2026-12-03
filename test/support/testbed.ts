import { afterAll, beforeAll, beforeEach } from "bun:test";

import { startFakeCresium } from "./fake-cresium.ts";
import { startApp } from "./start-app.ts";
import type { FakeCresium, RunningApp, Testbed } from "./types.ts";

export function useTestbed(secret: string): () => Testbed {
  let sandbox: FakeCresium | undefined;
  let production: FakeCresium | undefined;
  let app: RunningApp | undefined;

  beforeAll(async () => {
    sandbox = startFakeCresium(secret);
    production = startFakeCresium(secret);
    app = await startApp({
      sandbox: sandbox.baseUrl,
      production: production.baseUrl,
      docs: "http://localhost:9",
    });
  });

  afterAll(async () => {
    app?.stop();
    await sandbox?.stop();
    await production?.stop();
  });

  beforeEach(() => {
    if (!sandbox || !app) return;
    sandbox.received.length = 0;
    sandbox.reply({ status: 200, body: '{"data":[]}' });
    app.logLines.length = 0;
  });

  return () => {
    if (!sandbox || !app) throw new Error("the testbed has not started");
    return { app, sandbox };
  };
}
