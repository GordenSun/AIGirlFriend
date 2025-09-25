import { getRoles, setRoles } from "./_store.js";
import {
  ok, bad, notAllowed, handleCors, requireAdmin, genId,
  sanitizeRole, getJsonBody
} from "./_utils.js";

export default async function handler(req, res) {
  if (handleCors(req, res)) return;

  const url = new URL(req.url, `http://${req.headers.host}`);
  const isAdmin = requireAdmin(req);

  if (req.method === "GET") {
    const roles = await getRoles();
    const includePrompts = url.searchParams.get("includePrompts") === "1" && isAdmin;
    if (includePrompts) return ok(res, { roles });
    return ok(res, { roles: roles.map(sanitizeRole) });
  }

  if (!isAdmin) return bad(res, "admin_token_required", 401);

  if (["POST", "PUT", "DELETE"].includes(req.method)) {
    const body = await getJsonBody(req);
    let roles = await getRoles();

    if (req.method === "POST") {
      const { name, avatarUrl = "", systemPrompt = "", description = "" } = body || {};
      if (!name || !systemPrompt) return bad(res, "name_and_systemPrompt_required");
      const id = genId();
      const role = { id, name, avatarUrl, systemPrompt, description };
      roles.push(role);
      await setRoles(roles);
      return ok(res, { role });
    }

    if (req.method === "PUT") {
      const { id, ...rest } = body || {};
      if (!id) return bad(res, "id_required");
      const idx = roles.findIndex(r => r.id === id);
      if (idx === -1) return bad(res, "role_not_found", 404);
      roles[idx] = { ...roles[idx], ...rest };
      await setRoles(roles);
      return ok(res, { role: roles[idx] });
    }

    if (req.method === "DELETE") {
      const { id } = body || {};
      if (!id) return bad(res, "id_required");
      const before = roles.length;
      roles = roles.filter(r => r.id !== id);
      if (roles.length === before) return bad(res, "role_not_found", 404);
      await setRoles(roles);
      return ok(res, { removed: id });
    }
  }

  return notAllowed(res);
}
