"use client";

import { scaleLinear } from "d3-scale";
import type { Finding } from "@/lib/findings";

const fmt = (v: number) => v.toFixed(2).replace("-", "−");

/** One row per material: the model's value, and the published one if there is one. */
export function FindingChart({ chart }: { chart: NonNullable<Finding["chart"]> }) {
  const { rows, title, unit } = chart;
  if (rows.length === 0) return null;
  const paired = rows.some((r) => r.reference !== null);
  const values = rows.flatMap((r) => (r.reference === null ? [r.value] : [r.value, r.reference]));
  const x = scaleLinear()
    .domain([Math.min(0, ...values), Math.max(0, ...values)])
    .nice(4)
    .range([0, 100]);

  return (
    <figure className="flex flex-col gap-3">
      <figcaption className="flex flex-wrap items-center justify-between gap-x-5 gap-y-1 text-[0.8125rem] text-ink-dim">
        <span>
          {title} ({unit})
        </span>
        {paired ? (
          <span className="flex items-center gap-4">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-accent" /> Its model
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full border-2 border-ink" /> Published
            </span>
          </span>
        ) : null}
      </figcaption>
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4">
        {rows.map((r) => {
          const at = x(r.value);
          const ref = r.reference === null ? null : x(r.reference);
          const from = ref ?? x(0);
          const text =
            r.reference === null
              ? `${fmt(r.value)} ${unit}`
              : `off by ${Math.abs(r.value - r.reference).toFixed(2)} ${unit}`;
          const detail = [
            `${r.label}: ${fmt(r.value)} ${unit}`,
            r.reference === null ? null : `published ${fmt(r.reference)} ${unit}`,
            ...r.flags,
          ]
            .filter(Boolean)
            .join(", ");
          return (
            <div key={r.id} title={detail} className="col-span-3 grid grid-cols-subgrid items-center">
              <span className="py-2.5 text-[0.875rem] text-ink">{r.label}</span>
              <span role="img" aria-label={detail} className="relative h-full min-h-10">
                {x.ticks(4).map((t) => (
                  <span key={t} className="absolute inset-y-0 w-px bg-rule" style={{ left: `${x(t)}%` }} />
                ))}
                <span
                  className="absolute top-1/2 h-0.5 -translate-y-1/2 bg-accent/50"
                  style={{ left: `${Math.min(at, from)}%`, width: `${Math.abs(at - from)}%` }}
                />
                {ref === null ? null : (
                  <span
                    className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-ink bg-ground"
                    style={{ left: `${ref}%` }}
                  />
                )}
                <span
                  className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent ring-2 ring-ground"
                  style={{ left: `${at}%` }}
                />
              </span>
              <span className="text-right text-[0.875rem] text-ink-dim">
                {text}
                {r.flags.length > 0 ? <span aria-hidden> *</span> : null}
              </span>
            </div>
          );
        })}
        <span />
        <span aria-hidden className="relative h-5 text-[0.75rem] text-ink-faint">
          {x.ticks(4).map((t) => (
            <span key={t} className="num absolute top-1 -translate-x-1/2" style={{ left: `${x(t)}%` }}>
              {String(t).replace("-", "−")}
            </span>
          ))}
        </span>
        <span />
      </div>
      {rows.some((r) => r.flags.length > 0) ? (
        <p className="text-[0.75rem] text-ink-faint">
          * {[...new Set(rows.flatMap((r) => r.flags))].join(", ")} for the model
        </p>
      ) : null}
    </figure>
  );
}
