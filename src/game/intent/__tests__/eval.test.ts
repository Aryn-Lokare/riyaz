import { describe, expect, it } from "vitest";
import type { ActName } from "../../machine/types";
import {
  matchConfirmationUtterance,
  matchUtterance,
  normalizeUtterance,
} from "../matcher";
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

  it("never triggers a 'Did you mean: confirm yes/no' prompt from fuzzy noise", () => {
    const noisyInputs = ["yeah", "okay", "nope", "nah", "on", "now", "you"];
    for (const phrase of noisyInputs) {
      for (const decision of matchUtterance(phrase, "danger")) {
        if (decision.status === "confirm") {
          expect(decision.intent).not.toBe("CONFIRM_YES");
          expect(decision.intent).not.toBe("CONFIRM_NO");
        }
      }
    }
  });

  it("resolves English, Hinglish, and Devanagari voice replies to pending confirmations", () => {
    const yesCases = [
      "Yes",
      "Yeah",
      "Yep, please",
      "Okay",
      "Sure",
      "Haan",
      "Haan ji",
      "Ji",
      "Ji haan",
      "Theek hai",
      "Kar do",
      "Do it",
      "Please do",
      "हाँ",
      "हां",
      "जी हाँ",
      "Yes, switch on the supply",
      "Switch on the supply",
    ];
    for (const phrase of yesCases) {
      expect({
        phrase,
        result: matchConfirmationUtterance(phrase, "RESTORE_SUPPLY", "repair"),
      }).toEqual({ phrase, result: { action: "yes" } });
    }

    const noCases = [
      "No",
      "Nope",
      "Nah",
      "Nahi",
      "Mat karo",
      "Rehne do",
      "Cancel",
      "No thanks",
      "नहीं",
      "ना",
      "मत करो",
      "रहने दो",
    ];
    for (const phrase of noCases) {
      expect({
        phrase,
        result: matchConfirmationUtterance(phrase, "RESTORE_SUPPLY", "repair"),
      }).toEqual({ phrase, result: { action: "no" } });
    }
  });

  it("handles 'no <new command>', 'repeat', overriding commands, and unrecognized confirmation replies", () => {
    const noWithOverride = matchConfirmationUtterance(
      "No, test for voltage",
      "OPEN_SOCKET",
      "danger"
    );
    expect(noWithOverride.action).toBe("override");
    if (noWithOverride.action === "override") {
      expect(noWithOverride.decisions[0]).toMatchObject({
        status: "matched",
        intent: "TEST_VOLTAGE",
      });
    }

    expect(
      matchConfirmationUtterance("Repeat", "RESTORE_SUPPLY", "repair")
    ).toEqual({ action: "repeat" });

    const directOverride = matchConfirmationUtterance(
      "Test for voltage",
      "OPEN_SOCKET",
      "danger"
    );
    expect(directOverride.action).toBe("override");

    expect(
      matchConfirmationUtterance("banana purple", "RESTORE_SUPPLY", "repair")
    ).toEqual({ action: "unrecognized" });
  });
});
