"use client";

import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Highlight } from "./Highlight";
import { SCENE_ANCHORS, useSceneStore, type TesterReading } from "./sceneState";

function drawScreenTexture(
  canvas: HTMLCanvasElement,
  reading: TesterReading
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.fillStyle = "#0f172a";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const color =
    reading === "0V"
      ? "#22c55e"
      : reading === "230V"
      ? "#ef4444"
      : "#94a3b8";

  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);

  ctx.fillStyle = color;
  ctx.font = "bold 46px monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const label = reading === "idle" ? "---" : reading;
  ctx.fillText(label, canvas.width / 2, canvas.height / 2);
}

/**
 * Pen-style digital voltage tester that appears near the active target
 * and displays 0V (green) or 230V (pulsing red) on a procedural screen texture.
 */
export function Tester() {
  const testerVisible = useSceneStore((s) => s.testerVisible);
  const testerReading = useSceneStore((s) => s.testerReading);
  const viewpoint = useSceneStore((s) => s.viewpoint);
  const highlight = useSceneStore((s) => s.highlight);

  const glowRef = useRef<THREE.PointLight>(null);
  const screenMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const screenRef = useRef<{
    canvas: HTMLCanvasElement;
    texture: THREE.CanvasTexture;
  } | null>(null);

  useEffect(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 192;
    canvas.height = 96;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    screenRef.current = { canvas, texture };

    if (screenMatRef.current) {
      screenMatRef.current.map = texture;
      screenMatRef.current.needsUpdate = true;
    }

    return () => {
      texture.dispose();
      screenRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!screenRef.current) return;
    drawScreenTexture(screenRef.current.canvas, testerReading);
    screenRef.current.texture.needsUpdate = true;
    if (screenMatRef.current && screenMatRef.current.map !== screenRef.current.texture) {
      screenMatRef.current.map = screenRef.current.texture;
      screenMatRef.current.needsUpdate = true;
    }
  }, [testerReading, testerVisible]);

  useFrame(({ clock }) => {
    if (!glowRef.current) return;
    if (!testerVisible || testerReading === "idle") {
      glowRef.current.intensity = 0;
      return;
    }
    if (testerReading === "230V") {
      glowRef.current.intensity = 0.8 + 0.6 * Math.sin(clock.elapsedTime * 10);
    } else {
      glowRef.current.intensity = 0.45;
    }
  });

  if (!testerVisible) return null;

  const isSocketView = viewpoint === "socket";
  const position: [number, number, number] = isSocketView
    ? [
        SCENE_ANCHORS.socket[0] - 0.14,
        SCENE_ANCHORS.socket[1] + 0.04,
        SCENE_ANCHORS.socket[2] + 0.04,
      ]
    : [
        SCENE_ANCHORS.board[0] + 0.04,
        SCENE_ANCHORS.board[1] - 0.14,
        SCENE_ANCHORS.board[2] + 0.14,
      ];

  const rotation: [number, number, number] = isSocketView
    ? [0, -Math.PI / 2, 0.2]
    : [0.15, 0, -0.15];

  const glowColor = testerReading === "230V" ? "#ef4444" : "#22c55e";

  return (
    <group position={position} rotation={rotation} name="voltage-tester">
      <Highlight active={highlight === "tester"} intensity={0.85}>
        {/* Tester body */}
        <mesh>
          <boxGeometry args={[0.042, 0.15, 0.026]} />
          <meshStandardMaterial color="#eab308" roughness={0.45} />
        </mesh>
        {/* Metal probe tip */}
        <mesh position={[0, 0.095, 0]}>
          <cylinderGeometry args={[0.003, 0.005, 0.045, 8]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.2} />
        </mesh>
        {/* Digital readout screen */}
        <mesh position={[0, 0.015, 0.014]}>
          <planeGeometry args={[0.036, 0.022]} />
          <meshBasicMaterial ref={screenMatRef} />
        </mesh>
        <pointLight
          ref={glowRef}
          color={glowColor}
          distance={0.6}
          intensity={0.4}
          position={[0, 0.02, 0.06]}
        />
      </Highlight>
    </group>
  );
}
