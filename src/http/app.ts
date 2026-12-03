import {
  hostHeaderValidation,
  originValidation,
} from "@modelcontextprotocol/express";
import { toNodeHandler } from "@modelcontextprotocol/node";
import type { ErrorRequestHandler, Express } from "express";
import express from "express";

import { getOAuthProtectedResourceMetadataUrl } from "@modelcontextprotocol/server";

import { createConnectionGuard } from "../api/connection.ts";
import { API_TOOLS } from "../api/tools.ts";
import { LOOPBACK_HOSTNAMES } from "../constants.ts";
import { createDocsTools } from "../docs/tools.ts";
import { createMcpEndpoint } from "../mcp/server.ts";
import { createAccessTokenReader } from "../oauth/access.ts";
import { createAuthorizeEndpoint } from "../oauth/authorize.ts";
import { OAUTH_PATHS } from "../oauth/constants.ts";
import { createMetadataEndpoint } from "../oauth/metadata.ts";
import { createRegisterEndpoint } from "../oauth/register.ts";
import { resourceUrl } from "../oauth/resource.ts";
import { createSealer } from "../oauth/seal.ts";
import { createTokenEndpoint } from "../oauth/token.ts";
import { ENVIRONMENTS } from "../partner/constants.ts";
import type { AppDeps } from "./types.ts";

export function createApp({ config, logger }: AppDeps): Express {
  const app = express();
  app.disable("x-powered-by");

  // Before host validation: Kubernetes probes send the pod IP as Host.
  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  const hostname = new URL(config.baseUrl).hostname;
  const allowedHosts = LOOPBACK_HOSTNAMES.includes(hostname)
    ? [...LOOPBACK_HOSTNAMES]
    : [hostname];
  app.use(hostHeaderValidation(allowedHosts));
  app.get(
    [
      "/.well-known/oauth-authorization-server",
      "/.well-known/oauth-protected-resource/*splat",
    ],
    toNodeHandler({ fetch: createMetadataEndpoint(config.baseUrl) }),
  );
  app.use(originValidation(allowedHosts));

  const sealer = createSealer(config.oauth.sealingKey);
  const oauth = { config, logger, sealer };
  const onerror = (error: Error): void => {
    logger.error({ err: error }, "oauth handler error");
  };
  app.post(
    OAUTH_PATHS.register,
    toNodeHandler({ fetch: createRegisterEndpoint(oauth) }, { onerror }),
  );
  app.post(
    OAUTH_PATHS.token,
    toNodeHandler({ fetch: createTokenEndpoint(oauth) }, { onerror }),
  );
  app.all(
    OAUTH_PATHS.authorize,
    toNodeHandler({ fetch: createAuthorizeEndpoint(oauth) }, { onerror }),
  );

  const ensureConnected = createConnectionGuard();
  const tools = [...API_TOOLS, ...createDocsTools(config.docsUrl)];
  for (const environment of ENVIRONMENTS) {
    const mcp = createMcpEndpoint({
      tools,
      environment,
      apiBaseUrl: config.apiUrls[environment],
      timeoutMs: config.toolTimeoutMs,
      ensureConnected,
      logger,
      readAccessToken: createAccessTokenReader(sealer, environment),
      resourceMetadataUrl: getOAuthProtectedResourceMetadataUrl(
        new URL(resourceUrl(config.baseUrl, environment)),
      ),
    });
    app.all(`/${environment}`, toNodeHandler({ fetch: mcp }));
  }

  // eslint-disable-next-line max-params -- Express recognizes error middleware by its four parameters.
  const onError: ErrorRequestHandler = (error, _req, res, _next) => {
    logger.error({ err: error }, "unhandled request error");
    if (!res.headersSent) res.status(500).json({ error: "internal_error" });
  };
  app.use(onError);

  return app;
}
