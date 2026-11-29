"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { SCENE_ANCHORS, useSceneStore, type Viewpoint } from "./sceneState";

type CameraRigProps = {
  reducedMotion?: boolean;
};

type CameraPreset = {
  pos: readonly [number, number, number];
  lookAt: readonly [number, number, number];
};

const VIEWPOINT_PRESETS: Record<Viewpoint, CameraPreset> = {
  room: {
    pos: [-0.25, 2.05, 3.05],
    lookAt: SCENE_ANCHORS.roomCenter,
  },
  board: {
    pos: [-0.95, 1.58, -1.52],
    lookAt: SCENE_ANCHORS.board,
  },
  socket: {
    pos: [2.05, 0.65, -0.6],
    lookAt: SCENE_ANCHORS.socket,
  },
};

/**
 * Smoothly animates camera position and lookAt between named viewpoints (~1.2s),
 * adds subtle idle drift, and applies a brief shake during spark hazards.
 */
export function CameraRig({ reducedMotion = false }: CameraRigProps) {
  const viewpoint = useSceneStore((s) => s.viewpoint);
  const hazard = useSceneStore((s) => s.hazard);

  const currentLookAt = useRef(new THREE.Vector3(...VIEWPOINT_PRESETS.room.lookAt));
  const targetPos = useRef(new THREE.Vector3(...VIEWPOINT_PRESETS.room.pos));
  const targetLookAt = useRef(new THREE.Vector3(...VIEWPOINT_PRESETS.room.lookAt));

  useFrame(({ camera, clock }, delta) => {
    const dt = Math.min(delta, 0.1);
    const preset = VIEWPOINT_PRESETS[viewpoint];

    targetPos.current.set(...preset.pos);
    targetLookAt.current.set(...preset.lookAt);

    // Subtle idle breathing drift (a few cm) so the scene feels alive
    if (!reducedMotion) {
      const t = clock.elapsedTime;
      targetPos.current.x += Math.sin(t * 0.45) * 0.025;
      targetPos.current.y += Math.cos(t * 0.6) * 0.015;
    }

    // Brief camera shake during electrical sparks
    if (hazard === "sparks" && !reducedMotion) {
      const s = clock.elapsedTime * 55;
      targetPos.current.x += Math.sin(s) * 0.035;
      targetPos.current.y += Math.cos(s * 1.3) * 0.028;
    }

    // ~1.2s eased damping
    const dampLambda = 3.2;
    camera.position.x = THREE.MathUtils.damp(
      camera.position.x,
      targetPos.current.x,
      dampLambda,
      dt
    );
    camera.position.y = THREE.MathUtils.damp(
      camera.position.y,
      targetPos.current.y,
      dampLambda,
      dt
    );
    camera.position.z = THREE.MathUtils.damp(
      camera.position.z,
      targetPos.current.z,
      dampLambda,
      dt
    );

    currentLookAt.current.x = THREE.MathUtils.damp(
      currentLookAt.current.x,
      targetLookAt.current.x,
      dampLambda,
      dt
    );
    currentLookAt.current.y = THREE.MathUtils.damp(
      currentLookAt.current.y,
      targetLookAt.current.y,
      dampLambda,
      dt
    );
    currentLookAt.current.z = THREE.MathUtils.damp(
      currentLookAt.current.z,
      targetLookAt.current.z,
      dampLambda,
      dt
    );

    camera.lookAt(currentLookAt.current);
  });

  return null;
}
