import React, { useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';

interface GimbalMeshProps {
  theme: 'light' | 'dark';
  targetTiltRef: React.MutableRefObject<{ rx: number; ry: number }>;
  reducedMotion: boolean;
}

const DEFAULT_PITCH = 0.05;
const DEFAULT_YAW = -0.04;

/**
 * Procedural machined optical gimbal assembly (<= 5k triangles, zero external .glb).
 * Uses demand frameloop: invalidates only during pointer tilt or spring settle.
 */
const GimbalAssembly: React.FC<GimbalMeshProps> = ({ theme, targetTiltRef, reducedMotion }) => {
  const groupRef = useRef<THREE.Group>(null);
  const velocityRef = useRef({ vx: 0, vy: 0 });
  const { invalidate } = useThree();

  const isDark = theme === 'dark';

  const chassisColor = isDark ? '#2B3337' : '#D9E0E3';
  const ringColor = isDark ? '#78848A' : '#586266';
  const bladeColor = isDark ? '#222A2E' : '#B8C1C5';
  const wellColor = isDark ? '#14191C' : '#C9D1D5';
  const accentColor = isDark ? '#30B3E3' : '#08598F';

  const bladeAngles = useMemo(() => Array.from({ length: 6 }, (_, i) => (i * Math.PI) / 3), []);
  const tickAngles = useMemo(() => Array.from({ length: 12 }, (_, i) => (i * Math.PI) / 6), []);

  useFrame((_, delta) => {
    const group = groupRef.current;
    if (!group) return;

    const targetX = reducedMotion ? DEFAULT_PITCH : DEFAULT_PITCH + targetTiltRef.current.rx;
    const targetY = reducedMotion ? DEFAULT_YAW : DEFAULT_YAW + targetTiltRef.current.ry;

    const stiffness = 180;
    const damping = 24;
    const dt = Math.min(delta, 0.05);

    const dx = targetX - group.rotation.x;
    const dy = targetY - group.rotation.y;

    velocityRef.current.vx = (velocityRef.current.vx + dx * stiffness * dt) * Math.max(0, 1 - damping * dt);
    velocityRef.current.vy = (velocityRef.current.vy + dy * stiffness * dt) * Math.max(0, 1 - damping * dt);

    group.rotation.x += velocityRef.current.vx * dt;
    group.rotation.y += velocityRef.current.vy * dt;

    if (
      Math.abs(dx) > 0.0006 ||
      Math.abs(dy) > 0.0006 ||
      Math.abs(velocityRef.current.vx) > 0.0006 ||
      Math.abs(velocityRef.current.vy) > 0.0006
    ) {
      invalidate();
    } else {
      group.rotation.x = targetX;
      group.rotation.y = targetY;
      velocityRef.current.vx = 0;
      velocityRef.current.vy = 0;
    }
  });

  return (
    <group ref={groupRef} rotation={[DEFAULT_PITCH, DEFAULT_YAW, 0]}>
      {/* Square machined aluminum base chassis plate */}
      <mesh position={[0, 0, -0.2]}>
        <boxGeometry args={[3.35, 3.35, 0.22]} />
        <meshStandardMaterial color={chassisColor} metalness={0.55} roughness={0.42} />
      </mesh>

      {/* Outer barrel rim face */}
      <mesh position={[0, 0, 0.08]}>
        <ringGeometry args={[1.18, 1.38, 48]} />
        <meshStandardMaterial color={ringColor} metalness={0.78} roughness={0.28} />
      </mesh>

      {/* Outer optical barrel side cylinder */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -0.02]}>
        <cylinderGeometry args={[1.38, 1.42, 0.2, 48, 1, true]} />
        <meshStandardMaterial color={ringColor} metalness={0.78} roughness={0.28} side={THREE.DoubleSide} />
      </mesh>

      {/* Recessed inner smoked-quartz optical well */}
      <mesh position={[0, 0, -0.06]}>
        <circleGeometry args={[1.18, 48]} />
        <meshStandardMaterial color={wellColor} metalness={0.25} roughness={0.62} />
      </mesh>

      {/* 6 physical machined diaphragm blades */}
      {bladeAngles.map((ang, idx) => (
        <group key={idx} rotation={[0, 0, ang]} position={[0, 0, 0.01 + idx * 0.005]}>
          <mesh position={[0.16, 0.62, 0]} rotation={[0, 0, -0.22]}>
            <boxGeometry args={[0.78, 0.42, 0.024]} />
            <meshStandardMaterial color={bladeColor} metalness={0.62} roughness={0.38} />
          </mesh>
        </group>
      ))}

      {/* Inner stepped aperture ring */}
      <mesh position={[0, 0, 0.08]}>
        <torusGeometry args={[0.38, 0.042, 16, 48]} />
        <meshStandardMaterial color={ringColor} metalness={0.85} roughness={0.22} />
      </mesh>

      {/* 12 bezel radial calibration ticks */}
      {tickAngles.map((ang, idx) => {
        const major = idx % 3 === 0;
        const r = 1.48;
        return (
          <mesh
            key={idx}
            position={[Math.cos(ang) * r, Math.sin(ang) * r, -0.04]}
            rotation={[0, 0, ang]}
          >
            <boxGeometry args={[major ? 0.14 : 0.08, major ? 0.036 : 0.02, 0.05]} />
            <meshStandardMaterial
              color={major ? accentColor : ringColor}
              metalness={major ? 0.2 : 0.7}
              roughness={0.35}
            />
          </mesh>
        );
      })}

      {/* Calibration index marker top-right matching NexusMark */}
      <mesh position={[0.92, 0.92, 0.04]}>
        <boxGeometry args={[0.15, 0.15, 0.08]} />
        <meshStandardMaterial color={accentColor} metalness={0.2} roughness={0.38} />
      </mesh>
    </group>
  );
};

interface CanvasSceneProps {
  theme: 'light' | 'dark';
  targetTiltRef: React.MutableRefObject<{ rx: number; ry: number }>;
  reducedMotion: boolean;
  onCanvasReady?: () => void;
}

const InvalidateBridge: React.FC<{
  registerInvalidate: (fn: () => void) => void;
  onReady?: () => void;
}> = ({ registerInvalidate, onReady }) => {
  const { invalidate } = useThree();
  React.useEffect(() => {
    registerInvalidate(invalidate);
    invalidate();
    onReady?.();
  }, [invalidate, registerInvalidate, onReady]);
  return null;
};

const OpticalTelemetryCanvas: React.FC<
  CanvasSceneProps & { registerInvalidate: (fn: () => void) => void }
> = ({ theme, targetTiltRef, reducedMotion, registerInvalidate, onCanvasReady }) => {
  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 2]}
      camera={{ position: [0, 0, 5.4], fov: 40 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      className="w-full h-full"
    >
      {/* Procedural full-dome Lightformer environment — crisp brushed metal in Light & Dark, zero HDR network fetch */}
      <Environment resolution={128}>
        <Lightformer
          form="rect"
          intensity={theme === 'dark' ? 1.4 : 2.8}
          color={theme === 'dark' ? '#b8c6cc' : '#ffffff'}
          scale={[30, 30, 1]}
          position={[0, 0, 10]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={3.2}
          color="#f7fafc"
          scale={[8, 3, 1]}
          position={[-3, 5, 5]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={theme === 'dark' ? 1.5 : 2.2}
          color={theme === 'dark' ? '#70b4d1' : '#d8e3e8'}
          scale={[10, 6, 1]}
          position={[5, -4, 4]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="ring"
          intensity={1.8}
          color="#eef2f4"
          scale={[6, 6, 1]}
          position={[0, 4, -5]}
          target={[0, 0, 0]}
        />
      </Environment>

      <directionalLight position={[-3, 4, 6]} intensity={theme === 'dark' ? 1.3 : 1.7} />
      <directionalLight position={[4, -2, 4]} intensity={theme === 'dark' ? 0.5 : 0.9} />
      <ambientLight intensity={theme === 'dark' ? 0.45 : 0.75} />

      <GimbalAssembly theme={theme} targetTiltRef={targetTiltRef} reducedMotion={reducedMotion} />
      <InvalidateBridge registerInvalidate={registerInvalidate} onReady={onCanvasReady} />
    </Canvas>
  );
};

export default OpticalTelemetryCanvas;
