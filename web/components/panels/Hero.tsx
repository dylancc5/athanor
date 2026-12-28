"use client";

import { useEffect, useMemo } from "react";
import dynamic from "next/dynamic";
import { FindingChart } from "@/components/panels/FindingChart";
import { Button } from "@/components/ui/Bits";
import { ErrorBoundary } from "@/components/ui/ErrorBoundary";
import { stateAt } from "@/lib/campaign-state";
import { findingFor, isScripted } from "@/lib/findings";
import { fmtDuration } from "@/lib/format";
import { useCampaign } from "@/lib/store";

const Viewer = dynamic(
  () => import("@/components/panels/viewer/Viewer").then((m) => m.Viewer),
  { ssr: false },
);

/** The first thing a visitor sees: what this is, what it found, where to go. */
export function Hero() {
  const intro = useCampaign((s) => s.intro);
  const events = useCampaign((s) => s.events);
  const campaigns = useCampaign((s) => s.campaigns);
  const campaignId = useCampaign((s) => s.campaignId);
  const loadCampaign = useCampaign((s) => s.loadCampaign);
  const setIntro = useCampaign((s) => s.setIntro);
  const setTour = useCampaign((s) => s.setTour);
  const restart = useCampaign((s) => s.restart);

  const final = useMemo(() => stateAt(events, events.length), [events]);

  useEffect(() => {
    if (!intro) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIntro(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [intro, setIntro]);

  if (!intro) return null;

  const finding = findingFor(campaignId, final);
  const ledger = final.ledger;
  const scripted = isScripted(final);

  const show = async (id: string) => {
    await loadCampaign(id);
    useCampaign.getState().jumpToEnd();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Campaign result"
      className="no-print fixed inset-0 z-50 overflow-y-auto bg-ground"
    >
      <div className="mx-auto flex min-h-full max-w-[1440px] flex-col px-5 py-6 sm:px-10 sm:py-8">
        <header className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
          <span className="font-mono text-[1rem] tracking-[0.24em] text-ink">ATHANOR</span>
          <div role="group" aria-label="Campaign" className="flex flex-wrap gap-x-5 gap-y-1">
            {campaigns.map((c) => (
              <button
                key={c.id}
                type="button"
                aria-pressed={c.id === campaignId}
                onClick={() => void show(c.id)}
                className={`border-b-2 py-1 text-[0.875rem] transition-colors ${
                  c.id === campaignId
                    ? "border-accent text-ink"
                    : "border-transparent text-ink-faint hover:text-ink"
                }`}
              >
                {c.title}
              </button>
            ))}
          </div>
        </header>

        <div className="grid flex-1 grid-cols-1 items-center gap-10 py-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-14">
          {events.length === 0 ? (
            <p className="text-ink-faint">Loading the recorded campaign…</p>
          ) : (
            <div className="flex min-w-0 flex-col gap-7">
              <p className="max-w-[58ch] text-[1rem] leading-relaxed text-ink-dim">
                An autonomous AI scientist. Claude agents propose a hypothesis, write down what
                would disprove it, then test it with physics models.
              </p>
              <h1 className="max-w-[20ch] text-[2.125rem] font-medium leading-[1.1] tracking-[-0.025em] text-ink sm:text-[3rem]">
                {finding.headline}
              </h1>
              <p className="max-w-[62ch] text-[1rem] leading-relaxed text-ink-dim">
                {finding.explanation}
              </p>
              {finding.chart ? <FindingChart chart={finding.chart} /> : null}
              <div className="flex flex-wrap items-center gap-3">
                <Button
                  tone="primary"
                  className="px-5 py-3.5"
                  onClick={() => {
                    setIntro(false);
                    setTour(true);
                    restart();
                  }}
                >
                  Take the guided tour
                </Button>
                <Button className="px-5 py-3.5" onClick={() => setIntro(false)}>
                  Explore the run
                </Button>
              </div>
              {ledger ? (
                <p className="text-[0.8125rem] leading-relaxed text-ink-faint">
                  {ledger.candidates_generated} candidates, {ledger.candidates_vetoed} rejected by
                  the skeptic, {final.measurementLog.length} measurements,{" "}
                  {fmtDuration(ledger.wall_seconds ?? final.lastT)} on one machine.
                  {scripted ? " The agents' text in this run was scripted; the physics is real." : ""}
                </p>
              ) : null}
            </div>
          )}

          <div className="h-[20rem] min-w-0 sm:h-[28rem] lg:h-[min(38rem,70vh)]">
            <ErrorBoundary label="hero-viewer">
              <Viewer bare />
            </ErrorBoundary>
          </div>
        </div>
      </div>
    </div>
  );
}
