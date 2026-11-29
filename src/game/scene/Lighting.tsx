"use client";

import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { SCENE_ANCHORS, useSceneStore } from "./sceneState";

type LightingProps = {
  lowEnd?: boolean;
  reducedMotion?: boolean;
};

const BLACKOUT_AMBIENT_COLOR = new THREE.Color("#2b4570");
const WARM_AMBIENT_COLOR = new THREE.Color("#fff1d6");

/**
 * Computes a gentle deterministic point-light flicker multiplier
 * used during electrical fault events.
 */
export function getFlickerMultiplier(
  elapsedTime: number,
  active: boolean,
  reducedMotion: boolean
): number {
  if (!active || reducedMotion) return 1;
  const wave =
    Math.sin(elapsedTime * 47) * 0.35 +
    Math.sin(elapsedTime * 73) * 0.25 +
    Math.cos(elapsedTime * 19) * 0.15;
  return THREE.MathUtils.clamp(0.45 + wave, 0.1, 1.15);
}

/**
 * Manages smooth transitions between blackout, torch, and lightsOn modes.
 * Limits shadows to a single directional moonlight source for 30+ fps performance.
 */
export function Lighting({ lowEnd = false, reducedMotion = false }: LightingProps) {
  const lightMode = useSceneStore((s) => s.lightMode);
  const viewpoint = useSceneStore((s) => s.viewpoint);
  const hazard = useSceneStore((s) => s.hazard);

  const ambientRef = useRef<THREE.AmbientLight>(null);
  const moonRef = useRef<THREE.DirectionalLight>(null);
  const ceilingMainRef = useRef<THREE.PointLight>(null);
  const ceilingFillRef = useRef<THREE.PointLight>(null);
  const torchRef = useRef<THREE.SpotLight>(null);
  const torchTargetRef = useRef<THREE.Object3D>(null);

  const currentFocusVec = useRef(new THREE.Vector3(...SCENE_ANCHORS.roomCenter));

  useEffect(() => {
    if (torchRef.current && torchTargetRef.current) {
      torchRef.current.target = torchTargetRef.current;
    }
  }, []);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.1);
    const speed = 2.4; // ~1.5s smooth transition

    const isLightsOn = lightMode === "lightsOn";
    const isTorch = lightMode === "torch";
    const flicker = getFlickerMultiplier(
      clock.elapsedTime,
      hazard === "sparks",
      reducedMotion
    );

    if (ambientRef.current) {
      const targetIntensity = isLightsOn ? 0.68 : 0.09;
      const targetColor = isLightsOn ? WARM_AMBIENT_COLOR : BLACKOUT_AMBIENT_COLOR;
      ambientRef.current.intensity = THREE.MathUtils.damp(
        ambientRef.current.intensity,
        targetIntensity * (isLightsOn ? flicker : 1),
        speed,
        dt
      );
      ambientRef.current.color.lerp(targetColor, Math.min(1, dt * speed));
    }

    if (moonRef.current) {
      const targetMoon = isLightsOn ? 0.12 : 0.42;
      moonRef.current.intensity = THREE.MathUtils.damp(
        moonRef.current.intensity,
        targetMoon,
        speed,
        dt
      );
    }

    if (ceilingMainRef.current) {
      const targetCeiling = isLightsOn ? 2.8 : 0;
      ceilingMainRef.current.intensity =
        THREE.MathUtils.damp(
          ceilingMainRef.current.intensity,
          targetCeiling,
          speed,
          dt
        ) * flicker;
    }

    if (ceilingFillRef.current) {
      const targetFill = isLightsOn ? 1.4 : 0;
      ceilingFillRef.current.intensity =
        THREE.MathUtils.damp(
          ceilingFillRef.current.intensity,
          targetFill,
          speed,
          dt
        ) * flicker;
    }

    if (torchRef.current) {
      const targetAnchor =
        viewpoint === "board"
          ? SCENE_ANCHORS.board
          : viewpoint === "socket"
          ? SCENE_ANCHORS.socket
          : SCENE_ANCHORS.roomCenter;

      currentFocusVec.current.lerp(
        new THREE.Vector3(...targetAnchor),
        Math.min(1, dt * 4)
      );
      if (torchTargetRef.current) {
        torchTargetRef.current.position.copy(currentFocusVec.current);
        torchTargetRef.current.updateMatrixWorld();
      }

      const targetTorch = isTorch ? 3.2 * flicker : 0;
      torchRef.current.intensity = THREE.MathUtils.damp(
        torchRef.current.intensity,
        targetTorch,
        4.5,
        dt
      );
    }
  });

  return (
    <>
      <ambientLight ref={ambientRef} intensity={0.09} color="#2b4570" />

      {/* Single shadow-casting light (cool moonlight through left window) */}
      <directionalLight
        ref={moonRef}
        position={[-5.2, 2.8, -0.3]}
        intensity={0.42}
        color="#7aa2e3"
        castShadow={!lowEnd}
        shadow-mapSize-width={512}
        shadow-mapSize-height={512}
        shadow-camera-near={0.5}
        shadow-camera-far={12}
        shadow-camera-left={-4}
        shadow-camera-right={4}
        shadow-camera-top={4}
        shadow-camera-bottom={-4}
      />

      {/* Warm ceiling point lights (fade in on lightsOn) */}
      <pointLight
        ref={ceilingMainRef}
        position={[0.4, 2.75, -0.8]}
        intensity={0}
        color="#ffdca8"
        distance={9}
        decay={1.6}
      />
      <pointLight
        ref={ceilingFillRef}
        position={[-1.1, 2.65, -1.6]}
        intensity={0}
        color="#ffe6bd"
        distance={7}
        decay={1.8}
      />

      {/* Torch spotlight following active focus */}
      <object3D ref={torchTargetRef} />
      <spotLight
        ref={torchRef}
        position={[0.2, 1.5, 1.4]}
        intensity={0}
        color="#fff6e0"
        angle={0.42}
        penumbra={0.55}
        distance={8}
        decay={1.4}
      />
    </>
  );
}
