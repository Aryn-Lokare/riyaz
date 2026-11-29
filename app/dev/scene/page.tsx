"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { dialogue } from "@/src/game/dialogue/dialogue";
import { getLineEntry } from "@/src/game/dialogue/getLine";
import type { DialogueLang } from "@/src/game/dialogue/types";
import { GameCanvas } from "@/src/game/scene/GameCanvas";
import {
  dispatchSceneEvent,
  useSceneStore,
  type LightMode,
  type SceneEvent,
  type Viewpoint,
} from "@/src/game/scene/sceneState";

const ALL_EVENTS: SceneEvent[] = [
  "OPEN_BOARD",
  "ISOLATE_MAIN",
  "PLACE_LOCKOUT_TAG",
  "TEST_VOLTAGE_DEAD",
  "TEST_VOLTAGE_LIVE",
  "OPEN_SOCKET_SAFE",
  "OPEN_SOCKET_LIVE",
  "TIGHTEN_TERMINAL",
  "RESTORE_SUPPLY",
  "LIGHTS_ON",
  "RESET_SCENE",
];

const LIGHT_MODES: LightMode[] = ["blackout", "torch", "lightsOn"];
const VIEWPOINTS: Viewpoint[] = ["room", "board", "socket"];

const DEMO_SEQUENCE: SceneEvent[] = [
  "RESET_SCENE",
  "OPEN_BOARD",
  "ISOLATE_MAIN",
  "PLACE_LOCKOUT_TAG",
  "TEST_VOLTAGE_DEAD",
  "OPEN_SOCKET_SAFE",
  "TIGHTEN_TERMINAL",
  "RESTORE_SUPPLY",
  "LIGHTS_ON",
];

const MISTAKE_SEQUENCE: SceneEvent[] = [
  "RESET_SCENE",
  "TEST_VOLTAGE_LIVE",
  "OPEN_SOCKET_LIVE",
  "OPEN_BOARD",
  "ISOLATE_MAIN",
  "PLACE_LOCKOUT_TAG",
  "TEST_VOLTAGE_DEAD",
  "OPEN_SOCKET_SAFE",
  "TIGHTEN_TERMINAL",
  "RESTORE_SUPPLY",
  "LIGHTS_ON",
];

const EVENT_DIALOGUE_MAP: Partial<Record<SceneEvent, string>> = {
  RESET_SCENE: "inv_aarav_dark",
  OPEN_BOARD: "inv_meena_board",
  ISOLATE_MAIN: "danger_isolate_ok",
  PLACE_LOCKOUT_TAG: "danger_skip_test_hint",
  TEST_VOLTAGE_DEAD: "danger_verify_ok",
  TEST_VOLTAGE_LIVE: "danger_meena_ask",
  OPEN_SOCKET_SAFE: "repair_found",
  OPEN_SOCKET_LIVE: "danger_live_mistake_1",
  TIGHTEN_TERMINAL: "repair_confirm_restore",
  RESTORE_SUPPLY: "repair_confirm_restore",
  LIGHTS_ON: "repair_lights_on_aarav",
};

const ALL_DIALOGUE_IDS = Object.keys(dialogue);

export default function DevScenePage() {
  const [lowEnd, setLowEnd] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [lang, setLang] = useState<DialogueLang>("en");
  const [activeLineId, setActiveLineId] = useState<string>("inv_aarav_dark");
  const [activeSeqLabel, setActiveSeqLabel] = useState<string | null>(null);
  const timersRef = useRef<number[]>([]);

  const viewpoint = useSceneStore((s) => s.viewpoint);
  const lightMode = useSceneStore((s) => s.lightMode);
  const mainSwitchOn = useSceneStore((s) => s.mainSwitchOn);
  const mcbTripped = useSceneStore((s) => s.mcbTripped);
  const lockoutTagPlaced = useSceneStore((s) => s.lockoutTagPlaced);
  const terminalFixed = useSceneStore((s) => s.terminalFixed);
  const testerReading = useSceneStore((s) => s.testerReading);
  const setViewpoint = useSceneStore((s) => s.setViewpoint);
  const setLightMode = useSceneStore((s) => s.setLightMode);

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
    setActiveSeqLabel(null);
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const triggerEventWithLine = useCallback((ev: SceneEvent) => {
    dispatchSceneEvent(ev);
    const mapped = EVENT_DIALOGUE_MAP[ev];
    if (mapped) setActiveLineId(mapped);
  }, []);

  const runSequence = useCallback(
    (name: string, events: SceneEvent[]) => {
      clearTimers();
      setActiveSeqLabel(`${name} (0/${events.length})`);

      events.forEach((ev, idx) => {
        const id = window.setTimeout(() => {
          triggerEventWithLine(ev);
          if (idx === events.length - 1) {
            setActiveSeqLabel(null);
          } else {
            setActiveSeqLabel(`${name}: ${ev} (${idx + 1}/${events.length})`);
          }
        }, idx * 1500);
        timersRef.current.push(id);
      });
    },
    [clearTimers, triggerEventWithLine]
  );

  const activeLine = getLineEntry(activeLineId, lang);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-slate-950 text-slate-100">
      <GameCanvas lowEnd={lowEnd} reducedMotion={reducedMotion} />

      {/* Dialogue Subtitle Bar */}
      {activeLine && (
        <div className="pointer-events-none absolute bottom-5 left-1/2 z-20 w-[min(92vw,36rem)] -translate-x-1/2 rounded-xl border border-slate-700/80 bg-slate-950/85 px-4 py-3 shadow-xl backdrop-blur-md">
          <div className="mb-1 flex items-center justify-between text-[11px]">
            <span className="font-semibold uppercase tracking-wide text-amber-300">
              {activeLine.speakerInfo.displayName}
            </span>
            <span className="font-mono text-slate-400">
              {activeLine.id} ({lang.toUpperCase()})
            </span>
          </div>
          <p
            className={`text-sm leading-snug ${
              activeLine.tone === "urgent"
                ? "font-semibold text-rose-300"
                : activeLine.tone === "warning"
                ? "text-amber-200"
                : activeLine.tone === "warm"
                ? "text-emerald-200"
                : "text-slate-100"
            }`}
          >
            {activeLine.text}
          </p>
        </div>
      )}

      {/* Floating Dev Control Panel */}
      <aside className="absolute top-3 right-3 z-20 flex max-h-[calc(100vh-1.5rem)] w-80 flex-col gap-3 overflow-y-auto rounded-xl border border-slate-700/70 bg-slate-900/85 p-3 text-xs backdrop-blur-md">
        <div className="flex items-center justify-between">
          <h1 className="text-sm font-semibold text-amber-300">
            Blackout 3D Scene Harness
          </h1>
          {activeSeqLabel && (
            <button
              onClick={clearTimers}
              className="rounded bg-rose-600 px-2 py-0.5 text-[11px] font-medium hover:bg-rose-500"
            >
              Stop
            </button>
          )}
        </div>

        {activeSeqLabel && (
          <div className="rounded bg-amber-500/20 px-2 py-1 text-[11px] text-amber-200">
            {activeSeqLabel}
          </div>
        )}

        {/* Sequence Runners */}
        <div className="grid grid-cols-2 gap-1.5">
          <button
            onClick={() => runSequence("Demo", DEMO_SEQUENCE)}
            className="rounded-md bg-emerald-600 px-2 py-1.5 font-medium text-white hover:bg-emerald-500"
          >
            Play demo sequence
          </button>
          <button
            onClick={() => runSequence("Mistake", MISTAKE_SEQUENCE)}
            className="rounded-md bg-amber-600 px-2 py-1.5 font-medium text-white hover:bg-amber-500"
          >
            Play mistake sequence
          </button>
        </div>

        {/* Scene Events */}
        <div>
          <p className="mb-1 font-medium text-slate-400">SceneEvents</p>
          <div className="grid grid-cols-2 gap-1">
            {ALL_EVENTS.map((ev) => (
              <button
                key={ev}
                onClick={() => {
                  clearTimers();
                  triggerEventWithLine(ev);
                }}
                className="truncate rounded border border-slate-700 bg-slate-800 px-2 py-1 text-left font-mono text-[10px] hover:border-amber-400 hover:bg-slate-700"
                title={ev}
              >
                {ev}
              </button>
            ))}
          </div>
        </div>

        {/* Light Modes */}
        <div>
          <p className="mb-1 font-medium text-slate-400">LightMode</p>
          <div className="grid grid-cols-3 gap-1">
            {LIGHT_MODES.map((mode) => (
              <button
                key={mode}
                onClick={() => setLightMode(mode)}
                className={`rounded px-2 py-1 font-medium ${
                  lightMode === mode
                    ? "bg-amber-500 text-slate-950"
                    : "bg-slate-800 text-slate-200 hover:bg-slate-700"
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        {/* Viewpoints */}
        <div>
          <p className="mb-1 font-medium text-slate-400">Viewpoint</p>
          <div className="grid grid-cols-3 gap-1">
            {VIEWPOINTS.map((vp) => (
              <button
                key={vp}
                onClick={() => setViewpoint(vp)}
                className={`rounded px-2 py-1 font-medium ${
                  viewpoint === vp
                    ? "bg-sky-500 text-slate-950"
                    : "bg-slate-800 text-slate-200 hover:bg-slate-700"
                }`}
              >
                {vp}
              </button>
            ))}
          </div>
        </div>

        {/* Dialogue Preview & Language */}
        <div className="border-t border-slate-800 pt-2">
          <div className="mb-1 flex items-center justify-between">
            <span className="font-medium text-slate-400">Dialogue</span>
            <div className="flex gap-1">
              {(["en", "hi"] as const).map((l) => (
                <button
                  key={l}
                  onClick={() => setLang(l)}
                  className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                    lang === l
                      ? "bg-amber-500 text-slate-950"
                      : "bg-slate-800 text-slate-300"
                  }`}
                >
                  {l}
                </button>
              ))}
            </div>
          </div>
          <select
            value={activeLineId}
            onChange={(e) => setActiveLineId(e.target.value)}
            className="w-full rounded border border-slate-700 bg-slate-800 px-2 py-1 font-mono text-[10px] text-slate-100"
          >
            {ALL_DIALOGUE_IDS.map((id) => (
              <option key={id} value={id}>
                {id}
              </option>
            ))}
          </select>
        </div>

        {/* Quality / Accessibility Toggles */}
        <div className="flex items-center justify-between border-t border-slate-800 pt-2">
          <label className="flex cursor-pointer items-center gap-1.5">
            <input
              type="checkbox"
              checked={lowEnd}
              onChange={(e) => setLowEnd(e.target.checked)}
              className="accent-amber-400"
            />
            <span>Lite mode</span>
          </label>
          <label className="flex cursor-pointer items-center gap-1.5">
            <input
              type="checkbox"
              checked={reducedMotion}
              onChange={(e) => setReducedMotion(e.target.checked)}
              className="accent-amber-400"
            />
            <span>Reduced motion</span>
          </label>
        </div>

        {/* Live State Readout */}
        <div className="rounded bg-slate-950/80 p-2 font-mono text-[10px] text-slate-300">
          <div>view={viewpoint} | light={lightMode}</div>
          <div>
            main={mainSwitchOn ? "ON" : "OFF"} | mcb={mcbTripped ? "TRIP" : "OK"}{" "}
            | tag={lockoutTagPlaced ? "YES" : "NO"}
          </div>
          <div>
            fixed={terminalFixed ? "YES" : "NO"} | tester={testerReading}
          </div>
        </div>
      </aside>
    </main>
  );
}
