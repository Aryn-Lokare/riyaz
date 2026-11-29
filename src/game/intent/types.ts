import type { ActName } from "../machine/types";

export type IntentId =
  | "ANSWER_CALL"
  | "ASK_WHOLE_HOUSE"
  | "ASK_BURNING_SMELL"
  | "START_JOB"
  | "PICK_GLOVES"
  | "PICK_TESTER"
  | "PICK_TORCH"
  | "PICK_SCREWDRIVER"
  | "LEAVE"
  | "OPEN_BOARD"
  | "RESET_MCB"
  | "PROCEED_DANGER"
  | "WARN_FAMILY"
  | "ISOLATE_MAIN"
  | "PLACE_LOCKOUT_TAG"
  | "TEST_VOLTAGE"
  | "OPEN_SOCKET"
  | "TIGHTEN_TERMINAL"
  | "RESTORE_SUPPLY"
  | "HELP"
  | "REPEAT"
  | "CONFIRM_YES"
  | "CONFIRM_NO";

export type IntentRisk = "low" | "medium" | "high" | "confirm";

export type IntentDef = {
  id: IntentId;
  /** Human-readable confirmation label (used in "Did you mean: {intent}?"). */
  label: string;
  validStages: (ActName | "any")[];
  risk: IntentRisk;
  phrases: string[];
};

export type MatchDecision =
  | {
      status: "matched";
      intent: IntentId;
      confidence: number;
      needsRiskConfirm: boolean;
      label: string;
    }
  | {
      status: "confirm";
      intent: IntentId;
      confidence: number;
      label: string;
    }
  | {
      status: "fallback_llm";
      normalized: string;
      allowedIntents: IntentId[];
    }
  | {
      status: "none";
    };
