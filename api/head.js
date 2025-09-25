import { ok, bad, notAllowed, handleCors, isValidHttpUrl } from "./_utils.js";

export default async function handler(req, res) {
  if (handleCors(req, res)) return;
  if (req.method !== "GET") return notAllowed(res);

  const url = new URL(req.url, `http://${req.headers.host}`);
  const target = url.searchParams.get("url");
  if (!target || !isValidHttpUrl(target)) return bad(res, "invalid_url", 400);

  try {
    let resp = await fetch(target, { method: "HEAD", redirect: "follow" });
    if (!resp.ok || !resp.headers.get("content-type")) {
      // 有些站点不支持 HEAD：降级 GET（不消费 Body）
      resp = await fetch(target, { method: "GET", redirect: "follow" });
    }
    const ctype = resp.headers.get("content-type") || "";
    return ok(res, { contentType: ctype });
  } catch (e) {
    return bad(res, `head_error:${String(e)}`, 502);
  }
}
