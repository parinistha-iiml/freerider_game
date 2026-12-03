// Organiser endpoint, protected by the ADMIN_PASSWORD environment variable
// (sent in the x-admin-password header).
//   GET   /api/admin  -> { plays: [...] }  every play, newest first, with `excluded`
//   PATCH /api/admin  -> body { id, excluded }  include or exclude one play from the analysis
import { timingSafeEqual } from "node:crypto";
import { getSql, send } from "../lib/db.js";

function authorised(req) {
  const want = process.env.ADMIN_PASSWORD || "";
  const got = String(req.headers["x-admin-password"] || "");
  if (!want || got.length !== want.length) return false;
  return timingSafeEqual(Buffer.from(got), Buffer.from(want));
}

export default async function handler(req, res) {
  if (!authorised(req)) return send(res, 401, { error: "wrong password" });
  try {
    const sql = getSql();
    if (req.method === "GET") {
      const rows = await sql`SELECT data, excluded FROM plays ORDER BY created_at DESC LIMIT 5000`;
      return send(res, 200, { plays: rows.map(r => ({ ...r.data, excluded: r.excluded })) });
    }
    if (req.method === "PATCH") {
      const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body;
      if (!body || typeof body.id !== "string" || typeof body.excluded !== "boolean") return send(res, 400, { error: "need id and excluded" });
      const rows = await sql`UPDATE plays SET excluded = ${body.excluded} WHERE id = ${body.id} RETURNING id`;
      return send(res, rows.length ? 200 : 404, { ok: rows.length > 0 });
    }
    res.setHeader("Allow", "GET, PATCH");
    return send(res, 405, { error: "method not allowed" });
  } catch (e) {
    console.error(e);
    return send(res, 500, { error: "server error" });
  }
}
