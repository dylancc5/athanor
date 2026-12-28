"use client";

import { useState } from "react";
import { Panel, EmptyNote } from "@/components/ui/Panel";
import { Button, Chip } from "@/components/ui/Bits";
import { leadSentence } from "@/lib/format";
import { candidateLabels } from "@/lib/campaign-state";
import { useCampaign } from "@/lib/store";

function Section({
  heading,
  items,
  ordered,
}: {
  heading: string;
  items: string[];
  ordered?: boolean;
}) {
  if (items.length === 0) return null;
  const List = ordered ? "ol" : "ul";
  return (
    <section className="flex flex-col gap-1.5">
      <h2
        className="text-[0.9375rem] font-medium text-ink"
      >
        {heading}
      </h2>
      <List className="flex flex-col gap-1.5">
        {items.map((item, i) => (
          <li
            key={i}
            className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-2 text-[0.875rem] leading-relaxed text-ink-dim"
          >
            <span className="num pt-0.5 text-[0.75rem] text-ink-faint">
              {ordered ? `${i + 1}.` : "—"}
            </span>
            <span>{item}</span>
          </li>
        ))}
      </List>
    </section>
  );
}

/** The rest of the summary, folded on screen and always whole in print. */
function Summary({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const rest = text.trim().slice(leadSentence(text).length).trim();
  if (!rest) return null;
  return (
    <div className="flex flex-col items-start gap-2">
      <p className={`text-[0.875rem] leading-relaxed text-ink-dim ${open ? "" : "line-clamp-3 print:line-clamp-none"}`}>
        {rest}
      </p>
      {open || rest.length < 280 ? null : (
        <button type="button" onClick={() => setOpen(true)} className="no-print text-[0.875rem] text-accent">
          Full summary
        </button>
      )}
    </div>
  );
}

export function ProposalPanel() {
  const state = useCampaign((s) => s.state);
  const p = state.proposal;

  return (
    <Panel
      id="panel-proposal"
      title="Lab proposal"
      right={
        p ? (
          <Button
            className="no-print"
            onClick={() => window.print()}
            title="Print or save the proposal as a PDF"
          >
            Print or save PDF
          </Button>
        ) : null
      }
      bodyClassName="print-sheet"
    >
      {!p ? (
        <EmptyNote>
          The campaign closes with a proposal a bench scientist could actually run:
          a synthesis route, a validation protocol, and the results that would prove
          it wrong.
        </EmptyNote>
      ) : (
        <article className="rise-in flex max-w-[78ch] flex-col gap-6">
          <header className="flex flex-col gap-2 border-b border-rule pb-3">
            <h3 className="text-[1.125rem] font-medium leading-snug tracking-tight text-ink">
              {p.title}
            </h3>
            <p className="text-[0.9375rem] leading-relaxed text-ink">{leadSentence(p.summary)}</p>
            <Summary text={p.summary} />
            {p.lead_candidate_ids.length > 0 ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="label">Leads</span>
                {p.lead_candidate_ids.map((id) => (
                  <Chip key={id} color="#38bdf8" tone="outline">
                    {(candidateLabels(state)[id] ?? id)}
                  </Chip>
                ))}
              </div>
            ) : null}
            <p className="print-only num text-[0.75rem] text-ink-faint">
              ATHANOR autonomous research campaign · {state.spec?.title ?? ""} ·{" "}
              {state.candidateIds.length} candidates screened ·{" "}
              {state.measurementLog.length} measurements
            </p>
          </header>

          <Section heading="Synthesis route" items={p.synthesis_route} ordered />
          <Section heading="Validation protocol" items={p.validation_protocol} ordered />
          <Section
            heading="What would prove this wrong"
            items={p.falsification_criteria}
          />
          <Section heading="Caveats and limits" items={p.caveats} />

        </article>
      )}
    </Panel>
  );
}
