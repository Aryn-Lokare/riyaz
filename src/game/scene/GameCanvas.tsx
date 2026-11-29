"use client";

import React, { Component, Suspense, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import { Canvas } from "@react-three/fiber";
import { useSceneStore } from "./sceneState";

const DynamicScene = dynamic(() => import("./Scene"), { ssr: false });

export type GameCanvasProps = {
  /** Disable shadows and particle bursts for low-end devices. */
  lowEnd?: boolean;
  /** Override prefers-reduced-motion detection. */
  reducedMotion?: boolean;
  className?: string;
};

type ErrorBoundaryState = { hasError: boolean };

class SceneErrorBoundary extends Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full items-center justify-center bg-slate-950 p-6 text-center text-slate-200">
          <div>
            <p className="text-base font-semibold">3D Scene failed to load</p>
            <p className="mt-1 text-sm text-slate-400">
              Please refresh or switch to Lite Mode.
            </p>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function SceneLoader() {
  return (
    <div className="flex h-full w-full items-center justify-center bg-slate-950 text-sm text-slate-300">
      Loading living room scene...
    </div>
  );
}

function subscribeNoop() {
  return () => {};
}

function subscribeReducedMotion(callback: () => void) {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", callback);
  return () => mq.removeEventListener("change", callback);
}

function getReducedMotionSnapshot() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Client-only 3D Canvas wrapper with Suspense loader, ErrorBoundary,
 * lite-mode support, and reduced-motion red flash overlay.
 */
export function GameCanvas({
  lowEnd = false,
  reducedMotion: reducedMotionProp,
  className = "h-full w-full",
}: GameCanvasProps) {
  const mounted = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false
  );
  const prefersReduced = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    () => false
  );
  const hazard = useSceneStore((s) => s.hazard);

  const reducedMotion = reducedMotionProp ?? prefersReduced;

  return (
    <div className={`relative overflow-hidden bg-slate-950 ${className}`}>
      <SceneErrorBoundary>
        {!mounted ? (
          <SceneLoader />
        ) : (
          <Suspense fallback={<SceneLoader />}>
            <Canvas
              shadows={!lowEnd}
              dpr={lowEnd ? 1 : [1, 1.5]}
              camera={{ position: [-0.25, 2.05, 3.05], fov: 48, near: 0.1, far: 40 }}
              gl={{ antialias: !lowEnd, powerPreference: "high-performance" }}
            >
              <DynamicScene lowEnd={lowEnd} reducedMotion={reducedMotion} />
            </Canvas>
          </Suspense>
        )}
      </SceneErrorBoundary>

      {/* Reduced-motion hazard indicator replacing shake, flicker, and sparks */}
      {reducedMotion && hazard === "sparks" && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-red-600/35 transition-opacity duration-300"
        />
      )}
    </div>
  );
}
