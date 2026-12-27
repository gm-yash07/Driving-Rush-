import * as THREE from 'three';

export interface PbrMaterialMaps {
  map: THREE.DataTexture;
  normalMap: THREE.DataTexture;
  roughnessMap: THREE.DataTexture;
  metalnessMap: THREE.DataTexture;
  aoMap: THREE.DataTexture;
}

export interface PbrTextureLibrary {
  asphaltWet: PbrMaterialMaps;
  concrete: PbrMaterialMaps;
  terrain: PbrMaterialMaps;
  gunmetal: PbrMaterialMaps;
  polymer: PbrMaterialMaps;
  walnutWood: PbrMaterialMaps;
  vehicleEmissive: THREE.CanvasTexture;
  muzzleFlash: THREE.CanvasTexture;
  dispose: () => void;
}

function hash2(x: number, y: number, seed: number): number {
  const h = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return h - Math.floor(h);
}

function valueNoisePeriodic(u: number, v: number, freq: number, seed: number): number {
  const x = u * freq;
  const y = v * freq;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const px0 = ((x0 % freq) + freq) % freq;
  const py0 = ((y0 % freq) + freq) % freq;
  const px1 = (px0 + 1) % freq;
  const py1 = (py0 + 1) % freq;
  const n00 = hash2(px0, py0, seed);
  const n10 = hash2(px1, py0, seed);
  const n01 = hash2(px0, py1, seed);
  const n11 = hash2(px1, py1, seed);
  return (n00 * (1 - sx) + n10 * sx) * (1 - sy) + (n01 * (1 - sx) + n11 * sx) * sy;
}

function fbmPeriodic(u: number, v: number, baseFreq: number, octaves: number, seed: number): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let freq = baseFreq;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoisePeriodic(u, v, freq, seed + i * 19.3);
    norm += amp;
    freq *= 2;
    amp *= 0.5;
  }
  return sum / norm;
}

/** Converts a scalar heightfield into a tangent-space Sobel normal map DataTexture. */
function buildNormalFromHeight(
  height: Float32Array,
  size: number,
  strength: number,
  aniso: number
): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  const sample = (x: number, y: number): number => {
    const px = ((x % size) + size) % size;
    const py = ((y % size) + size) % size;
    return height[py * size + px];
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);
      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const nx = -dx;
      const ny = -dy;
      const nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);
      const idx = (y * size + x) * 4;
      data[idx] = Math.round((nx * invLen * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * invLen * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = aniso;
  tex.needsUpdate = true;
  return tex;
}

function makeDataTex(
  data: Uint8Array,
  size: number,
  srgb: boolean,
  aniso: number
): THREE.DataTexture {
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = aniso;
  tex.needsUpdate = true;
  return tex;
}

function buildPbrSet(
  size: number,
  aniso: number,
  normalStrength: number,
  sampleFn: (u: number, v: number) => {
    r: number;
    g: number;
    b: number;
    h: number;
    rough: number;
    metal: number;
    ao: number;
  }
): PbrMaterialMaps {
  const albedo = new Uint8Array(size * size * 4);
  const rough = new Uint8Array(size * size * 4);
  const metal = new Uint8Array(size * size * 4);
  const ao = new Uint8Array(size * size * 4);
  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const p = sampleFn(u, v);
      const i = y * size + x;
      const o = i * 4;
      albedo[o] = Math.max(0, Math.min(255, Math.round(p.r * 255)));
      albedo[o + 1] = Math.max(0, Math.min(255, Math.round(p.g * 255)));
      albedo[o + 2] = Math.max(0, Math.min(255, Math.round(p.b * 255)));
      albedo[o + 3] = 255;

      const rg = Math.max(0, Math.min(255, Math.round(p.rough * 255)));
      rough[o] = rough[o + 1] = rough[o + 2] = rg;
      rough[o + 3] = 255;

      const mt = Math.max(0, Math.min(255, Math.round(p.metal * 255)));
      metal[o] = metal[o + 1] = metal[o + 2] = mt;
      metal[o + 3] = 255;

      const av = Math.max(0, Math.min(255, Math.round(p.ao * 255)));
      ao[o] = ao[o + 1] = ao[o + 2] = av;
      ao[o + 3] = 255;

      height[i] = p.h;
    }
  }

  return {
    map: makeDataTex(albedo, size, true, aniso),
    normalMap: buildNormalFromHeight(height, size, normalStrength, aniso),
    roughnessMap: makeDataTex(rough, size, false, aniso),
    metalnessMap: makeDataTex(metal, size, false, aniso),
    aoMap: makeDataTex(ao, size, false, aniso),
  };
}

function createVehicleEmissiveTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, c.width, c.height);

  // Left half: crisp crimson LED taillight signature + brake strip
  const tlGrad = ctx.createLinearGradient(0, 0, 256, 0);
  tlGrad.addColorStop(0.0, '#ff1024');
  tlGrad.addColorStop(0.25, '#ff2d3e');
  tlGrad.addColorStop(0.5, '#cc0018');
  tlGrad.addColorStop(0.75, '#ff2d3e');
  tlGrad.addColorStop(1.0, '#ff1024');
  ctx.fillStyle = tlGrad;
  ctx.fillRect(10, 24, 236, 80);

  // Bright LED inner blades
  ctx.fillStyle = '#ffb8c0';
  for (let i = 0; i < 6; i++) {
    ctx.fillRect(22 + i * 36, 40, 24, 18);
    ctx.fillRect(22 + i * 36, 70, 24, 18);
  }
  // Amber sequential blinker accents
  ctx.fillStyle = '#ff9800';
  ctx.fillRect(12, 92, 34, 10);
  ctx.fillRect(210, 92, 34, 10);

  // Right half: icy white LED projector headlights + DRL brow
  const hlGrad = ctx.createRadialGradient(384, 64, 10, 384, 64, 118);
  hlGrad.addColorStop(0.0, '#ffffff');
  hlGrad.addColorStop(0.55, '#fff4cf');
  hlGrad.addColorStop(1.0, '#9bd2ff');
  ctx.fillStyle = hlGrad;
  ctx.fillRect(266, 22, 236, 84);
  ctx.fillStyle = '#e8f5ff';
  ctx.fillRect(270, 26, 228, 12);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createMuzzleFlashTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  // Outer warm bloom halo
  const halo = ctx.createRadialGradient(128, 128, 4, 128, 128, 120);
  halo.addColorStop(0.0, 'rgba(255, 255, 235, 1.0)');
  halo.addColorStop(0.22, 'rgba(255, 200, 95, 0.92)');
  halo.addColorStop(0.5, 'rgba(255, 110, 25, 0.42)');
  halo.addColorStop(1.0, 'rgba(255, 60, 0, 0.0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, 256, 256);

  // Starburst spikes
  ctx.save();
  ctx.translate(128, 128);
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    const len = i % 2 === 0 ? 116 : 86;
    const g = ctx.createLinearGradient(0, 0, len, 0);
    g.addColorStop(0, 'rgba(255,252,225,1.0)');
    g.addColorStop(0.45, 'rgba(255,168,55,0.85)');
    g.addColorStop(1, 'rgba(255,95,20,0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(len, 0);
    ctx.lineTo(0, 10);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Generates full 5-channel procedural PBR material map sets (zero external URLs, zero 404s). */
export function createPbrTextureLibrary(maxAnisotropy: number): PbrTextureLibrary {
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));

  // 1. Asphalt with fine aggregate micro-relief & sleek wet-puddle roughness pockets
  const asphaltWet = buildPbrSet(256, aniso, 0.52, (u, v) => {
    const grain = fbmPeriodic(u, v, 32, 3, 1.1);
    const macro = fbmPeriodic(u, v, 4, 3, 4.7);
    const puddleMask = Math.max(0, Math.min(1, (macro - 0.54) * 3.8));
    const base = 0.16 + grain * 0.06 + (macro - 0.5) * 0.03;
    const dark = base * (1 - puddleMask * 0.3);
    return {
      r: dark * 0.98,
      g: dark,
      b: dark * 1.05,
      h: grain * 0.25 * (1 - puddleMask * 0.9),
      rough: (0.86 - grain * 0.08) * (1 - puddleMask * 0.82) + 0.08 * puddleMask,
      metal: 0.02 + puddleMask * 0.04,
      ao: 0.94 - grain * 0.08,
    };
  });

  // 2. Concrete stucco & sidewalk slab joints with micro-pitting
  const concrete = buildPbrSet(256, aniso, 1.8, (u, v) => {
    const n = fbmPeriodic(u, v, 16, 4, 13.2);
    const fine = fbmPeriodic(u, v, 48, 2, 22.8);
    const jointU = Math.min(Math.abs(u - 0.5), u, 1 - u);
    const jointV = Math.min(Math.abs(v - 0.5), v, 1 - v);
    const seam = jointU < 0.012 || jointV < 0.012 ? 1 : 0;
    const vCol = (0.72 + (n - 0.5) * 0.16 + (fine - 0.5) * 0.06) * (seam ? 0.65 : 1);
    return {
      r: vCol * 1.02,
      g: vCol * 0.99,
      b: vCol * 0.94,
      h: n * 0.4 + fine * 0.2 - seam * 0.45,
      rough: seam ? 0.95 : 0.78 + fine * 0.16,
      metal: 0.02,
      ao: seam ? 0.42 : 0.88 + n * 0.12,
    };
  });

  // 3. Coastal grass / soil / rock strata PBR
  const terrain = buildPbrSet(256, aniso, 2.0, (u, v) => {
    const m = fbmPeriodic(u, v, 8, 4, 31.4);
    const g = fbmPeriodic(u, v, 32, 3, 45.9);
    const rockMix = Math.max(0, Math.min(1, (m - 0.62) * 3.5));
    const r = (0.28 + g * 0.14) * (1 - rockMix) + (0.48 + g * 0.1) * rockMix;
    const gr = (0.44 + g * 0.18) * (1 - rockMix) + (0.46 + g * 0.09) * rockMix;
    const b = (0.22 + g * 0.08) * (1 - rockMix) + (0.41 + g * 0.08) * rockMix;
    return {
      r,
      g: gr,
      b,
      h: m * 0.6 + g * 0.4,
      rough: 0.92 - rockMix * 0.14,
      metal: 0.02,
      ao: 0.76 + m * 0.24,
    };
  });

  // 4. Brushed gunmetal PBR for weapon receivers, barrels & optics
  const gunmetal = buildPbrSet(256, aniso, 1.4, (u, v) => {
    const streak = fbmPeriodic(u * 0.25, v * 4.0, 24, 3, 52.1);
    const wear = fbmPeriodic(u, v, 10, 3, 61.5);
    const edgeWear = Math.max(0, (wear - 0.66) * 2.4);
    const base = 0.22 + streak * 0.08 + edgeWear * 0.25;
    return {
      r: base * 0.96,
      g: base * 0.99,
      b: base * 1.04,
      h: streak * 0.35 + edgeWear * 0.1,
      rough: Math.max(0.18, 0.44 - edgeWear * 0.22 + (streak - 0.5) * 0.12),
      metal: 0.92,
      ao: 0.86 + wear * 0.14,
    };
  });

  // 5. Knurled matte polymer grip / handguard PBR
  const polymer = buildPbrSet(256, aniso, 2.8, (u, v) => {
    const kx = Math.abs(((u * 28) % 1) - 0.5) * 2;
    const ky = Math.abs(((v * 28) % 1) - 0.5) * 2;
    const knurl = Math.min(kx, ky);
    const micro = fbmPeriodic(u, v, 32, 2, 77.2);
    const c = 0.11 + knurl * 0.05 + micro * 0.03;
    return {
      r: c,
      g: c * 1.02,
      b: c * 1.05,
      h: knurl * 0.7 + micro * 0.2,
      rough: 0.74 - knurl * 0.12,
      metal: 0.05,
      ao: 0.62 + knurl * 0.38,
    };
  });

  // 6. Carved walnut wood stock PBR
  const walnutWood = buildPbrSet(256, aniso, 1.5, (u, v) => {
    const warp = fbmPeriodic(u, v, 6, 3, 88.3) * 0.45;
    const rings = 0.5 + 0.5 * Math.sin((v * 14 + warp * 8) * Math.PI * 2);
    const fine = fbmPeriodic(u * 2, v * 0.5, 24, 2, 92.7);
    const t = rings * 0.65 + fine * 0.35;
    return {
      r: 0.22 + t * 0.24,
      g: 0.12 + t * 0.14,
      b: 0.06 + t * 0.08,
      h: t * 0.5,
      rough: 0.42 + (1 - t) * 0.26,
      metal: 0.02,
      ao: 0.78 + t * 0.22,
    };
  });

  const vehicleEmissive = createVehicleEmissiveTexture();
  const muzzleFlash = createMuzzleFlashTexture();

  const disposeSet = (s: PbrMaterialMaps) => {
    s.map.dispose();
    s.normalMap.dispose();
    s.roughnessMap.dispose();
    s.metalnessMap.dispose();
    s.aoMap.dispose();
  };

  return {
    asphaltWet,
    concrete,
    terrain,
    gunmetal,
    polymer,
    walnutWood,
    vehicleEmissive,
    muzzleFlash,
    dispose: () => {
      disposeSet(asphaltWet);
      disposeSet(concrete);
      disposeSet(terrain);
      disposeSet(gunmetal);
      disposeSet(polymer);
      disposeSet(walnutWood);
      vehicleEmissive.dispose();
      muzzleFlash.dispose();
    },
  };
}
