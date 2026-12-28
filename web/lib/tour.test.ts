/**
 * Replays the fixture logs through the tour driver's matching logic and
 * renders every caption, so a beat that never fires — or interpolates an
 * empty string, "undefined" or "NaN" — fails here rather than on camera.
 *
 *   cd web && node lib/run-tests.mjs lib/tour.test.ts
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Event } from "./contracts";
import { EMPTY_STATE, reduceEvent } from "./campaign-state";
import { CHAPTERS, TOUR, beatTitle, chapterOf } from "./tour";

let failures = 0;

function check(name: string, ok: boolean, detail = "") {
  if (ok) console.log(`  ok   ${name}`);
  else {
    failures++;
    console.log(`  FAIL ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

const PUBLISHED = resolve(process.cwd(), "public/campaigns");

/** The campaigns that ship, read from the manifest so a rename cannot skip one. */
function publishedCampaigns(): string[] {
  const index = JSON.parse(readFileSync(resolve(PUBLISHED, "index.json"), "utf8"));
  return index.campaigns.map((c: { id: string }) => c.id);
}

function loadLog(id: string): Event[] {
  return readFileSync(resolve(PUBLISHED, id, "events.jsonl"), "utf8")
    .split("\n")
    .filter((l) => l.trim())
    .map((l) => JSON.parse(l) as Event);
}

function run(id: string, expectAll: boolean) {
  console.log(`\n# tour over ${id}`);
  const events = loadLog(id);
  const fired = new Set<string>();
  const captions: { id: string; title: string; body: string }[] = [];

  // mirrors TourOverlay: after a beat fires the driver re-checks the same
  // event before resuming, so several beats can share one event
  let state = EMPTY_STATE;
  for (const event of events) {
    state = reduceEvent(state, event);
    for (;;) {
      const beat = TOUR.find((b) => !fired.has(b.id) && b.match(event, state));
      if (!beat) break;
      fired.add(beat.id);
      const body = beat.body(state, event);
      captions.push({ id: beat.id, title: beatTitle(beat, event), body });
    }
  }

  for (const c of captions) {
    const bad =
      c.body.length < 40 ||
      /undefined|NaN|\[object|null\b/.test(c.body) ||
      c.body.includes("  ");
    check(`beat "${c.id}" renders clean copy`, !bad, bad ? c.body.slice(0, 160) : "");
  }

  if (expectAll) {
    const missing = TOUR.filter((b) => !fired.has(b.id))
      // only a lithium campaign has a migration path to show
      .filter((b) => b.id !== "neb" || Object.values(state.artifacts).some((a) => a.kind === "neb_path"))
      .map((b) => b.id);
    check(
      "every beat fires on a complete campaign",
      missing.length === 0,
      missing.join(", "),
    );
    const refuted = events.find((e) => e.body.type === "analyst.verdict");
    const wasRefuted = refuted?.body.type === "analyst.verdict" && refuted.body.verdict === "REFUTED";
    const verdict = captions.find((c) => c.id === "verdict");
    check(
      "the verdict beat claims a refutation only when there was one",
      /refut/i.test(verdict?.title ?? "") === wasRefuted,
      verdict?.title,
    );
    const chapters = captions.map((c) => chapterOf(c.id));
    check(
      "chapters play in order",
      chapters.every((c, i) => c >= 0 && (i === 0 || c >= chapters[i - 1])),
      chapters.map((c) => CHAPTERS[c]?.title).join(" > "),
    );
  } else {
    check("a partial campaign still fires early beats", fired.size > 0, `${fired.size}`);
  }

  console.log(`  info ${captions.length} captions`);
  for (const c of captions) {
    console.log(`    [${c.id}] ${c.title}\n      ${c.body.slice(0, 150)}…`);
  }
}

const campaigns = publishedCampaigns();
console.log(`published campaigns: ${campaigns.join(", ")}`);
for (const id of campaigns) {
  const events = loadLog(id);
  const complete = events.some((e) => e.body.type === "campaign.completed");
  run(id, complete);
}

console.log(failures === 0 ? "\ntour: all checks passed" : `\ntour: ${failures} FAILED`);
if (failures > 0) process.exit(1);
