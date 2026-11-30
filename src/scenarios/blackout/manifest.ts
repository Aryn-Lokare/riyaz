import type { ScenarioSpec } from "../../engine/scenario/types";
import { ACTION_REGISTRY } from "../../game/intent/actions";

export const BLACKOUT_SCENARIO: ScenarioSpec = {
  id: "blackout-night-shift",
  title: "Blackout: The Night Shift",
  trade: "electrician-safety",
  sttVocabulary: [
    "MCB",
    "lockout tag",
    "neutral terminal",
    "voltage tester",
    "switchboard",
    "Sharma Electricals",
    "Imran Bhai",
    "Aarav",
    "Meena",
    "Rajesh Ji",
  ],
  actions: ACTION_REGISTRY,
  intentAliases: {
    PICK_GLOVES: { id: "PICK_ITEM", parameters: { item: "gloves" } },
    PICK_TESTER: { id: "PICK_ITEM", parameters: { item: "tester" } },
    PICK_TORCH: { id: "PICK_ITEM", parameters: { item: "torch" } },
    PICK_SCREWDRIVER: { id: "PICK_ITEM", parameters: { item: "screwdriver" } },
    PROCEED_DANGER: { id: "CONTINUE_FROM_MISTAKE" },
    CONFIRM_YES: { id: "YES" },
    CONFIRM_NO: { id: "NO" },
  },
};
