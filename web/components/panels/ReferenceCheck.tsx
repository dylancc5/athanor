"use client";

import { FindingChart } from "@/components/panels/FindingChart";
import { Panel } from "@/components/ui/Panel";
import { referenceChecks } from "@/lib/findings";
import { useCampaign } from "@/lib/store";

/** The model's numbers against published ones, where the campaign has both. */
export function ReferenceCheck() {
  const state = useCampaign((s) => s.state);
  const objective = state.spec?.objectives.find((o) => referenceChecks(state, o.property).length > 0);
  if (!objective) return null;
  const rows = referenceChecks(state, objective.property);
  const unit = state.measurementLog.find((m) => m.property === objective.property)?.unit ?? "";
  return (
    <Panel id="panel-reference" title="Model against published values">
      <FindingChart chart={{ title: objective.label, unit, rows }} />
    </Panel>
  );
}
