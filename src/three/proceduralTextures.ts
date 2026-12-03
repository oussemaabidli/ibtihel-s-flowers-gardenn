import * as THREE from 'three';

export interface ProceduralTextureSet {
  petalAlbedo: THREE.CanvasTexture;
  petalBump: THREE.CanvasTexture;
  petalRoughness: THREE.CanvasTexture;
  stemBump: THREE.CanvasTexture;
  leafAlbedo: THREE.CanvasTexture;
  pollenSprite: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy = 4): ProceduralTextureSet {
  // 1. Petal Albedo (saturated magenta-pink gradient with delicate radiating veins and pale rim)
  const petalCanvas = document.createElement('canvas');
  petalCanvas.width = 512;
  petalCanvas.height = 512;
  const pCtx = petalCanvas.getContext('2d')!;

  const grad = pCtx.createLinearGradient(0, 512, 0, 0);
  grad.addColorStop(0.0, '#3a011d'); // deep velvety crimson-magenta throat
  grad.addColorStop(0.24, '#a60554'); // rich saturated magenta base
  grad.addColorStop(0.62, '#e81078'); // intense hot pink body
  grad.addColorStop(0.90, '#ff3d9c'); // luminous rose pink
  grad.addColorStop(1.0, '#ffd4ea'); // soft pale-pink feathered tip
  pCtx.fillStyle = grad;
  pCtx.fillRect(0, 0, 512, 512);

  // Delicate radiating botanical veins
  pCtx.save();
  for (let i = -14; i <= 14; i++) {
    const startX = 256 + i * 5;
    const endX = 256 + i * 17.5;
    pCtx.beginPath();
    pCtx.moveTo(startX, 512);
    pCtx.bezierCurveTo(
      startX + i * 3,
      340,
      endX - i * 2,
      160,
      endX,
      12,
    );
    pCtx.strokeStyle = i % 2 === 0 ? 'rgba(255, 195, 226, 0.16)' : 'rgba(110, 4, 52, 0.18)';
    pCtx.lineWidth = i % 3 === 0 ? 2.2 : 1.1;
    pCtx.stroke();
  }
  pCtx.restore();

  // Subtle horizontal velvet micro-sheen & feathered outer margin
  const edgeMask = pCtx.createLinearGradient(0, 0, 512, 0);
  edgeMask.addColorStop(0.0, 'rgba(255, 232, 244, 0.36)');
  edgeMask.addColorStop(0.09, 'rgba(255, 232, 244, 0.0)');
  edgeMask.addColorStop(0.91, 'rgba(255, 232, 244, 0.0)');
  edgeMask.addColorStop(1.0, 'rgba(255, 232, 244, 0.36)');
  pCtx.fillStyle = edgeMask;
  pCtx.fillRect(0, 0, 512, 512);

  const petalAlbedo = new THREE.CanvasTexture(petalCanvas);
  petalAlbedo.colorSpace = THREE.SRGBColorSpace;
  petalAlbedo.anisotropy = maxAnisotropy;
  petalAlbedo.needsUpdate = true;

  // 2. Petal Bump (ribbed veins + velvet cell micro-grain)
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 512;
  bumpCanvas.height = 512;
  const bCtx = bumpCanvas.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 512, 512);

  for (let i = -16; i <= 16; i++) {
    const startX = 256 + i * 5;
    const endX = 256 + i * 16;
    bCtx.beginPath();
    bCtx.moveTo(startX, 512);
    bCtx.quadraticCurveTo(256 + i * 11, 250, endX, 0);
    bCtx.strokeStyle = 'rgba(220, 220, 220, 0.25)';
    bCtx.lineWidth = 2.4;
    bCtx.stroke();
  }

  // Fine velvety surface noise
  for (let i = 0; i < 2800; i++) {
    const x = ((Math.sin(i * 19.31) * 43758.5453) % 1 + 1) % 1 * 512;
    const y = ((Math.cos(i * 41.17) * 23421.631) % 1 + 1) % 1 * 512;
    bCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.09)' : 'rgba(40,40,40,0.09)';
    bCtx.fillRect(x, y, 2, 3);
  }

  const petalBump = new THREE.CanvasTexture(bumpCanvas);
  petalBump.colorSpace = THREE.NoColorSpace;
  petalBump.anisotropy = maxAnisotropy;
  petalBump.needsUpdate = true;

  // 3. Petal Roughness (velvety matte body, slightly softer sheen toward tips)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 256;
  roughCanvas.height = 256;
  const rCtx = roughCanvas.getContext('2d')!;
  const rGrad = rCtx.createLinearGradient(0, 256, 0, 0);
  rGrad.addColorStop(0, '#a8a8a8'); // ~0.66 roughness at base
  rGrad.addColorStop(0.7, '#949494'); // ~0.58 body
  rGrad.addColorStop(1, '#c4c4c4'); // velvety tip
  rCtx.fillStyle = rGrad;
  rCtx.fillRect(0, 0, 256, 256);

  const petalRoughness = new THREE.CanvasTexture(roughCanvas);
  petalRoughness.colorSpace = THREE.NoColorSpace;
  petalRoughness.needsUpdate = true;

  // 4. Stem Bump (subtle vertical botanical fibers)
  const stemCanvas = document.createElement('canvas');
  stemCanvas.width = 256;
  stemCanvas.height = 256;
  const sCtx = stemCanvas.getContext('2d')!;
  sCtx.fillStyle = '#808080';
  sCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 4) {
    sCtx.fillStyle = x % 8 === 0 ? 'rgba(210,210,210,0.22)' : 'rgba(60,60,60,0.22)';
    sCtx.fillRect(x, 0, 2, 256);
  }
  const stemBump = new THREE.CanvasTexture(stemCanvas);
  stemBump.wrapS = THREE.RepeatWrapping;
  stemBump.wrapT = THREE.RepeatWrapping;
  stemBump.repeat.set(2, 6);
  stemBump.colorSpace = THREE.NoColorSpace;
  stemBump.needsUpdate = true;

  // 5. Leaf Albedo (deep organic green with midrib & lateral veins)
  const leafCanvas = document.createElement('canvas');
  leafCanvas.width = 256;
  leafCanvas.height = 512;
  const lCtx = leafCanvas.getContext('2d')!;
  const lGrad = lCtx.createLinearGradient(0, 512, 0, 0);
  lGrad.addColorStop(0, '#163419');
  lGrad.addColorStop(0.5, '#255228');
  lGrad.addColorStop(1, '#376c34');
  lCtx.fillStyle = lGrad;
  lCtx.fillRect(0, 0, 256, 512);

  // Midrib
  lCtx.beginPath();
  lCtx.moveTo(128, 512);
  lCtx.lineTo(128, 12);
  lCtx.strokeStyle = 'rgba(128, 178, 102, 0.45)';
  lCtx.lineWidth = 4;
  lCtx.stroke();

  // Lateral veins
  for (let y = 60; y < 470; y += 36) {
    lCtx.beginPath();
    lCtx.moveTo(128, y + 18);
    lCtx.quadraticCurveTo(72, y + 6, 18, y - 16);
    lCtx.moveTo(128, y + 18);
    lCtx.quadraticCurveTo(184, y + 6, 238, y - 16);
    lCtx.strokeStyle = 'rgba(116, 165, 92, 0.25)';
    lCtx.lineWidth = 1.8;
    lCtx.stroke();
  }

  const leafAlbedo = new THREE.CanvasTexture(leafCanvas);
  leafAlbedo.colorSpace = THREE.SRGBColorSpace;
  leafAlbedo.anisotropy = maxAnisotropy;
  leafAlbedo.needsUpdate = true;

  // 6. Soft radial pollen / light dust particle sprite
  const spriteCanvas = document.createElement('canvas');
  spriteCanvas.width = 64;
  spriteCanvas.height = 64;
  const spCtx = spriteCanvas.getContext('2d')!;
  const spGrad = spCtx.createRadialGradient(32, 32, 1, 32, 32, 30);
  spGrad.addColorStop(0, 'rgba(255, 250, 230, 1)');
  spGrad.addColorStop(0.28, 'rgba(255, 210, 150, 0.75)');
  spGrad.addColorStop(0.65, 'rgba(255, 130, 195, 0.22)');
  spGrad.addColorStop(1, 'rgba(255, 100, 180, 0)');
  spCtx.fillStyle = spGrad;
  spCtx.fillRect(0, 0, 64, 64);

  const pollenSprite = new THREE.CanvasTexture(spriteCanvas);
  pollenSprite.colorSpace = THREE.SRGBColorSpace;
  pollenSprite.needsUpdate = true;

  return {
    petalAlbedo,
    petalBump,
    petalRoughness,
    stemBump,
    leafAlbedo,
    pollenSprite,
    dispose: () => {
      petalAlbedo.dispose();
      petalBump.dispose();
      petalRoughness.dispose();
      stemBump.dispose();
      leafAlbedo.dispose();
      pollenSprite.dispose();
    },
  };
}
