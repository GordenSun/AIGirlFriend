import crypto from "node:crypto";

// —— 基础响应 & CORS —— //
function baseHeaders(extra = {}) {
  return {
    "content-type": "application/json; charset=utf-8",
    "access-control-allow-origin": "*",
    "access-control-allow-headers": "*",
    "access-control-allow-methods": "GET,POST,PUT,DELETE,OPTIONS",
    ...extra,
  };
}

export function send(res, status, data, headers = {}) {
  res.writeHead(status, baseHeaders(headers));
  res.end(JSON.stringify(data));
}

export function ok(res, data) {
  send(res, 200, data);
}

export function bad(res, msg, code = 400) {
  send(res, code, { error: msg });
}

export function notAllowed(res) {
  bad(res, "method_not_allowed", 405);
}

export function handleCors(req, res) {
  if (req.method === "OPTIONS") {
    res.writeHead(204, baseHeaders());
    res.end();
    return true;
  }
  return false;
}

// —— 工具 —— //
export function requireAdmin(req) {
  const token = req.headers["x-admin-token"] || req.headers["X-Admin-Token"];
  if (!process.env.ADMIN_TOKEN) return false;
  return token === process.env.ADMIN_TOKEN;
}

export function genId() {
  return crypto.randomUUID();
}

export function sanitizeRole(role) {
  const { id, name, avatarUrl, description } = role || {};
  return { id, name, avatarUrl, description };
}

export function maskKey(k) {
  if (!k) return "";
  const last = k.slice(-6);
  return `${"*".repeat(Math.max(0, k.length - 6))}${last}`;
}

export function isRetryable(status) {
  return [401, 403, 429].includes(status) || status >= 500;
}

export function isValidHttpUrl(str) {
  try {
    const u = new URL(str);
    if (!/^https?:$/.test(u.protocol)) return false;
    const host = u.hostname;
    // 简单 SSRF 保护
    const localHosts = [
      "localhost",
      "127.0.0.1",
      "::1",
    ];
    if (localHosts.includes(host) || host.endsWith(".local")) return false;
    return true;
  } catch {
    return false;
  }
}

// —— 读取 JSON Body（Node Serverless Functions）—— //
export async function getJsonBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  const chunks = [];
  for await (const ch of req) chunks.push(ch);
  const raw = Buffer.concat(chunks).toString("utf8") || "{}";
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}
