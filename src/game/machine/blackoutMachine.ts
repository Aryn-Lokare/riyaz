import { assign, setup } from "xstate";
import { dispatchSceneEvent, useSceneStore } from "../scene/sceneState";
import { adjustSkill } from "./scoring";
import type {
  BlackoutContext,
  BlackoutEvent,
  EventOutcome,
  MachineEventLogEntry,
} from "./types";

function createInitialContext(): BlackoutContext {
  return {
    clues: [],
    gear: [],
    isolated: false,
    lockedOut: false,
    verifiedDead: false,
    familyWarned: false,
    terminalFixed: false,
    supplyRestored: false,
    mistakes: [],
    score: {
      safety: 100,
      order: 100,
      diagnosis: 100,
      comms: 100,
    },
    dialogueQueue: [],
    lastDialogueId: null,
    eventLog: [],
    startedAt: 0,
  };
}

function appendLog(
  log: MachineEventLogEntry[],
  event: string,
  stage: string,
  outcome: EventOutcome
): MachineEventLogEntry[] {
  return [...log, { ts: Date.now(), event, stage, outcome }];
}

function pushLines(
  ctx: BlackoutContext,
  lines: string[]
): Pick<BlackoutContext, "dialogueQueue" | "lastDialogueId"> {
  if (lines.length === 0) {
    return {
      dialogueQueue: ctx.dialogueQueue,
      lastDialogueId: ctx.lastDialogueId,
    };
  }
  return {
    dialogueQueue: [...ctx.dialogueQueue, ...lines],
    lastDialogueId: lines[lines.length - 1],
  };
}

function addUnique(list: string[], item: string): string[] {
  return list.includes(item) ? list : [...list, item];
}

/**
 * XState v5 story machine for "Blackout: The Night Shift".
 * Single source of truth for act progression, safety guards, scoring,
 * dialogue queuing, and 3D scene event dispatch.
 */
export const blackoutMachine = setup({
  types: {
    context: {} as BlackoutContext,
    events: {} as BlackoutEvent,
  },
  guards: {
    hasTester: ({ context }) => context.gear.includes("tester"),
    kitReady: ({ context }) =>
      context.gear.includes("gloves") && context.gear.includes("tester"),
    hasBurningClue: ({ context }) => context.clues.includes("burningSmell"),
    hasTorch: ({ context }) => context.gear.includes("torch"),
    safeToOpen: ({ context }) =>
      context.isolated && context.lockedOut && context.verifiedDead,
    wasFamilyWarned: ({ context }) => context.familyWarned,
  },
  actions: {
    resetAll: assign(() => {
      dispatchSceneEvent("RESET_SCENE");
      return createInitialContext();
    }),

    onAnswerCall: assign(({ context, event }) => ({
      startedAt: context.startedAt || Date.now(),
      ...pushLines(context, ["call_intro"]),
      eventLog: appendLog(context.eventLog, event.type, "call", "correct"),
    })),

    onAskWholeHouse: assign(({ context, event }) => ({
      clues: addUnique(context.clues, "wholeHouse"),
      ...pushLines(context, ["call_whole_house"]),
      eventLog: appendLog(context.eventLog, event.type, "call", "correct"),
    })),

    onAskBurningSmell: assign(({ context, event }) => ({
      clues: addUnique(context.clues, "burningSmell"),
      ...pushLines(context, ["call_burning_smell"]),
      eventLog: appendLog(context.eventLog, event.type, "call", "correct"),
    })),

    onStartJobWithClue: assign(({ context, event }) => ({
      ...pushLines(context, ["call_close", "kit_intro"]),
      eventLog: appendLog(context.eventLog, event.type, "call", "correct"),
    })),

    onStartJobMissedClue: assign(({ context, event }) => ({
      score: adjustSkill(
        adjustSkill(context.score, "diagnosis", -15),
        "comms",
        -10
      ),
      ...pushLines(context, ["call_no_questions_hint", "call_close", "kit_intro"]),
      eventLog: appendLog(context.eventLog, event.type, "call", "mistake"),
    })),

    pickGloves: assign(({ context, event }) => ({
      gear: addUnique(context.gear, "gloves"),
      ...pushLines(context, ["kit_good_pick"]),
      eventLog: appendLog(context.eventLog, event.type, "kit", "correct"),
    })),

    pickTester: assign(({ context, event }) => ({
      gear: addUnique(context.gear, "tester"),
      eventLog: appendLog(context.eventLog, event.type, "kit", "correct"),
    })),

    pickTorch: assign(({ context, event }) => ({
      gear: addUnique(context.gear, "torch"),
      eventLog: appendLog(context.eventLog, event.type, "kit", "correct"),
    })),

    pickScrewdriver: assign(({ context, event }) => ({
      gear: addUnique(context.gear, "screwdriver"),
      eventLog: appendLog(context.eventLog, event.type, "kit", "correct"),
    })),

    pickNamedItem: assign(({ context, event }) => {
      if (event.type !== "PICK_ITEM") return {};
      const nextGear = addUnique(context.gear, event.item);
      const lines = event.item === "gloves" ? ["kit_good_pick"] : [];
      return {
        gear: nextGear,
        ...pushLines(context, lines),
        eventLog: appendLog(context.eventLog, event.type, "kit", "correct"),
      };
    }),

    warnMissingTester: assign(({ context, event }) => ({
      score: adjustSkill(context.score, "safety", -10),
      ...pushLines(context, ["kit_missing_tester"]),
      eventLog: appendLog(context.eventLog, event.type, "kit", "mistake"),
    })),

    enterInvestigateWithTorch: assign(({ context, event }) => {
      useSceneStore.getState().setLightMode("torch");
      return {
        ...pushLines(context, ["inv_aarav_dark", "inv_meena_board"]),
        eventLog: appendLog(context.eventLog, event.type, "kit", "correct"),
      };
    }),

    enterInvestigateNoTorch: assign(({ context, event }) => ({
      score: adjustSkill(context.score, "diagnosis", -5),
      ...pushLines(context, [
        "kit_missing_torch_later",
        "inv_aarav_dark",
        "inv_meena_board",
      ]),
      eventLog: appendLog(context.eventLog, event.type, "kit", "hint"),
    })),

    onOpenBoard: assign(({ context, event }) => {
      dispatchSceneEvent("OPEN_BOARD");
      return {
        ...pushLines(context, ["inv_mcb_down", "danger_meena_ask"]),
        eventLog: appendLog(
          context.eventLog,
          event.type,
          "investigate",
          "correct"
        ),
      };
    }),

    onResetMcb: assign(({ context, event }) => ({
      score: adjustSkill(context.score, "order", -10),
      mistakes: addUnique(context.mistakes, "resetMcb"),
      ...pushLines(context, ["inv_reset_trips"]),
      eventLog: appendLog(
        context.eventLog,
        event.type,
        "investigate",
        "mistake"
      ),
    })),

    onWarnFamily: assign(({ context, event }) => ({
      familyWarned: true,
      ...pushLines(context, ["danger_warn_ok"]),
      eventLog: appendLog(context.eventLog, event.type, "danger", "correct"),
    })),

    onIsolateMain: assign(({ context, event }) => {
      dispatchSceneEvent("ISOLATE_MAIN");
      const missedWarning = !context.familyWarned;
      return {
        isolated: true,
        score: missedWarning
          ? adjustSkill(context.score, "comms", -10)
          : context.score,
        ...pushLines(context, ["danger_isolate_ok"]),
        eventLog: appendLog(context.eventLog, event.type, "danger", "correct"),
      };
    }),

    onPlaceLockoutTag: assign(({ context, event }) => {
      dispatchSceneEvent("PLACE_LOCKOUT_TAG");
      return {
        lockedOut: true,
        eventLog: appendLog(context.eventLog, event.type, "danger", "correct"),
      };
    }),

    onTestVoltageDead: assign(({ context, event }) => {
      dispatchSceneEvent("TEST_VOLTAGE_DEAD");
      return {
        verifiedDead: true,
        ...pushLines(context, ["danger_verify_ok"]),
        eventLog: appendLog(context.eventLog, event.type, "danger", "correct"),
      };
    }),

    onOpenSocketSafe: assign(({ context, event }) => {
      dispatchSceneEvent("OPEN_SOCKET_SAFE");
      return {
        ...pushLines(context, ["repair_found"]),
        eventLog: appendLog(context.eventLog, event.type, "danger", "correct"),
      };
    }),

    onLiveContactMistake: assign(({ context, event }) => {
      dispatchSceneEvent("OPEN_SOCKET_LIVE");
      return {
        mistakes: [...context.mistakes, "liveContact"],
        score: adjustSkill(
          adjustSkill(context.score, "safety", -25),
          "order",
          -15
        ),
        ...pushLines(context, ["danger_live_mistake_1", "danger_live_mistake_2"]),
        eventLog: appendLog(context.eventLog, event.type, "danger", "mistake"),
      };
    }),

    onNoLockoutMistake: assign(({ context, event }) => ({
      mistakes: [...context.mistakes, "noLockout"],
      score: adjustSkill(
        adjustSkill(context.score, "safety", -15),
        "order",
        -10
      ),
      ...pushLines(context, ["danger_no_lockout"]),
      eventLog: appendLog(context.eventLog, event.type, "danger", "mistake"),
    })),

    onSkipTestMistake: assign(({ context, event }) => {
      dispatchSceneEvent("TEST_VOLTAGE_LIVE");
      return {
        mistakes: [...context.mistakes, "skipTest"],
        score: adjustSkill(
          adjustSkill(context.score, "safety", -15),
          "order",
          -10
        ),
        ...pushLines(context, ["danger_skip_test_hint"]),
        eventLog: appendLog(context.eventLog, event.type, "danger", "mistake"),
      };
    }),

    onTightenTerminal: assign(({ context, event }) => {
      dispatchSceneEvent("TIGHTEN_TERMINAL");
      return {
        terminalFixed: true,
        ...pushLines(context, ["repair_confirm_restore"]),
        eventLog: appendLog(context.eventLog, event.type, "repair", "correct"),
      };
    }),

    onRestoreSupply: assign(({ context, event }) => {
      dispatchSceneEvent("RESTORE_SUPPLY");
      dispatchSceneEvent("LIGHTS_ON");
      return {
        supplyRestored: true,
        ...pushLines(context, [
          "repair_lights_on_aarav",
          "repair_lights_on_meena",
        ]),
        eventLog: appendLog(context.eventLog, event.type, "repair", "correct"),
      };
    }),

    onEnterDebrief: assign(({ context }) => ({
      ...pushLines(context, ["debrief_imran", "debrief_teaser"]),
    })),

    repeatLastLine: assign(({ context }) => {
      if (!context.lastDialogueId) return {};
      return {
        dialogueQueue: [...context.dialogueQueue, context.lastDialogueId],
      };
    }),

    queueHint: assign(({ context }, params: { hint: string }) => ({
      hintVars: { hint: params.hint },
      ...pushLines(context, ["sys_wrong_order"]),
      eventLog: appendLog(context.eventLog, "HELP", "hint", "hint"),
    })),
  },
}).createMachine({
  id: "blackout",
  initial: "call",
  context: createInitialContext,
  on: {
    RESET: { target: ".call", actions: "resetAll" },
    REPEAT: { actions: "repeatLastLine" },
  },
  states: {
    call: {
      initial: "ringing",
      states: {
        ringing: {
          on: {
            ANSWER_CALL: { target: "onCall", actions: "onAnswerCall" },
            HELP: {
              actions: {
                type: "queueHint",
                params: { hint: "answer the phone" },
              },
            },
          },
        },
        onCall: {
          on: {
            ASK_WHOLE_HOUSE: { actions: "onAskWholeHouse" },
            ASK_BURNING_SMELL: { actions: "onAskBurningSmell" },
            START_JOB: [
              {
                guard: "hasBurningClue",
                target: "#blackout.kit",
                actions: "onStartJobWithClue",
              },
              {
                target: "#blackout.kit",
                actions: "onStartJobMissedClue",
              },
            ],
            HELP: {
              actions: {
                type: "queueHint",
                params: { hint: "ask about any burning smell or start the job" },
              },
            },
          },
        },
      },
    },

    kit: {
      on: {
        PICK_GLOVES: { actions: "pickGloves" },
        PICK_TESTER: { actions: "pickTester" },
        PICK_TORCH: { actions: "pickTorch" },
        PICK_SCREWDRIVER: { actions: "pickScrewdriver" },
        PICK_ITEM: { actions: "pickNamedItem" },
        LEAVE: [
          {
            guard: "kitReady",
            target: "investigate",
          },
          {
            actions: "warnMissingTester",
          },
        ],
        HELP: {
          actions: {
            type: "queueHint",
            params: { hint: "take insulated gloves, voltage tester, and torch" },
          },
        },
      },
    },

    investigate: {
      initial: "entry",
      states: {
        entry: {
          always: [
            {
              guard: "hasTorch",
              target: "lookingAround",
              actions: "enterInvestigateWithTorch",
            },
            {
              target: "lookingAround",
              actions: "enterInvestigateNoTorch",
            },
          ],
        },
        lookingAround: {
          on: {
            OPEN_BOARD: { target: "boardOpen", actions: "onOpenBoard" },
            HELP: {
              actions: {
                type: "queueHint",
                params: { hint: "open the switchboard" },
              },
            },
          },
        },
        boardOpen: {
          on: {
            RESET_MCB: { actions: "onResetMcb" },
            PROCEED_DANGER: { target: "#blackout.danger" },
            WARN_FAMILY: {
              target: "#blackout.danger.isolate",
              actions: "onWarnFamily",
            },
            ISOLATE_MAIN: {
              target: "#blackout.danger.lockout",
              actions: "onIsolateMain",
            },
            OPEN_SOCKET: {
              target: "#blackout.danger.liveContact",
              actions: "onLiveContactMistake",
            },
            HELP: {
              actions: {
                type: "queueHint",
                params: { hint: "warn the family to stay away from the wall" },
              },
            },
          },
        },
      },
    },

    danger: {
      initial: "warnFamily",
      states: {
        warnFamily: {
          on: {
            WARN_FAMILY: { target: "isolate", actions: "onWarnFamily" },
            ISOLATE_MAIN: { target: "lockout", actions: "onIsolateMain" },
            OPEN_SOCKET: {
              target: "liveContact",
              actions: "onLiveContactMistake",
            },
            HELP: {
              actions: {
                type: "queueHint",
                params: { hint: "warn the family to step back" },
              },
            },
          },
        },
        isolate: {
          on: {
            ISOLATE_MAIN: { target: "lockout", actions: "onIsolateMain" },
            OPEN_SOCKET: {
              target: "liveContact",
              actions: "onLiveContactMistake",
            },
            HELP: {
              actions: {
                type: "queueHint",
                params: { hint: "switch off the main supply" },
              },
            },
          },
        },
        lockout: {
          on: {
            PLACE_LOCKOUT_TAG: { target: "verify", actions: "onPlaceLockoutTag" },
            TEST_VOLTAGE: {
              target: "noLockout",
              actions: "onNoLockoutMistake",
            },
            OPEN_SOCKET: {
              target: "noLockout",
              actions: "onNoLockoutMistake",
            },
            HELP: {
              actions: {
                type: "queueHint",
                params: { hint: "put the lockout tag on the main switch" },
              },
            },
          },
        },
        verify: {
          on: {
            TEST_VOLTAGE: { target: "open", actions: "onTestVoltageDead" },
            OPEN_SOCKET: {
              target: "skipTest",
              actions: "onSkipTestMistake",
            },
            HELP: {
              actions: {
                type: "queueHint",
                params: { hint: "test for voltage with the tester" },
              },
            },
          },
        },
        open: {
          on: {
            OPEN_SOCKET: [
              {
                guard: "safeToOpen",
                target: "#blackout.repair",
                actions: "onOpenSocketSafe",
              },
              {
                target: "liveContact",
                actions: "onLiveContactMistake",
              },
            ],
            HELP: {
              actions: {
                type: "queueHint",
                params: { hint: "open the socket cover" },
              },
            },
          },
        },
        liveContact: {
          on: {
            CONTINUE_FROM_MISTAKE: [
              { guard: "wasFamilyWarned", target: "isolate" },
              { target: "warnFamily" },
            ],
          },
          after: {
            3000: [
              { guard: "wasFamilyWarned", target: "isolate" },
              { target: "warnFamily" },
            ],
          },
        },
        noLockout: {
          always: { target: "lockout" },
        },
        skipTest: {
          always: { target: "verify" },
        },
      },
    },

    repair: {
      initial: "tighten",
      states: {
        tighten: {
          on: {
            TIGHTEN_TERMINAL: {
              target: "restore",
              actions: "onTightenTerminal",
            },
            HELP: {
              actions: {
                type: "queueHint",
                params: { hint: "tighten the neutral terminal" },
              },
            },
          },
        },
        restore: {
          on: {
            RESTORE_SUPPLY: {
              target: "#blackout.debrief",
              actions: "onRestoreSupply",
            },
            HELP: {
              actions: {
                type: "queueHint",
                params: { hint: "switch on the main supply" },
              },
            },
          },
        },
      },
    },

    debrief: {
      type: "final",
      entry: "onEnterDebrief",
    },
  },
});
