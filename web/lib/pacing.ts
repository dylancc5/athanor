/**
 * How fast a recorded log plays back.
 *
 * Recorded timestamps are the baseline, but a real campaign emits whole bursts
 * at one instant, so each event type gets a floor on how fast it may go by,
 * and long real gaps are capped so a replay never stalls.
 */
import type { Event } from "@/lib/contracts";

const MIN_GAP_MS: Record<string, number> = {
  "campaign.started": 500,
  "spec.created": 900,
  "round.started": 650,
  "hypothesis.proposed": 1100,
  "candidates.generated": 800,
  "skeptic.reviewed": 850,
  "scoring.started": 260,
  "measurement.recorded": 190,
  "artifact.created": 120,
  "embedding.updated": 400,
  "pareto.updated": 700,
  "analyst.verdict": 1800,
  "controller.decision": 1100,
  "ledger.updated": 600,
  "proposal.created": 1400,
  "campaign.completed": 700,
  "campaign.error": 900,
};
const MAX_GAP_MS = 2600;

/**
 * Agents write their notes token by token, and one passage can be 1,500 events.
 * A passage is therefore played as a passage: at most this many steps, over at
 * most this long, however many tokens it was streamed in.
 */
const PASSAGE_STEPS = 30;
const PASSAGE_MS = 3000;
const NOTE_GAP_MS = 520;

export interface Step {
  /** events to advance */
  count: number;
  delayMs: number;
}

const isNote = (e: Event | undefined) => e?.body.type === "notebook.delta";

export function nextStep(events: Event[], cursor: number): Step {
  const next = events[cursor];
  if (!next) return { count: 0, delayMs: 0 };

  if (isNote(next)) {
    let start = cursor;
    while (isNote(events[start - 1])) start--;
    let end = cursor;
    while (isNote(events[end])) end++;
    const length = end - start;
    const count = Math.ceil(length / PASSAGE_STEPS);
    const steps = Math.ceil(length / count);
    return {
      count: Math.min(count, end - cursor),
      delayMs: Math.min(NOTE_GAP_MS, PASSAGE_MS / steps),
    };
  }

  const prev = events[cursor - 1];
  const recorded = prev && !isNote(prev) ? Math.max(0, (next.t - prev.t) * 1000) : 0;
  const floor = MIN_GAP_MS[next.body.type] ?? 300;
  return { count: 1, delayMs: Math.min(Math.max(recorded, floor), MAX_GAP_MS) };
}

export function replayMs(events: Event[]): number {
  let total = 0;
  for (let cursor = 0; cursor < events.length; ) {
    const step = nextStep(events, cursor);
    total += step.delayMs;
    cursor += step.count;
  }
  return total;
}
