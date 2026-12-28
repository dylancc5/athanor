"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { GoalPanel } from "@/components/panels/GoalPanel";
import { Hero } from "@/components/panels/Hero";
import { HypothesisBoard } from "@/components/panels/HypothesisBoard";
import { LedgerPanel } from "@/components/panels/LedgerPanel";
import { MeasurementsTable } from "@/components/panels/MeasurementsTable";
import { Notebook } from "@/components/panels/Notebook";
import { ParetoPanel } from "@/components/panels/ParetoPanel";
import { ReferenceCheck } from "@/components/panels/ReferenceCheck";
import { ProposalPanel } from "@/components/panels/ProposalPanel";
import { Timeline } from "@/components/panels/Timeline";
import { TourOverlay } from "@/components/panels/TourOverlay";
import { VerdictMoment } from "@/components/panels/VerdictMoment";
import { Button } from "@/components/ui/Bits";
import { Splash } from "@/components/ui/Splash";
import { ErrorBoundary } from "@/components/ui/ErrorBoundary";
import { stateAt } from "@/lib/campaign-state";
import { isScripted } from "@/lib/findings";
import { TABS, type TabName, disposeCampaignStore, useCampaign } from "@/lib/store";
import { isViewName } from "@/lib/views";

// WebGL cannot render on the server, and a Canvas in the prerender would
// break the static build.
const Viewer = dynamic(
  () => import("@/components/panels/viewer/Viewer").then((m) => m.Viewer),
  {
    ssr: false,
    loading: () => <p className="p-6 text-[0.875rem] text-ink-faint">Loading the 3D view…</p>,
  },
);

function Header() {
  const campaigns = useCampaign((s) => s.campaigns);
  const campaignId = useCampaign((s) => s.campaignId);
  const loadCampaign = useCampaign((s) => s.loadCampaign);
  const live = useCampaign((s) => s.source?.kind === "api");
  const tour = useCampaign((s) => s.tour);
  const setTour = useCampaign((s) => s.setTour);
  const setIntro = useCampaign((s) => s.setIntro);
  const restart = useCampaign((s) => s.restart);

  return (
    <header className="no-print flex shrink-0 flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-rule px-4 py-3 sm:px-6">
      <h1>
        <button
          type="button"
          onClick={() => setIntro(true)}
          title="Back to the result"
          className="font-mono text-[1rem] tracking-[0.24em] text-ink"
        >
          ATHANOR
        </button>
      </h1>
      <div className="flex min-w-0 flex-wrap items-center gap-3">
        {live ? <span className="label">Connected to a live backend</span> : null}
        <select
          aria-label="Campaign"
          value={campaignId ?? ""}
          onChange={(e) => void loadCampaign(e.target.value, { play: true })}
          className="min-w-0 rounded border border-rule bg-panel px-2.5 py-1.5 text-[0.8125rem] text-ink hover:border-rule-bright"
        >
          {campaigns.some((c) => c.id === campaignId) ? null : <option value={campaignId ?? ""}>New campaign</option>}
          {campaigns.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>
        <Button
          size="sm"
          active={tour}
          onClick={() => {
            setTour(!tour);
            if (!tour) restart();
          }}
        >
          Guided tour
        </Button>
      </div>
    </header>
  );
}

const TAB_LABEL: Record<TabName, string> = {
  hypotheses: "Hypotheses",
  evidence: "Evidence",
  notebook: "Notebook",
  proposal: "Lab proposal",
  run: "Run details",
};

function ReadingPane() {
  const tab = useCampaign((s) => s.tab);
  const setTab = useCampaign((s) => s.setTab);
  const goal = useCampaign((s) => s.state.goal);
  const events = useCampaign((s) => s.events);
  const scripted = useMemo(() => isScripted(stateAt(events, events.length)), [events]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (step === 0) return;
    e.preventDefault();
    const next = TABS[(TABS.indexOf(tab) + step + TABS.length) % TABS.length];
    setTab(next);
    document.getElementById(`tab-${next}`)?.focus();
  };

  return (
    <div className="flex min-h-0 min-w-0 flex-col lg:border-r lg:border-rule">
      <div className="no-print flex flex-col gap-1 px-4 pt-5 pb-4 sm:px-6">
        <p className="max-w-[60ch] text-[1.0625rem] leading-snug text-ink">
          {goal ?? "The campaign starts with a goal in one sentence."}
        </p>
        {scripted ? (
          <p className="label">The agents&apos; text in this run was scripted. The physics is real.</p>
        ) : null}
      </div>
      <div
        role="tablist"
        aria-label="Campaign record"
        onKeyDown={onKeyDown}
        className="no-print flex shrink-0 gap-5 overflow-x-auto border-b border-rule px-4 sm:px-6"
      >
        {TABS.map((t) => (
          <button
            key={t}
            id={`tab-${t}`}
            type="button"
            role="tab"
            aria-selected={tab === t}
            aria-controls="reading"
            tabIndex={tab === t ? 0 : -1}
            onClick={() => setTab(t)}
            className={`-mb-px shrink-0 border-b-2 pb-2.5 text-[0.875rem] transition-colors ${
              tab === t ? "border-accent text-ink" : "border-transparent text-ink-faint hover:text-ink"
            }`}
          >
            {TAB_LABEL[t]}
          </button>
        ))}
      </div>
      <div
        id="reading"
        role="tabpanel"
        aria-labelledby={`tab-${tab}`}
        tabIndex={0}
        className="flex min-h-0 flex-1 flex-col gap-10 px-4 py-5 sm:px-6 lg:overflow-y-auto"
      >
        {tab === "hypotheses" ? <HypothesisBoard /> : null}
        {tab === "evidence" ? (
          <>
            <ReferenceCheck />
            <MeasurementsTable />
            <ParetoPanel />
          </>
        ) : null}
        {tab === "notebook" ? <Notebook /> : null}
        {tab === "proposal" ? <ProposalPanel /> : null}
        {tab === "run" ? (
          <>
            <GoalPanel />
            <LedgerPanel />
          </>
        ) : null}
      </div>
    </div>
  );
}

/**
 * Transport shortcuts. Deliberately not bound while focus is inside a field
 * or on a control that already owns the key — Space on a focused button must
 * still press that button, and the arrows must still move a focused slider.
 */
function useTransportKeys() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return;
      const el = e.target as HTMLElement | null;
      const tag = el?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el?.isContentEditable) {
        return;
      }
      const onControl = tag === "BUTTON" || tag === "A" || el?.getAttribute("role") === "button";
      // arrows move between tabs while one has focus
      if (el?.getAttribute("role") === "tab" && e.key.startsWith("Arrow")) return;
      const s = useCampaign.getState();
      if (s.events.length === 0) return;

      if (e.key === " " && !onControl) {
        e.preventDefault();
        s.toggle();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        s.stepBy(-1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        s.stepBy(1);
      } else if (e.key === "Home") {
        e.preventDefault();
        s.restart();
      } else if (e.key === "End") {
        e.preventDefault();
        s.jumpToEnd();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}

/**
 * Reads `?campaign=&seq=&tab=&view=&tour=1&intro=0` once, then keeps the URL in step.
 * A plain visit lands on the results card with the dashboard parked at the end
 * of the log behind it; a deep link to a moment or the tour skips the card.
 */
function useDeepLink() {
  const params = useSearchParams();
  const sourceStatus = useCampaign((s) => s.sourceStatus);
  const campaigns = useCampaign((s) => s.campaigns);
  const loadCampaign = useCampaign((s) => s.loadCampaign);
  const setView = useCampaign((s) => s.setView);
  const setTab = useCampaign((s) => s.setTab);
  const setTour = useCampaign((s) => s.setTour);
  const setIntro = useCampaign((s) => s.setIntro);
  const applied = useRef(false);

  // restore
  useEffect(() => {
    if (applied.current || sourceStatus !== "ready" || campaigns.length === 0) return;
    applied.current = true;

    const wanted = params.get("campaign");
    const id = campaigns.find((c) => c.id === wanted)?.id ?? campaigns[0].id;
    const view = params.get("view");
    const seqParam = params.get("seq");
    const wantTour = params.get("tour") === "1";
    const wantIntro = !wantTour && seqParam === null && params.get("intro") !== "0";

    if (isViewName(view)) setView(view);
    const tab = TABS.find((t) => t === params.get("tab"));
    if (tab) setTab(tab);
    if (wantIntro) setIntro(true);

    void loadCampaign(id, { play: wantTour }).then(() => {
      if (wantIntro) useCampaign.getState().jumpToEnd();
      if (seqParam !== null) {
        const seq = Number(seqParam);
        if (Number.isFinite(seq)) {
          const { events, setCursor } = useCampaign.getState();
          // `seq` is the event's seq, not its array index
          let cursor = 0;
          for (let i = 0; i < events.length; i++) {
            if (events[i].seq <= seq) cursor = i + 1;
            else break;
          }
          setCursor(cursor);
        }
      }
      if (wantTour) setTour(true);
    });
  }, [sourceStatus, campaigns, params, loadCampaign, setView, setTab, setTour, setIntro]);

  // keep the address bar shareable while paused
  const campaignId = useCampaign((s) => s.campaignId);
  const cursor = useCampaign((s) => s.cursor);
  const view = useCampaign((s) => s.view);
  const tab = useCampaign((s) => s.tab);
  const playing = useCampaign((s) => s.playing);
  const events = useCampaign((s) => s.events);
  const intro = useCampaign((s) => s.intro);

  useEffect(() => {
    // While the landing card is up the address stays bare, so a reload lands
    // on the card again instead of deep-linking past it.
    if (!applied.current || playing || intro || !campaignId) return;
    const next = new URLSearchParams(window.location.search);
    next.set("campaign", campaignId);
    next.set("view", view);
    next.set("tab", tab);
    if (cursor > 0 && events[cursor - 1]) next.set("seq", String(events[cursor - 1].seq));
    else next.delete("seq");
    window.history.replaceState(null, "", `?${next.toString()}`);
  }, [campaignId, cursor, view, tab, playing, intro, events]);
}

export function AppShell() {
  const init = useCampaign((s) => s.init);
  const loadError = useCampaign((s) => s.loadError);
  const intro = useCampaign((s) => s.intro);
  useDeepLink();
  useTransportKeys();

  useEffect(() => {
    void init();
    return () => disposeCampaignStore();
  }, [init]);

  const settled = useCampaign(
    (s) =>
      s.events.length > 0 ||
      s.loadError !== null ||
      (s.sourceStatus === "ready" && s.campaigns.length === 0),
  );
  const [started, setStarted] = useState(false);
  if (settled && !started) setStarted(true);
  if (!started) return <Splash />;

  return (
    <div className="flex min-h-dvh flex-col bg-ground lg:h-dvh">
      <a href="#main" className="skip-link">
        Skip to the campaign
      </a>
      <Header />
      <Timeline />

      {loadError ? (
        <p role="alert" className="no-print shrink-0 border-b border-rule px-4 py-2 text-[0.875rem] text-refuted sm:px-6">
          {loadError}. Reload the page, or pick another campaign.
        </p>
      ) : null}

      <main id="main" tabIndex={-1} className="flex min-h-0 flex-1 focus:outline-none">
        <div
          id="dashboard"
          className="grid min-h-0 w-full min-w-0 grid-cols-1 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)]"
        >
          <ReadingPane />
          <div className="order-first h-[42vh] min-w-0 border-b border-rule lg:order-none lg:h-auto lg:border-b-0">
            {/* the landing card runs its own viewer; one WebGL context at a time */}
            {intro ? null : (
              <ErrorBoundary label="viewer-host">
                <Viewer />
              </ErrorBoundary>
            )}
          </div>
        </div>
      </main>

      <TourOverlay />
      <VerdictMoment />
      <Hero />
    </div>
  );
}
