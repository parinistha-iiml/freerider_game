// Game engine shared by the React client (src/) and the API (api/).
// Pure functions only: no DOM, no database.
//
// Hidden payoff, in whole happiness points:
//  - project grade (out of 100) = 0.5 x team hours over 5 weeks (max 200 h -> 100%)
//  - project = 30% of the course, so each team hour = 0.15 course marks for EVERY member
//  - each course mark = 40 happiness, so each team hour = 6 happiness to every member (hidden)
//  - each hour kept = 15 happiness (told to players)
// Return on an hour given = 6 / 15 = 0.4: the 1.6x multiplier split 4 ways (same MPCR as Fehr & Gachter 2000).

export const WEEKS = 5, HOURS = 10, TEAM = 4;
export const GRADE_PER_HOUR = 0.5, WEIGHT = 0.30, MARK = 40, KEPT = 15, REPORT_COST = 40, REPORT_HIT = 120;
export const MARKS_PER_HOUR = GRADE_PER_HOUR * WEIGHT;      // 0.15
export const PER_HOUR = Math.round(MARKS_PER_HOUR * MARK);  // 6

export const TYPES = { tft: "Tit-for-Tat", grim: "Grim trigger", slacker: "Always slack", worker: "Always work" };
export const TYPE_DESC = {
  tft: "Started at 7 hours, then copied how you did the week before.",
  grim: "Put in 8 hours a week until you barely showed up once, then dropped to 1 hour for good.",
  slacker: "Put in 1 hour a week (5 hours in a week right after being reported).",
  worker: "Put in 9 hours every week and, when reporting was allowed, reported anyone who barely showed up."
};
export const NAMES = ["Aarav", "Meera", "Kabir", "Ishita", "Rohan", "Zoya", "Dev", "Tanvi", "Nikhil", "Sana"];
export const MOTIVES = ["Fairness to my teammates", "Getting a good project grade", "Maximising my own happiness", "Matching what my teammates did", "Punishing or avoiding slackers", "Just experimenting"];
export const band = h => h <= 3 ? 0 : h <= 6 ? 1 : 2;
export const BAND_LABEL = ["Barely showed up", "Did some", "Pulled their weight"];
const MID = [2, 5, 9];

// weeks: [{you, bots:[h,h,h], reports:[{from,to}]}]; member 0 = player, 1..3 = bots
export function botHours(type, w, weeks, selfIdx) {
  const you = weeks.map(x => x.you);
  if (type === "worker") return 9;
  if (type === "slacker") { const prev = weeks[w - 1]; return prev && prev.reports.some(r => r.to === selfIdx) ? 5 : 1; }
  if (type === "tft") return w === 0 ? 7 : MID[band(you[w - 1])];
  if (type === "grim") return you.slice(0, w).some(h => band(h) === 0) ? 1 : 8;
  return 5;
}
export function botReports(types, wk) {
  const hours = [wk.you, ...wk.bots], out = [];
  types.forEach((t, i) => {
    const me = i + 1;
    if (t === "worker") hours.forEach((h, j) => { if (j !== me && band(h) === 0) out.push({ from: me, to: j }); });
    if (t === "tft" && band(hours[0]) === 0) out.push({ from: me, to: 0 });
  });
  return out;
}
// One week: bots decide from history, player's report (1..3 or null) is added in report mode.
export function playWeek(types, mode, weeks, you, youReported) {
  const w = weeks.length;
  const wk = { you, bots: types.map((t, i) => botHours(t, w, weeks, i + 1)), reports: [] };
  if (mode === "report") wk.reports = [...(youReported ? [{ from: 0, to: youReported }] : []), ...botReports(types, wk)];
  return wk;
}
export function scores(weeks) {
  const tot = weeks.reduce((s, w) => s + w.you + w.bots.reduce((a, b) => a + b, 0), 0);
  const proj = PER_HOUR * tot;
  return [0, 1, 2, 3].map(m => {
    const own = weeks.reduce((s, w) => s + (m === 0 ? w.you : w.bots[m - 1]), 0);
    const made = weeks.reduce((s, w) => s + w.reports.filter(r => r.from === m).length, 0);
    const got = weeks.reduce((s, w) => s + w.reports.filter(r => r.to === m).length, 0);
    const kept = KEPT * (WEEKS * HOURS - own);
    return { own, kept, proj, marks: MARKS_PER_HOUR * tot, made, got, score: proj + kept - REPORT_COST * made - REPORT_HIT * got };
  });
}
// Replays a whole game from the player's choices alone (used by the API to recompute every number).
export function replay(types, mode, youHours, youReports) {
  const weeks = [];
  for (let w = 0; w < WEEKS; w++) weeks.push(playWeek(types, mode, weeks, youHours[w], mode === "report" ? (youReports[w] || null) : null));
  return weeks;
}
export function simulate(types, mode, h) {
  return scores(replay(types, mode, Array(WEEKS).fill(h), []))[0].score;
}
const r1 = x => Math.round(x * 10) / 10;
// Builds the stored record (v2) from a finished game.
export function buildRecord({ id, nick, playNo, durationSec, mode, types, names, weeks, predicted, motive, guess }) {
  const sc = scores(weeks), me = sc[0];
  const totals = weeks.map(w => w.you + w.bots.reduce((a, b) => a + b, 0));
  const teamTotal = totals.reduce((a, b) => a + b, 0);
  const rec = { v: 2, id, nick, ts: new Date().toISOString(), durationSec, mode, test: false, playNo,
    team: types.map((t, i) => `${names[i]}:${t}`).join("|"), types: types.join("|"),
    youTotal: me.own, teamTotal, projectGrade: r1(teamTotal * GRADE_PER_HOUR), projectMarks: r1(me.marks), gradeHappiness: me.proj, keptHappiness: me.kept,
    reportsMade: me.made, reportsReceived: me.got, score: me.score, botScores: sc.slice(1).map(s => s.score).join("|"),
    cfAll0: simulate(types, mode, 0), cfAll10: simulate(types, mode, 10),
    predicted: Number.isFinite(predicted) ? predicted : null, motive: motive || "", guess: guess || "",
    weeks: weeks.map(w => ({ you: w.you, bots: w.bots, reports: w.reports.map(r => `${r.from}>${r.to}`) })) };
  weeks.forEach((w, i) => { rec["you_w" + (i + 1)] = w.you; rec["team_w" + (i + 1)] = totals[i]; });
  return rec;
}
// Server-side check: rebuild the record from the player's own choices so no number can be faked.
export function validateAndRebuild(body) {
  const b = body || {};
  const str = (v, max) => typeof v === "string" ? v.trim().slice(0, max) : "";
  const id = str(b.id, 40), nick = str(b.nick, 40);
  if (!/^[a-z0-9]{6,40}$/.test(id)) throw new Error("bad id");
  if (!nick) throw new Error("missing name");
  if (b.mode !== "standard" && b.mode !== "report") throw new Error("bad mode");
  const types = String(b.types || "").split("|");
  if (types.length !== 3 || new Set(types).size !== 3 || !types.every(t => t in TYPES)) throw new Error("bad team");
  const names = String(b.team || "").split("|").map(x => x.split(":")[0]);
  if (names.length !== 3 || !names.every(n => NAMES.includes(n))) throw new Error("bad names");
  if (!Array.isArray(b.weeks) || b.weeks.length !== WEEKS) throw new Error("bad weeks");
  const youHours = b.weeks.map(w => w && w.you);
  if (!youHours.every(h => Number.isInteger(h) && h >= 0 && h <= HOURS)) throw new Error("bad hours");
  const youReports = b.weeks.map(w => {
    const mine = (w.reports || []).filter(x => typeof x === "string" && x.startsWith("0>"));
    const t = mine.length ? Number(mine[0].split(">")[1]) : null;
    return t >= 1 && t <= 3 ? t : null;
  });
  const weeks = replay(types, b.mode, youHours, youReports);
  const rec = buildRecord({ id, nick, playNo: Math.max(1, Math.min(999, parseInt(b.playNo) || 1)), durationSec: Math.max(0, Math.min(36000, parseInt(b.durationSec) || 0)),
    mode: b.mode, types, names, weeks, predicted: Number.isFinite(Number(b.predicted)) && b.predicted !== null && b.predicted !== "" ? Math.max(-99999, Math.min(99999, Math.round(Number(b.predicted)))) : null,
    motive: MOTIVES.includes(b.motive) ? b.motive : "", guess: str(b.guess, 160) });
  return rec;
}
