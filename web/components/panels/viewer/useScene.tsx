import { useEffect, useMemo } from "react";
import { candidateLabels, paretoRankMap } from "@/lib/campaign-state";
import { fmtValue } from "@/lib/format";
import { useCampaign } from "@/lib/store";
import {
  artifactForView,
  asFramesPayload,
  asVoidPayload,
  embeddingAxisLabels,
  relaxedStructure,
  scoredObjectives,
} from "@/lib/views";
import {
  type BoundingSphere,
  ChemicalSpace,
  HypothesisTree,
  ParetoSurface,
  StructureView,
  TrajectoryView,
  VoidSurface,
  trajectoryFraming,
} from "./three";

/** Picks the active view and hands it its data. */
interface SceneData {
  node: React.ReactNode;
  /** changes whenever the content changes, so the camera refits */
  signature: string;
  caption: string | null;
  /**
   * Agent F's abstract views each mount their own ambient + two directional
   * lights so they are never black in isolation. The shell must therefore NOT
   * add its own on top, or those scenes blow out. Agent E's structure views
   * carry no lights, so the shell lights those.
   */
  selfLit: boolean;
  /** true when the mounted component drives the camera itself */
  drivesCamera: boolean;
  /**
   * An explicit framing sphere. Agent E's `trajectoryFraming` reserves
   * headroom for the energy card, which a plain content fit crops off the top
   * — and the NEB shot is the hero image of the demo.
   */
  framing?: BoundingSphere;
  /** number of frames, when the scene is a trajectory */
  frameCount?: number;
  /** Bounds fit margin; larger pulls the camera back. */
  margin?: number;
}

/** Drops the bracketed database id from a recorded artifact label. */
const captionOf = (label: string | undefined) => label?.replace(/\s*\[[^\]]*\]/, "") ?? null;

/** `frameIndex` is a fractional frame position, or null while autoplaying. */
export function useScene(frameIndex: number | null): SceneData {
  const state = useCampaign((s) => s.state);
  const view = useCampaign((s) => s.view);
  const flythrough = useCampaign((s) => s.flythrough);
  const selected = useCampaign((s) => s.selectedCandidateId);
  const selectedHypothesis = useCampaign((s) => s.selectedHypothesisId);
  const payloads = useCampaign((s) => s.artifactPayloads);
  const ensureArtifact = useCampaign((s) => s.ensureArtifact);
  const selectCandidate = useCampaign((s) => s.selectCandidate);
  const selectHypothesis = useCampaign((s) => s.selectHypothesis);

  const artifact = artifactForView(state, view, selected);

  // load lazily, cached by id in the store
  useEffect(() => {
    if (artifact) ensureArtifact(artifact);
  }, [artifact, ensureArtifact]);

  const payload = artifact ? payloads[artifact.id] : undefined;

  return useMemo<SceneData>(() => {
    const fallback: SceneData = {
      node: null,
      signature: "empty",
      caption: null,
      selfLit: false,
      drivesCamera: false,
    };

    if (view === "structure") {
      const data = relaxedStructure(payload);
      if (!data) return fallback;
      return {
        node: <StructureView data={data} showCell highlight={undefined} />,
        signature: `structure:${artifact?.id ?? ""}:${data.positions.length}`,
        selfLit: true, // StructureView mounts its own light rig
        drivesCamera: false,
        caption: captionOf(artifact?.label),
      };
    }

    if (view === "trajectory") {
      const p = asFramesPayload(payload);
      if (!p) return fallback;
      // The recorded path file holds the forward climb only; the measurement
      // holds the rate-limiting one.
      const barrier = artifact ? state.measurements[artifact.candidate_id]?.migration_barrier : undefined;
      return {
        node: (
          <TrajectoryView
            symbols={p.symbols}
            cell={p.cell}
            pbc={p.pbc}
            frames={p.frames}
            energies={p.energies}
            mobileIndex={p.mobile_index}
            fps={10}
            {...(frameIndex === null ? {} : { frameIndex, playing: false })}
          />
        ),
        signature: `trajectory:${artifact?.id ?? ""}:${p.frames.length}`,
        selfLit: true, // TrajectoryView mounts its own light rig
        framing: trajectoryFraming(p.frames, p.cell),
        frameCount: p.frames.length,
        drivesCamera: false,
        caption:
          artifact?.kind === "neb_path" && barrier
            ? `${candidateLabels(state)[artifact.candidate_id]} Li hop, barrier ${fmtValue(barrier.value, barrier.unit)}`
            : captionOf(artifact?.label),
      };
    }

    if (view === "void") {
      const p = asVoidPayload(payload);
      if (!p) return fallback;
      return {
        node: (
          <VoidSurface cell={p.cell} shape={p.shape} values={p.values} isoLevel={0.5} />
        ),
        signature: `void:${artifact?.id ?? ""}:${p.shape.join("x")}`,
        selfLit: false, // VoidSurface mounts no lights — the shell lights it
        drivesCamera: false,
        caption:
          p.void_fraction !== undefined
            ? `Open space ${(p.void_fraction * 100).toFixed(1)}%${p.pore_diameter_A ? `, widest pore ${p.pore_diameter_A.toFixed(1)} Å` : ""}`
            : captionOf(artifact?.label),
      };
    }

    if (view === "space") {
      const points = state.embedding;
      if (Object.keys(points).length === 0) return fallback;
      // Recovered from the data — the embedding's dimension order is not the
      // spec's objective order, so naming them by position would mislabel them.
      const axisLabels = embeddingAxisLabels(state);
      return {
        node: (
          <ChemicalSpace
            points={points}
            labels={candidateLabels(state)}
            axisLabels={axisLabels}
            paretoRank={paretoRankMap(state)}
            selectedId={selected}
            flythrough={flythrough}
            onSelect={selectCandidate}
          />
        ),
        // Bounds measures the points, not the axis labels around them.
        margin: 1.9,
        signature: `space:${Object.keys(points).length}:${flythrough ? "fly" : "orbit"}`,
        selfLit: true,
        drivesCamera: flythrough,
        caption: `${Object.keys(points).length} candidates in property space`,
      };
    }

    if (view === "pareto") {
      if (state.pareto.length === 0) return fallback;
      const objectives = state.spec?.objectives ?? [];
      const present = scoredObjectives(state);
      if (present.length < 3) return fallback;
      const axes = present.slice(0, 3) as [string, string, string];
      const byKey = new Map(objectives.map((o) => [o.property, o]));
      return {
        node: (
          <ParetoSurface
            points={state.pareto.map((p) => ({
              candidate_id: p.candidate_id,
              rank: p.rank,
              values: p.values,
              scalar_score: p.scalar_score,
            }))}
            axes={axes}
            axisLabels={
              axes.map(
                (k) => `${byKey.get(k)?.label ?? k} (${byKey.get(k)?.unit ?? ""})`,
              ) as [string, string, string]
            }
            directions={
              axes.map((k) => byKey.get(k)?.direction ?? "min") as (
                | "min"
                | "max"
                | "target"
              )[]
            }
            selectedId={selected}
            onSelect={selectCandidate}
          />
        ),
        signature: `pareto:${state.pareto.length}:${axes.join(",")}`,
        selfLit: true,
        drivesCamera: false,
        caption: `${state.pareto.filter((p) => p.rank === 0).length} of ${state.pareto.length} on the frontier`,
      };
    }

    if (view === "tree") {
      const nodes = state.hypothesisIds
        .map((id) => state.hypotheses[id])
        .filter(Boolean)
        .map((r) => ({
          id: r.hypothesis.id,
          parent_id: r.hypothesis.parent_id ?? null,
          round: r.hypothesis.round,
          branch: r.hypothesis.branch ?? "main",
          statement: r.hypothesis.statement,
          verdict: r.status === "OPEN" ? null : r.status,
        }));
      if (nodes.length === 0) return fallback;
      return {
        node: (
          <HypothesisTree
            nodes={nodes}
            selectedId={selectedHypothesis}
            onSelect={selectHypothesis}
          />
        ),
        signature: `tree:${nodes.map((n) => `${n.id}${n.verdict ?? ""}`).join("|")}`,
        // A one-node tree is a single sphere; fitting it tightly fills the
        // frame with a blob. Pull back hard when the tree is sparse.
        margin: nodes.length <= 1 ? 4.5 : nodes.length <= 3 ? 2.2 : 1.4,
        selfLit: true,
        drivesCamera: false,
        caption: `${nodes.length} ${nodes.length === 1 ? "hypothesis" : "hypotheses"}`,
      };
    }

    return fallback;
  }, [
    view,
    flythrough,
    frameIndex,
    payload,
    artifact,
    state,
    selected,
    selectedHypothesis,
    selectCandidate,
    selectHypothesis,
  ]);
}
