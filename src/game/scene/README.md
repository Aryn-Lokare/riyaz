# Blackout: The Night Shift — 3D Scene Layer

The 3D scene layer is a pure view over a Zustand store (`sceneState.ts`). It has no XState or voice-capture dependencies. External game logic controls the scene exclusively through `dispatchSceneEvent(e: SceneEvent)`.

## `SceneEvent` API

Import from `@/src/game/scene/sceneState`:

```ts
import { dispatchSceneEvent, type SceneEvent } from "@/src/game/scene/sceneState";
```

| Event | Effect on Scene |
| --- | --- |
| `OPEN_BOARD` | Moves camera to `"board"`, opens switchboard cover, highlights `"mainSwitch"` |
| `ISOLATE_MAIN` | Switches `mainSwitchOn` to `false`, clears highlight, pulses `"mainSwitch"` |
| `PLACE_LOCKOUT_TAG` | Places red lockout tag on main switch, pulses `"lockoutTag"` |
| `TEST_VOLTAGE_DEAD` | Shows voltage tester reading `"0V"` (green), pulses `"tester"` |
| `TEST_VOLTAGE_LIVE` | Shows voltage tester reading `"230V"` (pulsing red glow) |
| `OPEN_SOCKET_SAFE` | Moves camera to `"socket"`, opens socket faceplate |
| `OPEN_SOCKET_LIVE` | Moves camera to `"socket"`, opens faceplate, triggers sparks + flicker + shake |
| `TIGHTEN_TERMINAL` | Fixes loose neutral terminal, clears `mcbTripped`, pulses `"socket"` |
| `RESTORE_SUPPLY` | Switches `mainSwitchOn` to `true`, removes lockout tag |
| `LIGHTS_ON` | Transitions lighting to `"lightsOn"`, moves camera to `"room"`, pulses `"room"` |
| `RESET_SCENE` | Restores all defaults (`"blackout"`, `"room"` viewpoint) |

## Store Fields (`SceneState`)

- `viewpoint`: `"room" | "board" | "socket"`
- `lightMode`: `"blackout" | "torch" | "lightsOn"`
- `boardCoverOpen`: `boolean`
- `mainSwitchOn`: `boolean` (defaults `true`)
- `mcbTripped`: `boolean` (defaults `true` until fault fixed)
- `lockoutTagPlaced`: `boolean`
- `socketCoverOpen`: `boolean`
- `terminalFixed`: `boolean`
- `testerVisible`: `boolean`
- `testerReading`: `"idle" | "0V" | "230V"`
- `highlight`: `null | "board" | "mainSwitch" | "mcb" | "socket" | "tester" | "lockoutTag"`
- `hazard`: `null | "sparks"`
- `successPulse`: `number`
- `pulseTarget`: `"board" | "mainSwitch" | "mcb" | "socket" | "tester" | "lockoutTag" | "room" | null`

## Plugging in an XState Machine

Call `dispatchSceneEvent` inside XState `actions` (no React hooks required):

```ts
import { setup } from "xstate";
import { dispatchSceneEvent } from "@/src/game/scene/sceneState";

export const blackoutMachine = setup({
  actions: {
    openBoard: () => dispatchSceneEvent("OPEN_BOARD"),
    isolateMain: () => dispatchSceneEvent("ISOLATE_MAIN"),
    placeTag: () => dispatchSceneEvent("PLACE_LOCKOUT_TAG"),
    verifyDead: () => dispatchSceneEvent("TEST_VOLTAGE_DEAD"),
    openSocketSafe: () => dispatchSceneEvent("OPEN_SOCKET_SAFE"),
    openSocketLive: () => dispatchSceneEvent("OPEN_SOCKET_LIVE"),
    tightenTerminal: () => dispatchSceneEvent("TIGHTEN_TERMINAL"),
    restoreSupply: () => dispatchSceneEvent("RESTORE_SUPPLY"),
    lightsOn: () => dispatchSceneEvent("LIGHTS_ON"),
    resetScene: () => dispatchSceneEvent("RESET_SCENE"),
  },
}).createMachine({
  id: "blackout",
  initial: "investigateBoard",
  states: {
    investigateBoard: {
      entry: "openBoard",
      on: {
        ISOLATE: { target: "lockout", actions: "isolateMain" },
      },
    },
    lockout: {
      on: {
        TAG: { target: "verifyDead", actions: "placeTag" },
      },
    },
    verifyDead: {
      on: {
        TEST_DEAD: { target: "repairSocket", actions: "verifyDead" },
      },
    },
    repairSocket: {
      entry: "openSocketSafe",
      on: {
        TIGHTEN: { target: "restore", actions: "tightenTerminal" },
      },
    },
    restore: {
      on: {
        RESTORE: { target: "done", actions: ["restoreSupply", "lightsOn"] },
      },
    },
    done: {
      type: "final",
    },
  },
});
```

## Performance & Accessibility

- `<GameCanvas lowEnd />` disables shadows and spark particle bursts for low-end laptops.
- `prefers-reduced-motion` is respected automatically (or overridden via `<GameCanvas reducedMotion />`), replacing camera shake, light flicker, and sparks with a red flash overlay.
