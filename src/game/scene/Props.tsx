"use client";

import { Highlight } from "./Highlight";
import { SCENE_ANCHORS, useSceneStore } from "./sceneState";

/**
 * Supporting story props:
 * - Red lockout tag hanging on the main switch when lockoutTagPlaced is true
 * - Insulated gloves & screwdriver resting on the coffee table
 */
export function Props() {
  const lockoutTagPlaced = useSceneStore((s) => s.lockoutTagPlaced);
  const highlight = useSceneStore((s) => s.highlight);

  const [bx, by, bz] = SCENE_ANCHORS.board;

  return (
    <group name="scene-props">
      {/* Red Lockout Tag on Main Switch */}
      {lockoutTagPlaced && (
        <group position={[bx - 0.11, by - 0.055, bz + 0.085]} name="lockout-tag">
          <Highlight active={highlight === "lockoutTag"} color="#ef4444" intensity={0.9}>
            {/* Hanging loop */}
            <mesh position={[0, 0.04, 0]}>
              <torusGeometry args={[0.01, 0.0025, 8, 16]} />
              <meshStandardMaterial color="#e5e7eb" metalness={0.6} roughness={0.3} />
            </mesh>
            {/* Red warning tag body */}
            <mesh position={[0, 0, 0]} rotation={[0, 0, 0.08]}>
              <boxGeometry args={[0.045, 0.072, 0.005]} />
              <meshStandardMaterial
                color="#dc2626"
                emissive="#7f1d1d"
                emissiveIntensity={0.35}
                roughness={0.5}
              />
            </mesh>
            {/* White label stripe */}
            <mesh position={[0, -0.005, 0.003]} rotation={[0, 0, 0.08]}>
              <planeGeometry args={[0.036, 0.028]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.7} />
            </mesh>
          </Highlight>
        </group>
      )}

      {/* Electrician's Insulated Gloves on Coffee Table */}
      <group position={[0.66, 0.44, -0.75]} rotation={[0, 0.35, 0]}>
        <mesh position={[-0.045, 0, 0]} castShadow>
          <boxGeometry args={[0.07, 0.022, 0.14]} />
          <meshStandardMaterial color="#dc2626" roughness={0.75} />
        </mesh>
        <mesh position={[0.045, 0, 0.01]} rotation={[0, -0.15, 0]} castShadow>
          <boxGeometry args={[0.07, 0.022, 0.14]} />
          <meshStandardMaterial color="#dc2626" roughness={0.75} />
        </mesh>
      </group>

      {/* Insulated Screwdriver on Coffee Table */}
      <group position={[0.98, 0.44, -0.78]} rotation={[0, -0.4, Math.PI / 2]}>
        <mesh position={[0, -0.05, 0]} castShadow>
          <cylinderGeometry args={[0.014, 0.012, 0.1, 10]} />
          <meshStandardMaterial color="#eab308" roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.045, 0]} castShadow>
          <cylinderGeometry args={[0.003, 0.003, 0.1, 8]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.25} />
        </mesh>
      </group>
    </group>
  );
}
