import type { Environment } from "../partner/types.ts";
import {
  CONTACT_EMAIL,
  FORM_FIELDS,
  PKCE_METHOD,
  RESPONSE_TYPE,
} from "./constants.ts";
import { CRESIUM_LOGO_SVG } from "./logo.ts";
import { isLoopback } from "./redirect.ts";
import type { AuthorizePageRequest } from "./types.ts";

const HTML_ESCAPES: Readonly<Record<string, string>> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

const LOCAL_CLIENT_NAME = "tu aplicación local";

const ENVIRONMENT_CHIPS = {
  sandbox: { label: "Sandbox", note: "Pruebas, sin plata real" },
  production: { label: "Producción", note: "Datos y plata reales" },
} as const satisfies Record<
  Environment,
  { readonly label: string; readonly note: string }
>;

const STYLE = `
*{box-sizing:border-box}
body{margin:0;min-height:100vh;background:#F0F5FF;color:#101115;font:400 14px/20px 'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;-webkit-font-smoothing:antialiased}
.page{min-height:100vh;display:flex;flex-direction:column;align-items:center;gap:24px;padding:24px 16px 40px}
.logo{align-self:flex-start;padding:0 16px}
.logo svg{display:block;width:120px;height:auto}
.card{width:100%;max-width:432px;margin-top:8vh;background:#FFFFFF;border-radius:16px;box-shadow:0px 4px 8px -2px rgba(16,24,40,.1),0px 2px 4px -2px rgba(16,24,40,.06);padding:32px 24px;display:flex;flex-direction:column;gap:24px}
.head{display:flex;flex-direction:column;gap:8px;align-items:center;text-align:center}
h1{margin:0;font:500 24px/32px 'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#101115;text-wrap:balance}
.lead{margin:0;color:#5C5D62}
.chip{display:inline-flex;align-items:center;gap:6px;height:24px;padding:0 12px;border-radius:9999px;font-size:12px;font-weight:500}
.chip.sandbox{background:#F4F9FD;color:#006AB4}
.chip.production{background:#FFF7EA;color:#754B00}
.chip::before{content:"";width:6px;height:6px;border-radius:9999px;background:currentColor}
.alert{margin:0;padding:12px 16px;border-radius:12px;background:#FCF3F2;color:#892122}
form{display:flex;flex-direction:column;gap:16px}
.field{position:relative}
.field input{width:100%;height:56px;padding:24px 16px 8px;border:1px solid #BEBEBE;border-radius:12px;background:#FFFFFF;color:#101115;font:inherit;caret-color:#1F74B3;outline:none;transition:border-color .15s ease}
.field input:hover{border-color:#8A8A8A}
.field input:focus{border-color:#1B1B1B}
.field label{position:absolute;left:16px;top:18px;color:#616161;pointer-events:none;transition:transform .15s ease,font-size .15s ease,top .15s ease}
.field input:focus+label,.field input:not(:placeholder-shown)+label{top:8px;font-size:12px;line-height:16px;font-weight:500}
button{height:48px;border:0;border-radius:10px;background:#3E55C8;color:#FFFFFF;font:500 16px/24px inherit;font-family:inherit;cursor:pointer;transition:background-color .15s ease}
button:hover{background:color-mix(in srgb,#3E55C8 90%,#FFFFFF)}
button:active{background:#2D3FB0}
button:focus-visible,.field input:focus-visible{outline:2px solid #3E55C8;outline-offset:2px}
.help{margin:0;color:#5C5D62;font-size:12px;line-height:16px;text-align:center}
.foot{color:#5C5D62;font-size:12px;line-height:16px;text-align:center}
.foot a{color:#1F74B3;text-decoration:none}
@media (prefers-reduced-motion:reduce){*{transition:none!important}}
`;

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => HTML_ESCAPES[char] ?? char);
}

function layout(title: string, card: string): string {
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(title)}</title><style>${STYLE}</style></head><body><div class="page"><div class="logo">${CRESIUM_LOGO_SVG}</div><main class="card">${card}</main><p class="foot">Ante cualquier consulta escribinos a <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a></p></div></body></html>`;
}

function hidden(name: string, value: string | null): string {
  return value == null
    ? ""
    : `<input type="hidden" name="${name}" value="${escapeHtml(value)}">`;
}

function field(
  name: string,
  label: string,
  {
    type = "text",
    value = "",
    autocomplete = "off",
    inputmode = "text",
  }: {
    type?: string;
    value?: string;
    autocomplete?: string;
    inputmode?: string;
  } = {},
): string {
  return `<div class="field"><input id="${name}" name="${name}" type="${type}" placeholder=" " required autocomplete="${autocomplete}" inputmode="${inputmode}" spellcheck="false" value="${escapeHtml(value)}"><label for="${name}">${label}</label></div>`;
}

export function renderAuthorizePage({
  request,
  problem,
  apiKey = "",
  companyId = "",
}: AuthorizePageRequest): string {
  const client = isLoopback(request.redirectUri)
    ? LOCAL_CLIENT_NAME
    : escapeHtml(new URL(request.redirectUri).host);
  const chip = ENVIRONMENT_CHIPS[request.environment];
  const alert = problem
    ? `<p class="alert" role="alert">${escapeHtml(problem)}</p>`
    : "";
  return layout(
    "Conectar con Cresium",
    `<div class="head">
<span class="chip ${request.environment}">${chip.label} · ${chip.note}</span>
<h1>Conectá ${client} con Cresium</h1>
<p class="lead">${client.charAt(0).toUpperCase()}${client.slice(1)} va a poder consultar y operar tu cuenta con estas credenciales de API. No ve tu secret: recibe un token cifrado.</p>
</div>
${alert}
<form method="post" autocomplete="off">
${hidden("response_type", RESPONSE_TYPE)}${hidden("client_id", request.clientId)}${hidden("redirect_uri", request.redirectUri)}${hidden("code_challenge", request.codeChallenge)}${hidden("code_challenge_method", PKCE_METHOD)}${hidden("state", request.state)}${hidden("resource", request.resource)}
${field(FORM_FIELDS.apiKey, "API key", { value: apiKey })}
${field(FORM_FIELDS.secret, "Secret", { type: "password", autocomplete: "new-password" })}
${field(FORM_FIELDS.companyId, "Company ID", { value: companyId, inputmode: "numeric" })}
<button type="submit">Autorizar</button>
</form>
<p class="help">Las encontrás en el Dashboard de Cresium, en Configuración → Desarrolladores.</p>`,
  );
}

export function renderRejectedPage(message: string): string {
  return layout(
    "No se pudo conectar",
    `<div class="head"><h1>No se pudo conectar</h1><p class="lead">${escapeHtml(message)}</p></div>`,
  );
}
