import type { SnapshotFrom } from "xstate";
import type { blackoutMachine } from "../machine/blackoutMachine";
import type { ActName, BlackoutEvent } from "../machine/types";

export type ActionRisk = "low" | "medium" | "high";

export type ActionId =
  | "ANSWER_CALL"
  | "ASK_WHOLE_HOUSE"
  | "ASK_BURNING_SMELL"
  | "START_JOB"
  | "PICK_ITEM"
  | "LEAVE"
  | "OPEN_BOARD"
  | "RESET_MCB"
  | "PROCEED_DANGER"
  | "WARN_FAMILY"
  | "ISOLATE_MAIN"
  | "PLACE_LOCKOUT_TAG"
  | "TEST_VOLTAGE"
  | "OPEN_SOCKET"
  | "CONTINUE_FROM_MISTAKE"
  | "TIGHTEN_TERMINAL"
  | "RESTORE_SUPPLY"
  | "HELP"
  | "REPEAT"
  | "YES"
  | "NO";

export type ActionParametersSchema = Record<string, readonly string[]>;

export type ActionDefinition = {
  id: ActionId;
  description: string;
  stages: readonly ActName[];
  risk: ActionRisk;
  parameters?: ActionParametersSchema;
  global?: boolean;
};

export type BlackoutSnapshot = SnapshotFrom<typeof blackoutMachine>;

export const GLOBAL_ACTION_IDS: readonly ActionId[] = [
  "HELP",
  "REPEAT",
  "YES",
  "NO",
];

const ALL_STAGES: readonly ActName[] = [
  "call",
  "kit",
  "investigate",
  "danger",
  "repair",
  "debrief",
];

export const ACTION_REGISTRY: readonly ActionDefinition[] = [
  {
    id: "ANSWER_CALL",
    description:
      "Answer the incoming emergency customer phone call and greet the caller (e.g. Hello, Sharma Electricals, haan boliye).",
    stages: ["call"],
    risk: "low",
  },
  {
    id: "ASK_WHOLE_HOUSE",
    description:
      "Ask the caller whether the entire house lost power or if neighbours have electricity.",
    stages: ["call"],
    risk: "low",
  },
  {
    id: "ASK_BURNING_SMELL",
    description:
      "Ask the caller if they noticed any burning smell, smoke, or sparks.",
    stages: ["call"],
    risk: "low",
  },
  {
    id: "START_JOB",
    description:
      "Wrap up the phone call and head out to the customer's house.",
    stages: ["call"],
    risk: "low",
  },
  {
    id: "PICK_ITEM",
    description:
      "Pack a required electrical safety tool or protective gear item into the work bag.",
    stages: ["kit"],
    risk: "low",
    parameters: {
      item: ["gloves", "tester", "torch", "screwdriver"],
    },
  },
  {
    id: "LEAVE",
    description:
      "Finish packing the tool bag and enter the customer's dark house.",
    stages: ["kit"],
    risk: "low",
  },
  {
    id: "OPEN_BOARD",
    description:
      "Open the main electrical distribution switchboard cover to inspect the breakers.",
    stages: ["investigate"],
    risk: "low",
  },
  {
    id: "RESET_MCB",
    description:
      "Flip the tripped miniature circuit breaker switch back on to see if it holds.",
    stages: ["investigate"],
    risk: "medium",
  },
  {
    id: "PROCEED_DANGER",
    description:
      "Move over from the switchboard to inspect the faulty wall socket.",
    stages: ["investigate"],
    risk: "low",
  },
  {
    id: "WARN_FAMILY",
    description:
      "Warn the family and children to step back and stay away from the electrical wall and board.",
    stages: ["investigate", "danger"],
    risk: "low",
  },
  {
    id: "ISOLATE_MAIN",
    description:
      "Switch off the main electrical power supply to cut electricity to the house.",
    stages: ["investigate", "danger"],
    risk: "high",
  },
  {
    id: "PLACE_LOCKOUT_TAG",
    description:
      "Attach a safety lockout warning tag to the main switch so nobody turns it back on.",
    stages: ["danger"],
    risk: "medium",
  },
  {
    id: "TEST_VOLTAGE",
    description:
      "Test the electrical circuit with a voltage tester to verify zero volts and confirm it is dead.",
    stages: ["danger"],
    risk: "medium",
  },
  {
    id: "OPEN_SOCKET",
    description:
      "Unscrew and remove the wall socket faceplate cover to inspect the internal wiring.",
    stages: ["investigate", "danger"],
    risk: "high",
  },
  {
    id: "CONTINUE_FROM_MISTAKE",
    description:
      "Acknowledge the shock hazard warning and step back to resume safe isolation.",
    stages: ["danger"],
    risk: "low",
  },
  {
    id: "TIGHTEN_TERMINAL",
    description:
      "Tighten the loose burnt neutral wire terminal screw inside the wall socket.",
    stages: ["repair"],
    risk: "medium",
  },
  {
    id: "RESTORE_SUPPLY",
    description:
      "Switch the main power supply back on to restore lights and electricity to the house.",
    stages: ["repair"],
    risk: "high",
  },
  {
    id: "HELP",
    description: "Ask the senior mentor what safety step or action to do next.",
    stages: ALL_STAGES,
    risk: "low",
    global: true,
  },
  {
    id: "REPEAT",
    description: "Ask to repeat the last spoken dialogue line again.",
    stages: ALL_STAGES,
    risk: "low",
    global: true,
  },
  {
    id: "YES",
    description: "Confirm yes and proceed with the asked question or action.",
    stages: ALL_STAGES,
    risk: "low",
    global: true,
  },
  {
    id: "NO",
    description: "Decline, say no, or cancel the pending confirmation prompt.",
    stages: ALL_STAGES,
    risk: "low",
    global: true,
  },
];

export const ACTION_BY_ID: Readonly<Record<ActionId, ActionDefinition>> =
  Object.fromEntries(
    ACTION_REGISTRY.map((action) => [action.id, action])
  ) as Record<ActionId, ActionDefinition>;

function buildProbeEvent(action: ActionDefinition): BlackoutEvent | null {
  if (action.global) return null;
  if (action.id === "PICK_ITEM") {
    const firstItem = action.parameters?.item?.[0] ?? "gloves";
    return { type: "PICK_ITEM", item: firstItem };
  }
  return { type: action.id } as BlackoutEvent;
}

/** Extract the top-level act name from an XState snapshot value. */
export function getActFromSnapshot(snapshot: BlackoutSnapshot): ActName {
  const val = snapshot.value;
  if (typeof val === "string") return val as ActName;
  if (typeof val === "object" && val !== null) {
    const key = Object.keys(val)[0];
    if (key) return key as ActName;
  }
  return "call";
}

/** Extract a stable state path key (e.g. "danger.verify") for caching and logging. */
export function getStateKeyFromSnapshot(snapshot: BlackoutSnapshot): string {
  const val = snapshot.value;
  if (typeof val === "string") return val;
  if (typeof val === "object" && val !== null) {
    const entries = Object.entries(val);
    if (entries.length > 0) {
      const [parent, child] = entries[0];
      if (typeof child === "string") return `${parent}.${child}`;
      return parent;
    }
  }
  return "call";
}

/**
 * Derive currently valid actions directly from the XState snapshot
 * (`snapshot.can`) plus global actions (HELP, REPEAT, YES, NO).
 */
export function validActions(snapshot: BlackoutSnapshot): ActionDefinition[] {
  return ACTION_REGISTRY.filter((action) => {
    if (action.global) return true;
    const probe = buildProbeEvent(action);
    return probe ? snapshot.can(probe) : false;
  });
}

/** Convert a resolved action + validated parameters into a BlackoutEvent for XState. */
export function actionToBlackoutEvent(
  id: ActionId,
  parameters?: Record<string, string>
): BlackoutEvent | null {
  if (id === "YES" || id === "NO") return null;
  if (id === "PICK_ITEM") {
    const item = parameters?.item;
    if (!item) return null;
    return { type: "PICK_ITEM", item };
  }
  return { type: id } as BlackoutEvent;
}

/** Validate that an action id is in the allowed list and its parameters match declared enums. */
export function validateActionParameters(
  action: ActionDefinition,
  parameters?: Record<string, string>
): Record<string, string> | null {
  if (!action.parameters) {
    return {};
  }
  const validated: Record<string, string> = {};
  for (const [paramName, allowedValues] of Object.entries(action.parameters)) {
    const rawVal = parameters?.[paramName];
    if (!rawVal || !allowedValues.includes(rawVal)) {
      return null;
    }
    validated[paramName] = rawVal;
  }
  return validated;
}
