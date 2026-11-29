"use client";

import { useSceneStore } from "../scene/sceneState";

/**
 * Lightweight 2D illustrated fallback view for low-end devices (F14).
 */
export function Lite2DView() {
  const lightMode = useSceneStore((s) => s.lightMode);
  const boardCoverOpen = useSceneStore((s) => s.boardCoverOpen);
  const mainSwitchOn = useSceneStore((s) => s.mainSwitchOn);
  const lockoutTagPlaced = useSceneStore((s) => s.lockoutTagPlaced);
  const socketCoverOpen = useSceneStore((s) => s.socketCoverOpen);
  const terminalFixed = useSceneStore((s) => s.terminalFixed);
  const testerVisible = useSceneStore((s) => s.testerVisible);
  const testerReading = useSceneStore((s) => s.testerReading);
  const hazard = useSceneStore((s) => s.hazard);

  const bgClass =
    lightMode === "lightsOn"
      ? "bg-amber-950/40"
      : lightMode === "torch"
      ? "bg-slate-900"
      : "bg-slate-950";

  return (
    <div
      className={`relative flex h-full w-full items-center justify-center p-6 transition-colors duration-700 ${bgClass}`}
    >
      {hazard === "sparks" && (
        <div className="pointer-events-none absolute inset-0 animate-pulse bg-red-600/30" />
      )}

      <div className="grid w-full max-w-2xl grid-cols-2 gap-4">
        <div className="rounded-2xl border border-slate-700 bg-slate-900/90 p-4">
          <h3 className="text-xs font-semibold uppercase text-slate-400">
            Switchboard
          </h3>
          <div className="mt-3 space-y-1.5 text-sm">
            <div>Cover: {boardCoverOpen ? "Open" : "Closed"}</div>
            <div>
              Main Switch:{" "}
              <span className={mainSwitchOn ? "text-rose-400" : "text-emerald-400"}>
                {mainSwitchOn ? "ON (Live)" : "OFF (Isolated)"}
              </span>
            </div>
            <div>Lockout Tag: {lockoutTagPlaced ? "Placed" : "None"}</div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-700 bg-slate-900/90 p-4">
          <h3 className="text-xs font-semibold uppercase text-slate-400">
            Wall Socket
          </h3>
          <div className="mt-3 space-y-1.5 text-sm">
            <div>Faceplate: {socketCoverOpen ? "Removed" : "Closed"}</div>
            <div>
              Neutral Terminal:{" "}
              <span className={terminalFixed ? "text-emerald-400" : "text-amber-300"}>
                {terminalFixed ? "Tightened" : "Burnt & Loose"}
              </span>
            </div>
            {testerVisible && (
              <div>
                Tester:{" "}
                <span
                  className={
                    testerReading === "0V" ? "text-emerald-400" : "text-rose-400"
                  }
                >
                  {testerReading}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
