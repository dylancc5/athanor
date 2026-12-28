/**
 * What a finished campaign found, in the form the landing card leads with.
 *
 * The sentences are written per campaign, because a finding is an editorial
 * judgement. Every number is read from the log, and `findings.test.ts` checks
 * that the log still supports each sentence.
 */
import { type CampaignState, candidateLabels } from "@/lib/campaign-state";
import type { Measurement } from "@/lib/contracts";

export interface FindingRow {
  id: string;
  label: string;
  value: number;
  /** published value for the same quantity, when the campaign retrieved one */
  reference: number | null;
  flags: string[];
}

export interface Finding {
  headline: string;
  explanation: string;
  chart: { title: string; unit: string; rows: FindingRow[] } | null;
}

const isRetrieved = (m: Measurement) =>
  m.source.startsWith("retrieval:") || m.source === "materials_project";

function flagsOf(m: Measurement): string[] {
  return [m.ood_flag ? "out of distribution" : null, m.is_proxy ? "proxy" : null].filter(
    (f): f is string => f !== null,
  );
}

/** Candidates where the campaign has both its own number and a published one. */
export function referenceChecks(state: CampaignState, property: string): FindingRow[] {
  const rows: FindingRow[] = [];
  const labels = candidateLabels(state);
  for (const id of state.candidateIds) {
    const all = state.measurementLog.filter(
      (m) => m.candidate_id === id && m.property === property,
    );
    const model = all.find((m) => !isRetrieved(m));
    const published = all.find(isRetrieved);
    if (!model || !published || model.unit !== published.unit) continue;
    rows.push({
      id,
      label: labels[id],
      value: model.value,
      reference: published.value,
      flags: flagsOf(model),
    });
  }
  return rows;
}

/** One property across candidates, ordered by another. */
function rowsBy(state: CampaignState, property: string, orderBy: string): FindingRow[] {
  const labels = candidateLabels(state);
  return state.candidateIds
    .filter((id) => state.measurements[id]?.[property])
    .sort(
      (a, b) =>
        (state.measurements[a][orderBy]?.value ?? Infinity) -
        (state.measurements[b][orderBy]?.value ?? Infinity),
    )
    .map((id) => {
      const m = state.measurements[id][property];
      return {
        id,
        label: labels[id],
        value: m.value,
        reference: null,
        flags: flagsOf(m),
      };
    });
}

export function findingFor(campaignId: string | null, state: CampaignState): Finding {
  if (campaignId === "mof-deep") {
    return {
      headline: "It checked its own physics model, and rejected the answer.",
      explanation:
        "The water-binding energies it computed for two frameworks missed the published quantum-chemistry values, so it refused to use them. All three hypotheses ended undecided, and it closed with a lab plan for the missing data.",
      chart: {
        title: "Water binding energy",
        unit: "eV",
        rows: referenceChecks(state, "water_adsorption_energy"),
      },
    };
  }
  if (campaignId === "li-conductor") {
    return {
      headline: "It bet that stable crystals conduct best. The physics said no.",
      explanation:
        "The bet was that a more stable crystal lets lithium move more easily. Across four known materials the link ran the other way, so the hypothesis failed the test written for it in advance.",
      chart: {
        title: "Lithium migration barrier, most stable crystal first",
        unit: "eV",
        rows: rowsBy(state, "migration_barrier", "energy_above_hull"),
      },
    };
  }
  return {
    headline: state.spec?.title ?? "Campaign result",
    explanation: state.spec?.goal ?? "",
    chart: null,
  };
}

/** True when no language model was called: the agents' text was written by hand. */
export function isScripted(state: CampaignState): boolean {
  return state.completed && state.ledger !== null && (state.ledger.llm_calls ?? 0) === 0;
}

/**
 * True when the ranked values come partly from the model and partly from
 * published data, so candidates are not being compared like for like.
 */
export function mixesSources(state: CampaignState): boolean {
  const checked = (state.spec?.objectives ?? []).some(
    (o) => referenceChecks(state, o.property).length > 0,
  );
  const kinds = new Set(
    state.pareto.flatMap((p) =>
      Object.keys(p.values)
        .map((k) => state.measurements[p.candidate_id]?.[k])
        .filter((m): m is Measurement => m !== undefined)
        .map(isRetrieved),
    ),
  );
  return checked && kinds.size > 1;
}
