// Thin client for the serverless API (api/ folder).
export async function getCounts() {
  const r = await fetch("/api/plays");
  if (!r.ok) throw new Error("counts " + r.status);
  return r.json();
}
export async function savePlay(rec) {
  const r = await fetch("/api/plays", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(rec) });
  if (!r.ok) throw new Error("save " + r.status);
  return r.json();
}
export async function adminList(password) {
  const r = await fetch("/api/admin", { headers: { "x-admin-password": password } });
  if (r.status === 401) throw new Error("wrong password");
  if (!r.ok) throw new Error("admin " + r.status);
  return (await r.json()).plays;
}
export async function adminSetExcluded(password, id, excluded) {
  const r = await fetch("/api/admin", { method: "PATCH", headers: { "Content-Type": "application/json", "x-admin-password": password }, body: JSON.stringify({ id, excluded }) });
  if (!r.ok) throw new Error("patch " + r.status);
}
