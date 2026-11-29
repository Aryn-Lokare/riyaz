import type { HintChip } from "./HintChips";

/**
 * Returns 2-3 tappable command chips appropriate for the current XState value.
 */
export function getChipsForState(stateValue: unknown): HintChip[] {
  if (typeof stateValue === "string") {
    if (stateValue === "kit") {
      return [
        { intent: "PICK_GLOVES", label: "Take insulated gloves" },
        { intent: "PICK_TESTER", label: "Take voltage tester" },
        { intent: "PICK_TORCH", label: "Take torch" },
        { intent: "LEAVE", label: "Leave for house" },
      ];
    }
    return [];
  }

  if (typeof stateValue === "object" && stateValue !== null) {
    const obj = stateValue as Record<string, unknown>;

    if (obj.call === "ringing") {
      return [{ intent: "ANSWER_CALL", label: "Hello, Sharma Electricals" }];
    }
    if (obj.call === "onCall") {
      return [
        { intent: "ASK_WHOLE_HOUSE", label: "Is the whole house dark?" },
        { intent: "ASK_BURNING_SMELL", label: "Any burning smell?" },
        { intent: "START_JOB", label: "We are coming" },
      ];
    }
    if (obj.investigate === "lookingAround") {
      return [{ intent: "OPEN_BOARD", label: "Open the switchboard" }];
    }
    if (obj.investigate === "boardOpen") {
      return [
        { intent: "WARN_FAMILY", label: "Stay away from the board" },
        { intent: "RESET_MCB", label: "Reset the MCB" },
      ];
    }
    if (obj.danger === "warnFamily") {
      return [
        { intent: "WARN_FAMILY", label: "Please stay away from the board" },
        { intent: "ISOLATE_MAIN", label: "Switch off the main supply" },
      ];
    }
    if (obj.danger === "isolate") {
      return [{ intent: "ISOLATE_MAIN", label: "Switch off the main supply" }];
    }
    if (obj.danger === "lockout") {
      return [{ intent: "PLACE_LOCKOUT_TAG", label: "Put the lockout tag" }];
    }
    if (obj.danger === "verify") {
      return [{ intent: "TEST_VOLTAGE", label: "Test for voltage" }];
    }
    if (obj.danger === "open") {
      return [{ intent: "OPEN_SOCKET", label: "Open the socket cover" }];
    }
    if (obj.repair === "tighten") {
      return [
        { intent: "TIGHTEN_TERMINAL", label: "Tighten the neutral terminal" },
      ];
    }
    if (obj.repair === "restore") {
      return [{ intent: "RESTORE_SUPPLY", label: "Switch on the supply" }];
    }
  }

  return [];
}
