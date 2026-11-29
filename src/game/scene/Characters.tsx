"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

type CharactersProps = {
  reducedMotion?: boolean;
};

type PersonProps = {
  name: string;
  position: [number, number, number];
  rotationY?: number;
  scale?: number;
  shirtColor: string;
  pantsColor: string;
  skinColor?: string;
  hairColor?: string;
  phase?: number;
  reducedMotion?: boolean;
};

function StylizedPerson({
  name,
  position,
  rotationY = 0,
  scale = 1,
  shirtColor,
  pantsColor,
  skinColor = "#c68b59",
  hairColor = "#1e1b18",
  phase = 0,
  reducedMotion = false,
}: PersonProps) {
  const bodyRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    if (!bodyRef.current || reducedMotion) return;
    bodyRef.current.position.y =
      Math.sin(clock.elapsedTime * 1.4 + phase) * 0.008;
  });

  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={scale} name={name}>
      <group ref={bodyRef}>
        {/* Legs */}
        <mesh position={[-0.08, 0.42, 0]} castShadow>
          <boxGeometry args={[0.11, 0.84, 0.12]} />
          <meshStandardMaterial color={pantsColor} roughness={0.85} />
        </mesh>
        <mesh position={[0.08, 0.42, 0]} castShadow>
          <boxGeometry args={[0.11, 0.84, 0.12]} />
          <meshStandardMaterial color={pantsColor} roughness={0.85} />
        </mesh>

        {/* Torso */}
        <mesh position={[0, 1.08, 0]} castShadow>
          <boxGeometry args={[0.34, 0.52, 0.2]} />
          <meshStandardMaterial color={shirtColor} roughness={0.8} />
        </mesh>

        {/* Arms */}
        <mesh position={[-0.23, 1.05, 0]} rotation={[0, 0, 0.08]} castShadow>
          <boxGeometry args={[0.09, 0.44, 0.1]} />
          <meshStandardMaterial color={shirtColor} roughness={0.8} />
        </mesh>
        <mesh position={[0.23, 1.05, 0]} rotation={[0, 0, -0.08]} castShadow>
          <boxGeometry args={[0.09, 0.44, 0.1]} />
          <meshStandardMaterial color={shirtColor} roughness={0.8} />
        </mesh>

        {/* Head */}
        <mesh position={[0, 1.49, 0]} castShadow>
          <sphereGeometry args={[0.13, 14, 14]} />
          <meshStandardMaterial color={skinColor} roughness={0.75} />
        </mesh>

        {/* Hair cap */}
        <mesh position={[0, 1.54, -0.015]}>
          <sphereGeometry args={[0.134, 12, 12, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
          <meshStandardMaterial color={hairColor} roughness={0.9} />
        </mesh>
      </group>
    </group>
  );
}

/**
 * Stylized low-poly characters present in the living room:
 * Imran Bhai (mentor near the entry/board), Meena (mother), and Aarav (child).
 */
export function Characters({ reducedMotion = false }: CharactersProps) {
  return (
    <group name="scene-characters">
      {/* Imran Bhai (mentor) near the door / switchboard */}
      <StylizedPerson
        name="imran-bhai"
        position={[-1.65, 0, -1.55]}
        rotationY={0.55}
        scale={1.02}
        shirtColor="#1d4ed8"
        pantsColor="#1f2937"
        hairColor="#111827"
        phase={0}
        reducedMotion={reducedMotion}
      />

      {/* Meena (mother) standing near the sofa */}
      <StylizedPerson
        name="meena"
        position={[-0.1, 0, -1.35]}
        rotationY={0.15}
        scale={0.95}
        shirtColor="#9f1239"
        pantsColor="#78350f"
        skinColor="#cf9563"
        phase={1.8}
        reducedMotion={reducedMotion}
      />

      {/* Aarav (age 8) next to Meena */}
      <StylizedPerson
        name="aarav"
        position={[0.38, 0, -1.25]}
        rotationY={-0.15}
        scale={0.72}
        shirtColor="#d97706"
        pantsColor="#334155"
        skinColor="#cf9563"
        phase={3.1}
        reducedMotion={reducedMotion}
      />
    </group>
  );
}
