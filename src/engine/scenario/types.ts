export type ScenarioRisk = "low" | "medium" | "high";

export type ScenarioActionDef = {
  id: string;
  description: string;
  stages: readonly string[];
  risk: ScenarioRisk;
  parameters?: Record<string, readonly string[]>;
  global?: boolean;
};

export type IntentAlias = {
  id: string;
  parameters?: Record<string, string>;
};

export type ScenarioSpec = {
  id: string;
  title: string;
  trade: string;
  sttVocabulary: readonly string[];
  actions: readonly ScenarioActionDef[];
  intentAliases: Readonly<Record<string, IntentAlias>>;
};
