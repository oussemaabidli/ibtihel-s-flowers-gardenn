export type QualityPreference = 'auto' | 'high' | 'balanced';

export interface BloomStages {
  /** 0..1 overall clamped progress */
  progress: number;
  /** 0..1 bud swelling before sepals part */
  budSwell: number;
  /** 0..1 green sepals curling open */
  sepalOpen: number;
  /** 0..1 outer petal whorl unfurling */
  outerPetalOpen: number;
  /** 0..1 inner petal whorl unfurling */
  innerPetalOpen: number;
  /** 0..1 final organic relaxation & petal spread */
  petalRelax: number;
  /** 0..1 golden-orange stamens emerging & fanning out */
  stamenEmerge: number;
  /** Human-readable botanical growth phase */
  phaseLabel: string;
}

export interface PetalPose {
  /** Pitch angle (radians) from closed vertical bud outward */
  tiltAngle: number;
  /** Subtle lateral roll/twist (radians) */
  twistAngle: number;
  /** Radial offset from receptacle center */
  radialOffset: number;
  /** Uniform petal growth scale */
  scale: number;
  /** Subtle breeze flutter delta */
  flutter: number;
}

export interface BreezeOffset {
  x: number;
  y: number;
  z: number;
  rotX: number;
  rotZ: number;
}

export interface FlowerSpecimenConfig {
  id: string;
  name: string;
  role: 'hero' | 'secondary' | 'bud';
  /** World position of the flower head */
  headPosition: [number, number, number];
  /** World anchor of the stem base in the dark ground/void */
  stemBase: [number, number, number];
  /** Mid control offset for organic curved stem */
  stemMidOffset: [number, number, number];
  /** Orientation Euler [x, y, z] facing camera organically */
  headRotation: [number, number, number];
  /** Overall scale multiplier */
  scale: number;
  /** Target bloom progress (0 = closed bud, 1 = full bloom) */
  targetBloom: number;
  /** Initial delay before auto-bloom starts (seconds) */
  bloomDelay: number;
  /** Duration of bloom transition (seconds) */
  bloomDuration: number;
  /** Number of outer whorl petals */
  outerPetalCount: number;
  /** Number of inner whorl petals */
  innerPetalCount: number;
  /** Number of stamens */
  stamenCount: number;
  /** Number of leaves along this stem */
  leafCount: number;
  /** Primary petal hue shift */
  hueShift: number;
  /** Deterministic seed for organic asymmetry */
  seed: number;
}

export interface QualitySettings {
  dpr: number;
  antialias: boolean;
  shadows: boolean;
  petalSegmentsU: number;
  petalSegmentsV: number;
  ciliaPerPetal: number;
  particleCount: number;
  enablePostBloomGlow: boolean;
}

export function clamp01(value: number): number {
  if (Number.isNaN(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

/**
 * Smooth cubic-bezier-like botanical easing (slow start, organic acceleration, gentle settle).
 */
export function easeBotanical(t: number): number {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

/**
 * Smoother quintic easing for natural unfolding without mechanical stops.
 */
export function easeOrganicOut(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3.2);
}

/**
 * Remap a value from [inMin, inMax] into [0, 1] with smoothstep.
 */
export function smoothWindow(value: number, inMin: number, inMax: number): number {
  if (inMax <= inMin) return value >= inMax ? 1 : 0;
  const t = clamp01((value - inMin) / (inMax - inMin));
  return t * t * (3 - 2 * t);
}

/**
 * Evaluate the 6 sequential yet overlapping botanical stages of a blooming flower:
 * 1. Closed bud swelling (0.00 -> 0.16)
 * 2. Green sepals gradually opening (0.10 -> 0.42)
 * 3. Outer petals unfolding (0.22 -> 0.72)
 * 4. Inner petals unfolding (0.38 -> 0.88)
 * 5. Petals relaxing & expanding naturally (0.55 -> 1.00)
 * 6. Yellow/orange stamens emerging & radiating (0.64 -> 1.00)
 */
export function evaluateBloomStages(rawProgress: number): BloomStages {
  const progress = clamp01(rawProgress);

  const budSwell = smoothWindow(progress, 0.0, 0.22);
  const sepalOpen = easeOrganicOut(smoothWindow(progress, 0.08, 0.44));
  const outerPetalOpen = easeOrganicOut(smoothWindow(progress, 0.2, 0.76));
  const innerPetalOpen = easeOrganicOut(smoothWindow(progress, 0.36, 0.9));
  const petalRelax = easeBotanical(smoothWindow(progress, 0.56, 1.0));
  const stamenEmerge = easeOrganicOut(smoothWindow(progress, 0.62, 0.98));

  let phaseLabel = 'Closed Bud';
  if (progress >= 0.9) phaseLabel = 'Full Bloom';
  else if (progress >= 0.65) phaseLabel = 'Stamen Emergence';
  else if (progress >= 0.35) phaseLabel = 'Petal Unfolding';
  else if (progress >= 0.12) phaseLabel = 'Sepals Parting';

  return {
    progress,
    budSwell,
    sepalOpen,
    outerPetalOpen,
    innerPetalOpen,
    petalRelax,
    stamenEmerge,
    phaseLabel,
  };
}

/**
 * Deterministic pseudo-random helper in [-1, 1] from integer seed & index.
 */
export function seededSigned(seed: number, index: number): number {
  const x = Math.sin(seed * 12.9898 + index * 78.233) * 43758.5453;
  const frac = x - Math.floor(x);
  return frac * 2 - 1;
}

/**
 * Compute an individual petal's 3D pose during bloom + environmental breeze.
 * Petals in the same whorl open with staggered organic offsets rather than robotically together.
 */
export function computePetalPose(
  petalIndex: number,
  totalPetals: number,
  whorl: 'outer' | 'inner',
  stages: BloomStages,
  time: number,
  motionEnabled: boolean,
  seed: number,
): PetalPose {
  const jitterA = seededSigned(seed, petalIndex * 3 + 1);
  const jitterB = seededSigned(seed, petalIndex * 3 + 2);
  const jitterC = seededSigned(seed, petalIndex * 3 + 3);

  // Staggered phase offset per petal so petals unfold asynchronously
  const stagger = ((petalIndex % Math.max(1, totalPetals)) / Math.max(1, totalPetals)) * 0.16 + jitterA * 0.05;
  const baseOpen = whorl === 'outer' ? stages.outerPetalOpen : stages.innerPetalOpen;
  const staggeredOpen = clamp01((baseOpen - stagger * 0.55) / (1 - 0.12));

  // Closed bud angle curls inward (-0.12 rad), full bloom opens gracefully outward
  const closedTilt = whorl === 'outer' ? -0.14 : -0.22;
  const targetMaxTilt = whorl === 'outer' ? 1.18 + jitterB * 0.12 : 0.78 + jitterB * 0.1;
  const relaxBonus = stages.petalRelax * (whorl === 'outer' ? 0.14 : 0.09);

  // Subtle individual micro-flutter from breeze when open
  const flutterAmp = motionEnabled ? (0.018 + 0.025 * staggeredOpen) : 0;
  const flutter =
    flutterAmp *
    (Math.sin(time * 1.45 + petalIndex * 1.37 + seed) * 0.65 +
      Math.cos(time * 2.3 + petalIndex * 0.91 + seed * 1.7) * 0.35);

  const tiltAngle =
    closedTilt + (targetMaxTilt - closedTilt) * easeOrganicOut(staggeredOpen) + relaxBonus + flutter;

  const twistAngle = jitterC * 0.085 + flutter * 0.45;
  const radialOffset = (whorl === 'outer' ? 0.12 : 0.085) + staggeredOpen * (whorl === 'outer' ? 0.08 : 0.045);
  const scale =
    (whorl === 'outer' ? 0.92 + jitterA * 0.07 : 0.78 + jitterA * 0.06) *
    (0.42 + 0.58 * easeBotanical(clamp01(stages.budSwell * 0.45 + staggeredOpen * 0.75)));

  return {
    tiltAngle,
    twistAngle,
    radialOffset,
    scale,
    flutter,
  };
}

/**
 * Compute gentle non-synchronized environmental wind/breeze sway.
 */
export function computeBreezeOffset(
  time: number,
  heightFactor: number,
  phase: number,
  motionEnabled: boolean,
): BreezeOffset {
  if (!motionEnabled) {
    return { x: 0, y: 0, z: 0, rotX: 0, rotZ: 0 };
  }
  const h = Math.max(0.1, heightFactor);
  const primary = Math.sin(time * 0.72 + phase) * 0.65 + Math.sin(time * 1.31 + phase * 1.9) * 0.35;
  const secondary = Math.cos(time * 0.58 + phase * 1.3) * 0.7 + Math.sin(time * 1.62 + phase * 0.6) * 0.3;

  return {
    x: primary * 0.065 * h,
    y: Math.sin(time * 0.95 + phase) * 0.015 * h,
    z: secondary * 0.05 * h,
    rotX: secondary * 0.032 * h,
    rotZ: -primary * 0.042 * h,
  };
}

/**
 * Resolve adaptive rendering quality while preserving identical scene geometry/composition.
 */
export function resolveQualitySettings(
  isSoftwareGl: boolean,
  preference: QualityPreference,
  devicePixelRatio = 1,
): QualitySettings {
  if (isSoftwareGl) {
    return {
      dpr: 1,
      antialias: false,
      shadows: false,
      petalSegmentsU: 16,
      petalSegmentsV: 22,
      ciliaPerPetal: 54,
      particleCount: 90,
      enablePostBloomGlow: false,
    };
  }

  if (preference === 'balanced') {
    return {
      dpr: Math.min(devicePixelRatio, 1.5),
      antialias: true,
      shadows: true,
      petalSegmentsU: 18,
      petalSegmentsV: 24,
      ciliaPerPetal: 72,
      particleCount: 140,
      enablePostBloomGlow: true,
    };
  }

  return {
    dpr: Math.min(devicePixelRatio, 2),
    antialias: true,
    shadows: true,
    petalSegmentsU: 22,
    petalSegmentsV: 28,
    ciliaPerPetal: 96,
    particleCount: 190,
    enablePostBloomGlow: true,
  };
}

/**
 * Curated asymmetric botanical composition inspired by the reference artwork:
 * - One dominant hero blossom centered slightly right & forward
 * - Three secondary blossoms at varied depths and opening stages
 * - One smaller bud emerging organically
 */
export const GARDEN_SPECIMENS: FlowerSpecimenConfig[] = [
  {
    id: 'hero-blossom',
    name: 'Hero Blossom',
    role: 'hero',
    headPosition: [0.22, 0.32, 0.45],
    stemBase: [0.05, -2.9, -0.35],
    stemMidOffset: [-0.24, -1.25, 0.12],
    headRotation: [0.68, -0.22, -0.08],
    scale: 1.15,
    targetBloom: 1.0,
    bloomDelay: 0.25,
    bloomDuration: 3.6,
    outerPetalCount: 6,
    innerPetalCount: 6,
    stamenCount: 34,
    leafCount: 3,
    hueShift: 0.0,
    seed: 11,
  },
  {
    id: 'upper-left-blossom',
    name: 'West Companion',
    role: 'secondary',
    headPosition: [-1.42, 0.92, -0.55],
    stemBase: [-0.95, -2.9, -0.85],
    stemMidOffset: [-1.48, -0.95, -0.52],
    headRotation: [0.58, 0.46, 0.16],
    scale: 0.82,
    targetBloom: 0.9,
    bloomDelay: 0.65,
    bloomDuration: 3.5,
    outerPetalCount: 6,
    innerPetalCount: 5,
    stamenCount: 26,
    leafCount: 2,
    hueShift: -0.015,
    seed: 23,
  },
  {
    id: 'lower-left-blossom',
    name: 'Lower Alcove',
    role: 'secondary',
    headPosition: [-1.05, -0.58, 0.32],
    stemBase: [-0.72, -2.9, -0.1],
    stemMidOffset: [-1.18, -1.75, 0.28],
    headRotation: [0.76, 0.34, 0.12],
    scale: 0.72,
    targetBloom: 0.72,
    bloomDelay: 1.0,
    bloomDuration: 3.4,
    outerPetalCount: 5,
    innerPetalCount: 5,
    stamenCount: 22,
    leafCount: 2,
    hueShift: 0.018,
    seed: 37,
  },
  {
    id: 'right-mid-blossom',
    name: 'East Crown',
    role: 'secondary',
    headPosition: [1.55, -0.22, -0.25],
    stemBase: [1.05, -2.9, -0.6],
    stemMidOffset: [1.52, -1.55, -0.35],
    headRotation: [0.64, -0.52, -0.18],
    scale: 0.76,
    targetBloom: 0.8,
    bloomDelay: 0.85,
    bloomDuration: 3.5,
    outerPetalCount: 5,
    innerPetalCount: 5,
    stamenCount: 24,
    leafCount: 2,
    hueShift: -0.01,
    seed: 53,
  },
  {
    id: 'emerging-bud',
    name: 'Emerging Bud',
    role: 'bud',
    headPosition: [0.95, 1.18, -0.95],
    stemBase: [0.55, -2.9, -1.05],
    stemMidOffset: [1.1, -0.85, -0.92],
    headRotation: [0.36, -0.35, -0.15],
    scale: 0.56,
    targetBloom: 0.16,
    bloomDelay: 1.3,
    bloomDuration: 3.0,
    outerPetalCount: 5,
    innerPetalCount: 4,
    stamenCount: 16,
    leafCount: 1,
    hueShift: 0.02,
    seed: 71,
  },
];
