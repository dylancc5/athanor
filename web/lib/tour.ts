/**
 * Guided tour script (`?tour=1`).
 *
 * Beats are keyed on event *types* and on derived state, never on seq numbers
 * or literal measured values — the campaigns get re-recorded and both of those
 * change. Every caption interpolates from the state it is describing, so the
 * narration cannot drift out of sync with what is on screen.
 */

import type { Event } from "@/lib/contracts";
import type { CampaignState } from "@/lib/campaign-state";
import { candidateLabels, hypothesisList } from "@/lib/campaign-state";
import { fmtCpuHours, fmtDuration, leadSentence } from "@/lib/format";
import { mixesSources } from "@/lib/findings";
import type { ViewName } from "@/lib/views";

export interface TourBeat {
  id: string;
  /** fires the first time the event just consumed matches */
  match: (event: Event, state: CampaignState) => boolean;
  title: string | ((event: Event) => string);
  body: (state: CampaignState, event: Event) => string;
  /** switch the 3D viewer to this view when the beat fires */
  view?: ViewName;
  /** scroll this panel into view */
  focus?: string;
  /** hold the replay here so the viewer can read and look */
  dwellMs: number;
}

function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

export const TOUR: TourBeat[] = [
  {
    id: "goal",
    match: (e) => e.body.type === "campaign.started",
    title: "A goal, in one sentence",
    body: (s) => `A researcher states what they want in plain language: "${s.goal ?? ""}"`,
    focus: "panel-goal",
    dwellMs: 6500,
  },
  {
    id: "spec",
    match: (e) => e.body.type === "spec.created",
    title: "The goal becomes a measurable spec",
    body: (s) => {
      const objectives = s.spec?.objectives ?? [];
      const described = objectives
        .map((o) => `${o.direction === "min" ? "minimize" : o.direction === "max" ? "maximize" : "hit"} ${o.label.toLowerCase()}`)
        .join(" and ");
      const constraints = s.spec?.constraints?.length ?? 0;
      return `The sentence becomes numbers to aim for: ${described}${constraints ? `, under ${plural(constraints, "hard constraint")}` : ""}.`;
    },
    focus: "panel-goal",
    dwellMs: 8000,
  },
  {
    id: "hypothesis",
    match: (e) => e.body.type === "hypothesis.proposed",
    title: "A falsifiable claim, not a search",
    body: (s) =>
      hypothesisList(s).length === 0
        ? ""
        : "The strategist makes a claim before seeing any data, and writes down what would disprove it. That test cannot be softened later.",
    view: "tree",
    focus: "panel-hypotheses",
    dwellMs: 11000,
  },
  {
    id: "skeptic",
    match: (e) => e.body.type === "skeptic.reviewed",
    title: "A skeptic screens the batch first",
    body: (s, e) => {
      if (e.body.type !== "skeptic.reviewed") return "";
      const rejected = e.body.vetoes.length;
      return `A separate agent reviews every candidate before any compute is spent. It approved ${e.body.approved_ids.length} and rejected ${rejected}.`;
    },
    focus: "panel-measurements",
    dwellMs: 8500,
  },
  {
    id: "measurements",
    match: (e, s) => e.body.type === "measurement.recorded" && s.measurementLog.length >= 3,
    title: "Numbers from physics, with their limits attached",
    body: (s) => {
      const ood = s.measurementLog.filter((m) => m.ood_flag).length;
      const proxy = s.measurementLog.filter((m) => m.is_proxy).length;
      return `Candidates are scored by physics models, not guessed at by a language model. Each value carries a confidence, and a flag when it is a stand-in or an extrapolation: ${plural(proxy, "proxy", "proxies")} and ${ood} out of distribution so far.`;
    },
    focus: "panel-measurements",
    dwellMs: 10000,
  },
  {
    id: "structure",
    match: (e) =>
      e.body.type === "artifact.created" &&
      e.body.artifact.kind === "relaxation_trajectory",
    title: "Every number traces back to a structure",
    body: (s, e) => {
      if (e.body.type !== "artifact.created") return "";
      const name = candidateLabels(s)[e.body.artifact.candidate_id] ?? "The candidate";
      return `${name}, as the model relaxed it. These are the atoms its energy was computed from.`;
    },
    view: "structure",
    focus: "panel-viewer",
    dwellMs: 7500,
  },
  {
    id: "neb",
    match: (e) => e.body.type === "artifact.created" && e.body.artifact.kind === "neb_path",
    title: "The lithium hop itself",
    body: () =>
      "One lithium ion is pushed through the crystal, frame by frame. The highest climb along the way is the migration barrier.",
    view: "trajectory",
    focus: "panel-viewer",
    dwellMs: 8500,
  },
  {
    id: "pareto",
    match: (e) => e.body.type === "pareto.updated",
    title: "No single best answer, so a frontier",
    body: (s) => {
      const frontier = s.pareto.filter((p) => p.rank === 0).length;
      return mixesSources(s)
        ? "The goals pull against each other, so candidates are compared on both. Here one axis is the model's and the other is published, so the ranking is not established."
        : `The goals pull against each other, so there is no single winner. ${plural(frontier, "candidate")} of ${s.pareto.length} cannot be beaten on both at once.`;
    },
    view: "pareto",
    focus: "panel-pareto",
    dwellMs: 9000,
  },
  {
    id: "verdict",
    match: (e) => e.body.type === "analyst.verdict",
    title: (e) =>
      e.body.type !== "analyst.verdict" || e.body.verdict === "INCONCLUSIVE"
        ? "It declines to call it"
        : e.body.verdict === "REFUTED"
          ? "The system refutes its own idea"
          : "The prediction holds",
    body: (s, e) => {
      if (e.body.type !== "analyst.verdict") return "";
      const rule = "The analyst applies the test written before the data existed.";
      return e.body.verdict === "REFUTED"
        ? `${rule} The hypothesis fails. ${leadSentence(e.body.reasoning)}`
        : `${rule} Verdict: ${e.body.verdict.toLowerCase()}. ${leadSentence(e.body.reasoning)}`;
    },
    view: "tree",
    focus: "panel-hypotheses",
    dwellMs: 15000,
  },
  {
    id: "heuristics",
    match: (e, s) => e.body.type === "analyst.verdict" && s.heuristics.length > 0,
    title: "What it learned goes into the next round",
    body: (s) => `${plural(s.heuristics.length, "lesson")} written into the notebook and carried into every later round.`,
    focus: "panel-notebook",
    dwellMs: 11000,
  },
  {
    id: "controller",
    match: (e) => e.body.type === "controller.decision",
    title: "The campaign decides what to do next",
    body: (s, e) =>
      e.body.type !== "controller.decision"
        ? ""
        : `A controller chooses whether to continue, pivot, branch or converge. It chose to ${e.body.action}.`,
    focus: "panel-notebook",
    dwellMs: 8500,
  },
  {
    id: "proposal",
    match: (e) => e.body.type === "proposal.created",
    title: "It ends at the bench, not at a plot",
    body: (s, e) => {
      if (e.body.type !== "proposal.created") return "";
      const p = e.body.proposal;
      return `The campaign closes with a plan a lab can act on: ${plural(p.synthesis_route.length, "synthesis step")}, ${plural(p.validation_protocol.length, "validation measurement")} and ${plural(p.falsification_criteria.length, "result")} that would prove it wrong.`;
    },
    focus: "panel-proposal",
    dwellMs: 13000,
  },
  {
    id: "ledger",
    match: (e, s) => e.body.type === "campaign.completed" && s.ledger !== null,
    title: "What it cost, and what it would have cost",
    body: (s) => {
      const l = s.ledger;
      if (!l) return "";
      const dft = l.est_dft_cpu_hours ?? 0;
      const wall = l.wall_seconds ?? s.lastT;
      return `${plural(l.candidates_generated ?? 0, "candidate")} screened and ${plural(l.measurements ?? 0, "measurement")} taken in ${fmtDuration(wall)} on one machine. The same screen with DFT, the standard method, would have taken an estimated ${fmtCpuHours(dft)} CPU-hours.`;
    },
    focus: "panel-ledger",
    dwellMs: 10000,
  },
  {
    id: "done",
    match: (e) => e.body.type === "campaign.completed",
    title: "The whole run is a replayable log",
    body: (s) => `${s.eventCount} events, start to finish. Drag the timeline to see what the system knew at any moment.`,
    focus: "panel-hypotheses",
    dwellMs: 11000,
  },
];

/**
 * The tour's beats grouped into the acts a viewer follows: what was asked,
 * what it guessed, who pushed back, what it measured, what it concluded, and
 * what it hands back.
 */
export const CHAPTERS: { title: string; beats: string[] }[] = [
  { title: "Goal", beats: ["goal", "spec"] },
  { title: "Hypothesis", beats: ["hypothesis"] },
  { title: "Skeptic", beats: ["skeptic"] },
  { title: "Measure", beats: ["measurements", "structure", "neb", "pareto"] },
  { title: "Verdict", beats: ["verdict", "heuristics", "controller"] },
  { title: "Result", beats: ["proposal", "ledger", "done"] },
];

export function beatTitle(beat: TourBeat, event: Event): string {
  return typeof beat.title === "string" ? beat.title : beat.title(event);
}

export function chapterOf(beatId: string | undefined): number {
  if (!beatId) return -1;
  return CHAPTERS.findIndex((c) => c.beats.includes(beatId));
}
