// Quick checks: node lib/engine.test.js
import assert from "node:assert/strict";
import { replay, scores, buildRecord, validateAndRebuild, PER_HOUR, KEPT } from "./engine.js";

assert.equal(PER_HOUR / KEPT, 0.4);
assert.equal(scores(replay(["worker", "tft", "grim"], "standard", [10, 10, 10, 10, 10], []))[0].proj > 0, true);
// everyone works: worker 9, tft copies band (9), grim 8 -> not all 10, but player gets proj + 0 kept
const all0 = scores(replay(["slacker", "tft", "grim"], "standard", [0, 0, 0, 0, 0], []))[0];
assert.equal(all0.kept, 750);

const weeks = replay(["worker", "slacker", "tft"], "report", [8, 2, 5, 0, 9], [null, 2, null, 1, null]);
const rec = buildRecord({ id: "abc123def", nick: "Test", playNo: 1, durationSec: 100, mode: "report", types: ["worker", "slacker", "tft"], names: ["Dev", "Sana", "Zoya"], weeks });
// a tampered client record must be rebuilt to the true numbers
const tampered = { ...rec, score: 99999, weeks: rec.weeks.map(w => ({ ...w, bots: [0, 0, 0] })) };
const rebuilt = validateAndRebuild(tampered);
assert.equal(rebuilt.score, rec.score);
assert.deepEqual(rebuilt.weeks, rec.weeks);
assert.throws(() => validateAndRebuild({ ...rec, weeks: rec.weeks.map(w => ({ ...w, you: 11 })) }));
assert.throws(() => validateAndRebuild({ ...rec, types: "worker|worker|tft" }));
assert.equal(validateAndRebuild({ ...rec, predicted: 850 }).predicted, 850);
assert.equal(validateAndRebuild({ ...rec, predicted: "abc" }).predicted, null);
console.log("engine tests passed; sample score", rec.score);
