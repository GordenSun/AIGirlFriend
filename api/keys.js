import { getKeys, setKeys } from "./_store.js";
import { ok, bad, notAllowed, handleCors, requireAdmin, maskKey, getJsonBody } from "./_utils.js";

export default async function handler(req, res) {
  if (handleCors(req, res)) return;

  if (!requireAdmin(req)) return bad(res, "admin_token_required", 401);

  if (req.method === "GET") {
    const keys = await getKeys();
    return ok(res, { count: keys.length, keys: keys.map(maskKey) });
  }

  if (req.method === "POST") {
    // 支持 { keys: ["k1","k2", ...] } 或 { keysText: "k1\nk2\n..." }
    const body = await getJsonBody(req);
    let incoming = body.keys || [];
    if (body.keysText && typeof body.keysText === "string") {
      incoming = incoming.concat(
        body.keysText.split(/\r?\n/).map(s => s.trim()).filter(Boolean)
      );
    }
    if (!incoming.length) return bad(res, "no_keys_to_add");

    const setAll = new Set(await getKeys());
    for (const k of incoming) setAll.add(k);
    const result = Array.from(setAll);
    await setKeys(result);
    return ok(res, { count: result.length, added: incoming.length });
  }

  if (req.method === "DELETE") {
    const body = await getJsonBody(req);
    const toRemove = new Set();

    if (Array.isArray(body.keys)) for (const k of body.keys) toRemove.add(k);

    if (Array.isArray(body.endsWith)) {
      const keys = await getKeys();
      for (const suffix of body.endsWith) {
        for (const k of keys) if (k.endsWith(suffix)) toRemove.add(k);
      }
    }

    if (!toRemove.size) return bad(res, "no_keys_to_remove");

    const current = await getKeys();
    const result = current.filter(k => !toRemove.has(k));
    await setKeys(result);
    return ok(res, { count: result.length, removed: toRemove.size });
  }

  return notAllowed(res);
}
