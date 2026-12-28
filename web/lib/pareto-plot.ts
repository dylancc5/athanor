/** Scales, frontier and label placement for the 2D trade-off chart. */
import { scaleLinear } from "d3-scale";
import { type CampaignState, candidateLabels, unitOf } from "@/lib/campaign-state";
import type { Objective } from "@/lib/contracts";

export const W = 520;
export const H = 310;
export const M = { top: 34, right: 18, bottom: 50, left: 52 };

/** Rough advance of one label glyph at the label size, for collision tests. */
const GLYPH = 6.4;
const LABEL_H = 13;

export function paretoPlot(state: CampaignState, x: Objective, y: Objective) {
  const rows = state.pareto
    .map((p) => ({
      id: p.candidate_id,
      rank: p.rank,
      score: p.scalar_score,
      x: p.values[x.property],
      y: p.values[y.property],
    }))
    .filter((r) => typeof r.x === "number" && typeof r.y === "number");
  if (rows.length === 0) return null;

  // Domains from the data, padded by 8% so points never sit on an axis.
  const pad = (lo: number, hi: number): [number, number] => {
    if (lo === hi) {
      const d = Math.abs(lo) > 0 ? Math.abs(lo) * 0.15 : 1;
      return [lo - d, hi + d];
    }
    const d = (hi - lo) * 0.08;
    return [lo - d, hi + d];
  };
  const xs = rows.map((r) => r.x);
  const ys = rows.map((r) => r.y);
  const sx = scaleLinear()
    .domain(pad(Math.min(...xs), Math.max(...xs)))
    .range([M.left, W - M.right])
    .nice();
  const sy = scaleLinear()
    .domain(pad(Math.min(...ys), Math.max(...ys)))
    .range([H - M.bottom, M.top])
    .nice();

  // The backend's rank 0 is non-dominated across ALL objectives, which is
  // not the same as non-dominated in the two being displayed — drawing that
  // staircase would run the line through points the viewer can see are
  // beaten on both axes. So recompute the frontier for these two axes.
  const better = (a: number, b: number, dir: Objective["direction"]) =>
    dir === "max" ? a > b : a < b;
  const atLeast = (a: number, b: number, dir: Objective["direction"]) =>
    dir === "max" ? a >= b : a <= b;
  const dominated = (r: (typeof rows)[number]) =>
    rows.some(
      (o) =>
        o !== r &&
        atLeast(o.x, r.x, x.direction) &&
        atLeast(o.y, r.y, y.direction) &&
        (better(o.x, r.x, x.direction) || better(o.y, r.y, y.direction)),
    );
  const frontier = rows
    .filter((r) => !dominated(r))
    .sort((a, b) => (x.direction === "min" ? a.x - b.x : b.x - a.x));
  const frontierIds = new Set(frontier.map((r) => r.id));

  // Label placement. Every label used to sit to the right of its point, so
  // two candidates with similar values printed on top of each other and a
  // point near the right edge ran off the plot. Try four positions per point
  // and take the first that stays inside and clear of labels already placed.
  type Box = { x0: number; x1: number; y0: number; y1: number };
  const placed: Box[] = [];
  const hits = (b: Box) =>
    placed.some((o) => b.x0 < o.x1 && b.x1 > o.x0 && b.y0 < o.y1 && b.y1 > o.y0);
  const displayNames = candidateLabels(state);
  const labels: Record<string, { dx: number; dy: number; anchor: "start" | "end" }> = {};
  const names: Record<string, string> = {};
  for (const r of [...rows].sort((a, b) => Number(frontierIds.has(b.id)) - Number(frontierIds.has(a.id)))) {
    const name = displayNames[r.id] ?? r.id;
    names[r.id] = name;
    const w = name.length * GLYPH;
    const px = sx(r.x);
    const py = sy(r.y);
    const options: { dx: number; dy: number; anchor: "start" | "end" }[] = [
      { dx: 9, dy: 0, anchor: "start" },
      { dx: -9, dy: 0, anchor: "end" },
      { dx: 7, dy: -11, anchor: "start" },
      { dx: 7, dy: 12, anchor: "start" },
      { dx: -7, dy: -11, anchor: "end" },
      { dx: -7, dy: 12, anchor: "end" },
    ];
    const boxOf = (o: (typeof options)[number]): Box => {
      const x0 = o.anchor === "start" ? px + o.dx : px + o.dx - w;
      return { x0, x1: x0 + w, y0: py + o.dy - LABEL_H / 2, y1: py + o.dy + LABEL_H / 2 };
    };
    const inside = (b: Box) =>
      b.x0 >= M.left + 2 && b.x1 <= W - 2 && b.y0 >= 2 && b.y1 <= H - M.bottom - 2;
    const pick =
      options.find((o) => inside(boxOf(o)) && !hits(boxOf(o))) ??
      options.find((o) => inside(boxOf(o))) ??
      options[0];
    labels[r.id] = pick;
    placed.push(boxOf(pick));
  }

  return {
    rows, sx, sy, frontier, frontierIds, x, y, labels, names,
    unitX: unitOf(state, x.property),
    unitY: unitOf(state, y.property),
  };
}
