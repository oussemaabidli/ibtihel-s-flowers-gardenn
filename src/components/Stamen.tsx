import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import {
  createAntherGeometry,
  createStamenFilamentGeometry,
} from '../three/proceduralGeometries';
import { seededSigned, type BloomStages } from '../bloom/bloomMath';

export interface StamenClusterProps {
  count: number;
  seed: number;
  stagesRef: React.MutableRefObject<BloomStages>;
  timeRef: React.MutableRefObject<number>;
  motionEnabledRef: React.MutableRefObject<boolean>;
}

const _obj = new THREE.Object3D();
const _antherPos = new THREE.Vector3();
const _antherQuat = new THREE.Quaternion();
const _tmpEuler = new THREE.Euler();

export function StamenCluster({
  count,
  seed,
  stagesRef,
  timeRef,
  motionEnabledRef,
}: StamenClusterProps) {
  const filamentInstRef = useRef<THREE.InstancedMesh>(null);
  const antherInstRef = useRef<THREE.InstancedMesh>(null);
  const pistilGroupRef = useRef<THREE.Group>(null);

  const {
    receptacleGeo,
    pistilGeo,
    filamentGeo,
    antherGeo,
    receptacleMat,
    pistilMat,
    filamentMat,
    antherMat,
    stamenSpecs,
  } = useMemo(() => {
    const recGeo = new THREE.SphereGeometry(0.115, 18, 14);
    recGeo.scale(1, 0.68, 1);

    const pisGeo = new THREE.CylinderGeometry(0.012, 0.024, 0.24, 10);
    pisGeo.translate(0, 0.12, 0);

    const filGeo = createStamenFilamentGeometry();
    const antGeo = createAntherGeometry();

    const recMat = new THREE.MeshStandardMaterial({
      color: '#2c1118',
      roughness: 0.9,
      metalness: 0.02,
    });

    const pisMat = new THREE.MeshStandardMaterial({
      color: '#e6a818',
      emissive: '#6e3800',
      emissiveIntensity: 0.35,
      roughness: 0.48,
    });

    const filMat = new THREE.MeshStandardMaterial({
      color: '#f7c82e',
      emissive: '#784000',
      emissiveIntensity: 0.25,
      roughness: 0.45,
      metalness: 0.04,
    });

    const antMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: '#ff5e0a',
      emissiveIntensity: 0.48,
      roughness: 0.6,
      metalness: 0.04,
    });

    // Golden-angle spiral distribution for natural botanical stamens
    const specs = Array.from({ length: count }, (_, i) => {
      const frac = (i + 0.5) / count;
      const goldenAngle = i * 2.39996323 + seed * 0.7;
      const radius = 0.03 + Math.sqrt(frac) * 0.088;
      const baseTilt = 0.18 + frac * 0.58 + seededSigned(seed, i * 5) * 0.09;
      const heightScale = 0.76 + (1 - frac * 0.35) * 0.44 + seededSigned(seed, i * 7) * 0.1;
      const color = new THREE.Color('#ff8e1c').lerp(
        new THREE.Color('#ffd84a'),
        (seededSigned(seed, i * 11) + 1) * 0.5,
      );
      return { goldenAngle, radius, baseTilt, heightScale, color };
    });

    return {
      receptacleGeo: recGeo,
      pistilGeo: pisGeo,
      filamentGeo: filGeo,
      antherGeo: antGeo,
      receptacleMat: recMat,
      pistilMat: pisMat,
      filamentMat: filMat,
      antherMat: antMat,
      stamenSpecs: specs,
    };
  }, [count, seed]);

  useEffect(() => {
    const antInst = antherInstRef.current;
    if (antInst) {
      for (let i = 0; i < stamenSpecs.length; i++) {
        antInst.setColorAt(i, stamenSpecs[i].color);
      }
      if (antInst.instanceColor) antInst.instanceColor.needsUpdate = true;
    }

    return () => {
      receptacleGeo.dispose();
      pistilGeo.dispose();
      filamentGeo.dispose();
      antherGeo.dispose();
      receptacleMat.dispose();
      pistilMat.dispose();
      filamentMat.dispose();
      antherMat.dispose();
    };
  }, [
    stamenSpecs,
    receptacleGeo,
    pistilGeo,
    filamentGeo,
    antherGeo,
    receptacleMat,
    pistilMat,
    filamentMat,
    antherMat,
  ]);

  useFrame(() => {
    const filInst = filamentInstRef.current;
    const antInst = antherInstRef.current;
    if (!filInst || !antInst) return;

    const emerge = stagesRef.current.stamenEmerge;
    const time = timeRef.current;
    const swayOn = motionEnabledRef.current;

    if (pistilGroupRef.current) {
      const pScale = 0.25 + 0.75 * emerge;
      pistilGroupRef.current.scale.set(pScale, pScale, pScale);
    }

    const filamentScale = 0.12 + 0.88 * emerge;
    const fanSpread = 0.22 + 0.78 * emerge;

    for (let i = 0; i < stamenSpecs.length; i++) {
      const s = stamenSpecs[i];
      const sway = swayOn ? Math.sin(time * 1.9 + i * 0.7 + seed) * 0.035 * emerge : 0;

      const x = Math.cos(s.goldenAngle) * s.radius;
      const z = Math.sin(s.goldenAngle) * s.radius;
      const tilt = s.baseTilt * fanSpread + sway;

      _obj.position.set(x, 0.02, z);
      _obj.rotation.set(0, -s.goldenAngle, -tilt);
      _obj.scale.set(
        0.85 + 0.15 * emerge,
        s.heightScale * filamentScale,
        0.85 + 0.15 * emerge,
      );
      _obj.updateMatrix();
      filInst.setMatrixAt(i, _obj.matrix);

      // Compute anther tip in local space matching filament endpoint (0.048, 0.36, 0.02)
      _antherPos.set(0.048, 0.36, 0.02).multiply(_obj.scale);
      _tmpEuler.copy(_obj.rotation);
      _antherQuat.setFromEuler(_tmpEuler);
      _antherPos.applyQuaternion(_antherQuat).add(_obj.position);

      _obj.position.copy(_antherPos);
      _obj.rotation.set(
        0.3 + sway * 1.5,
        -s.goldenAngle + i * 0.4,
        -tilt * 0.65,
      );
      const aScale = 0.15 + 0.85 * emerge;
      _obj.scale.setScalar(aScale);
      _obj.updateMatrix();
      antInst.setMatrixAt(i, _obj.matrix);
    }

    filInst.instanceMatrix.needsUpdate = true;
    antInst.instanceMatrix.needsUpdate = true;
  });

  return (
    <group position={[0, 0.04, 0]}>
      <mesh geometry={receptacleGeo} material={receptacleMat} />
      <group ref={pistilGroupRef}>
        <mesh geometry={pistilGeo} material={pistilMat} />
        <mesh position={[0, 0.24, 0]} material={antherMat}>
          <sphereGeometry args={[0.028, 10, 8]} />
        </mesh>
      </group>
      <instancedMesh
        ref={filamentInstRef}
        args={[filamentGeo, filamentMat, count]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={antherInstRef}
        args={[antherGeo, antherMat, count]}
        frustumCulled={false}
      />
    </group>
  );
}
