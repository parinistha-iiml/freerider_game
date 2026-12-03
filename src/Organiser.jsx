import { useEffect, useMemo, useState } from "react";
import * as G from "../lib/engine.js";
import { n0, toast } from "./util.js";
import { adminList, adminSetExcluded } from "./api.js";

const avg = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : null;
const fmt = (x, d = 1) => x === null || x === undefined || Number.isNaN(x) ? "–" : (Math.round(x * 10 ** d) / 10 ** d).toFixed(d);
const PW_KEY = "gp-admin";

export default function Organiser() {
  const [pw, setPw] = useState(() => { try { return sessionStorage.getItem(PW_KEY) || ""; } catch (e) { return ""; } });
  const [plays, setPlays] = useState(null);
  const [err, setErr] = useState("");
  const [optEx, setOptEx] = useState(false);
  const [optFirst, setOptFirst] = useState(false);

  async function load(p = pw) {
    setErr("");
    try { const rows = await adminList(p); setPlays(rows); try { sessionStorage.setItem(PW_KEY, p); } catch (e) {} }
    catch (e) { setPlays(null); setErr(e.message === "wrong password" ? "That password didn't work." : "Couldn't load results. Check the deployment's database settings."); }
  }
  useEffect(() => { if (pw) load(pw); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const rows = useMemo(() => {
    let r = (plays || []).filter(x => x && x.v === 2 && Array.isArray(x.weeks));
    if (!optEx) r = r.filter(x => !x.excluded);
    if (optFirst) r = r.filter(x => x.playNo === 1);
    return r;
  }, [plays, optEx, optFirst]);

  if (!plays) return <>
    <a className="small" href="#">← Back to the game</a>
    <section className="hero stack"><p className="eyebrow">Organiser</p><h2>Class results</h2><p>Enter the organiser password to see every play.</p></section>
    <form className="card stack" onSubmit={e => { e.preventDefault(); load(pw); }}>
      <label htmlFor="pw"><b>Password</b></label>
      <input type="password" id="pw" autoComplete="current-password" value={pw} onChange={e => setPw(e.target.value)} />
      <button className="primary full" type="submit">Open results</button>
      {err && <p className="small" style={{ color: "var(--bad)" }}>{err}</p>}
    </form>
  </>;

  const all = plays.filter(x => x.v === 2);
  const people = new Set(rows.map(r => (r.nick || "").toLowerCase())).size;
  const toggle = async r => {
    try { await adminSetExcluded(pw, r.id, !r.excluded); setPlays(ps => ps.map(p => p.id === r.id ? { ...p, excluded: !r.excluded } : p)); toast(r.excluded ? "Play included again." : "Play excluded from the analysis."); }
    catch (e) { toast("Couldn't change that play. Try again."); }
  };
  return <>
    <a className="small" href="#">← Back to the game</a>
    <section className="hero stack"><p className="eyebrow">Organiser</p><h2>Class results</h2>
      <p>{all.length} saved plays · {all.filter(r => r.excluded).length} excluded · showing <b>{rows.length}</b> plays by <b>{people}</b> people.</p></section>
    <div className="card stack">
      <label className="chk"><input type="checkbox" checked={optEx} onChange={e => setOptEx(e.target.checked)} /> Include excluded plays</label>
      <label className="chk"><input type="checkbox" checked={optFirst} onChange={e => setOptFirst(e.target.checked)} /> First play per device only (cleanest comparison of the two rules)</label>
      <div className="row"><button className="primary" onClick={() => download("group-project-plays.csv", toCsv(rows))}>Download plays CSV</button><button onClick={() => download("group-project-weeks.csv", roundsCsv(rows))}>Download week-by-week CSV</button><button className="ghost" onClick={() => load(pw)}>Refresh</button></div>
    </div>
    <div className="card stack"><h3>Contribution by week vs theory</h3>{rows.length ? <LineChart rows={rows} /> : <p className="small muted">No plays yet. Share the link and results will appear here.</p>}
      <p className="note">Benchmark: Fehr &amp; Gächter (2000, AER) ran the same structure (groups of 4, return 0.4 per unit given). Without punishment, contributions started around 40–50% of the endowment and fell to roughly 10% by the final period. With costly punishment they rose instead, toward roughly 85–90% in fixed groups. Check exact figures against the paper before quoting.</p></div>
    <div className="card stack"><h3>Results by teammate type</h3><BotTable rows={rows} /></div>
    <div className="card stack"><h3>Does reporting raise effort?</h3><PunishTable rows={rows} /></div>
    <div className="card stack"><h3>Equilibrium checks</h3><ExtraStats rows={rows} /></div>
    <div className="card stack"><h3>All plays</h3><div className="tablewrap"><table><thead><tr><th>Player</th><th>Rules</th><th>Team</th><th className="num">Hours W1–W5</th><th className="num">Score</th><th></th></tr></thead><tbody>
      {rows.slice(0, 500).map(r => <tr key={r.id}><td>{r.nick}{r.playNo > 1 && <span className="small muted"> #{r.playNo}</span>}</td><td>{r.mode === "report" ? "Reporting" : "Standard"}</td>
        <td className="small">{r.types.split("|").map(t => G.TYPES[t]?.split(" ")[0] || t).join(", ")}</td><td className="num">{r.weeks.map(w => w.you).join(" · ")}</td><td className="num">{n0(r.score)}</td>
        <td><button className="ghost small" style={{ minHeight: 32, padding: "2px 10px" }} onClick={() => toggle(r)}>{r.excluded ? "Include" : "Exclude"}</button></td></tr>)}
    </tbody></table></div></div>
  </>;
}

function LineChart({ rows }) {
  const [tip, setTip] = useState(null);
  const series = [{ key: "standard", label: "No reporting", color: "var(--proj)" }, { key: "report", label: "Reporting allowed", color: "var(--joy)" }].map(s => {
    const rs = rows.filter(r => r.mode === s.key);
    return { ...s, n: rs.length, pts: [0, 1, 2, 3, 4].map(w => avg(rs.map(r => r.weeks[w]?.you).filter(x => typeof x === "number"))) };
  });
  const W = 600, H = 300, L = 40, R = 12, T = 22, B = 34, pw = W - L - R, ph = H - T - B;
  const x = w => L + pw * w / 4, y = v => T + ph * (1 - v / 10);
  return <>
    <div className="keyrow">{series.map(se => <span key={se.key}><i style={{ background: se.color }} />{se.label} (n={se.n})</span>)}<span><i style={{ background: "var(--good)" }} />Optimum</span><span><i style={{ background: "var(--bad)" }} />Nash</span></div>
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Average hours put in by week">
      {[0, 2, 4, 6, 8, 10].map(v => <g key={v}><line className="gl" x1={L} x2={L + pw} y1={y(v)} y2={y(v)} /><text x={L - 8} y={y(v) + 4} textAnchor="end">{v}</text></g>)}
      {[0, 1, 2, 3, 4].map(w => <text key={w} x={x(w)} y={H - 12} textAnchor="middle">Week {w + 1}</text>)}
      <line x1={L} x2={L + pw} y1={y(10)} y2={y(10)} stroke="var(--good)" strokeWidth="2" strokeDasharray="6 5" /><text x={L + 6} y={y(10) - 6}>Group optimum (10)</text>
      <line x1={L} x2={L + pw} y1={y(0)} y2={y(0)} stroke="var(--bad)" strokeWidth="2" strokeDasharray="6 5" /><text x={L + 6} y={y(0) - 6}>Nash equilibrium (0)</text>
      {series.map(se => {
        const p = se.pts.map((v, w) => v === null ? null : [x(w), y(v)]).filter(Boolean);
        return <g key={se.key}>{p.length > 1 && <polyline fill="none" stroke={se.color} strokeWidth="2.5" strokeLinejoin="round" points={p.map(q => q.join(",")).join(" ")} />}
          {se.pts.map((v, w) => v === null ? null : <circle key={w} cx={x(w)} cy={y(v)} r="6" fill={se.color} stroke="var(--card)" strokeWidth="2"
            onPointerEnter={e => setTip({ x: e.clientX, y: e.clientY, t: `${se.label}, week ${w + 1}: ${fmt(v)} h (n=${se.n})` })} onPointerLeave={() => setTip(null)} />)}</g>;
      })}
    </svg>
    {tip && <div className="tip" style={{ left: tip.x + 12, top: tip.y - 34 }}>{tip.t}</div>}
    <div className="tablewrap"><table><thead><tr><th>Avg hours</th>{[1, 2, 3, 4, 5].map(w => <th key={w} className="num">W{w}</th>)}<th className="num">% of 10, W1 → W5</th></tr></thead><tbody>
      {series.map(se => <tr key={se.key}><td>{se.label}</td>{se.pts.map((v, i) => <td key={i} className="num">{fmt(v)}</td>)}<td className="num">{se.pts[0] === null ? "–" : `${fmt(se.pts[0] * 10, 0)}% → ${fmt(se.pts[4] * 10, 0)}%`}</td></tr>)}
    </tbody></table></div>
  </>;
}

function BotTable({ rows }) {
  return <>
    <div className="tablewrap"><table><thead><tr><th>Teammate type</th><th className="num">Plays</th><th className="num">Player avg h/wk</th><th className="num">Bot score</th><th className="num">Player score</th><th className="num">Player − bot</th><th className="num">Player beat bot</th></tr></thead><tbody>
      {Object.keys(G.TYPES).map(t => {
        const rs = rows.filter(r => (r.types || "").split("|").includes(t)), gaps = [], bs = [];
        rs.forEach(r => { const i = r.types.split("|").indexOf(t); const b = +String(r.botScores).split("|")[i]; bs.push(b); gaps.push(r.score - b); });
        return <tr key={t}><td>{G.TYPES[t]}</td><td className="num">{rs.length}</td><td className="num">{fmt(avg(rs.map(r => r.youTotal / 5)))}</td><td className="num">{fmt(avg(bs), 0)}</td><td className="num">{fmt(avg(rs.map(r => r.score)), 0)}</td><td className="num">{fmt(avg(gaps), 0)}</td><td className="num">{rs.length ? Math.round(100 * gaps.filter(g => g > 0).length / rs.length) + "%" : "–"}</td></tr>;
      })}
    </tbody></table></div>
    <p className="small muted">Scores are in happiness points. A positive "Player − bot" means players out-earned that teammate type, i.e. exploited it. Always work should be exploited most; Grim and Tit-for-Tat punish slacking by withdrawing effort.</p>
  </>;
}

function PunishTable({ rows }) {
  const g = m => rows.filter(r => r.mode === m);
  const Line = ({ label, rs }) => <tr><td>{label}</td><td className="num">{rs.length}</td><td className="num">{fmt(avg(rs.map(r => r.youTotal / 5)))}</td><td className="num">{fmt(avg(rs.map(r => r.weeks[4]?.you)))}</td><td className="num">{fmt(avg(rs.map(r => r.teamTotal / 20)))}</td><td className="num">{fmt(avg(rs.map(r => r.reportsMade)), 2)}</td><td className="num">{fmt(avg(rs.map(r => r.reportsReceived)), 2)}</td><td className="num">{fmt(avg(rs.map(r => r.score)), 0)}</td></tr>;
  const a = avg(g("standard").map(r => r.youTotal / 5)), b = avg(g("report").map(r => r.youTotal / 5));
  const reps = g("report").flatMap(r => r.weeks.flatMap((w, wi) => (w.reports || []).filter(x => x.startsWith("0>")).map(x => ({ wi, hrs: w.bots[+x.split(">")[1] - 1] }))));
  return <>
    <div className="tablewrap"><table><thead><tr><th>Rules</th><th className="num">Plays</th><th className="num">Avg h/wk</th><th className="num">Week 5 h</th><th className="num">Group avg/person</th><th className="num">Reports made</th><th className="num">Reported</th><th className="num">Score</th></tr></thead><tbody>
      <Line label="No reporting" rs={g("standard")} /><Line label="Reporting allowed" rs={g("report")} /></tbody></table></div>
    <p className="small">{a !== null && b !== null ? <>Reporting changes average player effort by <b>{b - a >= 0 ? "+" : ""}{fmt(b - a, 2)} hours a week</b> ({fmt(a)} → {fmt(b)}).</> : "Needs plays under both rules to compare."}
      {reps.length > 0 && ` Players filed ${reps.length} reports; ${Math.round(100 * reps.filter(x => x.hrs <= 3).length / reps.length)}% targeted a teammate who barely showed up that week, and ${reps.filter(x => x.wi === 4).length} came in week 5, when reporting can no longer change anyone's behaviour (costly punishment for its own sake).`}</p>
  </>;
}

function ExtraStats({ rows }) {
  const paidSlack = rows.filter(r => r.cfAll0 > r.cfAll10).length, beat = rows.filter(r => r.score >= Math.max(r.cfAll0, r.cfAll10)).length;
  const zero = rows.filter(r => r.youTotal === 0).length, full = rows.filter(r => r.youTotal === 50).length;
  const endgame = rows.filter(r => r.weeks[4] && r.weeks[3] && r.weeks[4].you < r.weeks[3].you).length;
  const mot = {}; rows.forEach(r => { if (r.motive) mot[r.motive] = (mot[r.motive] || 0) + 1; });
  const pr = rows.filter(r => Number.isFinite(r.predicted));
  const Row = ({ k, v }) => <div className="score-row"><span>{k}</span><b>{v}</b></div>;
  return <>
    <Row k="Played the Nash equilibrium (0 hours all 5 weeks)" v={zero} />
    <Row k="Played the group optimum (10 hours all 5 weeks)" v={full} />
    <Row k="Cut hours in the last week (end-game effect)" v={rows.length ? Math.round(100 * endgame / rows.length) + "%" : "–"} />
    <Row k={'Groups where "always 0" beat "always 10" for the player'} v={`${paidSlack} of ${rows.length}`} />
    <Row k="Players who matched or beat both fixed plans" v={`${beat} of ${rows.length}`} />
    <Row k="Average predicted happiness vs actual" v={pr.length ? `${Math.round(pr.reduce((a, r) => a + r.predicted, 0) / pr.length)} vs ${Math.round(pr.reduce((a, r) => a + r.score, 0) / pr.length)}` : "–"} />
    <Row k="Players who over-predicted their happiness" v={pr.length ? `${pr.filter(r => r.predicted > r.score).length} of ${pr.length}` : "–"} />
    <h3 style={{ marginTop: 8 }}>What players said drove them</h3>
    {Object.keys(mot).length ? Object.entries(mot).sort((a, b) => b[1] - a[1]).map(([k, v]) => <Row key={k} k={k} v={v} />) : <p className="small muted">No answers yet.</p>}
  </>;
}

const CSV_COLS = ["ts", "nick", "playNo", "mode", "excluded", "team", "types", "you_w1", "you_w2", "you_w3", "you_w4", "you_w5", "team_w1", "team_w2", "team_w3", "team_w4", "team_w5",
  "youTotal", "teamTotal", "projectGrade", "projectMarks", "gradeHappiness", "keptHappiness", "reportsMade", "reportsReceived", "score", "botScores", "cfAll0", "cfAll10", "predicted", "motive", "guess", "durationSec", "id"];
const cell = v => { if (v === null || v === undefined) return ""; if (typeof v === "object") v = JSON.stringify(v); v = String(v); return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; };
const toCsv = rows => [CSV_COLS.join(","), ...rows.map(r => CSV_COLS.map(c => cell(r[c])).join(","))].join("\n");
function roundsCsv(rows) {
  const cols = ["id", "nick", "playNo", "mode", "excluded", "week", "member", "type", "hours", "groupTotal", "reportedBy", "reportedWho"];
  const out = [cols.join(",")];
  rows.forEach(r => {
    const types = ["player", ...r.types.split("|")], names = ["player", ...r.team.split("|").map(x => x.split(":")[0])];
    r.weeks.forEach((w, wi) => {
      const hrs = [w.you, ...w.bots], tot = hrs.reduce((a, b) => a + b, 0), reps = (w.reports || []).map(x => x.split(">").map(Number));
      hrs.forEach((h, m) => out.push([r.id, r.nick, r.playNo, r.mode, !!r.excluded, wi + 1, m === 0 ? r.nick : names[m], types[m], h, tot,
        reps.filter(p => p[1] === m).map(p => p[0] === 0 ? "player" : names[p[0]]).join("|"), reps.filter(p => p[0] === m).map(p => p[1] === 0 ? "player" : names[p[1]]).join("|")].map(cell).join(",")));
    });
  });
  return out.join("\n");
}
function download(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
  const a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
