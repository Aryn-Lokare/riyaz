"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { SCENE_ANCHORS, useSceneStore, type PulseTarget } from "./sceneState";

type EffectsProps = {
  lowEnd?: boolean;
  reducedMotion?: boolean;
};

const SPARK_COUNT = 50;
const SPARK_DURATION = 1.0;
const PULSE_DURATION = 0.85;

type SparkParticle = {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
};

function getPulsePosition(target: PulseTarget): [number, number, number] {
  switch (target) {
    case "mainSwitch":
    case "lockoutTag":
    case "board":
      return [
        SCENE_ANCHORS.board[0] - 0.08,
        SCENE_ANCHORS.board[1],
        SCENE_ANCHORS.board[2] + 0.14,
      ];
    case "socket":
    case "tester":
      return [
        SCENE_ANCHORS.socket[0] - 0.12,
        SCENE_ANCHORS.socket[1],
        SCENE_ANCHORS.socket[2],
      ];
    case "room":
    default:
      return [
        SCENE_ANCHORS.roomCenter[0],
        SCENE_ANCHORS.roomCenter[1] + 0.6,
        SCENE_ANCHORS.roomCenter[2],
      ];
  }
}

/**
 * Handles spark particle bursts on electrical hazards and
 * soft green-white success pulses on state confirmations.
 */
export function Effects({
  lowEnd = false,
  reducedMotion = false,
}: EffectsProps) {
  const hazard = useSceneStore((s) => s.hazard);
  const clearHazard = useSceneStore((s) => s.clearHazard);
  const successPulse = useSceneStore((s) => s.successPulse);
  const pulseTarget = useSceneStore((s) => s.pulseTarget);

  const meshRef = useRef<THREE.InstancedMesh>(null);
  const sparkLightRef = useRef<THREE.PointLight>(null);
  const pulseLightRef = useRef<THREE.PointLight>(null);

  const sparkTimer = useRef(0);
  const sparkActive = useRef(false);
  const pulseTimer = useRef(0);
  const lastPulseCount = useRef(0);

  const dummyRef = useRef(new THREE.Object3D());
  const sparkGeo = useMemo(() => new THREE.BoxGeometry(0.012, 0.012, 0.025), []);
  const sparkMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: "#fbbf24",
      }),
    []
  );

  const particlesRef = useRef<SparkParticle[]>(
    Array.from({ length: SPARK_COUNT }, () => ({
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
    }))
  );

  useEffect(() => {
    return () => {
      sparkGeo.dispose();
      sparkMat.dispose();
    };
  }, [sparkGeo, sparkMat]);

  // Trigger spark burst when hazard === "sparks"
  useEffect(() => {
    if (hazard !== "sparks") {
      sparkActive.current = false;
      return;
    }

    sparkActive.current = true;
    sparkTimer.current = 0;

    const [sx, sy, sz] = SCENE_ANCHORS.socket;
    const particles = particlesRef.current;
    for (let i = 0; i < SPARK_COUNT; i++) {
      particles[i].pos.set(sx - 0.03, sy, sz);
      // Burst outward into the room (-X) with vertical & Z spread
      particles[i].vel.set(
        -(0.8 + Math.random() * 2.2),
        0.5 + Math.random() * 2.0,
        (Math.random() - 0.5) * 2.4
      );
    }
  }, [hazard]);

  // Trigger success pulse when successPulse increments
  useEffect(() => {
    if (successPulse > lastPulseCount.current) {
      lastPulseCount.current = successPulse;
      pulseTimer.current = PULSE_DURATION;
    }
  }, [successPulse]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.08);

    // Update spark particles
    if (sparkActive.current) {
      sparkTimer.current += dt;
      const progress = sparkTimer.current / SPARK_DURATION;

      if (progress >= 1) {
        sparkActive.current = false;
        if (meshRef.current) meshRef.current.visible = false;
        if (sparkLightRef.current) sparkLightRef.current.intensity = 0;
        clearHazard();
      } else if (!lowEnd && !reducedMotion && meshRef.current) {
        meshRef.current.visible = true;
        const scale = Math.max(0.05, 1 - progress);
        const particles = particlesRef.current;
        const dummy = dummyRef.current;

        for (let i = 0; i < SPARK_COUNT; i++) {
          const p = particles[i];
          p.vel.y -= 5.5 * dt; // gravity
          p.pos.addScaledVector(p.vel, dt);

          dummy.position.copy(p.pos);
          dummy.scale.setScalar(scale);
          dummy.lookAt(
            p.pos.x + p.vel.x,
            p.pos.y + p.vel.y,
            p.pos.z + p.vel.z
          );
          dummy.updateMatrix();
          meshRef.current.setMatrixAt(i, dummy.matrix);
        }
        meshRef.current.instanceMatrix.needsUpdate = true;

        if (sparkLightRef.current) {
          sparkLightRef.current.intensity =
            (1 - progress) * (2.5 + Math.sin(sparkTimer.current * 60) * 1.5);
        }
      }
    }

    // Update success pulse glow
    if (pulseLightRef.current) {
      if (pulseTimer.current > 0) {
        pulseTimer.current = Math.max(0, pulseTimer.current - dt);
        const norm = pulseTimer.current / PULSE_DURATION;
        pulseLightRef.current.intensity = Math.sin(norm * Math.PI) * 2.2;
      } else {
        pulseLightRef.current.intensity = 0;
      }
    }
  });

  const pulsePos = getPulsePosition(pulseTarget);

  return (
    <group name="scene-effects">
      {!lowEnd && !reducedMotion && (
        <instancedMesh
          ref={meshRef}
          args={[sparkGeo, sparkMat, SPARK_COUNT]}
          visible={false}
          frustumCulled={false}
        />
      )}

      {/* Bright orange-white flash light at socket during sparks */}
      <pointLight
        ref={sparkLightRef}
        position={[
          SCENE_ANCHORS.socket[0] - 0.12,
          SCENE_ANCHORS.socket[1],
          SCENE_ANCHORS.socket[2],
        ]}
        color="#fb923c"
        intensity={0}
        distance={2.5}
        decay={2}
      />

      {/* Soft green-white success confirmation pulse */}
      <pointLight
        ref={pulseLightRef}
        position={pulsePos}
        color="#a7f3d0"
        intensity={0}
        distance={3.5}
        decay={1.8}
      />
    </group>
  );
}
