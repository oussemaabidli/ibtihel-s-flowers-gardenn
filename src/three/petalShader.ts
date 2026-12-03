import * as THREE from 'three';

/**
 * Creates a physical velvet-petal material enhanced with custom GLSL via onBeforeCompile:
 * - Translucent subsurface edge luminescence (soft pink & pale white halo)
 * - View-dependent velvet Fresnel sheen
 * - Subtle per-flower hue variation & hover highlight uniform
 */
export function createPetalMaterial(options: {
  map: THREE.Texture;
  bumpMap: THREE.Texture;
  roughnessMap: THREE.Texture;
  hueShift?: number;
}): THREE.MeshPhysicalMaterial {
  const mat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#ffffff'),
    map: options.map,
    bumpMap: options.bumpMap,
    bumpScale: 0.018,
    roughnessMap: options.roughnessMap,
    roughness: 0.62,
    metalness: 0.02,
    sheen: 0.95,
    sheenRoughness: 0.48,
    sheenColor: new THREE.Color('#ffd9ee'),
    clearcoat: 0.06,
    clearcoatRoughness: 0.7,
    vertexColors: true,
    side: THREE.DoubleSide,
  });

  const uniforms = {
    uHoverGlow: { value: 0 },
    uHueShift: { value: options.hueShift ?? 0 },
    uTime: { value: 0 },
  };
  mat.userData.customUniforms = uniforms;

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uHoverGlow = uniforms.uHoverGlow;
    shader.uniforms.uHueShift = uniforms.uHueShift;
    shader.uniforms.uTime = uniforms.uTime;

    shader.vertexShader =
      `varying vec2 vPetalUv;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\nvPetalUv = uv;`,
      );

    shader.fragmentShader =
      `uniform float uHoverGlow;\nuniform float uHueShift;\nuniform float uTime;\nvarying vec2 vPetalUv;\n` +
      shader.fragmentShader.replace(
        '#include <dithering_fragment>',
        `
        // View-dependent Fresnel velvet edge + feathered translucent border
        vec3 viewDir = normalize(vViewPosition);
        float ndv = abs(dot(normalize(normal), viewDir));
        float fresnel = pow(1.0 - clamp(ndv, 0.0, 1.0), 2.4);

        // Edge feather distance toward lateral & tip margins
        float sideDist = abs(vPetalUv.x - 0.5) * 2.0;
        float tipDist = vPetalUv.y;
        float marginFactor = smoothstep(0.70, 1.0, max(sideDist, tipDist * 0.95));

        // Pale rose-white fuzzy edge luminescence + rich deep magenta translucency
        vec3 fuzzyRimColor = vec3(1.0, 0.88, 0.95);
        vec3 sssMagenta = vec3(0.85, 0.04, 0.42);

        gl_FragColor.rgb += sssMagenta * (0.08 + 0.10 * tipDist) * (0.3 + 0.7 * fresnel);
        gl_FragColor.rgb += fuzzyRimColor * marginFactor * (0.16 + 0.34 * fresnel);
        gl_FragColor.rgb += vec3(1.0, 0.58, 0.82) * uHoverGlow * (0.10 + 0.22 * fresnel);

        // Subtle warm/cool hue offset per flower
        gl_FragColor.r = clamp(gl_FragColor.r + uHueShift * 0.45, 0.0, 1.0);
        gl_FragColor.b = clamp(gl_FragColor.b - uHueShift * 0.3, 0.0, 1.0);

        #include <dithering_fragment>
        `,
      );
  };

  return mat;
}

/**
 * Custom ShaderMaterial for fine translucent fuzzy cilia hairs around petal margins.
 * Gives soft luminous pale-white-to-pink fibers that catch light against the dark backdrop.
 */
export function createCiliaMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uHoverGlow: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying float vDist;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        vDist = clamp(-mvPos.z / 12.0, 0.0, 1.0);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uHoverGlow;
      varying vec2 vUv;
      varying float vDist;
      void main() {
        vec3 rootPink = vec3(0.98, 0.58, 0.82);
        vec3 tipWhite = vec3(1.0, 0.97, 0.99);
        vec3 col = mix(rootPink, tipWhite, smoothstep(0.05, 0.75, vUv.y));
        col += vec3(0.22, 0.14, 0.2) * uHoverGlow;
        float alpha = (1.0 - smoothstep(0.55, 1.0, vUv.y)) * (0.86 - 0.16 * vDist);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

/**
 * Subtle dark radial backdrop glow shader so the #080609 background has rich depth behind the flowers.
 */
export function createBackdropMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vec2 centered = vUv - vec2(0.5, 0.48);
        float d = length(centered);
        float breath = 0.03 * sin(uTime * 0.45);
        float glow = exp(-d * d * (5.8 + breath));
        vec3 base = vec3(0.031, 0.023, 0.035); // #080609
        vec3 aura = vec3(0.11, 0.025, 0.075);
        vec3 col = mix(base, aura, glow * 0.52);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    depthWrite: false,
  });
}
