"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Bits";
import { CHAPTERS, TOUR, beatTitle, chapterOf } from "@/lib/tour";
import { type TabName, useCampaign } from "@/lib/store";

/** Which tab holds each narrated panel. The viewer is always on screen. */
const TAB_OF: Record<string, TabName> = {
  "panel-goal": "run",
  "panel-ledger": "run",
  "panel-hypotheses": "hypotheses",
  "panel-measurements": "evidence",
  "panel-pareto": "evidence",
  "panel-notebook": "notebook",
  "panel-proposal": "proposal",
};

/**
 * Dims every panel except the one being narrated. Pass null to light them all.
 * Done on the DOM rather than through React so no panel has to know about it.
 */
function spotlight(id: string | null) {
  const root = document.getElementById("dashboard");
  if (!root) return;
  for (const el of root.querySelectorAll('[id^="panel-"]')) el.classList.remove("is-spot");
  if (id === null) {
    root.dataset.spotlight = "off";
    return;
  }
  document.getElementById(id)?.classList.add("is-spot");
  root.dataset.spotlight = "on";
}

/**
 * Drives itself through the campaign: watches the cursor, fires the first
 * matching beat, switches panels and 3D views, holds the replay while the
 * caption is on screen, then lets it run on. No interaction needed.
 */
/**
 * How long to hold a tour beat. Defaults to the beat's own `dwellMs`, but the
 * screen recorder can override per beat via `window.__athanorDwell` so the
 * footage lands on the narration without being retimed afterwards.
 */
function dwellFor(id: string, fallback: number): number {
  const table = (window as unknown as { __athanorDwell?: Record<string, number> })
    .__athanorDwell;
  const v = table?.[id];
  return typeof v === "number" && Number.isFinite(v) && v > 0 ? v : fallback;
}

export function TourOverlay() {
  const tour = useCampaign((s) => s.tour);
  const events = useCampaign((s) => s.events);
  const cursor = useCampaign((s) => s.cursor);
  const state = useCampaign((s) => s.state);
  const caption = useCampaign((s) => s.tourCaption);
  const tourStep = useCampaign((s) => s.tourStep);
  const setTourCaption = useCampaign((s) => s.setTourCaption);
  const setTour = useCampaign((s) => s.setTour);
  const setView = useCampaign((s) => s.setView);
  const setTab = useCampaign((s) => s.setTab);
  const pause = useCampaign((s) => s.pause);
  const play = useCampaign((s) => s.play);

  const fired = useRef<Set<string>>(new Set());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [holding, setHolding] = useState(false);

  // Publish tour progress for the screen recorder (video/record.mjs), which
  // waits on this rather than guessing a duration — so a take always covers
  // the whole tour and stops once it is genuinely finished.
  useEffect(() => {
    const atEnd = events.length > 0 && cursor >= events.length;
    (window as unknown as { __athanorTour?: unknown }).__athanorTour = {
      state: tour ? (atEnd ? "done" : "running") : "idle",
      step: tourStep,
      steps: TOUR.length,
      caption: caption ? `${caption.title} — ${caption.body}` : "",
      cursor,
      events: events.length,
    };
  }, [tour, tourStep, caption, cursor, events.length]);

  // reset when the tour restarts or the campaign changes
  useEffect(() => {
    if (!tour) {
      fired.current = new Set();
      setHolding(false);
      spotlight(null);
    }
  }, [tour]);

  useEffect(() => {
    fired.current = new Set();
  }, [events]);

  useEffect(() => {
    if (!tour || cursor === 0 || holding) return;
    const event = events[cursor - 1];
    if (!event) return;

    const beat = TOUR.find(
      (b) => !fired.current.has(b.id) && b.match(event, state),
    );
    if (!beat) return;

    fired.current.add(beat.id);
    const body = beat.body(state, event);
    if (!body) return;

    if (beat.view) setView(beat.view);
    const focus = beat.focus ?? null;
    if (focus && TAB_OF[focus]) setTab(TAB_OF[focus]);
    // The tab's content mounts on the next render, so find the panel after it.
    requestAnimationFrame(() => {
      if (focus) {
        document.getElementById(focus)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
      spotlight(focus);
    });
    setTourCaption({ title: beatTitle(beat, event), body }, TOUR.indexOf(beat));

    // hold the replay for as long as the caption needs to be read
    pause();
    setHolding(true);
    timer.current = setTimeout(() => {
      setHolding(false);
      timer.current = null;
      const s = useCampaign.getState();
      // At the end of the log `play()` rewinds to 0, which would wipe the
      // board under the closing caption. Stop instead.
      if (s.tour && s.cursor < s.events.length) play();
      // `__athanorDwell` lets the screen recorder (video/record.mjs) hold each
      // beat for exactly as long as the narration spends on it, so the cut is
      // aligned to the voice at native playback speed rather than being
      // stretched or frame-held in the edit afterwards.
    }, dwellFor(beat.id, beat.dwellMs));

    // NO cleanup that clears `timer` here. This effect re-runs the moment
    // `setHolding(true)` lands, so a cleanup would cancel the dwell timer it
    // had just set and the tour would freeze on its first caption forever.
    // The timer is cleared when the tour stops and on unmount, below.
    // state is intentionally a dependency: beats can match on derived state
  }, [tour, cursor, events, state, holding, pause, play, setTourCaption, setTab, setView]);

  // Stop any pending dwell when the tour is switched off, and on unmount.
  useEffect(() => {
    if (tour) return;
    if (timer.current !== null) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  }, [tour]);

  useEffect(
    () => () => {
      spotlight(null);
      if (timer.current !== null) {
        clearTimeout(timer.current);
        timer.current = null;
      }
    },
    [],
  );

  if (!tour || !caption) return null;

  // from the store, not the ref — a ref would never re-render the counter
  const chapter = chapterOf(TOUR[tourStep]?.id);

  return (
    <div className="no-print pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-4 pb-5">
      <div
        key={caption.title}
        role="status"
        aria-live="polite"
        className="rise-in pointer-events-auto w-full max-w-3xl border border-rule-bright bg-panel/95 shadow-[0_-8px_40px_rgba(0,0,0,0.55)] backdrop-blur"
      >
        <div className="flex items-start gap-4 px-4 py-3">
          <div className="flex min-w-0 flex-col gap-1.5">
            <ol aria-label="Story chapters" className="hidden flex-wrap items-center gap-1 sm:flex">
              {CHAPTERS.map((c, i) => (
                <li
                  key={c.title}
                  aria-current={i === chapter ? "step" : undefined}
                  className={`flex items-center gap-1.5 text-[0.75rem] transition-colors ${
                    i === chapter ? "text-accent" : i < chapter ? "text-ink-dim" : "text-ink-faint"
                  }`}
                >
                  <span
                    className={`num flex h-4 w-4 items-center justify-center rounded-full border text-[0.625rem] ${
                      i === chapter
                        ? "border-accent bg-accent/20"
                        : i < chapter
                          ? "border-ink-dim/50 bg-ink-dim/10"
                          : "border-rule-bright"
                    }`}
                  >
                    {i < chapter ? "✓" : i + 1}
                  </span>
                  {c.title}
                  {i < CHAPTERS.length - 1 ? (
                    <span aria-hidden className="mx-1 text-ink-faint/40">
                      —
                    </span>
                  ) : null}
                </li>
              ))}
            </ol>
            <p className="text-[0.75rem] text-accent sm:hidden">
              {CHAPTERS[chapter]?.title}, {chapter + 1} of {CHAPTERS.length}
            </p>
            <h3 className="text-[1.125rem] sm:text-[1.25rem] font-medium leading-snug tracking-tight text-ink">
              {caption.title}
            </h3>
            <p className="text-[0.9375rem] leading-relaxed text-ink-dim">{caption.body}</p>
          </div>
          <div className="ml-auto flex shrink-0 flex-col gap-1.5 sm:flex-row">
            <Button
              size="sm"
              onClick={() => {
                if (timer.current !== null) {
                  clearTimeout(timer.current);
                  timer.current = null;
                }
                setHolding(false);
                const s = useCampaign.getState();
                if (s.cursor < s.events.length) play();
              }}
              title="Skip ahead to the next moment"
            >
              Skip
            </Button>
            <Button
              size="sm"
              onClick={() => {
                if (timer.current !== null) {
                  clearTimeout(timer.current);
                  timer.current = null;
                }
                setHolding(false);
                setTour(false);
                setTourCaption(null, -1);
              }}
              title="Leave the tour and explore freely"
            >
              Exit
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
