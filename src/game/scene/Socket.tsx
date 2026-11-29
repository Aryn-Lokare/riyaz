"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Highlight } from "./Highlight";
import { SCENE_ANCHORS, useSceneStore } from "./sceneState";

/**
 * Wall electrical socket on the right wall with removable faceplate,
 * two internal terminals, burnt scorch mark, and loose/tightened wire state.
 */
export function Socket() {
  const socketCoverOpen = useSceneStore((s) => s.socketCoverOpen);
  const terminalFixed = useSceneStore((s) => s.terminalFixed);
  const highlight = useSceneStore((s) => s.highlight);

  const coverRef = useRef<THREE.Group>(null);
  const looseWireRef = useRef<THREE.Mesh>(null);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    if (coverRef.current) {
      const targetZ = socketCoverOpen ? 0.14 : 0.022;
      const targetY = socketCoverOpen ? -0.11 : 0;
      const targetRotX = socketCoverOpen ? 0.35 : 0;
      coverRef.current.position.z = THREE.MathUtils.damp(
        coverRef.current.position.z,
        targetZ,
        7,
        dt
      );
      coverRef.current.position.y = THREE.MathUtils.damp(
        coverRef.current.position.y,
        targetY,
        7,
        dt
      );
      coverRef.current.rotation.x = THREE.MathUtils.damp(
        coverRef.current.rotation.x,
        targetRotX,
        7,
        dt
      );
    }

    if (looseWireRef.current) {
      const targetRotZ = terminalFixed ? 0 : 0.32;
      looseWireRef.current.rotation.z = THREE.MathUtils.damp(
        looseWireRef.current.rotation.z,
        targetRotZ,
        8,
        dt
      );
    }
  });

  return (
    <group
      position={[...SCENE_ANCHORS.socket]}
      rotation={[0, -Math.PI / 2, 0]}
      name="wall-socket"
    >
      <Highlight active={highlight === "socket"} intensity={0.95}>
        {/* Wall back-box */}
        <mesh>
          <boxGeometry args={[0.18, 0.14, 0.025]} />
          <meshStandardMaterial color="#374151" roughness={0.7} />
        </mesh>

        {/* Burnt scorch mark (visible until repaired) */}
        {!terminalFixed && (
          <mesh position={[0.03, -0.01, 0.014]}>
            <circleGeometry args={[0.048, 20]} />
            <meshStandardMaterial
              color="#111111"
              roughness={0.95}
              transparent
              opacity={0.85}
            />
          </mesh>
        )}

        {/* Left Terminal (Live - Brass) */}
        <group position={[-0.04, 0.01, 0.018]}>
          <mesh>
            <boxGeometry args={[0.028, 0.036, 0.02]} />
            <meshStandardMaterial color="#d4a84f" roughness={0.35} metalness={0.75} />
          </mesh>
          <mesh position={[0, -0.032, 0]}>
            <cylinderGeometry args={[0.005, 0.005, 0.045, 8]} />
            <meshStandardMaterial color="#92400e" roughness={0.6} />
          </mesh>
        </group>

        {/* Right Terminal (Neutral - Loose & burnt until fixed) */}
        <group position={[0.04, 0.01, 0.018]}>
          <mesh>
            <boxGeometry args={[0.028, 0.036, 0.02]} />
            <meshStandardMaterial
              color={terminalFixed ? "#d4a84f" : "#4b3621"}
              roughness={terminalFixed ? 0.35 : 0.85}
              metalness={terminalFixed ? 0.75 : 0.25}
            />
          </mesh>
          {/* Terminal screw */}
          <mesh position={[0, 0.005, 0.012]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.007, 0.007, 0.006, 10]} />
            <meshStandardMaterial color="#e5e7eb" metalness={0.8} roughness={0.25} />
          </mesh>
          {/* Neutral wire (angled/loose when faulty, straight when tightened) */}
          <mesh ref={looseWireRef} position={[0, -0.03, 0]}>
            <cylinderGeometry args={[0.005, 0.005, 0.048, 8]} />
            <meshStandardMaterial
              color={terminalFixed ? "#2563eb" : "#1e293b"}
              roughness={0.65}
            />
          </mesh>
        </group>

        {/* Removable Faceplate Cover */}
        <group ref={coverRef} position={[0, 0, 0.022]}>
          <mesh>
            <boxGeometry args={[0.19, 0.15, 0.016]} />
            <meshStandardMaterial
              color={terminalFixed ? "#f8fafc" : "#e5e7eb"}
              roughness={0.45}
            />
          </mesh>
          {/* 3-pin socket holes */}
          {[
            [0, 0.025],
            [-0.035, -0.02],
            [0.035, -0.02],
          ].map(([hx, hy], idx) => (
            <mesh key={idx} position={[hx, hy, 0.009]}>
              <boxGeometry args={[0.014, 0.018, 0.004]} />
              <meshStandardMaterial color="#1f2937" roughness={0.8} />
            </mesh>
          ))}
        </group>
      </Highlight>
    </group>
  );
}
