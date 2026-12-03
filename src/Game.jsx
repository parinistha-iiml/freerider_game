import { useEffect, useState } from "react";
import * as G from "../lib/engine.js";
import { Icon, FUN } from "./icons.jsx";
import { n0, shuffle, ls, toast } from "./util.js";
import { getCounts, savePlay } from "./api.js";

const top = () => window.scrollTo(0, 0);
const sum = a => a.reduce((x, y) => x + y, 0);

// Balanced randomisation: a new game gets whichever rule has fewer counted plays (coin flip on a tie or if the API is unreachable).
async function assignMode() {
  try {
    const c = await getCounts();
    if (c.standard !== c.report) return c.standard < c.report ? "standard" : "report";
  } catch (e) { /* fall through to a coin flip */ }
  return Math.random() < 0.5 ? "standard" : "report";
}

export default function Game() {
  const [screen, setScreen] = useState("home");
  const [S, setS] = useState(null);
  const up = patch => setS(s => ({ ...s, ...patch }));
  const go = sc => { setScreen(sc); top(); };

  async function start(nick) {
    ls.set("gp-nick", nick);
    const playNo = (parseInt(ls.get("gp-plays")) || 0) + 1;
    const mode = await assignMode();
    setS({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), nick, playNo, mode,
      types: shuffle(Object.keys(G.TYPES)).slice(0, 3), names: shuffle(G.NAMES).slice(0, 3), weeks: [], pick: null, start: Date.now() });
    go("brief");
  }

  if (screen === "home" || !S) return <Home onStart={start} />;
  if (screen === "brief") return <Brief S={S} onGo={() => go("week")} />;
  if (screen === "week") return <Week S={S} setPick={pick => up({ pick })} onLock={() => {
    const wk = G.playWeek(S.types, S.mode, S.weeks, S.pick, null);
    up({ weeks: [...S.weeks, { ...wk, reports: [] }], repPick: null, repDone: S.mode !== "report" }); go("result");
  }} />;
  if (screen === "result") return <Result S={S} up={up} onNext={() => {
    if (S.weeks.length === G.WEEKS) go("motive"); else { up({ pick: null }); go("week"); }
  }} />;
  if (screen === "motive") return <Motive onDone={(predicted, motive, guess) => {
    const record = G.buildRecord({ id: S.id, nick: S.nick, playNo: S.playNo, durationSec: Math.round((Date.now() - S.start) / 1000), mode: S.mode, types: S.types, names: S.names, weeks: S.weeks, predicted, motive, guess });
    ls.set("gp-plays", String(S.playNo));
    up({ record, saved: "saving" }); go("end");
  }} />;
  return <End S={S} up={up} onAgain={() => start(S.nick)} onHome={() => { setS(null); go("home"); }} />;
}

function Home({ onStart }) {
  const [nick, setNick] = useState(ls.get("gp-nick") || "");
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (!nick.trim()) { toast("Enter your name or roll number to start."); return; }
    setBusy(true); await onStart(nick.trim().slice(0, 40));
  };
  return <>
    <section className="hero stack pop">
      <p className="eyebrow">A game about group projects</p>
      <h1>The Group Project</h1>
      <p>Four students, one shared grade, and nobody can see exactly how hard anyone else is working. <b>How much of your week will you give?</b></p>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <div className="avs"><div className="av c0 you">You</div><div className="av q">?</div><div className="av q">?</div><div className="av q">?</div></div>
        <div className="chips"><span className="chip"><Icon n="cap" /> 30% of your grade</span><span className="chip"><Icon n="clock" /> 5 weeks · 3 min</span></div>
      </div>
    </section>
    <form className="card stack" onSubmit={e => { e.preventDefault(); submit(); }}>
      <label htmlFor="nick"><b>Your name or roll number</b></label>
      <input type="text" id="nick" maxLength={40} autoComplete="off" placeholder="e.g. 23MBA041 or Priya S" value={nick} onChange={e => setNick(e.target.value)} />
      <button className="primary full" type="submit" disabled={busy}>{busy ? "Forming your group…" : "Meet your group"}</button>
      <p className="small muted">Your name, choices and score are saved for a class game theory project. Nothing else is collected.</p>
    </form>
  </>;
}

function Rules({ mode }) {
  return <>
    <div className="rules">
      <div className="rulec"><div className="ic ink"><Icon n="clock" /></div><div><b>10 free hours a week.</b> Split them between the group project and yourself.</div></div>
      <div className="rulec"><div className="ic joy"><Icon n="moon" /></div><div><b>Every hour you keep = <span className="num-joy">+{G.KEPT} happiness</span>.</b> It goes to sleep, sports or a party. Keep all 50 hours and that's {G.KEPT * 50} happiness.</div></div>
      <div className="rulec"><div className="ic proj"><Icon n="cap" /></div><div><b>The project is 30% of your course grade (30 marks).</b> Everyone gets the same project grade, and it depends on how much effort the whole group puts in. <b>Every course mark = <span className="num-proj">+{G.MARK} happiness</span>.</b></div></div>
      {mode === "report" && <div className="rulec"><div className="ic bad"><Icon n="flag" /></div><div><b>The professor accepts reports.</b> After each week you can report one teammate. It costs you <b>{G.REPORT_COST}</b> happiness (time and awkwardness), and they lose <b>{G.REPORT_HIT}</b>. Teammates can report you too.</div></div>}
    </div>
    <p className="small muted">After each week you'll see the group's total hours and a rough read on how much each person did.</p>
  </>;
}

const Av = ({ i, name }) => <div className={`av c${i} ${i ? "" : "you"}`}>{i ? name[0] : "You"}</div>;

function Brief({ S, onGo }) {
  return <>
    <section className="hero stack pop"><p className="eyebrow">Group assigned</p><h2>Meet your group, {S.nick}</h2>
      <p>Three classmates, each with their own way of working. You'll find out who they really are at the end.</p>
      <div className="row">{["You", ...S.names].map((n, i) => <div className="row" style={{ gap: 8 }} key={i}><Av i={i} name={n} />{i > 0 && <b>{n}</b>}</div>)}</div></section>
    <div className="card stack"><h3>How you score</h3><Rules mode={S.mode} /></div>
    <button className="primary full" onClick={onGo}>Start week 1</button>
  </>;
}

function Strip({ S, w }) {
  const kept = sum(S.weeks.map(x => 10 - x.you)) * G.KEPT;
  return <div className="strip"><div className="weeks" aria-label={`Week ${w + 1} of 5`}>{Array.from({ length: G.WEEKS }, (_, i) => <span key={i} className={i < w ? "done" : i === w ? "now" : ""}>{i + 1}</span>)}</div>
    <span className="bank"><Icon n="smile" /> {n0(kept)} happiness so far</span></div>;
}
const who = (S, i) => i === 0 ? "you" : S.names[i - 1];

function History({ S }) {
  if (!S.weeks.length) return null;
  return <div className="card stack"><h3>So far</h3><div className="tablewrap"><table><thead><tr><th>Week</th><th className="num">You</th><th className="num">Group</th>{S.names.map(n => <th key={n}>{n}</th>)}{S.mode === "report" && <th>Reports</th>}</tr></thead><tbody>
    {S.weeks.map((w, i) => <tr key={i}><td>{i + 1}</td><td className="num">{w.you} h</td><td className="num">{w.you + sum(w.bots)}/40</td>
      {w.bots.map((h, j) => <td key={j}><span className={`band b${G.band(h)}`}>{G.BAND_LABEL[G.band(h)]}</span></td>)}
      {S.mode === "report" && <td className="small">{w.reports.map(r => `${r.from === 0 ? "You" : who(S, r.from)} → ${who(S, r.to)}`).join(", ") || "None"}</td>}</tr>)}
  </tbody></table></div></div>;
}

function Week({ S, setPick, onLock }) {
  const h = S.pick, w = S.weeks.length;
  return <>
    <Strip S={S} w={w} />
    <div className="stack"><p className="eyebrow">Week {w + 1} of {G.WEEKS}</p><h2>How many hours go to the project?</h2>
      <p className="small muted">Tap a block. Blue hours go to the project; orange hours are yours.</p></div>
    <div className="card stack">
      <div className="blocks" role="group" aria-label="Hours for the project">{Array.from({ length: 10 }, (_, i) => {
        const on = h !== null && i < h;
        return <button key={i} className={`blk ${on ? "on" : ""}`} aria-label={`${i + 1} hours to the project`} aria-pressed={h === i + 1} onClick={() => setPick(i + 1)}><Icon n={on ? "laptop" : FUN[i % 3]} /><span>{i + 1}</span></button>;
      })}</div>
      <button className="ghost small" style={{ alignSelf: "flex-start", minHeight: 38, padding: "4px 14px" }} aria-pressed={h === 0} onClick={() => setPick(0)}>{h === 0 ? "✓ " : ""}Give 0 hours</button>
      <div className="tiles">
        <div className="tile proj"><p className="lbl"><Icon n="laptop" /> Project</p><p className="big">{h ?? "–"}<span style={{ fontSize: ".45em" }}> h</span></p><p className="sub">Grade effect: hidden</p></div>
        <div className="tile joy"><p className="lbl"><Icon n="smile" /> You keep</p><p className="big">{h === null ? "–" : 10 - h}<span style={{ fontSize: ".45em" }}> h</span></p><p className="sub">{h === null ? " " : `+${(10 - h) * G.KEPT} happiness`}</p></div>
      </div>
      <button className="primary full" disabled={h === null} onClick={onLock}>{h === null ? "Choose your hours" : `Lock in ${h} hour${h === 1 ? "" : "s"}`}</button>
    </div>
    <History S={S} />
    <details className="card"><summary>Rules</summary><div className="stack" style={{ marginTop: 12 }}><Rules mode={S.mode} /></div></details>
  </>;
}

function Result({ S, up, onNext }) {
  const w = S.weeks.length - 1, wk = S.weeks[w], total = wk.you + sum(wk.bots), last = w === G.WEEKS - 1;
  const members = [{ n: S.nick + " (you)", h: wk.you, you: true }, ...S.names.map((n, i) => ({ n, h: wk.bots[i] }))];
  const confirm = () => {
    const done = G.playWeek(S.types, S.mode, S.weeks.slice(0, w), wk.you, S.repPick || null);
    up({ weeks: [...S.weeks.slice(0, w), done], repDone: true });
  };
  return <>
    <Strip S={S} w={w} />
    <div className="stack"><p className="eyebrow">Week {w + 1} results</p><h2>Your group put in <span className="num-proj">{total}</span> of 40 hours</h2></div>
    <div className="card stack">
      <div className="cells" aria-hidden="true">{Array.from({ length: 40 }, (_, i) => <i key={i} className={i < total ? "on" : ""} />)}</div>
      <div>{members.map((m, i) => <div className="member" key={i}><Av i={i} name={m.n} /><div><b>{m.n}</b>{m.you && <div className="small muted">{m.h} h to the project · +{(10 - m.h) * G.KEPT} happiness</div>}</div><span className={`band b${G.band(m.h)}`}>{G.BAND_LABEL[G.band(m.h)]}</span></div>)}</div>
      <p className="small muted">"Barely showed up" is 0 to 3 hours, "Did some" 4 to 6, "Pulled their weight" 7 to 10. Your teammates see the same read on you.</p>
    </div>
    {S.mode === "report" && (S.repDone ? <ReportsDone S={S} wk={wk} /> :
      <div className="card stack"><h3><Icon n="flag" /> Report anyone to the professor?</h3><p className="small muted">Costs you {G.REPORT_COST} happiness; the person you report loses {G.REPORT_HIT}. Your teammates decide at the same time.</p>
        <div className="choice">{S.names.map((n, i) => <button key={n} aria-pressed={S.repPick === i + 1} onClick={() => up({ repPick: i + 1 })}>Report {n}</button>)}<button aria-pressed={S.repPick === 0} onClick={() => up({ repPick: 0 })}>Report nobody</button></div>
        <button disabled={S.repPick === null} onClick={confirm}>Confirm</button></div>)}
    <button className="primary full" disabled={!S.repDone} onClick={onNext}>{last ? "Finish the semester" : `Start week ${w + 2}`}</button>
  </>;
}
function ReportsDone({ S, wk }) {
  const mine = wk.reports.filter(r => r.from === 0), onMe = wk.reports.filter(r => r.to === 0), others = wk.reports.filter(r => r.from !== 0 && r.to !== 0);
  return <div className="card stack pop"><h3><Icon n="flag" /> Reports this week</h3>
    <p>{mine.length ? <>You reported <b>{who(S, mine[0].to)}</b>: −{G.REPORT_COST} happiness for you, −{G.REPORT_HIT} for them.</> : "You didn't report anyone."}</p>
    {onMe.length ? <div className="alert"><Icon n="flag" /><span><b>{onMe.map(r => who(S, r.from)).join(" and ")} reported you.</b> −{G.REPORT_HIT * onMe.length} happiness.</span></div> : <p className="muted">Nobody reported you.</p>}
    {others.length > 0 && <p className="small muted">Also: {others.map(r => `${who(S, r.from)} reported ${who(S, r.to)}`).join("; ")}.</p>}
  </div>;
}

function Motive({ onDone }) {
  const [pred, setPred] = useState("");
  const [motive, setMotive] = useState("");
  const [guess, setGuess] = useState("");
  const [err, setErr] = useState("");
  const submit = e => {
    e.preventDefault();
    const n = Number(pred);
    const hasPred = pred.trim() !== "" && pred.trim() !== "-" && Number.isFinite(n);
    if (!motive) { setErr("Pick what mostly drove your hours."); return; }
    onDone(hasPred ? Math.round(n) : null, motive, guess.trim().slice(0, 160));
  };
  return <>
    <div className="stack pop"><p className="eyebrow">Two quick questions before your score</p><h2>How do you think you did?</h2></div>
    <form className="card stack" onSubmit={submit} noValidate>
      <label htmlFor="pred"><b>1. Optional: predict your total happiness.</b> <span className="small muted">Your final score: free time + project grade (minus any report penalties).</span></label>
      <input type="text" inputMode="numeric" id="pred" placeholder="e.g. 900 (or leave blank)" value={pred} autoFocus
        onChange={e => { setPred(e.target.value.replace(/[^0-9-]/g, "").slice(0, 6)); setErr(""); }} />
      <p><b>2. What mostly drove your hours?</b></p>
      <div className="choice" role="group" aria-label="What mostly drove your hours">{G.MOTIVES.map(m =>
        <button type="button" key={m} aria-pressed={motive === m} onClick={() => { setMotive(m); setErr(""); }}>{m}</button>)}</div>
      <label htmlFor="guess" className="small"><b>Optional:</b> how do you think the project grade was worked out?</label>
      <input type="text" id="guess" maxLength={160} placeholder="Your guess" value={guess} onChange={e => setGuess(e.target.value)} />
      {err && <p className="small" role="alert" style={{ color: "var(--bad)", margin: 0 }}>{err}</p>}
      <button className="primary full" type="submit">Submit and see my score</button>
    </form>
  </>;
}

function End({ S, up, onAgain, onHome }) {
  const R = S.record, sc = G.scores(S.weeks), me = sc[0];
  const doSave = () => { up({ saved: "saving" }); savePlay(R).then(() => up({ saved: "ok" }), () => up({ saved: "fail" })); };
  useEffect(() => { doSave(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const pen = me.made * G.REPORT_COST + me.got * G.REPORT_HIT, max = Math.max(1, me.proj + me.kept + pen);
  const best = Math.max(R.cfAll0, R.cfAll10);
  const ranked = [me.score, ...sc.slice(1).map(s => s.score)].map((s, i) => ({ s, i })).sort((a, b) => b.s - a.s);
  const rank = ranked.findIndex(x => x.i === 0) + 1;
  const mates = [{ n: "You", t: null, hrs: S.weeks.map(w => w.you), s: me.score, i: 0 }, ...S.names.map((n, i) => ({ n, t: S.types[i], hrs: S.weeks.map(w => w.bots[i]), s: sc[i + 1].score, i: i + 1 }))];
  return <>
    <section className="hero scorehero stack pop"><p className="eyebrow">Semester over · {S.nick}</p>
      <p className="big">{n0(me.score)}</p><p style={{ margin: "0 auto" }}>total happiness · {rank === 1 ? "the happiest in your group" : `#${rank} of 4 in your group`}</p>
      <div className="stackbar" aria-hidden="true"><span style={{ width: `${me.proj / max * 100}%`, background: "var(--proj)" }} /><span style={{ width: `${me.kept / max * 100}%`, background: "var(--joy)" }} />{pen > 0 && <span style={{ width: `${pen / max * 100}%`, background: "var(--bad)" }} />}</div>
      <div className="legendrow"><span><i style={{ background: "var(--proj)" }} />Grade {n0(me.proj)}</span><span><i style={{ background: "var(--joy)" }} />Free time {n0(me.kept)}</span>{pen > 0 && <span><i style={{ background: "var(--bad)" }} />Reports −{n0(pen)}</span>}</div></section>
    <div className="card stack"><h3>Where it came from</h3>
      <div className="score-row"><span><Icon n="cap" /> Project grade {R.projectGrade}% → {R.projectMarks} of 30 marks × {G.MARK}</span><b className="num-proj">{n0(me.proj)}</b></div>
      <div className="score-row"><span><Icon n="moon" /> {50 - me.own} hours kept × {G.KEPT}</span><b className="num-joy">{n0(me.kept)}</b></div>
      {S.mode === "report" && <>
        <div className="score-row"><span><Icon n="flag" /> Reports you made ({me.made} × {G.REPORT_COST})</span><b>−{n0(me.made * G.REPORT_COST)}</b></div>
        <div className="score-row"><span><Icon n="flag" /> Times you were reported ({me.got} × {G.REPORT_HIT})</span><b>−{n0(me.got * G.REPORT_HIT)}</b></div></>}
      <div className="score-row"><span><b>Total happiness</b></span><b>{n0(me.score)}</b></div>
      {R.predicted !== null && Number.isFinite(R.predicted) && <div className="score-row"><span className="muted">You predicted {n0(R.predicted)} ({R.predicted >= me.score ? "+" : "−"}{n0(Math.abs(R.predicted - me.score))} off)</span><span /></div>}</div>
    <div className="reveal stack"><h3>The hidden rule</h3>
      <p>The project grade was <b>half a percent for every hour anyone in the group put in</b> (200 hours = 100%). So each hour you gave was worth <b>{G.PER_HOUR} happiness to every member</b>, you included, while an hour you kept was worth <b>{G.KEPT} to you alone</b>.</p>
      <p>Keeping the hour wins for you every single week, whatever the others do ({G.KEPT} &gt; {G.PER_HOUR}). But if all four give everything, each ends with <b>{n0(G.PER_HOUR * 200)}</b>; if all four slack, each gets only <b>{n0(G.KEPT * 50)}</b>. That's the free-rider problem: the Nash equilibrium is 0 hours, the group optimum is 10.</p></div>
    <div className="card stack"><h3>Who your teammates really were</h3>
      {mates.map(m => <div className="mate" key={m.i}><Av i={m.i} name={m.n} /><div style={{ minWidth: 0 }}><b>{m.n}</b>{m.t ? <> · <span className="muted">{G.TYPES[m.t]}</span><div className="small muted">{G.TYPE_DESC[m.t]}</div></> : <div className="small muted">Hours: {m.hrs.join(", ")}</div>}</div>
        <div style={{ textAlign: "right" }}><div className="spark" title={`Hours by week: ${m.hrs.join(", ")}`}>{m.hrs.map((h, k) => <i key={k} style={{ height: Math.max(2, h * 3) }} />)}</div><div className="small"><b>{n0(m.s)}</b></div></div></div>)}</div>
    <div className="card stack"><h3>What if you'd stuck to one plan?</h3>
      <div className="score-row"><span>0 hours every week, same group</span><b>{n0(R.cfAll0)}</b></div>
      <div className="score-row"><span>10 hours every week, same group</span><b>{n0(R.cfAll10)}</b></div>
      <div className="score-row"><span>What you actually got</span><b>{n0(me.score)}</b></div>
      <p className="small muted">{R.cfAll0 >= R.cfAll10 ? "Against this group, slacking would have paid." : "Against this group, working hard would have paid, because your teammates reacted to you."} {me.score >= best ? "You matched or beat both plans." : ""}</p></div>
    <div className="card stack">
      {S.saved === "ok" && <span><b>Result saved.</b> Thanks for playing! It counts toward the class data.</span>}
      {S.saved === "saving" && <span className="muted">Saving your result…</span>}
      {S.saved === "fail" && <><span><b>Your result didn't save.</b> Check your connection and try again.</span><button onClick={doSave}>Try saving again</button></>}
    </div>
    <button className="primary full" onClick={onAgain}>Play again</button>
    <button className="ghost full" onClick={onHome}>Back to start</button>
  </>;
}
