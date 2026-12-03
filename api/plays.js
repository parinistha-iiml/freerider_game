// Public endpoint.
//   GET  /api/plays  -> { standard, report }  counted plays per rule (for balanced assignment)
//   POST /api/plays  -> saves one finished game. The server replays the game from the
//                       player's own choices, so scores and bot moves cannot be faked.
import { getSql, send } from "../lib/db.js";
import { validateAndRebuild } from "../lib/engine.js";

export default async function handler(req, res) {
  try {
    const sql = getSql();
    if (req.method === "GET") {
      const rows = await sql`SELECT mode, COUNT(*)::int AS n FROM plays WHERE NOT excluded GROUP BY mode`;
      const out = { standard: 0, report: 0 };
      rows.forEach(r => { out[r.mode] = r.n; });
      return send(res, 200, out);
    }
    if (req.method === "POST") {
      const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body;
      let rec;
      try { rec = validateAndRebuild(body); } catch (e) { return send(res, 400, { error: e.message }); }
      await sql`INSERT INTO plays (id, nick, mode, play_no, score, data)
                VALUES (${rec.id}, ${rec.nick}, ${rec.mode}, ${rec.playNo}, ${rec.score}, ${JSON.stringify(rec)}::jsonb)
                ON CONFLICT (id) DO NOTHING`;
      return send(res, 200, { ok: true, record: rec });
    }
    res.setHeader("Allow", "GET, POST");
    return send(res, 405, { error: "method not allowed" });
  } catch (e) {
    console.error(e);
    return send(res, 500, { error: "server error" });
  }
}
