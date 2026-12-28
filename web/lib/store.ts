"use client";

/**
 * Campaign store. Holds the raw event log and a cursor; everything the UI
 * draws is `stateAt(events, cursor)`. Because the UI is a pure function of the
 * log, scrubbing is just moving the cursor.
 */

import { create } from "zustand";
import type { Artifact, Event } from "@/lib/contracts";
import {
  EMPTY_STATE,
  type CampaignState,
  createSnapshotCache,
  stateAt,
} from "@/lib/campaign-state";
import {
  type CampaignSource,
  type CampaignSummary,
  type StreamHandle,
  detectSource,
  staticSource,
} from "@/lib/sources";
import { nextStep } from "@/lib/pacing";
import type { ViewName } from "@/lib/views";

export const TABS = ["hypotheses", "evidence", "notebook", "proposal", "run"] as const;
export type TabName = (typeof TABS)[number];

// --------------------------------------------------------------------------
// Store
// --------------------------------------------------------------------------

export type SourceStatus = "idle" | "detecting" | "ready" | "error";

interface CampaignStore {
  source: CampaignSource | null;
  /** whichever source actually provided the loaded log — artifacts follow it */
  artifactSource: CampaignSource | null;
  sourceStatus: SourceStatus;
  campaigns: CampaignSummary[];

  campaignId: string | null;
  events: Event[];
  cursor: number;
  state: CampaignState;
  loading: boolean;
  loadError: string | null;

  playing: boolean;
  speed: number;
  /** follow the stream tail (live/API mode) */
  follow: boolean;

  /** which section of the reading pane is open */
  tab: TabName;
  setTab: (tab: TabName) => void;
  view: ViewName;
  /** camera flythrough of the chemical-space cloud (agent F drives the camera) */
  flythrough: boolean;
  selectedCandidateId: string | null;
  selectedHypothesisId: string | null;

  /** resolved artifact payloads, by artifact id */
  artifactPayloads: Record<string, unknown>;

  /** the results-first landing card shown over the dashboard on arrival */
  intro: boolean;
  tour: boolean;
  tourStep: number;
  tourCaption: { title: string; body: string } | null;

  /** set when a live campaign was refused — the charming public-demo notice */
  publicDemoNotice: boolean;

  init: () => Promise<void>;
  loadCampaign: (
    id: string,
    opts?: { cursor?: number; play?: boolean; live?: boolean },
  ) => Promise<void>;
  setCursor: (cursor: number) => void;
  stepBy: (delta: number) => void;
  play: () => void;
  pause: () => void;
  toggle: () => void;
  setSpeed: (speed: number) => void;
  restart: () => void;
  jumpToEnd: () => void;
  /** move the cursor to just after the first event matching a predicate */
  jumpToEvent: (match: (e: Event) => boolean) => boolean;
  setView: (view: ViewName) => void;
  setFlythrough: (on: boolean) => void;
  selectCandidate: (id: string | null) => void;
  selectHypothesis: (id: string | null) => void;
  ensureArtifact: (artifact: Artifact) => void;
  requestCampaign: (goal: string) => Promise<void>;
  dismissNotice: () => void;
  setIntro: (on: boolean) => void;
  setTour: (on: boolean) => void;
  setTourCaption: (c: { title: string; body: string } | null, step: number) => void;
}

const cache = createSnapshotCache(6);
let playTimer: ReturnType<typeof setTimeout> | null = null;
let stream: StreamHandle | null = null;
const inflightArtifacts = new Set<string>();

function clearTimer() {
  if (playTimer !== null) {
    clearTimeout(playTimer);
    playTimer = null;
  }
}

export const useCampaign = create<CampaignStore>((set, get) => {
  /** schedule the next event, honouring the pacing floors */
  function schedule() {
    clearTimer();
    const { playing, events, cursor, speed } = get();
    if (!playing) return;
    if (cursor >= events.length) {
      // in API mode new events may still arrive; keep waiting
      if (get().source?.kind === "api" && !get().state.completed) {
        playTimer = setTimeout(schedule, 200);
      } else {
        set({ playing: false });
      }
      return;
    }
    const step = nextStep(events, cursor);
    playTimer = setTimeout(() => {
      const s = get();
      if (!s.playing) return;
      const c = Math.min(s.cursor + step.count, s.events.length);
      set({ cursor: c, state: stateAt(s.events, c, cache) });
      schedule();
    }, step.delayMs / Math.max(0.1, speed));
  }

  return {
    source: null,
    artifactSource: null,
    sourceStatus: "idle",
    campaigns: [],
    campaignId: null,
    events: [],
    cursor: 0,
    state: EMPTY_STATE,
    loading: false,
    loadError: null,
    playing: false,
    speed: 1,
    follow: true,
    tab: "hypotheses",
    view: "structure",
    flythrough: false,
    selectedCandidateId: null,
    selectedHypothesisId: null,
    artifactPayloads: {},
    intro: false,
    tour: false,
    tourStep: -1,
    tourCaption: null,
    publicDemoNotice: false,

    async init() {
      if (get().sourceStatus !== "idle") return;
      set({ sourceStatus: "detecting" });
      const source = await detectSource();
      let campaigns: CampaignSummary[] = [];
      try {
        campaigns = await source.listCampaigns();
      } catch {
        // an API that answered /api/campaigns but then failed: fall back
        const fallback = staticSource();
        try {
          campaigns = await fallback.listCampaigns();
          set({ source: fallback, sourceStatus: "ready", campaigns });
          return;
        } catch {
          set({ sourceStatus: "error", loadError: "no campaigns available" });
          return;
        }
      }
      set({ source, sourceStatus: "ready", campaigns });
    },

    async loadCampaign(id, opts) {
      clearTimer();
      stream?.close();
      stream = null;
      const source = get().source ?? staticSource();
      set({
        campaignId: id,
        artifactSource: null,
        loading: true,
        loadError: null,
        events: [],
        cursor: 0,
        state: EMPTY_STATE,
        playing: false,
        artifactPayloads: {},
        selectedCandidateId: null,
        selectedHypothesisId: null,
      });
      try {
        // Recorded campaigns ship as files, and the client-side pacer is what
        // makes the scrubber and the tour work. Server-paced SSE replays the
        // recorded timestamps raw, which drops whole bursts of events into one
        // frame — so always prefer the full log when one exists, whatever the
        // detected source is, and keep streaming for genuinely live campaigns.
        const files = staticSource();
        let log: Event[] | null = null;
        let artifactsFrom: CampaignSource = source;
        if (!opts?.live) {
          try {
            log = await files.fetchLog(id);
            if (log) artifactsFrom = files;
          } catch {
            log = null;
          }
          if (!log) log = await source.fetchLog(id);
        }
        if (log) {
          set({ artifactSource: artifactsFrom });
          const cursor =
            opts?.cursor === undefined
              ? 0
              : Math.max(0, Math.min(opts.cursor, log.length));
          set({
            events: log,
            cursor,
            state: stateAt(log, cursor, cache),
            loading: false,
          });
          if (opts?.play) {
            set({ playing: true });
            schedule();
          }
        } else if (opts?.live ? source.subscribeLive : source.subscribe) {
          // genuinely live campaign: append and follow the stream tail
          const open = opts?.live ? source.subscribeLive! : source.subscribe!;
          set({ loading: false, artifactSource: source });
          stream = open(id, {
            onEvent: (event) => {
              const s = get();
              if (s.events.some((e) => e.seq === event.seq)) return;
              const events = [...s.events, event];
              const cursor = s.follow ? events.length : s.cursor;
              set({ events, cursor, state: stateAt(events, cursor, cache) });
            },
            onError: (message) => set({ loadError: message }),
          });
        } else {
          set({ loading: false, loadError: "this source cannot read campaigns" });
        }
      } catch (err) {
        set({
          loading: false,
          loadError: err instanceof Error ? err.message : "failed to load campaign",
        });
      }
    },

    setCursor(cursor) {
      const { events } = get();
      const c = Math.max(0, Math.min(Math.round(cursor), events.length));
      set({ cursor: c, state: stateAt(events, c, cache), follow: c >= events.length });
    },

    stepBy(delta) {
      get().setCursor(get().cursor + delta);
      if (get().playing) {
        set({ playing: false });
        clearTimer();
      }
    },

    play() {
      const { events, cursor } = get();
      if (events.length === 0) return;
      if (cursor >= events.length) {
        set({ cursor: 0, state: EMPTY_STATE });
      }
      set({ playing: true });
      schedule();
    },

    pause() {
      clearTimer();
      set({ playing: false });
    },

    toggle() {
      if (get().playing) get().pause();
      else get().play();
    },

    setSpeed(speed) {
      set({ speed });
      if (get().playing) schedule();
    },

    restart() {
      clearTimer();
      set({ cursor: 0, state: EMPTY_STATE, playing: true });
      schedule();
    },

    jumpToEnd() {
      const { events } = get();
      clearTimer();
      set({
        playing: false,
        cursor: events.length,
        state: stateAt(events, events.length, cache),
        follow: true,
      });
    },

    jumpToEvent(match) {
      const { events } = get();
      const i = events.findIndex(match);
      if (i < 0) return false;
      get().setCursor(i + 1);
      return true;
    },

    setTab(tab) {
      set({ tab });
    },

    setView(view) {
      // flythrough only means anything in the chemical-space view
      set({ view, flythrough: view === "space" ? get().flythrough : false });
    },

    setFlythrough(on) {
      set({ flythrough: on });
    },

    selectCandidate(id) {
      set({ selectedCandidateId: id });
    },

    selectHypothesis(id) {
      set({ selectedHypothesisId: id });
    },

    ensureArtifact(artifact) {
      const { artifactPayloads, artifactSource, source, campaignId } = get();
      if (artifact.id in artifactPayloads) return;
      if (inflightArtifacts.has(artifact.id)) return;
      if (!campaignId) return;
      const src = artifactSource ?? source ?? staticSource();
      inflightArtifacts.add(artifact.id);
      src
        .loadArtifact(campaignId, artifact)
        .then((payload) => {
          set((s) => ({
            artifactPayloads: { ...s.artifactPayloads, [artifact.id]: payload },
          }));
        })
        .catch(() => {
          // a missing artifact must never blank the scene
          set((s) => ({
            artifactPayloads: { ...s.artifactPayloads, [artifact.id]: null },
          }));
        })
        .finally(() => inflightArtifacts.delete(artifact.id));
    },

    async requestCampaign(goal) {
      const source = get().source ?? staticSource();
      try {
        const { campaign_id } = await source.startCampaign(goal);
        await get().loadCampaign(campaign_id, { play: true, live: true });
      } catch {
        // no backend, or one that refuses live runs: same deliberate answer
        set({ publicDemoNotice: true });
      }
    },

    dismissNotice() {
      set({ publicDemoNotice: false });
    },

    setIntro(on) {
      set({ intro: on });
    },

    setTour(on) {
      set({ tour: on, tourStep: on ? 0 : -1, tourCaption: on ? get().tourCaption : null });
    },

    setTourCaption(c, step) {
      set({ tourCaption: c, tourStep: step });
    },
  };
});

/** Teardown for hot reloads and route changes. */
export function disposeCampaignStore() {
  clearTimer();
  stream?.close();
  stream = null;
}
