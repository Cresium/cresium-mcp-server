import { ENVIRONMENT_LABELS } from "../partner/constants.ts";
import { FORM_FIELDS, PKCE_METHOD, RESPONSE_TYPE } from "./constants.ts";
import type { AuthorizePageRequest } from "./types.ts";

const HTML_ESCAPES: Readonly<Record<string, string>> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => HTML_ESCAPES[char] ?? char);
}

const STYLE = `body{font:16px/1.5 system-ui,sans-serif;background:#f6f8f8;color:#14201f;margin:0;padding:32px 16px}
main{max-width:420px;margin:0 auto;background:#fff;border:1px solid #d5dedb;border-radius:12px;padding:24px;display:flex;flex-direction:column;gap:16px}
h1{font-size:1.3rem;margin:0}.env{font-weight:700;padding:8px 12px;border-radius:8px;background:#fbefd9;color:#7a4700}
.env.sandbox{background:#dcefe9;color:#0f6b5c}label{display:flex;flex-direction:column;gap:4px;font-weight:600}
input{font:inherit;padding:8px 10px;border:1px solid #b9c6c2;border-radius:6px}button{font:inherit;font-weight:600;padding:10px;border:0;border-radius:8px;background:#0f6b5c;color:#fff;cursor:pointer}
.problem{background:#f8e1dd;color:#a33a2c;padding:8px 12px;border-radius:8px}.muted{color:#56635f;font-size:.9rem}`;

function layout(title: string, body: string): string {
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(title)}</title><style>${STYLE}</style></head><body><main>${body}</main></body></html>`;
}

function hidden(name: string, value: string | null): string {
  return value == null
    ? ""
    : `<input type="hidden" name="${name}" value="${escapeHtml(value)}">`;
}

export function renderAuthorizePage({
  request,
  problem,
  apiKey = "",
  companyId = "",
}: AuthorizePageRequest): string {
  const destination = new URL(request.redirectUri).host;
  const environment = ENVIRONMENT_LABELS[request.environment];
  const problemBlock = problem
    ? `<p class="problem" role="alert">${escapeHtml(problem)}</p>`
    : "";
  return layout(
    "Conectar Cresium",
    `<h1>Conectar ${escapeHtml(destination)} con Cresium</h1>
<p class="env ${request.environment}">${escapeHtml(environment)}</p>
<p class="muted">Pegá las credenciales de la API que están en el Dashboard de Cresium. ${escapeHtml(destination)} no las ve: recibe un token cifrado.</p>
${problemBlock}
<form method="post">
${hidden("response_type", RESPONSE_TYPE)}${hidden("client_id", request.clientId)}${hidden("redirect_uri", request.redirectUri)}${hidden("code_challenge", request.codeChallenge)}${hidden("code_challenge_method", PKCE_METHOD)}${hidden("state", request.state)}${hidden("resource", request.resource)}
<label>API key<input name="${FORM_FIELDS.apiKey}" required autocomplete="off" value="${escapeHtml(apiKey)}"></label>
<label>Secret<input name="${FORM_FIELDS.secret}" type="password" required autocomplete="off"></label>
<label>Company ID<input name="${FORM_FIELDS.companyId}" required inputmode="numeric" value="${escapeHtml(companyId)}"></label>
<button type="submit">Autorizar</button>
</form>`,
  );
}

export function renderRejectedPage(message: string): string {
  return layout(
    "Pedido inválido",
    `<h1>No se pudo conectar</h1><p>${escapeHtml(message)}</p>`,
  );
}
