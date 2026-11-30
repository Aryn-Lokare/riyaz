import type { ScenarioSpec } from "../engine/scenario/types";
import { BLACKOUT_SCENARIO } from "./blackout/manifest";

const SCENARIO_REGISTRY: Record<string, ScenarioSpec> = {
  [BLACKOUT_SCENARIO.id]: BLACKOUT_SCENARIO,
};

export const DEFAULT_SCENARIO_ID = BLACKOUT_SCENARIO.id;

export function getScenarioSpec(scenarioId?: string | null): ScenarioSpec {
  if (scenarioId && SCENARIO_REGISTRY[scenarioId]) {
    return SCENARIO_REGISTRY[scenarioId];
  }
  return BLACKOUT_SCENARIO;
}
