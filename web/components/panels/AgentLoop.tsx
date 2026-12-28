"use client";

import { useMemo } from "react";
import type { Event } from "@/lib/contracts";
import { AUTHOR_COLOR } from "@/lib/design";
import { useCampaign } from "@/lib/store";

/** The loop the campaign runs, in order. */
const STAGES = [
  { id: "strategist", label: "Strategist", does: "proposes a hypothesis and candidates" },
  { id: "skeptic", label: "Skeptic", does: "vetoes bad candidates before compute is spent" },
  { id: "scorers", label: "Physics", does: "measures each candidate with ML potentials" },
  { id: "analyst", label: "Analyst", does: "holds the hypothesis to its own test" },
  { id: "controller", label: "Controller", does: "decides what to do next" },
] as const;

type StageId = (typeof STAGES)[number]["id"];

const STAGE_COLOR: Record<StageId, string> = {
  strategist: AUTHOR_COLOR.strategist,
  skeptic: AUTHOR_COLOR.skeptic,
  scorers: "#38bdf8",
  analyst: AUTHOR_COLOR.analyst,
  controller: AUTHOR_COLOR.controller,
};

function stageOf(e: Event): StageId | null {
  const b = e.body;
  switch (b.type) {
    case "spec.created":
    case "hypothesis.proposed":
    case "candidates.generated":
      return "strategist";
    case "skeptic.reviewed":
      return "skeptic";
    case "scoring.started":
    case "measurement.recorded":
    case "artifact.created":
    case "embedding.updated":
      return "scorers";
    case "analyst.verdict":
    case "pareto.updated":
      return "analyst";
    case "controller.decision":
    case "proposal.created":
    case "ledger.updated":
      return "controller";
    case "notebook.delta":
      return b.author === "system" ? null : (b.author as StageId);
    default:
      return null;
  }
}

/**
 * Which agent is working right now, as a lit-up step in the loop. Reads the
 * most recent event that belongs to a stage.
 */
export function AgentLoop() {
  const events = useCampaign((s) => s.events);
  const cursor = useCampaign((s) => s.cursor);
  const playing = useCampaign((s) => s.playing);
  const completed = useCampaign((s) => s.state.completed);

  const active = useMemo(() => {
    for (let i = cursor - 1; i >= 0; i--) {
      const s = stageOf(events[i]);
      if (s) return s;
    }
    return null;
  }, [events, cursor]);

  if (events.length === 0) return null;

  return (
    <ol aria-label="Agents" className="flex flex-wrap items-center gap-x-6 gap-y-1">
      {STAGES.map((s) => {
        const on = !completed && s.id === active;
        return (
          <li
            key={s.id}
            aria-current={on ? "step" : undefined}
            title={s.does}
            className={`flex items-center gap-2 text-[0.8125rem] transition-colors ${on ? "text-ink" : "text-ink-faint"}`}
          >
            <span
              aria-hidden
              className={`h-2 w-2 rounded-full ${on && playing ? "agent-pulse" : ""}`}
              style={{ background: STAGE_COLOR[s.id], color: STAGE_COLOR[s.id], opacity: on || completed ? 1 : 0.4 }}
            />
            {s.label}
          </li>
        );
      })}
    </ol>
  );
}
