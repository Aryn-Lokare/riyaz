"use client";

import { SCENE_ANCHORS } from "./sceneState";

/**
 * Stylized low-poly Indian living room at night:
 * floor, 3 walls, door, moonlit window, sofa, and small coffee table.
 */
export function Room() {
  const [winX, winY, winZ] = SCENE_ANCHORS.window;

  return (
    <group name="living-room">
      {/* Floor (warm wood / matte tile) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[6.2, 5.2]} />
        <meshStandardMaterial color="#4a3728" roughness={0.88} metalness={0.05} />
      </mesh>

      {/* Ceiling */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 3.05, 0]}>
        <planeGeometry args={[6.2, 5.2]} />
        <meshStandardMaterial color="#d6cfc2" roughness={0.95} />
      </mesh>

      {/* Back Wall */}
      <mesh position={[0, 1.525, -2.5]} receiveShadow>
        <boxGeometry args={[6.2, 3.05, 0.1]} />
        <meshStandardMaterial color="#cfc5b4" roughness={0.9} />
      </mesh>

      {/* Left Wall */}
      <mesh position={[-3.05, 1.525, 0]} receiveShadow>
        <boxGeometry args={[0.1, 3.05, 5.2]} />
        <meshStandardMaterial color="#c4baa8" roughness={0.9} />
      </mesh>

      {/* Right Wall */}
      <mesh position={[3.05, 1.525, 0]} receiveShadow>
        <boxGeometry args={[0.1, 3.05, 5.2]} />
        <meshStandardMaterial color="#c4baa8" roughness={0.9} />
      </mesh>

      {/* Door on back-left wall */}
      <group position={[-2.05, 1.05, -2.44]}>
        <mesh>
          <boxGeometry args={[0.92, 2.12, 0.05]} />
          <meshStandardMaterial color="#5c3a21" roughness={0.8} />
        </mesh>
        {/* Door frame trim */}
        <mesh position={[0, 0, -0.01]}>
          <boxGeometry args={[1.0, 2.18, 0.03]} />
          <meshStandardMaterial color="#3d2616" roughness={0.85} />
        </mesh>
        {/* Brass handle */}
        <mesh position={[0.34, -0.05, 0.04]}>
          <sphereGeometry args={[0.035, 12, 12]} />
          <meshStandardMaterial color="#d4a84f" roughness={0.35} metalness={0.7} />
        </mesh>
      </group>

      {/* Moonlit Window on left wall */}
      <group position={[winX, winY, winZ]} rotation={[0, Math.PI / 2, 0]}>
        {/* Outer frame */}
        <mesh>
          <boxGeometry args={[1.3, 1.05, 0.06]} />
          <meshStandardMaterial color="#4a3222" roughness={0.8} />
        </mesh>
        {/* Night sky glass pane */}
        <mesh position={[0, 0, 0.02]}>
          <planeGeometry args={[1.14, 0.9]} />
          <meshStandardMaterial
            color="#1b2d4f"
            emissive="#25447a"
            emissiveIntensity={0.65}
            roughness={0.2}
          />
        </mesh>
        {/* Window mullions */}
        <mesh position={[0, 0, 0.035]}>
          <boxGeometry args={[0.04, 0.92, 0.02]} />
          <meshStandardMaterial color="#4a3222" roughness={0.8} />
        </mesh>
        <mesh position={[0, 0, 0.035]}>
          <boxGeometry args={[1.16, 0.04, 0.02]} />
          <meshStandardMaterial color="#4a3222" roughness={0.8} />
        </mesh>
      </group>

      {/* Sofa against back wall */}
      <group position={[0.85, 0, -1.85]}>
        {/* Base */}
        <mesh position={[0, 0.22, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.95, 0.36, 0.82]} />
          <meshStandardMaterial color="#6b4c3b" roughness={0.88} />
        </mesh>
        {/* Backrest */}
        <mesh position={[0, 0.58, -0.3]} castShadow receiveShadow>
          <boxGeometry args={[1.95, 0.52, 0.22]} />
          <meshStandardMaterial color="#7a5846" roughness={0.88} />
        </mesh>
        {/* Armrests */}
        <mesh position={[-0.88, 0.42, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.2, 0.32, 0.82]} />
          <meshStandardMaterial color="#7a5846" roughness={0.88} />
        </mesh>
        <mesh position={[0.88, 0.42, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.2, 0.32, 0.82]} />
          <meshStandardMaterial color="#7a5846" roughness={0.88} />
        </mesh>
        {/* Cushions */}
        <mesh position={[-0.42, 0.43, 0.05]} castShadow>
          <boxGeometry args={[0.76, 0.1, 0.62]} />
          <meshStandardMaterial color="#8c6753" roughness={0.9} />
        </mesh>
        <mesh position={[0.42, 0.43, 0.05]} castShadow>
          <boxGeometry args={[0.76, 0.1, 0.62]} />
          <meshStandardMaterial color="#8c6753" roughness={0.9} />
        </mesh>
      </group>

      {/* Small wooden coffee table */}
      <group position={[0.85, 0, -0.78]}>
        <mesh position={[0, 0.4, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.05, 0.06, 0.58]} />
          <meshStandardMaterial color="#6b4423" roughness={0.75} />
        </mesh>
        {[
          [-0.44, 0.2, -0.22],
          [0.44, 0.2, -0.22],
          [-0.44, 0.2, 0.22],
          [0.44, 0.2, 0.22],
        ].map(([lx, ly, lz], idx) => (
          <mesh key={idx} position={[lx, ly, lz]} castShadow>
            <boxGeometry args={[0.06, 0.4, 0.06]} />
            <meshStandardMaterial color="#4f3118" roughness={0.8} />
          </mesh>
        ))}
      </group>

      {/* Rug under coffee table */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.85, 0.005, -0.95]} receiveShadow>
        <planeGeometry args={[2.1, 1.5]} />
        <meshStandardMaterial color="#594136" roughness={0.95} />
      </mesh>
    </group>
  );
}
