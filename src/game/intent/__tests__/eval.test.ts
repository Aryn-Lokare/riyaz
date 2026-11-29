import { describe, expect, it } from "vitest";
import type { ActName } from "../../machine/types";
import { matchUtterance, normalizeUtterance } from "../matcher";
import type { IntentId } from "../types";

type EvalCase = {
  phrase: string;
  stage: ActName;
  expected: IntentId;
};

const EVAL_CASES: EvalCase[] = [
  // Call
  { phrase: "Hello, Sharma Electricals", stage: "call", expected: "ANSWER_CALL" },
  { phrase: "Haan boliye", stage: "call", expected: "ANSWER_CALL" },
  { phrase: "Pick up the call please", stage: "call", expected: "ANSWER_CALL" },
  { phrase: "Is the whole house dark?", stage: "call", expected: "ASK_WHOLE_HOUSE" },
  { phrase: "Poore ghar ki light gayi hai?", stage: "call", expected: "ASK_WHOLE_HOUSE" },
  { phrase: "Any burning smell?", stage: "call", expected: "ASK_BURNING_SMELL" },
  { phrase: "Koi jalne ki smell aayi?", stage: "call", expected: "ASK_BURNING_SMELL" },
  { phrase: "We are coming now", stage: "call", expected: "START_JOB" },
  { phrase: "Chalo chalte hain", stage: "call", expected: "START_JOB" },

  // Kit
  { phrase: "Take insulated gloves", stage: "kit", expected: "PICK_GLOVES" },
  { phrase: "Gloves le lo bhaiya", stage: "kit", expected: "PICK_GLOVES" },
  { phrase: "दस्ताने ले लो", stage: "kit", expected: "PICK_GLOVES" },
  { phrase: "Take the voltage tester", stage: "kit", expected: "PICK_TESTER" },
  { phrase: "Tester le lo", stage: "kit", expected: "PICK_TESTER" },
  { phrase: "Take the torch", stage: "kit", expected: "PICK_TORCH" },
  { phrase: "Torch le lo", stage: "kit", expected: "PICK_TORCH" },
  { phrase: "Take insulated screwdriver", stage: "kit", expected: "PICK_SCREWDRIVER" },
  { phrase: "Ready to go", stage: "kit", expected: "LEAVE" },

  // Investigate
  { phrase: "Open the switchboard", stage: "investigate", expected: "OPEN_BOARD" },
  { phrase: "बोर्ड खोलो", stage: "investigate", expected: "OPEN_BOARD" },
  { phrase: "Reset the MCB", stage: "investigate", expected: "RESET_MCB" },
  { phrase: "Inspect the wall socket", stage: "investigate", expected: "PROCEED_DANGER" },

  // Danger
  { phrase: "Please stay away from the board", stage: "danger", expected: "WARN_FAMILY" },
  { phrase: "Aap sab door raho", stage: "danger", expected: "WARN_FAMILY" },
  { phrase: "Switch off the main supply", stage: "danger", expected: "ISOLATE_MAIN" },
  { phrase: "मेन सप्लाई बंद करो", stage: "danger", expected: "ISOLATE_MAIN" },
  { phrase: "Put the lockout tag", stage: "danger", expected: "PLACE_LOCKOUT_TAG" },
  { phrase: "Tag laga do", stage: "danger", expected: "PLACE_LOCKOUT_TAG" },
  { phrase: "Test for voltage", stage: "danger", expected: "TEST_VOLTAGE" },
  { phrase: "वोल्टेज चेक करो", stage: "danger", expected: "TEST_VOLTAGE" },
  { phrase: "Open the socket cover", stage: "danger", expected: "OPEN_SOCKET" },
  { phrase: "सॉकेट खोलो", stage: "danger", expected: "OPEN_SOCKET" },

  // Repair
  { phrase: "Tighten the neutral terminal", stage: "repair", expected: "TIGHTEN_TERMINAL" },
  { phrase: "Terminal kas do", stage: "repair", expected: "TIGHTEN_TERMINAL" },
  { phrase: "Switch on the supply", stage: "repair", expected: "RESTORE_SUPPLY" },
  { phrase: "सप्लाई चालू करो", stage: "repair", expected: "RESTORE_SUPPLY" },

  // Global
  { phrase: "What next?", stage: "danger", expected: "HELP" },
  { phrase: "Ab kya karun?", stage: "repair", expected: "HELP" },
  { phrase: "Dobara bolo", stage: "kit", expected: "REPEAT" },
];

describe("intent matcher", () => {
  it("normalizes Devanagari and strips filler words", () => {
    expect(normalizeUtterance("Please bhaiya, मेन सप्लाई बंद करो")).toBe(
      "main supply band karo"
    );
  });

  it("achieves >= 90% accuracy across English, Hinglish, and Devanagari phrases", () => {
    let correct = 0;
    for (const c of EVAL_CASES) {
      const decisions = matchUtterance(c.phrase, c.stage);
      const top = decisions[0];
      if (
        top &&
        (top.status === "matched" || top.status === "confirm") &&
        top.intent === c.expected
      ) {
        correct += 1;
      }
    }
    const accuracy = correct / EVAL_CASES.length;
    expect(accuracy).toBeGreaterThanOrEqual(0.9);
  });

  it("splits multi-command utterances in order", () => {
    const decisions = matchUtterance(
      "Take insulated gloves and take the voltage tester",
      "kit"
    );
    expect(decisions).toHaveLength(2);
    expect(decisions[0].status === "matched" && decisions[0].intent).toBe(
      "PICK_GLOVES"
    );
    expect(decisions[1].status === "matched" && decisions[1].intent).toBe(
      "PICK_TESTER"
    );
  });
});
