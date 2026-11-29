export type ActName =
  | "call"
  | "kit"
  | "investigate"
  | "danger"
  | "repair"
  | "debrief";

export type SkillScores = {
  safety: number;
  order: number;
  diagnosis: number;
  comms: number;
};

export type BadgeLevel = "Safety Aware" | "Competent" | "Job Ready";

export type EventOutcome = "correct" | "mistake" | "hint";

export type MachineEventLogEntry = {
  ts: number;
  event: string;
  stage: string;
  outcome: EventOutcome;
};

export type BlackoutContext = {
  clues: string[];
  gear: string[];
  isolated: boolean;
  lockedOut: boolean;
  verifiedDead: boolean;
  familyWarned: boolean;
  terminalFixed: boolean;
  supplyRestored: boolean;
  mistakes: string[];
  score: SkillScores;
  dialogueQueue: string[];
  lastDialogueId: string | null;
  hintVars?: Record<string, string>;
  eventLog: MachineEventLogEntry[];
  startedAt: number;
};

export type BlackoutEvent =
  | { type: "ANSWER_CALL" }
  | { type: "ASK_WHOLE_HOUSE" }
  | { type: "ASK_BURNING_SMELL" }
  | { type: "START_JOB" }
  | { type: "PICK_ITEM"; item: string }
  | { type: "PICK_GLOVES" }
  | { type: "PICK_TESTER" }
  | { type: "PICK_TORCH" }
  | { type: "PICK_SCREWDRIVER" }
  | { type: "LEAVE" }
  | { type: "OPEN_BOARD" }
  | { type: "RESET_MCB" }
  | { type: "PROCEED_DANGER" }
  | { type: "WARN_FAMILY" }
  | { type: "ISOLATE_MAIN" }
  | { type: "PLACE_LOCKOUT_TAG" }
  | { type: "TEST_VOLTAGE" }
  | { type: "OPEN_SOCKET" }
  | { type: "TIGHTEN_TERMINAL" }
  | { type: "RESTORE_SUPPLY" }
  | { type: "TEST_SOCKET" }
  | { type: "HELP" }
  | { type: "REPEAT" }
  | { type: "CONTINUE_FROM_MISTAKE" }
  | { type: "RESET" };
