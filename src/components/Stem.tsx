import { useEffect, useMemo } from 'react';
import * as THREE from 'three';

export interface StemProps {
  curve: THREE.CatmullRomCurve3;
  baseRadius?: number;
  tipRadius?: number;
  stemMaterial: THREE.MeshStandardMaterial;
}

/**
 * Organic tapered green botanical stem along a 3D Catmull-Rom curve.
 */
export function Stem({
  curve,
  baseRadius = 0.056,
  tipRadius = 0.036,
  stemMaterial,
}: StemProps) {
  const geometry = useMemo(() => {
    const tubularSegments = 28;
    const radialSegments = 10;
    const geo = new THREE.TubeGeometry(curve, tubularSegments, 1, radialSegments, false);
    const pos = geo.attributes.position;
    const center = new THREE.Vector3();
    const v = new THREE.Vector3();

    // Taper radius smoothly from stem base to calyx receptacle
    const ringCount = tubularSegments + 1;
    const vertsPerRing = radialSegments + 1;
    for (let i = 0; i < ringCount; i++) {
      const t = i / tubularSegments;
      curve.getPointAt(t, center);
      const radius = THREE.MathUtils.lerp(baseRadius, tipRadius, t);
      // Slight calyx swelling right below the blossom head (t > 0.92)
      const calyxFlare = t > 0.9 ? Math.sin(((t - 0.9) / 0.1) * Math.PI * 0.5) * 0.018 : 0;
      const r = radius + calyxFlare;

      for (let j = 0; j < vertsPerRing; j++) {
        const idx = i * vertsPerRing + j;
        v.fromBufferAttribute(pos, idx).sub(center).multiplyScalar(r).add(center);
        pos.setXYZ(idx, v.x, v.y, v.z);
      }
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    return geo;
  }, [curve, baseRadius, tipRadius]);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  return <mesh geometry={geometry} material={stemMaterial} castShadow receiveShadow />;
}
