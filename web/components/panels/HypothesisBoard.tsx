"use client";

import { useEffect, useRef, useState } from "react";
import { Panel, EmptyNote } from "@/components/ui/Panel";
import { VERDICT_COLOR, VERDICT_LABEL, VETO_LABEL } from "@/lib/design";
import {
  type HypothesisRecord,
  type HypothesisStatus,
  hypothesisList,
} from "@/lib/campaign-state";
import { leadSentence } from "@/lib/format";
import { useCampaign } from "@/lib/store";

/** Remembers which hypotheses just changed verdict, so the card can animate
 *  exactly once when the verdict lands. */
function useJustDecided(records: HypothesisRecord[]) {
  const prev = useRef<Record<string, HypothesisStatus>>({});
  const [flash, setFlash] = useState<string[]>([]);

  useEffect(() => {
    const changed: string[] = [];
    const next: Record<string, HypothesisStatus> = {};
    for (const r of records) {
      next[r.hypothesis.id] = r.status;
      const before = prev.current[r.hypothesis.id];
      if (before && before !== r.status && r.status !== "OPEN") {
        changed.push(r.hypothesis.id);
      }
    }
    prev.current = next;
    if (changed.length === 0) return;
    setFlash(changed);
    const timer = setTimeout(() => setFlash([]), 1200);
    return () => clearTimeout(timer);
  }, [records]);

  return flash;
}

function VerdictBadge({ status, flash }: { status: HypothesisStatus; flash: boolean }) {
  const color = VERDICT_COLOR[status];
  return (
    <span
      style={{ color }}
      className={`inline-flex shrink-0 items-center gap-2 text-[0.875rem] font-medium ${flash ? "verdict-strike" : ""}`}
    >
      <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: color }} />
      {VERDICT_LABEL[status]}
    </span>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-[0.875rem] font-medium text-ink">{label}</dt>
      <dd className="max-w-[72ch] text-[0.875rem] leading-relaxed text-ink-dim">{children}</dd>
    </div>
  );
}

function Verdict({ reasoning }: { reasoning: string }) {
  const lead = leadSentence(reasoning);
  const rest = reasoning.trim().slice(lead.length).trim();
  return (
    <>
      {lead}
      {rest ? (
        <details className="mt-1.5">
          <summary className="cursor-pointer text-accent">Full reasoning</summary>
          <p className="mt-1.5 whitespace-pre-wrap">{rest}</p>
        </details>
      ) : null}
    </>
  );
}

function Card({
  record,
  flash,
  open,
  onOpen,
}: {
  record: HypothesisRecord;
  flash: boolean;
  open: boolean;
  onOpen: () => void;
}) {
  const { hypothesis: h, status } = record;
  const bodyId = `hypothesis-${h.id}`;
  return (
    <article className="border-t border-rule py-4 first:border-t-0 first:pt-0">
      <div className="mb-1.5 flex items-center justify-between gap-3">
        <span className="label">Round {h.round}</span>
        <VerdictBadge status={status} flash={flash} />
      </div>
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={onOpen}
          className={`max-w-[68ch] text-left text-[1rem] leading-relaxed ${
            open ? "cursor-default text-ink" : "line-clamp-2 text-ink-dim hover:text-ink"
          }`}
        >
          {h.statement}
        </button>
      </h3>
      {open ? (
        <dl id={bodyId} className="mt-4 flex flex-col gap-4">
          <Field label="Prediction">{h.prediction}</Field>
          <Field label="Disproved if">{h.falsification_criterion}</Field>
          {record.vetoes.length > 0 ? (
            <Field label="Rejected by the skeptic">
              <ul className="flex flex-col gap-1.5">
                {record.vetoes.map((v, i) => (
                  <li key={i}>
                    <span className="text-ink">{VETO_LABEL[v.category] ?? v.category}.</span> {v.reason}
                  </li>
                ))}
              </ul>
            </Field>
          ) : null}
          {record.verdictReasoning ? (
            <Field label="Verdict">
              <Verdict reasoning={record.verdictReasoning} />
            </Field>
          ) : null}
          {record.heuristics.length > 0 ? (
            <Field label="Learned">
              <ul className="flex list-disc flex-col gap-1.5 pl-4">
                {record.heuristics.map((heu) => (
                  <li key={heu.id}>{heu.text}</li>
                ))}
              </ul>
            </Field>
          ) : null}
        </dl>
      ) : null}
    </article>
  );
}

export function HypothesisBoard() {
  const state = useCampaign((s) => s.state);
  const selected = useCampaign((s) => s.selectedHypothesisId);
  const selectHypothesis = useCampaign((s) => s.selectHypothesis);
  const records = hypothesisList(state);
  const flash = useJustDecided(records);
  const openId = state.hypotheses[selected ?? ""] ? selected : records.at(-1)?.hypothesis.id;

  return (
    <Panel id="panel-hypotheses" title="Hypotheses" soloInTab>
      {records.length === 0 ? (
        <EmptyNote>
          No hypothesis yet. Each one arrives with a prediction and the result that would disprove it.
        </EmptyNote>
      ) : (
        records.map((r) => (
          <Card
            key={r.hypothesis.id}
            record={r}
            flash={flash.includes(r.hypothesis.id)}
            open={openId === r.hypothesis.id}
            onOpen={() => selectHypothesis(r.hypothesis.id)}
          />
        ))
      )}
    </Panel>
  );
}
