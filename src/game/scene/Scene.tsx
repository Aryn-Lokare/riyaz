"use client";

import { CameraRig } from "./CameraRig";
import { Characters } from "./Characters";
import { Effects } from "./Effects";
import { Lighting } from "./Lighting";
import { Props } from "./Props";
import { Room } from "./Room";
import { Socket } from "./Socket";
import { Switchboard } from "./Switchboard";
import { Tester } from "./Tester";

export type SceneProps = {
  lowEnd?: boolean;
  reducedMotion?: boolean;
};

/**
 * Root 3D scene composition for "Blackout: The Night Shift".
 * Reacts purely to Zustand sceneState without embedding story logic.
 */
export function Scene({ lowEnd = false, reducedMotion = false }: SceneProps) {
  return (
    <>
      <color attach="background" args={["#050811"]} />
      <Lighting lowEnd={lowEnd} reducedMotion={reducedMotion} />
      <CameraRig reducedMotion={reducedMotion} />
      <Room />
      <Characters reducedMotion={reducedMotion} />
      <Switchboard />
      <Socket />
      <Tester />
      <Props />
      <Effects lowEnd={lowEnd} reducedMotion={reducedMotion} />
    </>
  );
}

export default Scene;
