import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import {
  computeBreezeOffset,
  evaluateBloomStages,
  type BloomStages,
  type FlowerSpecimenConfig,
  type QualitySettings,
} from '../bloom/bloomMath';
import type { BloomController } from './BloomAnimation';
import { Petal } from './Petal';
import { StamenCluster } from './Stamen';
import { Stem } from './Stem';
import { Leaf } from './Leaf';
import { createCiliaMaterial, createPetalMaterial } from '../three/petalShader';
import type { ProceduralTextureSet } from '../three/proceduralTextures';

export interface FlowerProps {
  config: FlowerSpecimenConfig;
  controller: BloomController;
  textures: ProceduralTextureSet;
  sharedGeometries: {
    cilia: THREE.BufferGeometry;
    sepal: THREE.BufferGeometry;
    leaf: THREE.BufferGeometry;
  };
  sharedMaterials: {
    stem: THREE.MeshStandardMaterial;
    leaf: THREE.MeshStandardMaterial;
    sepal: THREE.MeshStandardMaterial;
  };
  quality: QualitySettings;
  onHoverChange: (info: { id: string; name: string; phase: string } | null) => void;
  onFlowerClick: (id: string) => void;
}

export function Flower({
  config,
  controller,
  textures,
  sharedGeometries,
  sharedMaterials,
  quality,
  onHoverChange,
  onFlowerClick,
}: FlowerProps) {
  const rootSwayRef = useRef<THREE.Group>(null);
  const headGroupRef = useRef<THREE.Group>(null);
  const sepalRefs = useRef<(THREE.Group | null)[]>([]);
  const stagesRef = useRef<BloomStages>(evaluateBloomStages(0.03));
  const hoveredRef = useRef(false);
  const lastReportedPhaseRef = useRef('');

  const { petalMaterial, ciliaMaterial } = useMemo(() => {
    const pMat = createPetalMaterial({
      map: textures.petalAlbedo,
      bumpMap: textures.petalBump,
      roughnessMap: textures.petalRoughness,
      hueShift: config.hueShift,
    });
    const cMat = createCiliaMaterial();
    return { petalMaterial: pMat, ciliaMaterial: cMat };
  }, [textures, config.hueShift]);

  useEffect(() => {
    return () => {
      petalMaterial.dispose();
      ciliaMaterial.dispose();
    };
  }, [petalMaterial, ciliaMaterial]);

  // Local coordinates relative to stemBase so swaying pivots cleanly from the base
  const localHeadPos = useMemo<[number, number, number]>(() => {
    return [
      config.headPosition[0] - config.stemBase[0],
      config.headPosition[1] - config.stemBase[1],
      config.headPosition[2] - config.stemBase[2],
    ];
  }, [config.headPosition, config.stemBase]);

  const stemCurve = useMemo(() => {
    const p0 = new THREE.Vector3(0, 0, 0);
    const p1 = new THREE.Vector3(
      config.stemMidOffset[0] - config.stemBase[0],
      config.stemMidOffset[1] - config.stemBase[1],
      config.stemMidOffset[2] - config.stemBase[2],
    );
    const p2 = new THREE.Vector3(
      localHeadPos[0] * 0.88 + (config.stemMidOffset[0] - config.stemBase[0]) * 0.14,
      localHeadPos[1] - 0.35 * config.scale,
      localHeadPos[2] * 0.88,
    );
    const p3 = new THREE.Vector3(localHeadPos[0], localHeadPos[1], localHeadPos[2]);
    return new THREE.CatmullRomCurve3([p0, p1, p2, p3]);
  }, [config.stemBase, config.stemMidOffset, localHeadPos, config.scale]);

  const leaves = useMemo(() => {
    return Array.from({ length: config.leafCount }, (_, i) => {
      const t = 0.28 + (i / Math.max(1, config.leafCount)) * 0.44;
      const pt = stemCurve.getPointAt(t);
      const yaw = (i % 2 === 0 ? 1 : -1) * (0.95 + i * 0.65) + config.seed * 0.4;
      const pitch = 0.25 + i * 0.12;
      return {
        position: [pt.x, pt.y, pt.z] as [number, number, number],
        rotation: [pitch, yaw, 0.12 * (i % 2 === 0 ? 1 : -1)] as [number, number, number],
        scale: (0.72 + (1 - t) * 0.34) * Math.max(0.7, config.scale * 0.85),
        phase: config.seed + i * 2.1,
      };
    });
  }, [stemCurve, config.leafCount, config.seed, config.scale]);

  const outerIndices = useMemo(
    () => Array.from({ length: config.outerPetalCount }, (_, i) => i),
    [config.outerPetalCount],
  );
  const innerIndices = useMemo(
    () => Array.from({ length: config.innerPetalCount }, (_, i) => i),
    [config.innerPetalCount],
  );
  const sepalIndices = useMemo(() => [0, 1, 2, 3, 4], []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const animState = controller.statesRef.current[config.id];
    if (!animState) return;

    // Smooth hover glow interpolation
    const targetHover = hoveredRef.current ? 1 : 0;
    animState.hoverIntensity = THREE.MathUtils.damp(
      animState.hoverIntensity,
      targetHover,
      7,
      dt,
    );

    const pUniforms = petalMaterial.userData.customUniforms;
    if (pUniforms) {
      pUniforms.uHoverGlow.value = animState.hoverIntensity;
      pUniforms.uTime.value = controller.envTimeRef.current;
    }
    ciliaMaterial.uniforms.uHoverGlow.value = animState.hoverIntensity;

    // Evaluate current botanical bloom stages
    const stages = evaluateBloomStages(animState.progress);
    stagesRef.current = stages;

    if (hoveredRef.current && lastReportedPhaseRef.current !== stages.phaseLabel) {
      lastReportedPhaseRef.current = stages.phaseLabel;
      onHoverChange({ id: config.id, name: config.name, phase: stages.phaseLabel });
    }

    // Apply organic environmental breeze sway from stem base + subtle head nod
    const breeze = computeBreezeOffset(
      controller.envTimeRef.current,
      config.scale,
      config.seed * 0.45,
      controller.motionEnabledRef.current,
    );

    if (rootSwayRef.current) {
      rootSwayRef.current.rotation.set(breeze.rotX, 0, breeze.rotZ);
    }
    if (headGroupRef.current) {
      const hoverLift = animState.hoverIntensity * 0.035;
      headGroupRef.current.rotation.set(
        config.headRotation[0] + breeze.rotX * 0.45 - hoverLift,
        config.headRotation[1],
        config.headRotation[2] + breeze.rotZ * 0.45,
      );
      const s = config.scale * (0.94 + 0.06 * stages.budSwell + animState.hoverIntensity * 0.025);
      headGroupRef.current.scale.setScalar(s);
    }

    // Animate 5 green calyx sepals curling back cleanly underneath outer petals
    for (let i = 0; i < sepalIndices.length; i++) {
      const sep = sepalRefs.current[i];
      if (!sep) continue;
      const openTilt = -0.16 + stages.sepalOpen * 2.18;
      sep.rotation.x = openTilt;
    }
  });

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    hoveredRef.current = true;
    document.body.style.cursor = 'pointer';
    const phase = stagesRef.current.phaseLabel;
    lastReportedPhaseRef.current = phase;
    onHoverChange({ id: config.id, name: config.name, phase });
  };

  const handlePointerOut = () => {
    hoveredRef.current = false;
    document.body.style.cursor = 'default';
    onHoverChange(null);
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onFlowerClick(config.id);
  };

  return (
    <group ref={rootSwayRef} position={config.stemBase}>
      <Stem
        curve={stemCurve}
        baseRadius={0.056 * Math.max(0.75, config.scale)}
        tipRadius={0.035 * Math.max(0.75, config.scale)}
        stemMaterial={sharedMaterials.stem}
      />

      {leaves.map((leaf, i) => (
        <Leaf
          key={i}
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

      <group ref={headGroupRef} position={localHeadPos} rotation={config.headRotation}>
        {/* Simplified invisible proxy sphere for crisp, fast raycasting */}
        <mesh
          onPointerOver={handlePointerOver}
          onPointerOut={handlePointerOut}
          onClick={handleClick}
          position={[0, 0.45, 0]}
        >
          <sphereGeometry args={[0.78, 10, 10]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>

        {/* Green calyx receptacle cup */}
        <mesh position={[0, -0.04, 0]} material={sharedMaterials.sepal}>
          <sphereGeometry args={[0.145, 14, 12]} />
        </mesh>

        {/* 5 green sepals */}
        {sepalIndices.map((idx) => (
          <group key={idx} rotation={[0, (idx / 5) * Math.PI * 2 + 0.3, 0]}>
            <group
              ref={(el) => {
                sepalRefs.current[idx] = el;
              }}
              position={[0, -0.055, 0.085]}
            >
              <mesh
                geometry={sharedGeometries.sepal}
                material={sharedMaterials.sepal}
                castShadow
                receiveShadow
              />
            </group>
          </group>
        ))}

        {/* Outer petal whorl */}
        {outerIndices.map((idx) => (
          <Petal
            key={`outer-${idx}`}
            index={idx}
            totalInWhorl={config.outerPetalCount}
            whorl="outer"
            seed={config.seed}
            petalMaterial={petalMaterial}
            ciliaGeometry={sharedGeometries.cilia}
            ciliaMaterial={ciliaMaterial}
            stagesRef={stagesRef}
            timeRef={controller.envTimeRef}
            motionEnabledRef={controller.motionEnabledRef}
            segU={quality.petalSegmentsU}
            segV={quality.petalSegmentsV}
            ciliaCount={quality.ciliaPerPetal}
          />
        ))}

        {/* Inner petal whorl */}
        {innerIndices.map((idx) => (
          <Petal
            key={`inner-${idx}`}
            index={idx}
            totalInWhorl={config.innerPetalCount}
            whorl="inner"
            seed={config.seed + 100}
            petalMaterial={petalMaterial}
            ciliaGeometry={sharedGeometries.cilia}
            ciliaMaterial={ciliaMaterial}
            stagesRef={stagesRef}
            timeRef={controller.envTimeRef}
            motionEnabledRef={controller.motionEnabledRef}
            segU={quality.petalSegmentsU}
            segV={quality.petalSegmentsV}
            ciliaCount={Math.round(quality.ciliaPerPetal * 0.85)}
          />
        ))}

        {/* Golden-orange stamens & central receptacle */}
        <StamenCluster
          count={config.stamenCount}
          seed={config.seed}
          stagesRef={stagesRef}
          timeRef={controller.envTimeRef}
          motionEnabledRef={controller.motionEnabledRef}
        />
      </group>
    </group>
  );
}
