"use client";

/**
 * The 3D region. This owns the single <Canvas>, the OrbitControls and the
 * camera; the views render inside it and bring none of those.
 */

import { useEffect, useMemo, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { Button } from "@/components/ui/Bits";
import { ErrorBoundary } from "@/components/ui/ErrorBoundary";
import { stateAt } from "@/lib/campaign-state";
import { useCampaign } from "@/lib/store";
import { VIEWS, type ViewName, viewAvailable } from "@/lib/views";
import { FitOnChange, FrameToSphere } from "./framing";
import { useScene } from "./useScene";

/** `bare` is the landing card's version: the scene alone, no controls. */
export function Viewer({ bare = false }: { bare?: boolean }) {
  const state = useCampaign((s) => s.state);
  const events = useCampaign((s) => s.events);
  const view = useCampaign((s) => s.view);
  const setView = useCampaign((s) => s.setView);
  const selected = useCampaign((s) => s.selectedCandidateId);
  const flythrough = useCampaign((s) => s.flythrough);
  const setFlythrough = useCampaign((s) => s.setFlythrough);
  const [frameIndex, setFrameIndex] = useState<number | null>(null);
  const scene = useScene(frameIndex);
  useEffect(() => {
    if (view !== "trajectory") setFrameIndex(null);
  }, [view]);

  // Offer only the views this campaign ever produces data for.
  const views = useMemo(() => {
    const end = stateAt(events, events.length);
    return VIEWS.filter((v) => viewAvailable(end, v.name, null));
  }, [events]);

  return (
    <section id="panel-viewer" aria-label="3D viewer" className="relative flex h-full min-h-0 flex-col">
      {bare ? null : (
        <div
          role="tablist"
          aria-label="3D views"
          className="no-print flex shrink-0 gap-1.5 overflow-x-auto px-4 pt-3 pb-2 sm:px-6"
        >
          {views.map((v) => {
            const ok = viewAvailable(state, v.name, selected);
            return (
              <Button
                key={v.name}
                size="sm"
                role="tab"
                aria-selected={view === v.name}
                aria-label={v.label}
                active={view === v.name}
                disabled={!ok}
                title={ok ? v.blurb : "Not reached yet in this replay"}
                onClick={() => setView(v.name as ViewName)}
              >
                {v.short}
              </Button>
            );
          })}
          {view === "space" && viewAvailable(state, "space", selected) ? (
            <Button size="sm" active={flythrough} onClick={() => setFlythrough(!flythrough)}>
              Fly through
            </Button>
          ) : null}
        </div>
      )}

      {!bare && view === "trajectory" && scene.frameCount && scene.frameCount > 1 ? (
        <div className="no-print flex shrink-0 items-center gap-3 px-4 py-1.5 sm:px-6">
          <Button
            size="sm"
            active={frameIndex === null}
            onClick={() => setFrameIndex(frameIndex === null ? 0 : null)}
            title={frameIndex === null ? "Pause the hop" : "Play the hop"}
          >
            {frameIndex === null ? "Playing" : "Play"}
          </Button>
          <input
            type="range"
            min={0}
            max={scene.frameCount - 1}
            step={0.01}
            value={frameIndex ?? 0}
            aria-label="Migration path frame"
            onChange={(e) => setFrameIndex(Number(e.target.value))}
            className="h-1 flex-1 cursor-pointer appearance-none rounded-full bg-rule
              [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:w-1.5
              [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-sm
              [&::-webkit-slider-thumb]:bg-accent
              [&::-moz-range-thumb]:h-3 [&::-moz-range-thumb]:w-1.5
              [&::-moz-range-thumb]:rounded-sm [&::-moz-range-thumb]:border-none
              [&::-moz-range-thumb]:bg-accent"
          />
          <span className="num w-20 text-right text-[0.6875rem] text-ink-faint">
            {frameIndex === null
              ? `${scene.frameCount} frames`
              : `${frameIndex.toFixed(2)} / ${scene.frameCount - 1}`}
          </span>
        </div>
      ) : null}

      {/* `isolate` keeps drei's very high Html z-indexes (axis labels, energy
          card) inside the viewer, so they cannot paint over the sticky
          timeline when the page scrolls. */}
      <div className="relative isolate min-h-0 flex-1">
        <ErrorBoundary label="viewer">
          <Canvas
            dpr={[1, 1.75]}
            gl={{ antialias: true, powerPreference: "high-performance" }}
            camera={{ fov: 42, position: [12, 9, 16] }}
            onCreated={({ gl }) => gl.setClearColor("#06080c")}
          >
            {/* Only light the scenes that are not already lit by their own
                component, or agent F's views blow out. */}
            {scene.selfLit ? null : (
              <>
                <ambientLight intensity={0.65} />
                <directionalLight position={[8, 14, 10]} intensity={1.1} />
                <directionalLight position={[-10, -6, -8]} intensity={0.35} />
              </>
            )}
            {/* A component that drives the camera (the flythrough) must not
                fight OrbitControls for it. */}
            <OrbitControls
              enableDamping
              dampingFactor={0.09}
              makeDefault
              // On the landing card the page must still scroll over the scene.
              enableZoom={!bare}
              enabled={!scene.drivesCamera}
            />
            {scene.framing && !scene.drivesCamera ? (
              <FrameToSphere
                key={`${view}:${scene.signature}`}
                sphere={scene.framing}
              />
            ) : null}
            <FitOnChange
              signature={`${view}:${scene.signature}`}
              active={!scene.drivesCamera && !scene.framing}
              margin={scene.margin}
            >
              {scene.node}
            </FitOnChange>
          </Canvas>
        </ErrorBoundary>

        {scene.node === null ? (
          <div key="empty" className="pointer-events-none absolute inset-0 flex items-center justify-center p-6 text-center">
            <p className="max-w-sm text-[0.8125rem] leading-relaxed text-ink-faint">
              {state.completed ? "Loading the structure…" : "This view fills in as the campaign produces the data for it."}
            </p>
          </div>
        ) : scene.caption ? (
          <div key="caption" className="pointer-events-none absolute inset-x-4 bottom-3 flex items-end justify-between gap-3 text-[0.8125rem] text-ink-faint sm:inset-x-6">
            <span>
              {scene.caption}
            </span>
            <span className="hidden shrink-0 sm:inline">Drag to turn</span>
          </div>
        ) : null}
      </div>
    </section>
  );
}
