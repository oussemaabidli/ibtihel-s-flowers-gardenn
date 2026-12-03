import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import {
  GARDEN_SPECIMENS,
  resolveQualitySettings,
  type QualityPreference,
} from '../bloom/bloomMath';
import { useBloomAnimation } from './BloomAnimation';
import { Flower } from './Flower';
import { Leaf } from './Leaf';
import { Environment } from './Environment';
import { CameraController, DEFAULT_CAMERA_POS } from './CameraController';
import { createProceduralTextures } from '../three/proceduralTextures';
import {
  createCiliaGeometry,
  createLeafGeometry,
  createSepalGeometry,
} from '../three/proceduralGeometries';

export interface FlowerGardenProps {
  isSoftwareGl: boolean;
  qualityPreference: QualityPreference;
  motionEnabled: boolean;
  restartSignal: number;
  resetCameraSignal: number;
  onReady: () => void;
  onHoverFlower: (info: { id: string; name: string; phase: string } | null) => void;
  onFlowerBloomed: (flowerName: string) => void;
}

const EXTRA_BASE_LEAVES: {
  position: [number, number, number];
  rotation: [number, number, number];
  scale: number;
  phase: number;
}[] = [
  { position: [-1.4, -2.15, 0.2], rotation: [0.35, 0.55, 0.15], scale: 1.05, phase: 0.4 },
  { position: [1.3, -2.25, 0.15], rotation: [0.42, -0.75, -0.18], scale: 1.12, phase: 1.7 },
  { position: [-0.25, -2.35, 0.55], rotation: [0.28, 0.15, 0.08], scale: 0.95, phase: 2.9 },
  { position: [0.55, -2.4, -0.7], rotation: [0.25, -2.4, -0.12], scale: 1.18, phase: 4.1 },
];

export function FlowerGarden({
  isSoftwareGl,
  qualityPreference,
  motionEnabled,
  restartSignal,
  resetCameraSignal,
  onReady,
  onHoverFlower,
  onFlowerBloomed,
}: FlowerGardenProps) {
  const [contextLost, setContextLost] = useState(false);
  const lastRestartRef = useRef(restartSignal);

  const quality = useMemo(() => {
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    return resolveQualitySettings(isSoftwareGl, qualityPreference, dpr);
  }, [isSoftwareGl, qualityPreference]);

  const controller = useBloomAnimation(GARDEN_SPECIMENS, motionEnabled, onFlowerBloomed);

  // Trigger global bloom restart when restartSignal changes
  useEffect(() => {
    if (lastRestartRef.current !== restartSignal) {
      lastRestartRef.current = restartSignal;
      controller.restartAllBlooms();
    }
  }, [restartSignal, controller]);

  const textures = useMemo(() => createProceduralTextures(isSoftwareGl ? 1 : 4), [isSoftwareGl]);

  const sharedGeometries = useMemo(
    () => ({
      cilia: createCiliaGeometry(),
      sepal: createSepalGeometry(),
      leaf: createLeafGeometry(1.18, 0.38),
    }),
    [],
  );

  const sharedMaterials = useMemo(
    () => ({
      stem: new THREE.MeshStandardMaterial({
        color: '#255528',
        bumpMap: textures.stemBump,
        bumpScale: 0.014,
        roughness: 0.68,
        metalness: 0.02,
      }),
      leaf: new THREE.MeshStandardMaterial({
        color: '#ffffff',
        map: textures.leafAlbedo,
        bumpMap: textures.stemBump,
        bumpScale: 0.01,
        roughness: 0.52,
        metalness: 0.04,
        side: THREE.DoubleSide,
      }),
      sepal: new THREE.MeshStandardMaterial({
        color: '#2c662e',
        bumpMap: textures.stemBump,
        bumpScale: 0.012,
        roughness: 0.58,
        metalness: 0.03,
        side: THREE.DoubleSide,
      }),
    }),
    [textures],
  );

  useEffect(() => {
    return () => {
      textures.dispose();
      sharedGeometries.cilia.dispose();
      sharedGeometries.sepal.dispose();
      sharedGeometries.leaf.dispose();
      sharedMaterials.stem.dispose();
      sharedMaterials.leaf.dispose();
      sharedMaterials.sepal.dispose();
    };
  }, [textures, sharedGeometries, sharedMaterials]);

  if (contextLost) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-[#080609] text-center p-6">
        <div className="max-w-md space-y-3">
          <p className="font-display text-2xl text-[#F5EFF4]">Graphics Context Interrupted</p>
          <p className="text-sm text-[#B8A8B3]">
            The 3D viewport was paused by your browser. Reload or restore to continue viewing the botanical scene.
          </p>
          <button
            type="button"
            onClick={() => setContextLost(false)}
            className="px-4 py-2 text-xs font-medium rounded-lg bg-[#FF2E93] text-white hover:bg-[#ff4da3] transition-colors"
          >
            Restore Scene
          </button>
        </div>
      </div>
    );
  }

  return (
    <div data-testid="flower-canvas" className="w-full h-full relative bg-[#080609]">
      <Canvas
        frameloop={isSoftwareGl ? 'demand' : 'always'}
        dpr={quality.dpr}
        shadows={quality.shadows}
        camera={{
          position: [DEFAULT_CAMERA_POS.x, DEFAULT_CAMERA_POS.y, DEFAULT_CAMERA_POS.z],
          fov: 40,
          near: 0.1,
          far: 45,
        }}
        gl={{
          antialias: quality.antialias,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.08,
          outputColorSpace: THREE.SRGBColorSpace,
        }}
        onCreated={({ gl, scene, camera }) => {
          const canvas = gl.domElement;
          const handleLost = (e: Event) => {
            e.preventDefault();
            setContextLost(true);
          };
          const handleRestored = () => {
            setContextLost(false);
          };
          canvas.addEventListener('webglcontextlost', handleLost, false);
          canvas.addEventListener('webglcontextrestored', handleRestored, false);

          if (!isSoftwareGl) {
            gl.compile(scene, camera);
          }
          onReady();
        }}
      >
        <Environment
          pollenSprite={textures.pollenSprite}
          particleCount={quality.particleCount}
          isSoftwareGl={isSoftwareGl}
          motionEnabledRef={controller.motionEnabledRef}
          envTimeRef={controller.envTimeRef}
        />

        <group position={[0, -0.05, 0]}>
          {GARDEN_SPECIMENS.map((spec) => (
            <Flower
              key={spec.id}
              config={spec}
              controller={controller}
              textures={textures}
              sharedGeometries={sharedGeometries}
              sharedMaterials={sharedMaterials}
              quality={quality}
              onHoverChange={onHoverFlower}
              onFlowerClick={(id) => controller.triggerFlowerBloom(id)}
            />
          ))}

          {/* Base botanical leaves framing the lower dark silhouette */}
          {EXTRA_BASE_LEAVES.map((leaf, i) => (
            <Leaf
              key={`base-leaf-${i}`}
              position={leaf.position}
              rotation={leaf.rotation}
              scale={leaf.scale}
              geometry={sharedGeometries.leaf}
              material={sharedMaterials.leaf}
              timeRef={controller.envTimeRef}
              motionEnabledRef={controller.motionEnabledRef}
              phase={leaf.phase}
            />
          ))}
        </group>

        <CameraController
          resetSignal={resetCameraSignal}
          isSoftwareGl={isSoftwareGl}
          motionEnabledRef={controller.motionEnabledRef}
        />
      </Canvas>
    </div>
  );
}
