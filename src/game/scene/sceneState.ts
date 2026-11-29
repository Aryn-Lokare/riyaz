import { create } from "zustand";

export type Viewpoint = "room" | "board" | "socket";
export type LightMode = "blackout" | "torch" | "lightsOn";
export type TesterReading = "idle" | "0V" | "230V";
export type HighlightTarget =
  | "board"
  | "mainSwitch"
  | "mcb"
  | "socket"
  | "tester"
  | "lockoutTag";
export type HazardType = "sparks";
export type PulseTarget = HighlightTarget | "room" | null;

export type SceneEvent =
  | "OPEN_BOARD"
  | "ISOLATE_MAIN"
  | "PLACE_LOCKOUT_TAG"
  | "TEST_VOLTAGE_DEAD"
  | "TEST_VOLTAGE_LIVE"
  | "OPEN_SOCKET_SAFE"
  | "OPEN_SOCKET_LIVE"
  | "TIGHTEN_TERMINAL"
  | "RESTORE_SUPPLY"
  | "LIGHTS_ON"
  | "RESET_SCENE";

export type SceneState = {
  viewpoint: Viewpoint;
  lightMode: LightMode;
  boardCoverOpen: boolean;
  mainSwitchOn: boolean;
  mcbTripped: boolean;
  lockoutTagPlaced: boolean;
  socketCoverOpen: boolean;
  terminalFixed: boolean;
  testerVisible: boolean;
  testerReading: TesterReading;
  highlight: null | HighlightTarget;
  hazard: null | HazardType;
  successPulse: number;
  pulseTarget: PulseTarget;
};

export type SceneActions = {
  /** Move the camera to a named scene viewpoint. */
  setViewpoint: (viewpoint: Viewpoint) => void;
  /** Change the active room lighting mode. */
  setLightMode: (lightMode: LightMode) => void;
  /** Open or close the switchboard front cover. */
  setBoardCover: (open: boolean) => void;
  /** Toggle the main isolator switch position. */
  setMainSwitch: (on: boolean) => void;
  /** Place or remove the red lockout tag on the main switch. */
  setLockoutTag: (placed: boolean) => void;
  /** Open or remove the wall socket faceplate cover. */
  setSocketCover: (open: boolean) => void;
  /** Set voltage tester visibility and reading. */
  setTester: (visible: boolean, reading?: TesterReading) => void;
  /** Highlight a specific interactable object, or clear highlight with null. */
  setHighlight: (target: null | HighlightTarget) => void;
  /** Trigger the electrical spark burst, light flicker, and camera shake. */
  triggerSparks: () => void;
  /** Clear the active hazard state after effects finish. */
  clearHazard: () => void;
  /** Increment successPulse to trigger a green-white confirmation glow. */
  triggerSuccessPulse: (target?: PulseTarget) => void;
  /** Mark the loose neutral terminal as tightened and clear the MCB trip. */
  fixTerminal: () => void;
  /** Reset all scene state back to initial blackout defaults. */
  reset: () => void;
};

export type SceneStore = SceneState & SceneActions;

/** Shared 3D world-space anchor coordinates for key scene props and viewpoints. */
export const SCENE_ANCHORS = {
  board: [-0.95, 1.55, -2.44] as const,
  socket: [2.95, 0.55, -0.6] as const,
  window: [-2.96, 1.65, -0.3] as const,
  roomCenter: [0.1, 1.05, -1.1] as const,
} as const;

const INITIAL_SCENE_STATE: SceneState = {
  viewpoint: "room",
  lightMode: "blackout",
  boardCoverOpen: false,
  mainSwitchOn: true,
  mcbTripped: true,
  lockoutTagPlaced: false,
  socketCoverOpen: false,
  terminalFixed: false,
  testerVisible: false,
  testerReading: "idle",
  highlight: null,
  hazard: null,
  successPulse: 0,
  pulseTarget: null,
};

export const useSceneStore = create<SceneStore>((set) => ({
  ...INITIAL_SCENE_STATE,

  setViewpoint: (viewpoint) => set({ viewpoint }),
  setLightMode: (lightMode) => set({ lightMode }),
  setBoardCover: (boardCoverOpen) => set({ boardCoverOpen }),
  setMainSwitch: (mainSwitchOn) => set({ mainSwitchOn }),
  setLockoutTag: (lockoutTagPlaced) => set({ lockoutTagPlaced }),
  setSocketCover: (socketCoverOpen) => set({ socketCoverOpen }),
  setTester: (testerVisible, reading) =>
    set((state) => ({
      testerVisible,
      testerReading: reading ?? state.testerReading,
    })),
  setHighlight: (highlight) => set({ highlight }),
  triggerSparks: () => set({ hazard: "sparks" }),
  clearHazard: () => set({ hazard: null }),
  triggerSuccessPulse: (target = null) =>
    set((state) => ({
      successPulse: state.successPulse + 1,
      pulseTarget: target,
    })),
  fixTerminal: () => set({ terminalFixed: true, mcbTripped: false }),
  reset: () => set({ ...INITIAL_SCENE_STATE }),
}));

/**
 * Dispatch a high-level story event to update the 3D scene store,
 * camera viewpoint, and visual effects.
 *
 * This is the primary API that external state machines (e.g. XState)
 * and UI harnesses should call.
 */
export function dispatchSceneEvent(e: SceneEvent): void {
  const store = useSceneStore.getState();

  switch (e) {
    case "OPEN_BOARD":
      store.setViewpoint("board");
      store.setBoardCover(true);
      store.setHighlight("mainSwitch");
      break;

    case "ISOLATE_MAIN":
      store.setMainSwitch(false);
      store.setHighlight(null);
      store.triggerSuccessPulse("mainSwitch");
      break;

    case "PLACE_LOCKOUT_TAG":
      store.setLockoutTag(true);
      store.triggerSuccessPulse("lockoutTag");
      break;

    case "TEST_VOLTAGE_DEAD":
      store.setTester(true, "0V");
      store.triggerSuccessPulse("tester");
      break;

    case "TEST_VOLTAGE_LIVE":
      store.setTester(true, "230V");
      break;

    case "OPEN_SOCKET_SAFE":
      store.setViewpoint("socket");
      store.setSocketCover(true);
      break;

    case "OPEN_SOCKET_LIVE":
      store.setViewpoint("socket");
      store.setSocketCover(true);
      store.triggerSparks();
      break;

    case "TIGHTEN_TERMINAL":
      store.fixTerminal();
      store.triggerSuccessPulse("socket");
      break;

    case "RESTORE_SUPPLY":
      store.setMainSwitch(true);
      store.setLockoutTag(false);
      break;

    case "LIGHTS_ON":
      store.setLightMode("lightsOn");
      store.setViewpoint("room");
      store.triggerSuccessPulse("room");
      break;

    case "RESET_SCENE":
      store.reset();
      break;
  }
}
