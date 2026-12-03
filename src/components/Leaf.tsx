import { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

export interface LeafProps {
  position: [number, number, number];
  rotation: [number, number, number];
  scale?: number;
  geometry: THREE.BufferGeometry;
  material: THREE.MeshStandardMaterial;
  timeRef: React.MutableRefObject<number>;
  motionEnabledRef: React.MutableRefObject<boolean>;
  phase?: number;
}

export function Leaf({
  position,
  rotation,
  scale = 1,
  geometry,
  material,
  timeRef,
  motionEnabledRef,
  phase = 0,
}: LeafProps) {
  const groupRef = useRef<THREE.Group>(null);

  useFrame(() => {
    const g = groupRef.current;
    if (!g) return;
    if (!motionEnabledRef.current) {
      g.rotation.set(rotation[0], rotation[1], rotation[2]);
      return;
    }
    const t = timeRef.current;
    const oscX = Math.sin(t * 1.05 + phase) * 0.045;
    const oscZ = Math.cos(t * 0.85 + phase * 1.4) * 0.035;
    g.rotation.set(rotation[0] + oscX, rotation[1], rotation[2] + oscZ);
  });

  return (
    <group ref={groupRef} position={position} rotation={rotation} scale={scale}>
      <mesh geometry={geometry} material={material} castShadow receiveShadow />
    </group>
  );
}
