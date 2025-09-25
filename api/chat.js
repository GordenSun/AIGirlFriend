import { getKeys, getRoles } from "./_store.js";
import { ok, bad, notAllowed, handleCors, getJsonBody, isRetryable } from "./_utils.js";

const OPENROUTER_CHAT_URL = "https://openrouter.ai/api/v1/chat/completions";
const MODEL = "x-ai/grok-4-fast:free";

export default async function handler(req, res) {
  if (handleCors(req, res)) return;
  if (req.method !== "POST") return notAllowed(res);

  const body = await getJsonBody(req);
  const { roleId, history = [], siteUrl, siteName } = body || {};

  const roles = await getRoles();
  const role = roles.find(r => r.id === roleId);
  if (!role) return bad(res, "role_not_found", 404);

  const keys = await getKeys();
  if (!keys.length) return bad(res, "no_api_keys_configured", 500);

  // 组装 messages：系统提示词 + 全部历史（仅文本）
  const messages = [{ role: "system", content: role.systemPrompt || "" }];
  for (const m of history) {
    if (!m || !m.role || !m.content) continue;
    const r = m.role === "user" ? "user" : "assistant"; // 仅允许 user/assistant
    messages.push({ role: r, content: String(m.content) });
  }

  // 随机尝试多个 key（最多 5 次）
  const shuffled = [...keys].sort(() => Math.random() - 0.5);
  const maxTries = Math.min(5, shuffled.length);
  let lastError = null;

  for (let i = 0; i < maxTries; i++) {
    const key = shuffled[i];
    try {
      const resp = await fetch(OPENROUTER_CHAT_URL, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${key}`,
          "Content-Type": "application/json",
          ...(siteUrl ? { "HTTP-Referer": siteUrl } : {}),
          ...(siteName ? { "X-Title": siteName } : {}),
        },
        body: JSON.stringify({ model: MODEL, messages }),
      });

      if (!resp.ok) {
        if (isRetryable(resp.status)) {
          lastError = await resp.text();
          continue; // 换下一个 key
        } else {
          const t = await resp.text();
          return bad(res, `openrouter_error_${resp.status}:${t}`, resp.status);
        }
      }

      const data = await resp.json();
      const content = data?.choices?.[0]?.message?.content ?? "";
      return ok(res, { content });
    } catch (e) {
      lastError = String(e);
      continue;
    }
  }

  return bad(res, `all_keys_failed:${lastError || "unknown"}`, 502);
}
