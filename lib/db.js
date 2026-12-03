import { neon } from "@neondatabase/serverless";

let sql = null;
export function getSql() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  if (!sql) sql = neon(process.env.DATABASE_URL);
  return sql;
}
export function send(res, status, body) {
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store");
  res.status(status).send(JSON.stringify(body));
}
