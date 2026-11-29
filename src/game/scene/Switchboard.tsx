"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Highlight } from "./Highlight";
import { SCENE_ANCHORS, useSceneStore } from "./sceneState";

/**
 * Wall-mounted electrical distribution board with hinged cover,
 * main isolator switch, and 4 MCBs (MCB #2 shows tripped state).
 */
export function Switchboard() {
  const boardCoverOpen = useSceneStore((s) => s.boardCoverOpen);
  const mainSwitchOn = useSceneStore((s) => s.mainSwitchOn);
  const mcbTripped = useSceneStore((s) => s.mcbTripped);
  const highlight = useSceneStore((s) => s.highlight);

  const doorPivotRef = useRef<THREE.Group>(null);
  const mainLeverRef = useRef<THREE.Group>(null);
  const mcb2LeverRef = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    if (doorPivotRef.current) {
      const targetAngle = boardCoverOpen ? -Math.PI * 0.65 : 0;
      doorPivotRef.current.rotation.y = THREE.MathUtils.damp(
        doorPivotRef.current.rotation.y,
        targetAngle,
        6,
        dt
      );
    }
    if (mainLeverRef.current) {
      // Up (-0.45 rad) = ON, Down (+0.55 rad) = OFF
      const targetRot = mainSwitchOn ? -0.45 : 0.55;
      mainLeverRef.current.rotation.x = THREE.MathUtils.damp(
        mainLeverRef.current.rotation.x,
        targetRot,
        8,
        dt
      );
    }
    if (mcb2LeverRef.current) {
      const targetRot = mcbTripped ? 0.6 : -0.4;
      mcb2LeverRef.current.rotation.x = THREE.MathUtils.damp(
        mcb2LeverRef.current.rotation.x,
        targetRot,
        8,
        dt
      );
    }
  });

  return (
    <group position={[...SCENE_ANCHORS.board]} name="switchboard">
      <Highlight active={highlight === "board"} intensity={0.9}>
        {/* Enclosure back box */}
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.42, 0.34, 0.08]} />
          <meshStandardMaterial color="#6b7280" roughness={0.55} metalness={0.35} />
        </mesh>

        {/* Recessed dark interior */}
        <mesh position={[0, 0, 0.036]}>
          <boxGeometry args={[0.36, 0.28, 0.02]} />
          <meshStandardMaterial color="#1f2937" roughness={0.8} />
        </mesh>

        {/* Main Isolator Switch (left side) */}
        <group position={[-0.11, 0.02, 0.05]}>
          <Highlight active={highlight === "mainSwitch"} color="#f59e0b" intensity={1.1}>
            <mesh>
              <boxGeometry args={[0.075, 0.12, 0.028]} />
              <meshStandardMaterial color="#e5e7eb" roughness={0.5} />
            </mesh>
            {/* Status indicator */}
            <mesh position={[0, 0.042, 0.016]}>
              <boxGeometry args={[0.025, 0.012, 0.005]} />
              <meshStandardMaterial
                color={mainSwitchOn ? "#ef4444" : "#22c55e"}
                emissive={mainSwitchOn ? "#ef4444" : "#22c55e"}
                emissiveIntensity={0.6}
              />
            </mesh>
            {/* Main switch lever */}
            <group ref={mainLeverRef} position={[0, 0, 0.018]}>
              <mesh position={[0, 0, 0.018]}>
                <boxGeometry args={[0.042, 0.018, 0.035]} />
                <meshStandardMaterial color="#dc2626" roughness={0.4} />
              </mesh>
            </group>
          </Highlight>
        </group>

        {/* 4 MCBs in a row */}
        <group position={[0.055, 0.02, 0.05]}>
          <Highlight active={highlight === "mcb"} color="#f59e0b" intensity={0.9}>
            {[0, 1, 2, 3].map((idx) => {
              const xOffset = (idx - 1.5) * 0.048;
              const isTripped = idx === 1 && mcbTripped;
              return (
                <group key={idx} position={[xOffset, 0, 0]}>
                  <mesh>
                    <boxGeometry args={[0.04, 0.11, 0.024]} />
                    <meshStandardMaterial color="#f3f4f6" roughness={0.5} />
                  </mesh>
                  <group
                    ref={idx === 1 ? mcb2LeverRef : undefined}
                    position={[0, 0, 0.014]}
                    rotation={[idx === 1 ? 0.6 : -0.4, 0, 0]}
                  >
                    <mesh position={[0, 0, 0.012]}>
                      <boxGeometry args={[0.024, 0.014, 0.024]} />
                      <meshStandardMaterial
                        color={isTripped ? "#f97316" : "#2563eb"}
                        roughness={0.4}
                      />
                    </mesh>
                  </group>
                </group>
              );
            })}
          </Highlight>
        </group>

        {/* Hinged Front Cover (hinged on left edge) */}
        <group ref={doorPivotRef} position={[-0.21, 0, 0.046]}>
          <mesh position={[0.21, 0, 0]}>
            <boxGeometry args={[0.42, 0.34, 0.015]} />
            <meshStandardMaterial
              color="#9ca3af"
              roughness={0.45}
              metalness={0.4}
            />
          </mesh>
          {/* Warning label on cover */}
          <mesh position={[0.21, 0.04, 0.009]}>
            <planeGeometry args={[0.1, 0.06]} />
            <meshStandardMaterial color="#facc15" roughness={0.6} />
          </mesh>
        </group>
      </Highlight>
    </group>
  );
}
