import * as THREE from 'three';

export interface CiliaAnchor {
  position: THREE.Vector3;
  normal: THREE.Vector3;
  outward: THREE.Vector3;
  length: number;
  t: number;
}

export interface PetalGeometryResult {
  geometry: THREE.BufferGeometry;
  ciliaAnchors: CiliaAnchor[];
}

function hash1(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/**
 * Generates an organic, cupped, slightly ruffled 3D petal BufferGeometry
 * with realistic subtle thickness and curved margin anchors for fuzzy hair fibers.
 * Pivot is at the base (0, 0, 0), extending upward along +Y and cupping toward +Z / -Z.
 */
export function createPetalGeometry(options: {
  length?: number;
  width?: number;
  segU?: number;
  segV?: number;
  seed?: number;
  ciliaCount?: number;
}): PetalGeometryResult {
  const length = options.length ?? 1.05;
  const width = options.width ?? 0.52;
  const segU = options.segU ?? 20;
  const segV = options.segV ?? 26;
  const seed = options.seed ?? 1;
  const ciliaCount = options.ciliaCount ?? 72;

  const cols = segU + 1;
  const rows = segV + 1;
  const vertCount = cols * rows;

  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const colors = new Float32Array(vertCount * 3);

  const rimPoints: { pos: THREE.Vector3; outward: THREE.Vector3; v: number }[] = [];

  const evalSurface = (u: number, v: number): THREE.Vector3 => {
    // u in [-1, 1] across width, v in [0, 1] from base to tip
    const absU = Math.abs(u);

    // Organic teardrop / botanical petal silhouette width envelope
    const silhouette =
      Math.pow(Math.sin(Math.PI * Math.pow(v, 0.72)), 0.78) * (0.34 + 0.66 * (1 - 0.12 * v));

    // Irregular organic margin waviness
    const edgeRuffle =
      0.032 * Math.sin(v * 14.0 + seed * 1.9 + u * 2.5) * Math.pow(v, 0.9) * Math.pow(absU, 1.4);

    const x = u * width * 0.5 * silhouette + Math.sign(u || 1) * edgeRuffle * 0.35;

    // Natural longitudinal arch + gentle tip reflex + subtle asymmetry
    const archZ =
      Math.sin(v * Math.PI * 0.85) * 0.14 -
      Math.pow(v, 2.3) * 0.22 +
      0.03 * Math.sin(v * 6.0 + seed);

    // Cross-sectional cupping (concave inner face, convex outer face)
    const cupZ = -(1 - absU * absU) * 0.085 * Math.sin(Math.PI * Math.pow(v, 0.8));

    // Gentle longitudinal vein pleating
    const veinPleat = Math.cos(u * Math.PI * 4.5) * 0.008 * Math.sin(v * Math.PI);

    // Subtle organic asymmetry along length
    const asym = Math.sin(v * Math.PI + seed) * 0.025 * u;

    const y = v * length - Math.pow(v, 2.6) * 0.05;
    const z = archZ + cupZ + veinPleat + asym + edgeRuffle * 0.65;

    return new THREE.Vector3(x, y, z);
  };

  const cBase = new THREE.Color('#470223');
  const cBody = new THREE.Color('#df0a72');
  const cHighlight = new THREE.Color('#ff3e9e');
  const cEdge = new THREE.Color('#ffe8f4');
  const tmpColor = new THREE.Color();

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    for (let iu = 0; iu <= segU; iu++) {
      const uNorm = iu / segU;
      const u = uNorm * 2 - 1;
      const idx = iv * cols + iu;

      const p = evalSurface(u, v);
      positions[idx * 3] = p.x;
      positions[idx * 3 + 1] = p.y;
      positions[idx * 3 + 2] = p.z;

      uvs[idx * 2] = uNorm;
      uvs[idx * 2 + 1] = v;

      // Rich saturated magenta gradient with crisp pale border
      if (v < 0.28) {
        tmpColor.copy(cBase).lerp(cBody, v / 0.28);
      } else if (v < 0.88) {
        tmpColor.copy(cBody).lerp(cHighlight, ((v - 0.28) / 0.6) * 0.45);
      } else {
        tmpColor.copy(cBody).lerp(cHighlight, 0.45).lerp(cEdge, ((v - 0.88) / 0.12) * 0.68);
      }

      // Thin luminous pale halo along lateral margins
      const edgeFactor = Math.pow(Math.abs(u), 4.8) * Math.min(1, v * 2.0);
      tmpColor.lerp(cEdge, edgeFactor * 0.62);

      colors[idx * 3] = tmpColor.r;
      colors[idx * 3 + 1] = tmpColor.g;
      colors[idx * 3 + 2] = tmpColor.b;

      // Collect boundary points with true outward petal-plane vectors
      if (v > 0.22 && (iu === 0 || iu === segU || iv === segV)) {
        const edgeSide = iv === segV ? u * 0.65 : Math.sign(u || 1) * 0.92;
        const tipBias = 0.28 + 0.55 * Math.pow(v, 1.5);
        const outward = new THREE.Vector3(edgeSide, tipBias, 0.12 - v * 0.18).normalize();
        rimPoints.push({ pos: p.clone(), outward, v });
      }
    }
  }

  const indices: number[] = [];
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * cols + iu;
      const b = a + 1;
      const c = (iv + 1) * cols + iu;
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();

  // Build evenly distributed fuzzy cilia anchors along the petal border & outer margin surface
  const ciliaAnchors: CiliaAnchor[] = [];
  const normAttr = geometry.attributes.normal;

  for (let i = 0; i < ciliaCount; i++) {
    const r = hash1(seed * 31 + i * 1.7);
    const r2 = hash1(seed * 53 + i * 2.9);
    const r3 = hash1(seed * 79 + i * 4.1);

    // 84% right along the outer perimeter, 16% fine surface fuzz near margins
    if (r < 0.84 && rimPoints.length > 0) {
      const rp = rimPoints[Math.floor((i / ciliaCount) * rimPoints.length) % rimPoints.length];
      ciliaAnchors.push({
        position: rp.pos.clone(),
        normal: new THREE.Vector3(0, 0, 1),
        outward: rp.outward
          .clone()
          .add(new THREE.Vector3((r2 - 0.5) * 0.28, (r3 - 0.5) * 0.25, (r2 - 0.5) * 0.35))
          .normalize(),
        length: 0.036 + r2 * 0.044 * (0.55 + 0.45 * rp.v),
        t: rp.v,
      });
    } else {
      const v = 0.32 + r2 * 0.64;
      const side = r3 > 0.5 ? 1 : -1;
      const u = side * (0.76 + r * 0.22);
      const pos = evalSurface(u, v);
      const iu = Math.min(segU, Math.max(0, Math.round(((u + 1) * 0.5) * segU)));
      const iv = Math.min(segV, Math.max(0, Math.round(v * segV)));
      const nIdx = iv * cols + iu;
      const normal = new THREE.Vector3(
        normAttr.getX(nIdx),
        normAttr.getY(nIdx),
        normAttr.getZ(nIdx),
      ).normalize();
      const outward = new THREE.Vector3(u * 0.65, 0.35, 0.45)
        .addScaledVector(normal, 0.45)
        .normalize();
      ciliaAnchors.push({
        position: pos,
        normal,
        outward,
        length: 0.028 + r2 * 0.032,
        t: v,
      });
    }
  }

  return { geometry, ciliaAnchors };
}

/**
 * Ultra-lightweight tapered curved hair strand for InstancedMesh fuzzy petal borders.
 * Base at (0,0,0), extends along +Y with gentle curl.
 */
export function createCiliaGeometry(): THREE.BufferGeometry {
  const segs = 3;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const halfW = 0.0052 * (1 - t * 0.92);
    const y = t;
    const z = Math.pow(t, 1.8) * 0.14;

    positions.push(-halfW, y, z);
    positions.push(halfW, y, z);
    uvs.push(0, t);
    uvs.push(1, t);

    if (i < segs) {
      const base = i * 2;
      indices.push(base, base + 1, base + 3);
      indices.push(base, base + 3, base + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Pointed botanical green sepal geometry that wraps the closed bud and curls downward on bloom.
 */
export function createSepalGeometry(): THREE.BufferGeometry {
  const segU = 8;
  const segV = 14;
  const cols = segU + 1;
  const positions = new Float32Array(cols * (segV + 1) * 3);
  const uvs = new Float32Array(cols * (segV + 1) * 2);

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    const widthProfile = Math.sin(Math.PI * Math.pow(v, 0.55)) * (1 - v * 0.55);
    for (let iu = 0; iu <= segU; iu++) {
      const uNorm = iu / segU;
      const u = uNorm * 2 - 1;
      const idx = iv * cols + iu;

      const x = u * 0.14 * widthProfile;
      const y = v * 0.56;
      const z = Math.sin(v * Math.PI * 0.8) * 0.06 - Math.pow(v, 2) * 0.12 - (1 - u * u) * 0.03;

      positions[idx * 3] = x;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = z;

      uvs[idx * 2] = uNorm;
      uvs[idx * 2 + 1] = v;
    }
  }

  const indices: number[] = [];
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * cols + iu;
      const b = a + 1;
      const c = (iv + 1) * cols + iu;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Arched botanical leaf with folded central midrib and natural downward tip droop.
 */
export function createLeafGeometry(length = 1.15, width = 0.36): THREE.BufferGeometry {
  const segU = 10;
  const segV = 18;
  const cols = segU + 1;
  const positions = new Float32Array(cols * (segV + 1) * 3);
  const uvs = new Float32Array(cols * (segV + 1) * 2);

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    const env = Math.sin(Math.PI * Math.pow(v, 0.65)) * (1 - 0.15 * v);
    for (let iu = 0; iu <= segU; iu++) {
      const uNorm = iu / segU;
      const u = uNorm * 2 - 1;
      const idx = iv * cols + iu;

      const x = u * width * 0.5 * env;
      // Arch outward and droop gracefully at the tip
      const y = Math.sin(v * Math.PI * 0.72) * 0.28 - Math.pow(v, 2.1) * 0.34 + Math.abs(u) * 0.04 * env;
      const z = v * length;

      positions[idx * 3] = x;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = z;

      uvs[idx * 2] = uNorm;
      uvs[idx * 2 + 1] = v;
    }
  }

  const indices: number[] = [];
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * cols + iu;
      const b = a + 1;
      const c = (iv + 1) * cols + iu;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Curved delicate stamen filament rising from (0,0,0) with slight outward bow.
 */
export function createStamenFilamentGeometry(): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.012, 0.12, 0.008),
    new THREE.Vector3(0.032, 0.25, 0.018),
    new THREE.Vector3(0.048, 0.36, 0.02),
  ]);
  return new THREE.TubeGeometry(curve, 10, 0.0065, 6, false);
}

/**
 * Bilobed oval pollen anther geometry perched at the tip of the stamen filament.
 */
export function createAntherGeometry(): THREE.BufferGeometry {
  const geo = new THREE.CapsuleGeometry(0.015, 0.032, 4, 8);
  geo.scale(1.15, 1.0, 0.82);
  geo.rotateZ(0.45);
  return geo;
}
