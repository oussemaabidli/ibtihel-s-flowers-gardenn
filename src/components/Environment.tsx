import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createBackdropMaterial } from '../three/petalShader';

export interface EnvironmentProps {
  pollenSprite: THREE.Texture;
  particleCount: number;
  isSoftwareGl: boolean;
  motionEnabledRef: React.MutableRefObject<boolean>;
  envTimeRef: React.MutableRefObject<number>;
}

export function Environment({
  pollenSprite,
  particleCount,
  isSoftwareGl,
  motionEnabledRef,
  envTimeRef,
}: EnvironmentProps) {
  const { gl, scene } = useThree();
  const keyLightRef = useRef<THREE.DirectionalLight>(null);
  const rimLightRef = useRef<THREE.SpotLight>(null);
  const pointsRef = useRef<THREE.Points>(null);

  const backdropMat = useMemo(() => createBackdropMaterial(), []);

  // Generate procedural RoomEnvironment PMREM studio reflections on every device
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const envTarget = pmrem.fromScene(room, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.55;
    room.dispose();
    pmrem.dispose();

    return () => {
      scene.environment = null;
      envTarget.dispose();
      backdropMat.dispose();
    };
  }, [gl, scene, backdropMat]);

  // Precompute floating luminous pollen dust particles
  const { particleGeo, particleMat, basePositions, phases } = useMemo(() => {
    const positions = new Float32Array(particleCount * 3);
    const bases = new Float32Array(particleCount * 3);
    const ph = new Float32Array(particleCount);
    const colors = new Float32Array(particleCount * 3);

    const warmGold = new THREE.Color('#ffd980');
    const softRose = new THREE.Color('#ff8ec8');
    const tmp = new THREE.Color();

    for (let i = 0; i < particleCount; i++) {
      const r1 = Math.sin(i * 12.9898) * 43758.5453;
      const r2 = Math.sin(i * 78.233) * 24634.6345;
      const r3 = Math.sin(i * 45.164) * 19384.2341;
      const u1 = r1 - Math.floor(r1);
      const u2 = r2 - Math.floor(r2);
      const u3 = r3 - Math.floor(r3);

      const x = (u1 - 0.5) * 6.8;
      const y = (u2 - 0.42) * 5.2;
      const z = (u3 - 0.5) * 4.2;

      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;

      bases[i * 3] = x;
      bases[i * 3 + 1] = y;
      bases[i * 3 + 2] = z;

      ph[i] = u1 * Math.PI * 2 + u2 * 4.0;

      tmp.copy(warmGold).lerp(softRose, u3);
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
      size: 0.055,
      map: pollenSprite,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexColors: true,
      sizeAttenuation: true,
    });

    return {
      particleGeo: geo,
      particleMat: mat,
      basePositions: bases,
      phases: ph,
    };
  }, [particleCount, pollenSprite]);

  useEffect(() => {
    return () => {
      particleGeo.dispose();
      particleMat.dispose();
    };
  }, [particleGeo, particleMat]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (motionEnabledRef.current) {
      envTimeRef.current += dt;
    }
    const t = envTimeRef.current;

    backdropMat.uniforms.uTime.value = t;

    // Subtle organic breathing of warm key & magenta rim illumination
    if (keyLightRef.current) {
      keyLightRef.current.intensity = 1.85 + Math.sin(t * 0.55) * 0.12;
    }
    if (rimLightRef.current) {
      rimLightRef.current.intensity = 3.4 + Math.cos(t * 0.45) * 0.25;
    }

    // Drift floating pollen motes gently
    const pts = pointsRef.current;
    if (pts && motionEnabledRef.current) {
      const posAttr = pts.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < particleCount; i++) {
        const p = phases[i];
        const bx = basePositions[i * 3];
        const by = basePositions[i * 3 + 1];
        const bz = basePositions[i * 3 + 2];

        posAttr.setXYZ(
          i,
          bx + Math.sin(t * 0.38 + p) * 0.18,
          by + Math.cos(t * 0.29 + p * 1.3) * 0.22,
          bz + Math.sin(t * 0.33 + p * 0.7) * 0.15,
        );
      }
      posAttr.needsUpdate = true;
    }
  });

  return (
    <>
      <color attach="background" args={['#080609']} />
      <fogExp2 attach="fog" args={['#080609', 0.085]} />

      {/* Subtle dark atmospheric radial depth plane far behind flowers */}
      <mesh position={[0, 0.2, -5.5]} material={backdropMat}>
        <planeGeometry args={[28, 18]} />
      </mesh>

      {/* Cool-warm Hemisphere fill so shadows stay rich, never dead flat */}
      <hemisphereLight args={['#ffd6eb', '#0b180e', 0.55]} />

      {/* Warm botanical key light */}
      <directionalLight
        ref={keyLightRef}
        position={[3.5, 5.2, 4.5]}
        color="#fff2e4"
        intensity={2.45}
        castShadow={!isSoftwareGl}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={1}
        shadow-camera-far={16}
        shadow-camera-left={-3.5}
        shadow-camera-right={3.5}
        shadow-camera-top={3.5}
        shadow-camera-bottom={-3.5}
        shadow-bias={-0.0005}
        shadow-normalBias={0.02}
      />

      {/* Soft cool-rose fill from left */}
      <directionalLight position={[-4.2, 2.0, 2.5]} color="#f8b4d9" intensity={0.95} />

      {/* Dramatic warm-magenta rim backlight to illuminate fuzzy petal silhouettes */}
      <spotLight
        ref={rimLightRef}
        position={[-1.4, 4.2, -4.0]}
        angle={0.85}
        penumbra={0.9}
        color="#ff4ba6"
        intensity={3.2}
      />

      {/* Warm amber center accent light */}
      <pointLight position={[0.3, 0.5, 1.5]} color="#ffaa44" intensity={0.65} distance={6} decay={2} />

      {/* Floating luminous pollen dust */}
      <points ref={pointsRef} geometry={particleGeo} material={particleMat} />
    </>
  );
}
