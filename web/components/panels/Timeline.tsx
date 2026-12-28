"use client";

import { useMemo, useRef, useState } from "react";
import { AgentLoop } from "@/components/panels/AgentLoop";
import { Button } from "@/components/ui/Bits";
import { VERDICT_COLOR, VERDICT_LABEL } from "@/lib/design";
import { fmtClock } from "@/lib/format";
import { useCampaign } from "@/lib/store";

const SPEEDS = [1, 2, 4, 0.5];
/** How close (in px) the pointer has to be to a mark to name it. */
const SNAP_PX = 7;

interface Mark {
  i: number;
  color: string;
  label: string;
}

/** `campaign.completed` → "Campaign completed" */
function humanizeEvent(type: string): string {
  const s = type.replace(/[._]/g, " ");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function Timeline() {
  const events = useCampaign((s) => s.events);
  const cursor = useCampaign((s) => s.cursor);
  const playing = useCampaign((s) => s.playing);
  const speed = useCampaign((s) => s.speed);
  const lastT = useCampaign((s) => s.state.lastT);
  const setCursor = useCampaign((s) => s.setCursor);
  const toggle = useCampaign((s) => s.toggle);
  const setSpeed = useCampaign((s) => s.setSpeed);

  const track = useRef<HTMLDivElement | null>(null);
  const [hover, setHover] = useState<{ x: number; text: string } | null>(null);

  const n = events.length;
  const marks = useMemo<Mark[]>(
    () =>
      events.flatMap((e, i): Mark[] => {
        if (e.body.type === "hypothesis.proposed") {
          return [{ i, color: "var(--color-open)", label: "Hypothesis proposed" }];
        }
        if (e.body.type === "analyst.verdict") {
          return [{ i, color: VERDICT_COLOR[e.body.verdict], label: `Verdict: ${VERDICT_LABEL[e.body.verdict].toLowerCase()}` }];
        }
        if (e.body.type === "proposal.created") {
          return [{ i, color: "var(--color-ink)", label: "Lab proposal" }];
        }
        return [];
      }),
    [events],
  );

  const frac = n === 0 ? 0 : cursor / n;
  const current = cursor > 0 ? events[cursor - 1] : null;
  const atEnd = n > 0 && cursor >= n;
  const position = (i: number) => ((i + 1) / n) * 100;

  // The range input covers the strip so it can take the drag, so the marks
  // under it never receive a hover. Name them from the pointer position.
  const onMove = (clientX: number) => {
    const rect = track.current?.getBoundingClientRect();
    if (!rect || n === 0) return;
    const x = Math.max(0, Math.min(rect.width, clientX - rect.left));
    const near = marks.find((m) => Math.abs((position(m.i) / 100) * rect.width - x) <= SNAP_PX);
    const at = Math.min(n - 1, Math.round((x / rect.width) * n));
    setHover({ x, text: near?.label ?? humanizeEvent(events[at].body.type) });
  };

  return (
    <div
      role="group"
      aria-label="Replay controls"
      className="no-print flex shrink-0 flex-col gap-2 border-b border-rule px-4 py-3 sm:px-6"
    >
      <div className="flex items-center gap-3">
        <Button
          size="sm"
          onClick={toggle}
          aria-keyshortcuts="Space"
          title="Space plays and pauses. Arrow keys step."
          className="min-w-[4.25rem]"
        >
          {playing ? "Pause" : atEnd ? "Replay" : "Play"}
        </Button>

        <div
          ref={track}
          className="relative h-7 min-w-0 flex-1"
          onPointerMove={(e) => onMove(e.clientX)}
          onPointerLeave={() => setHover(null)}
        >
          <div className="pointer-events-none absolute inset-x-0 top-3 h-1 overflow-hidden rounded-full bg-rule">
            <div
              className="h-full w-full origin-left bg-accent/70"
              style={{
                transform: `scaleX(${frac})`,
                // A scrub must land where the hand put it, with no lag.
                transition: playing ? "transform 180ms linear" : "none",
              }}
            />
          </div>
          {marks.map((m) => (
            <span
              key={m.i}
              aria-hidden
              style={{ left: `${position(m.i)}%`, background: m.color, opacity: m.i < cursor ? 1 : 0.45 }}
              className="pointer-events-none absolute top-1.5 h-4 w-[3px] -translate-x-1/2 rounded-full"
            />
          ))}
          {hover ? (
            <span
              aria-hidden
              className="pointer-events-none absolute top-full z-20 -translate-x-1/2 whitespace-nowrap rounded border border-rule-bright bg-panel px-2 py-1 text-[0.75rem] text-ink"
              style={{ left: hover.x }}
            >
              {hover.text}
            </span>
          ) : null}
          <input
            type="range"
            min={0}
            max={n}
            step={1}
            value={cursor}
            onChange={(e) => setCursor(Number(e.target.value))}
            aria-label="Campaign timeline"
            aria-valuetext={`Event ${cursor} of ${n}${current ? `, ${humanizeEvent(current.body.type)}` : ""}`}
            className="absolute inset-x-0 top-0 h-7 w-full cursor-pointer appearance-none bg-transparent
              [&::-webkit-slider-runnable-track]:h-7 [&::-webkit-slider-runnable-track]:bg-transparent
              [&::-webkit-slider-thumb]:mt-1.5 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:w-2 [&::-webkit-slider-thumb]:appearance-none
              [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-accent
              [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:w-2 [&::-moz-range-thumb]:rounded-full
              [&::-moz-range-thumb]:border-none [&::-moz-range-thumb]:bg-accent
              [&::-moz-range-track]:bg-transparent"
          />
        </div>

        <span className="num w-12 text-right text-[0.8125rem] text-ink-dim" title="Time into the original run">
          {fmtClock(lastT)}
        </span>
        <Button
          size="sm"
          onClick={() => setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length])}
          aria-label={`Replay speed ${speed}×`}
          title="Change replay speed"
          className="min-w-[3.25rem]"
        >
          {speed}×
        </Button>
      </div>
      <AgentLoop />
    </div>
  );
}
