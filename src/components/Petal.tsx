import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { createPetalGeometry } from '../three/proceduralGeometries';
import { computePetalPose, type BloomStages } from '../bloom/bloomMath';

export interface PetalProps {
  index: number;
  totalInWhorl: number;
  whorl: 'outer' | 'inner';
  seed: number;
  petalMaterial: THREE.MeshPhysicalMaterial;
  ciliaGeometry: THREE.BufferGeometry;
  ciliaMaterial: THREE.ShaderMaterial;
  stagesRef: React.MutableRefObject<BloomStages>;
  timeRef: React.MutableRefObject<number>;
  motionEnabledRef: React.MutableRefObject<boolean>;
  segU: number;
  segV: number;
  ciliaCount: number;
}

const _up = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();

export function Petal({
  index,
  totalInWhorl,
  whorl,
  seed,
  petalMaterial,
  ciliaGeometry,
  ciliaMaterial,
  stagesRef,
  timeRef,
  motionEnabledRef,
  segU,
  segV,
  ciliaCount,
}: PetalProps) {
  const pivotRef = useRef<THREE.Group>(null);
  const ciliaRef = useRef<THREE.InstancedMesh>(null);

  const azimuth = useMemo(() => {
    const base = (index / totalInWhorl) * Math.PI * 2;
    const whorlOffset = whorl === 'inner' ? Math.PI / totalInWhorl : 0;
    const jitter = Math.sin(seed * 13.7 + index * 5.3) * 0.09;
    return base + whorlOffset + jitter;
  }, [index, totalInWhorl, whorl, seed]);

  const { geometry, ciliaAnchors } = useMemo(() => {
    const sizeVar = 1 + Math.sin(seed * 7.1 + index * 3.9) * 0.08;
    const length = (whorl === 'outer' ? 1.12 : 0.96) * sizeVar;
    const width = (whorl === 'outer' ? 0.6 : 0.5) * sizeVar;

    return createPetalGeometry({
      length,
      width,
      segU,
      segV,
      seed: seed + index * 17,
      ciliaCount,
    });
  }, [whorl, seed, index, segU, segV, ciliaCount]);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  // Populate instanced fuzzy edge cilia matrices once per geometry build
  useEffect(() => {
    const inst = ciliaRef.current;
    if (!inst) return;

    for (let i = 0; i < ciliaAnchors.length; i++) {
      const a = ciliaAnchors[i];
      _quat.setFromUnitVectors(_up, a.outward);
      _scale.set(1, a.length, 1);
      _mat4.compose(a.position, _quat, _scale);
      inst.setMatrixAt(i, _mat4);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
  }, [ciliaAnchors]);

  useFrame(() => {
    const pivot = pivotRef.current;
    if (!pivot) return;

    const pose = computePetalPose(
      index,
      totalInWhorl,
      whorl,
      stagesRef.current,
      timeRef.current,
      motionEnabledRef.current,
      seed,
    );

    pivot.rotation.set(pose.tiltAngle, 0, pose.twistAngle);
    pivot.position.set(0, whorl === 'inner' ? 0.05 : 0.0, pose.radialOffset);
    pivot.scale.setScalar(pose.scale);
  });

  return (
    <group rotation={[0, azimuth, 0]}>
      <group ref={pivotRef}>
        <mesh geometry={geometry} material={petalMaterial} castShadow receiveShadow />
        <instancedMesh
          ref={ciliaRef}
          args={[ciliaGeometry, ciliaMaterial, ciliaAnchors.length]}
          frustumCulled={false}
        />
      </group>
    </group>
  );
}
