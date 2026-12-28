"use client";

import { useMemo, useState } from "react";
import { Panel, EmptyNote } from "@/components/ui/Panel";
import { Chip } from "@/components/ui/Bits";
import { mixesSources } from "@/lib/findings";
import { fmtValue } from "@/lib/format";
import { H, M, W, paretoPlot } from "@/lib/pareto-plot";
import { useCampaign } from "@/lib/store";
import type { Objective } from "@/lib/contracts";

/** "Band gap (electrochemical window proxy)" is too long for an axis. */
function axisTitle(o: Objective, unit: string): string {
  const short = o.label.replace(/\s*\([^)]*\)\s*$/, "");
  const arrow = o.direction === "min" ? "lower is better" : o.direction === "max" ? "higher is better" : "target";
  return `${short} (${unit}), ${arrow}`;
}

/**
 * 2D Pareto frontier. Axes are scaled to whatever the data actually is —
 * no hardcoded ranges anywhere, because the scorers' value ranges change
 * when the models behind them are regenerated.
 */
export function ParetoPanel() {
  const state = useCampaign((s) => s.state);
  const selected = useCampaign((s) => s.selectedCandidateId);
  const selectCandidate = useCampaign((s) => s.selectCandidate);
  const spec = state.spec;

  const [xKey, setXKey] = useState<string | null>(null);
  const [yKey, setYKey] = useState<string | null>(null);

  const axes = useMemo(() => {
    const objectives = spec?.objectives ?? [];
    const available = objectives.filter((o) =>
      state.pareto.some((p) => typeof p.values[o.property] === "number"),
    );
    const x =
      available.find((o) => o.property === xKey) ?? available[0] ?? null;
    const y =
      available.find((o) => o.property === yKey) ??
      available.find((o) => o.property !== x?.property) ??
      null;
    return { x, y, available };
  }, [spec, state.pareto, xKey, yKey]);

  const plot = useMemo(
    () => (axes.x && axes.y ? paretoPlot(state, axes.x, axes.y) : null),
    [axes, state],
  );

  // candidates that were measured but never made it into a pareto update
  const unranked = useMemo(() => {
    const ranked = new Set(state.pareto.map((p) => p.candidate_id));
    return state.candidateIds.filter(
      (id) => !ranked.has(id) && state.measurements[id],
    );
  }, [state.pareto, state.candidateIds, state.measurements]);

  const axisPicker = (
    which: "x" | "y",
    current: Objective | null,
    set: (p: string) => void,
  ) =>
    axes.available.length > 2 ? (
      <select
        value={current?.property ?? ""}
        onChange={(e) => set(e.target.value)}
        aria-label={`${which} axis`}
        className="max-w-[11rem] truncate rounded border border-rule bg-panel-2 px-1.5 py-1 text-[0.75rem] text-ink-dim hover:border-rule-bright"
      >
        {axes.available.map((o) => (
          <option key={o.property} value={o.property}>
            {o.label}
          </option>
        ))}
      </select>
    ) : null;

  return (
    <Panel
      id="panel-pareto"
      title="Trade-off between objectives"
    >
      {!plot ? (
        <EmptyNote>
          Candidates appear here once they have been scored on two objectives.
          Nothing is ranked until the measurements exist.
        </EmptyNote>
      ) : (
        <div className="flex flex-col gap-2">
          {mixesSources(state) ? (
            <p className="max-w-[66ch] text-[0.8125rem] leading-relaxed text-ink-dim">
              One axis is the model&apos;s and the other is published, so this ranking is not
              established.
            </p>
          ) : null}
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="w-full"
            style={{ maxHeight: 340 }}
            role="group"
            aria-label={`Pareto frontier: ${plot.y.label} against ${plot.x.label}. ${plot.frontier.length} of ${plot.rows.length} candidates are on the frontier for these two axes.`}
          >
            {/* gridlines + ticks, from the scales, not from constants */}
            {plot.sy.ticks(5).map((t) => (
              <g key={`y${t}`}>
                <line
                  x1={M.left}
                  x2={W - M.right}
                  y1={plot.sy(t)}
                  y2={plot.sy(t)}
                  stroke="#1b2330"
                />
                <text
                  x={M.left - 8}
                  y={plot.sy(t)}
                  dy="0.32em"
                  textAnchor="end"
                  className="num"
                  fontSize="11"
                  fill="#8291a6"
                >
                  {t}
                </text>
              </g>
            ))}
            {plot.sx.ticks(6).map((t) => (
              <g key={`x${t}`}>
                <line
                  y1={M.top}
                  y2={H - M.bottom}
                  x1={plot.sx(t)}
                  x2={plot.sx(t)}
                  stroke="#1b2330"
                />
                <text
                  x={plot.sx(t)}
                  y={H - M.bottom + 16}
                  textAnchor="middle"
                  className="num"
                  fontSize="11"
                  fill="#8291a6"
                >
                  {t}
                </text>
              </g>
            ))}

            {/* frontier staircase */}
            {plot.frontier.length > 1 ? (
              <polyline
                key={plot.frontier.map((r) => r.id).join("|")}
                className="line-in"
                points={plot.frontier
                  .map((r) => `${plot.sx(r.x)},${plot.sy(r.y)}`)
                  .join(" ")}
                fill="none"
                stroke="#38bdf8"
                strokeWidth="1.5"
                strokeDasharray="4 3"
              />
            ) : null}

            {plot.rows.map((r) => {
              const on = plot.frontierIds.has(r.id);
              const isSel = r.id === selected;
              const lab = plot.labels[r.id];
              const name = plot.names[r.id];
              return (
                <g
                  key={r.id}
                  transform={`translate(${plot.sx(r.x)},${plot.sy(r.y)})`}
                  role="button"
                  tabIndex={0}
                  aria-pressed={isSel}
                  aria-label={`${name}: ${plot.x.label} ${fmtValue(r.x, plot.unitX)}, ${plot.y.label} ${fmtValue(r.y, plot.unitY)}, ${on ? "on the frontier" : "dominated"}`}
                  onClick={() => selectCandidate(isSel ? null : r.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      selectCandidate(isSel ? null : r.id);
                    }
                  }}
                  className="pareto-point"
                  style={{ cursor: "pointer" }}
                >
                  {/* a hit area a pointer can actually land on */}
                  <circle r="12" fill="transparent" />
                  <title>
                    {`${name}\n${plot.x.label}: ${fmtValue(r.x, plot.unitX)}\n${plot.y.label}: ${fmtValue(r.y, plot.unitY)}\n${on ? "on this 2D frontier" : "dominated on these two axes"}\noverall rank ${r.rank} (all objectives) · score ${r.score.toFixed(3)}`}
                  </title>
                  <circle
                    className="pareto-ring"
                    r="9"
                    fill="none"
                    stroke="#38bdf8"
                    strokeWidth="1"
                    opacity={isSel ? 1 : 0}
                  />
                  <circle
                    className="point-in"
                    r={on ? 5 : 4}
                    fill={on ? "#38bdf8" : "#334155"}
                    stroke={on ? "#7dd3fc" : "#64748b"}
                    strokeWidth="1"
                  />
                  <text
                    x={lab.dx}
                    y={lab.dy}
                    dy="0.32em"
                    textAnchor={lab.anchor}
                    className="num"
                    fontSize="11"
                    fill={isSel ? "#e6ecf3" : on ? "#c5d0dc" : "#8291a6"}
                    // a dark halo keeps the name legible over gridlines
                    stroke="#0b0f16"
                    strokeWidth="3"
                    paintOrder="stroke"
                  >
                    {name}
                  </text>
                </g>
              );
            })}

            {/* axis labels carry the real objective label, unit and direction */}
            <text
              x={(W - M.right + M.left) / 2}
              y={H - 8}
              textAnchor="middle"
              fontSize="11.5"
              fill="#aab6c6"
            >
              {axisTitle(plot.x, plot.unitX)}
            </text>
            <text
              x={0}
              y={14}
              fontSize="11.5"
              fill="#aab6c6"
            >
              {axisTitle(plot.y, plot.unitY)}
            </text>
          </svg>

          <div className="flex flex-wrap items-center gap-2 ">
            <Chip color="#38bdf8" title="non-dominated on the two axes shown">
              Best trade-offs
            </Chip>
            <Chip color="#8291a6">Beaten on both</Chip>
            {state.pareto.filter((p) => p.rank === 0).length !==
            plot.frontier.length ? (
              <span
                className="label"
                title="The backend ranks across every objective at once; a point can be on that frontier yet be beaten on the two shown here."
              >
                {state.pareto.filter((p) => p.rank === 0).length} on the full
                {" "}
                {(state.spec?.objectives ?? []).length}-objective frontier
              </span>
            ) : null}
            {unranked.length > 0 ? (
              <span
                className="label"
                title={unranked
                  .map((id) => state.candidates[id]?.name ?? id)
                  .join(", ")}
              >
                {unranked.length} not ranked, missing an objective
              </span>
            ) : null}
            <div className="ml-auto flex flex-wrap items-center gap-1.5">
              {axisPicker("x", plot.x, setXKey)}
              {axisPicker("y", plot.y, setYKey)}
            </div>
          </div>
        </div>
      )}
    </Panel>
  );
}
