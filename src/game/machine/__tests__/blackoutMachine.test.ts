import { beforeEach, describe, expect, it } from "vitest";
import { createActor } from "xstate";
import { useSceneStore } from "../../scene/sceneState";
import { blackoutMachine } from "../blackoutMachine";
import { computeBadge, computeWeightedScore } from "../scoring";

describe("blackoutMachine", () => {
  beforeEach(() => {
    useSceneStore.getState().reset();
  });

  it("completes the full happy path with Job Ready badge and lightsOn", () => {
    const actor = createActor(blackoutMachine).start();

    actor.send({ type: "ANSWER_CALL" });
    actor.send({ type: "ASK_WHOLE_HOUSE" });
    actor.send({ type: "ASK_BURNING_SMELL" });
    actor.send({ type: "START_JOB" });

    actor.send({ type: "PICK_GLOVES" });
    actor.send({ type: "PICK_TESTER" });
    actor.send({ type: "PICK_TORCH" });
    actor.send({ type: "LEAVE" });

    expect(useSceneStore.getState().lightMode).toBe("torch");

    actor.send({ type: "OPEN_BOARD" });
    expect(useSceneStore.getState().viewpoint).toBe("board");
    expect(useSceneStore.getState().boardCoverOpen).toBe(true);

    actor.send({ type: "WARN_FAMILY" });
    actor.send({ type: "ISOLATE_MAIN" });
    actor.send({ type: "PLACE_LOCKOUT_TAG" });
    actor.send({ type: "TEST_VOLTAGE" });
    actor.send({ type: "OPEN_SOCKET" });

    expect(useSceneStore.getState().viewpoint).toBe("socket");
    expect(useSceneStore.getState().socketCoverOpen).toBe(true);

    actor.send({ type: "TIGHTEN_TERMINAL" });
    actor.send({ type: "RESTORE_SUPPLY" });

    const snap = actor.getSnapshot();
    expect(snap.value).toBe("debrief");
    expect(snap.context.mistakes).toHaveLength(0);
    expect(computeWeightedScore(snap.context.score)).toBe(100);
    expect(computeBadge(snap.context.score, snap.context.mistakes)).toBe(
      "Job Ready"
    );
    expect(useSceneStore.getState().lightMode).toBe("lightsOn");
    expect(useSceneStore.getState().viewpoint).toBe("room");
  });

  it("triggers liveContact sparks, deducts safety score, and caps badge on skip-isolation", () => {
    const actor = createActor(blackoutMachine).start();

    actor.send({ type: "ANSWER_CALL" });
    actor.send({ type: "ASK_BURNING_SMELL" });
    actor.send({ type: "START_JOB" });
    actor.send({ type: "PICK_GLOVES" });
    actor.send({ type: "PICK_TESTER" });
    actor.send({ type: "LEAVE" });
    actor.send({ type: "OPEN_BOARD" });

    // Skip isolation and open socket live
    actor.send({ type: "OPEN_SOCKET" });
    const mistakeSnap = actor.getSnapshot();
    expect(mistakeSnap.matches({ danger: "liveContact" })).toBe(true);
    expect(mistakeSnap.context.mistakes).toContain("liveContact");
    expect(mistakeSnap.context.score.safety).toBe(75);
    expect(useSceneStore.getState().hazard).toBe("sparks");

    // Recover and complete correctly
    actor.send({ type: "CONTINUE_FROM_MISTAKE" });
    actor.send({ type: "WARN_FAMILY" });
    actor.send({ type: "ISOLATE_MAIN" });
    actor.send({ type: "PLACE_LOCKOUT_TAG" });
    actor.send({ type: "TEST_VOLTAGE" });
    actor.send({ type: "OPEN_SOCKET" });
    actor.send({ type: "TIGHTEN_TERMINAL" });
    actor.send({ type: "RESTORE_SUPPLY" });

    const finalSnap = actor.getSnapshot();
    expect(finalSnap.value).toBe("debrief");
    expect(
      computeBadge(finalSnap.context.score, finalSnap.context.mistakes)
    ).toBe("Safety Aware");
  });

  it("blocks opening socket without voltage test and routes to skipTest", () => {
    const actor = createActor(blackoutMachine).start();

    actor.send({ type: "ANSWER_CALL" });
    actor.send({ type: "ASK_BURNING_SMELL" });
    actor.send({ type: "START_JOB" });
    actor.send({ type: "PICK_GLOVES" });
    actor.send({ type: "PICK_TESTER" });
    actor.send({ type: "LEAVE" });
    actor.send({ type: "OPEN_BOARD" });
    actor.send({ type: "WARN_FAMILY" });
    actor.send({ type: "ISOLATE_MAIN" });
    actor.send({ type: "PLACE_LOCKOUT_TAG" });

    // Skip TEST_VOLTAGE and try OPEN_SOCKET
    actor.send({ type: "OPEN_SOCKET" });
    const snap = actor.getSnapshot();
    expect(snap.matches({ danger: "verify" })).toBe(true);
    expect(snap.context.mistakes).toContain("skipTest");
    expect(snap.context.score.safety).toBe(85);
    expect(snap.context.dialogueQueue).toContain("danger_skip_test_hint");
  });

  it("blocks leaving kit without tester and penalizes missing burning smell clue", () => {
    const actor = createActor(blackoutMachine).start();

    actor.send({ type: "ANSWER_CALL" });
    actor.send({ type: "START_JOB" }); // skipped burning smell clue

    const kitSnap = actor.getSnapshot();
    expect(kitSnap.value).toBe("kit");
    expect(kitSnap.context.score.diagnosis).toBe(85);
    expect(kitSnap.context.dialogueQueue).toContain("call_no_questions_hint");

    actor.send({ type: "PICK_GLOVES" });
    actor.send({ type: "LEAVE" }); // missing tester
    expect(actor.getSnapshot().value).toBe("kit");
    expect(actor.getSnapshot().context.dialogueQueue).toContain(
      "kit_missing_tester"
    );
  });
});
