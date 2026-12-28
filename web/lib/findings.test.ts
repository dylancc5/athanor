/**
 * The landing card's sentences are written by hand, so each claim is checked
 * against the recorded log it describes.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { candidateLabels, stateAt, unitOf } from "./campaign-state";
import type { Event } from "./contracts";
import { findingFor, isScripted } from "./findings";
import { leadSentence, shortName } from "./format";
import { nextStep, replayMs } from "./pacing";

const load = (id: string): Event[] =>
  readFileSync(resolve(process.cwd(), `public/campaigns/${id}/events.jsonl`), "utf8")
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l));

const mofLog = load("mof-deep");
const liLog = load("li-conductor");
const mof = stateAt(mofLog, mofLog.length);
const li = stateAt(liLog, liLog.length);

// "It checked its own physics model, and rejected the answer."
const checks = findingFor("mof-deep", mof).chart!.rows;
assert.equal(checks.length, 2);
for (const r of checks) {
  assert.ok(Math.abs(r.value - r.reference!) > 0.1, `${r.label} is within the analyst's 0.1 eV line`);
  assert.deepEqual(shortName(r.label), r.label);
}
assert.match(mof.proposal!.summary, /cannot be used/);
assert.ok(Object.values(mof.hypotheses).every((h) => h.status === "INCONCLUSIVE"));
assert.equal(mof.hypothesisIds.length, 3);
assert.equal(isScripted(mof), false);

// "It bet that stable crystals conduct best. The physics said no."
const barriers = findingFor("li-conductor", li).chart!.rows;
assert.equal(barriers.length, 4);
assert.equal(new Set(barriers.map((r) => r.label)).size, 4, "every row needs its own name");
assert.equal(li.hypotheses.h1.status, "REFUTED");
assert.equal(barriers.at(-1)!.value, Math.min(...barriers.map((r) => r.value)));
assert.equal(isScripted(li), true);

// units are the ones the numbers are in, whatever the spec asked for
assert.equal(unitOf(mof, "water_adsorption_energy"), "eV");
assert.equal(unitOf(mof, "regeneration_energy"), "kJ/mol");

// a replay is watchable, and visits every event exactly once
for (const log of [mofLog, liLog]) {
  assert.ok(replayMs(log) < 3 * 60_000, `replay takes ${Math.round(replayMs(log) / 1000)}s`);
  let cursor = 0;
  while (cursor < log.length) {
    const { count } = nextStep(log, cursor);
    const skipped = log.slice(cursor, cursor + count - 1);
    assert.ok(count >= 1 && skipped.every((e) => e.body.type === "notebook.delta"));
    cursor += count;
  }
  assert.equal(cursor, log.length);
}

// a tie on one objective and a loss on the other is not a best trade-off
assert.deepEqual(
  li.pareto.filter((p) => p.rank === 0).map((p) => p.candidate_id).sort(),
  ["c-mp-2646995", "c-mp-676361", "c-mp-985583"],
);
assert.equal(new Set(Object.values(candidateLabels(li))).size, li.candidateIds.length);

assert.equal(leadSentence("The rho is 0.5 here. Next."), "The rho is 0.5 here.");
console.log(
  `findings: ok (replays ${Math.round(replayMs(mofLog) / 1000)}s and ${Math.round(replayMs(liLog) / 1000)}s)`,
);
