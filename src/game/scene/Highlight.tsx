"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

type HighlightProps = {
  active: boolean;
  color?: string;
  intensity?: number;
  pulse?: boolean;
  children: React.ReactNode;
};

/**
 * Wraps an interactable 3D group and adds a subtle emissive/point-light
 * highlight aura when active so key objects stand out in a dark room.
 */
export function Highlight({
  active,
  color = "#fbbf24",
  intensity = 0.85,
  pulse = true,
  children,
}: HighlightProps) {
  const lightRef = useRef<THREE.PointLight>(null);
  const ringRef = useRef<THREE.MeshStandardMaterial>(null);

  useFrame(({ clock }) => {
    if (!active) {
      if (lightRef.current) lightRef.current.intensity = 0;
      return;
    }
    const wave = pulse ? 0.7 + 0.3 * Math.sin(clock.elapsedTime * 4.2) : 1;
    if (lightRef.current) {
      lightRef.current.intensity = intensity * wave;
    }
    if (ringRef.current) {
      ringRef.current.emissiveIntensity = 1.2 * wave;
    }
  });

  return (
    <group>
      {children}
      {active && (
        <>
          <pointLight
            ref={lightRef}
            color={color}
            intensity={intensity}
            distance={1.1}
            decay={2}
            position={[0, 0, 0.14]}
          />
          <mesh position={[0, 0, 0.02]}>
            <ringGeometry args={[0.16, 0.19, 24]} />
            <meshStandardMaterial
              ref={ringRef}
              color={color}
              emissive={color}
              emissiveIntensity={1.2}
              transparent
              opacity={0.55}
              side={THREE.DoubleSide}
            />
          </mesh>
        </>
      )}
    </group>
  );
}
