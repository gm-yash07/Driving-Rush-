import * as THREE from 'three';

export interface TextureBundle {
  asphalt: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  highwayAsphalt: THREE.CanvasTexture;
  sidewalk: THREE.CanvasTexture;
  sand: THREE.CanvasTexture;
  desertSand: THREE.CanvasTexture;
  rockStrata: THREE.CanvasTexture;
  swampGround: THREE.CanvasTexture;
  concreteBridge: THREE.CanvasTexture;
  woodDeck: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  facadeArtDeco: THREE.CanvasTexture;
  facadeTower: THREE.CanvasTexture;
  windowEmissive: THREE.CanvasTexture;
  licensePlate: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function seedRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function configureRepeat(
  tex: THREE.CanvasTexture,
  repeatX: number,
  repeatY: number,
  anisotropy: number,
  isColor: boolean
): THREE.CanvasTexture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Generate crisp glowing Art Deco hotel vertical blade sign texture. */
export function createNeonSignTexture(
  label: string,
  accentHex: string,
  bgHex = '#121826'
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 384);
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 128, 384);

  // Subtle metallic frame & inner neon tube border
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 108, 364);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 2;
  ctx.strokeRect(16, 16, 96, 352);

  // Stacked vertical lettering
  const chars = label.toUpperCase().split('');
  const step = Math.min(54, 300 / Math.max(1, chars.length));
  const startY = 192 - ((chars.length - 1) * step) / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 44px "Barlow Condensed", "Arial Narrow", sans-serif';
  ctx.shadowColor = accentHex;
  ctx.shadowBlur = 16;
  ctx.fillStyle = '#fff8f0';
  chars.forEach((ch, idx) => {
    ctx.fillText(ch, 64, startY + idx * step);
  });
  ctx.shadowBlur = 0;

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Generate realistic green interstate highway overhead gantry sign texture. */
export function createHighwaySignTexture(line1: string, line2: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 160);
  ctx.fillStyle = '#0f5c3a';
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 7;
  ctx.strokeRect(10, 10, 492, 140);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 50px "Barlow Condensed", "Arial Narrow", sans-serif';
  ctx.fillText(line1.toUpperCase(), 256, 58);

  ctx.fillStyle = '#fef08a';
  ctx.font = '700 32px "DM Sans", Arial, sans-serif';
  ctx.fillText(line2.toUpperCase(), 256, 112);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Generate stylized patterned fabric texture for shirts/jackets (hawaiianLoud, brocadeBomber, roseFloral, cropOpen, furJacket, denimCrop, tank, etc.). */
export function createOutfitTexture(
  outfit: string,
  topHex: string,
  innerHex: string,
  trimHex = '#facc15'
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = topHex;
  ctx.fillRect(0, 0, 256, 256);
  const rand = seedRand(topHex.length * 1337 + outfit.length * 91);

  // Subtle fabric weave grain
  for (let i = 0; i < 3600; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.055)';
    ctx.fillRect(rand() * 256, rand() * 256, 3, 2);
  }

  if (outfit === 'hawaiianLoud') {
    // Loud multicolored tropical Hawaiian floral pattern (orange/yellow/teal/pink on deep navy)
    const palette = ['#f97316', '#facc15', '#ec4899', '#14b8a6', '#f8fafc', '#ef4444'];
    for (let i = 0; i < 42; i++) {
      const px = rand() * 256;
      const py = rand() * 256;
      ctx.fillStyle = palette[i % palette.length];
      ctx.beginPath();
      ctx.ellipse(px, py, 10 + rand() * 14, 5 + rand() * 7, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
      if (i % 3 === 0) {
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(px, py, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (outfit === 'brocadeBomber') {
    // Bold red & gold ornamental satin bomber pattern
    ctx.strokeStyle = trimHex;
    ctx.fillStyle = 'rgba(245, 184, 46, 0.72)';
    for (let y = 16; y < 256; y += 44) {
      for (let x = 16; x < 256; x += 48) {
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.bezierCurveTo(x + 18, y - 16, x + 28, y + 18, x + 42, y + 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x + 22, y + 10, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (outfit === 'roseFloral') {
    // Dusty-rose tropical button-down with subtle gold hibiscus prints
    ctx.fillStyle = 'rgba(230, 184, 106, 0.52)';
    for (let i = 0; i < 30; i++) {
      const px = rand() * 256;
      const py = rand() * 256;
      ctx.beginPath();
      ctx.ellipse(px, py, 14 + rand() * 10, 5 + rand() * 4, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(70, 22, 28, 0.25)';
    ctx.fillRect(126, 0, 4, 256);
  } else if (outfit === 'cropOpen') {
    // Bright golden-yellow tropical shirt with teal/orange palm leaves
    const leaves = ['#14b8a6', '#ea580c', '#0f766e', '#fef08a'];
    for (let i = 0; i < 28; i++) {
      const px = rand() * 256;
      const py = rand() * 256;
      ctx.fillStyle = leaves[i % leaves.length];
      ctx.beginPath();
      ctx.ellipse(px, py, 16 + rand() * 10, 5 + rand() * 4, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (outfit === 'furJacket') {
    // Fluffy lime-green faux-fur brush texture
    for (let i = 0; i < 900; i++) {
      const px = rand() * 256;
      const py = rand() * 256;
      ctx.strokeStyle = i % 3 === 0 ? '#a3e635' : i % 2 === 0 ? '#4d7c0f' : '#84cc16';
      ctx.lineWidth = 3 + rand() * 2;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + (rand() - 0.5) * 14, py + 10 + rand() * 12);
      ctx.stroke();
    }
  } else if (outfit === 'tank') {
    // Athletic vertical ribbed cotton texture
    for (let x = 0; x < 256; x += 8) {
      ctx.fillStyle = x % 16 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.12)';
      ctx.fillRect(x, 0, 3, 256);
    }
  } else if (outfit === 'denimCrop') {
    // Distressed light-blue denim wash with subtle seams
    for (let i = 0; i < 2200; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(220,235,255,0.08)' : 'rgba(18,32,54,0.12)';
      ctx.fillRect(rand() * 256, rand() * 256, 8, 2);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 180);
    ctx.lineTo(256, 180);
    ctx.stroke();
  } else if (outfit === 'hawaiian') {
    for (let i = 0; i < 24; i++) {
      const px = rand() * 256;
      const py = rand() * 256;
      ctx.fillStyle = i % 3 === 0 ? innerHex : 'rgba(15, 76, 58, 0.5)';
      ctx.beginPath();
      ctx.ellipse(px, py, 14 + rand() * 10, 6 + rand() * 4, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (outfit === 'biker') {
    const lg = ctx.createLinearGradient(0, 0, 256, 256);
    lg.addColorStop(0, 'rgba(255,255,255,0.12)');
    lg.addColorStop(0.5, 'rgba(0,0,0,0.0)');
    lg.addColorStop(1, 'rgba(0,0,0,0.22)');
    ctx.fillStyle = lg;
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(0,0,0,0.24)';
    ctx.lineWidth = 2;
    for (let y = -256; y < 512; y += 28) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y + 128);
      ctx.stroke();
    }
  } else if (outfit === 'varsity') {
    ctx.fillStyle = innerHex;
    ctx.fillRect(0, 170, 256, 26);
    ctx.fillRect(0, 208, 256, 10);
  } else if (outfit === 'suitGloves' || outfit === 'overshirt' || outfit === 'blazer') {
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 3;
    ctx.strokeRect(46, 128, 44, 34);
    ctx.strokeRect(166, 128, 44, 34);
    ctx.fillStyle = 'rgba(0,0,0,0.1)';
    ctx.fillRect(126, 0, 4, 256);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): TextureBundle {
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));
  const rand = seedRand(42069);

  // 1. Rich Realistic Dark Asphalt Albedo + Bump (with tire tracks & micro-cracks)
  const [ac, actx] = makeCanvas(512, 512);
  actx.fillStyle = '#23272f';
  actx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 24000; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const v = 26 + Math.floor(rand() * 32);
    actx.fillStyle = `rgb(${v},${v + 2},${v + 4})`;
    actx.fillRect(x, y, rand() > 0.72 ? 2 : 1, rand() > 0.8 ? 2 : 1);
  }
  const tireGrad = actx.createLinearGradient(0, 0, 512, 0);
  tireGrad.addColorStop(0.0, 'rgba(0,0,0,0.0)');
  tireGrad.addColorStop(0.2, 'rgba(8,10,14,0.34)');
  tireGrad.addColorStop(0.32, 'rgba(0,0,0,0.0)');
  tireGrad.addColorStop(0.68, 'rgba(0,0,0,0.0)');
  tireGrad.addColorStop(0.8, 'rgba(8,10,14,0.34)');
  tireGrad.addColorStop(1.0, 'rgba(0,0,0,0.0)');
  actx.fillStyle = tireGrad;
  actx.fillRect(0, 0, 512, 512);

  // Subtle asphalt tar crack lines
  actx.strokeStyle = 'rgba(10,12,16,0.52)';
  actx.lineWidth = 1.5;
  for (let k = 0; k < 5; k++) {
    let cx = rand() * 512;
    let cy = rand() * 512;
    actx.beginPath();
    actx.moveTo(cx, cy);
    for (let s = 0; s < 6; s++) {
      cx += (rand() - 0.5) * 44;
      cy += rand() * 38;
      actx.lineTo(cx, cy);
    }
    actx.stroke();
  }
  const asphalt = configureRepeat(new THREE.CanvasTexture(ac), 1, 1, aniso, true);

  const [abc, abctx] = makeCanvas(256, 256);
  abctx.fillStyle = '#808080';
  abctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 12000; i++) {
    const v = 70 + Math.floor(rand() * 116);
    abctx.fillStyle = `rgb(${v},${v},${v})`;
    abctx.fillRect(rand() * 256, rand() * 256, 2, 2);
  }
  const asphaltBump = configureRepeat(new THREE.CanvasTexture(abc), 1, 1, aniso, false);

  // 2. Outer Express Highway Asphalt (baked crisp white shoulders + dashed yellow center + rumble edges!)
  const [hc, hctx] = makeCanvas(512, 512);
  hctx.drawImage(ac, 0, 0);
  // Subtle sandy/dusty shoulders on outer edges
  const shL = hctx.createLinearGradient(0, 0, 42, 0);
  shL.addColorStop(0, 'rgba(120, 102, 78, 0.55)');
  shL.addColorStop(1, 'rgba(120, 102, 78, 0.0)');
  hctx.fillStyle = shL;
  hctx.fillRect(0, 0, 42, 512);
  const shR = hctx.createLinearGradient(470, 0, 512, 0);
  shR.addColorStop(0, 'rgba(120, 102, 78, 0.0)');
  shR.addColorStop(1, 'rgba(120, 102, 78, 0.55)');
  hctx.fillStyle = shR;
  hctx.fillRect(470, 0, 42, 512);
  // White shoulder stripes
  hctx.fillStyle = 'rgba(241, 245, 249, 0.88)';
  hctx.fillRect(28, 0, 9, 512);
  hctx.fillRect(475, 0, 9, 512);
  // Subtle double yellow centerline (left solid, right dashed)
  hctx.fillStyle = 'rgba(245, 196, 48, 0.94)';
  hctx.fillRect(247, 0, 6, 512);
  for (let y = 16; y < 512; y += 128) {
    hctx.fillRect(259, y, 6, 72);
  }
  const highwayAsphalt = configureRepeat(new THREE.CanvasTexture(hc), 1, 2, aniso, true);

  // 3. Tropical Sidewalk / Boardwalk Pavers
  const [sc, sctx] = makeCanvas(256, 256);
  sctx.fillStyle = '#9b9183';
  sctx.fillRect(0, 0, 256, 256);
  sctx.strokeStyle = '#686055';
  sctx.lineWidth = 3;
  for (let y = 0; y < 256; y += 64) {
    for (let x = 0; x < 256; x += 64) {
      const shade = 148 + Math.floor(rand() * 24);
      sctx.fillStyle = `rgb(${shade},${shade - 7},${shade - 15})`;
      sctx.fillRect(x + 2, y + 2, 60, 60);
      sctx.strokeRect(x, y, 64, 64);
    }
  }
  const sidewalk = configureRepeat(new THREE.CanvasTexture(sc), 14, 14, aniso, true);

  // 4. Warm Golden Beach Sand Ripples
  const [bc, bctx] = makeCanvas(256, 256);
  bctx.fillStyle = '#d6b683';
  bctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 4) {
    const wave = Math.sin(y * 0.25) * 12;
    bctx.fillStyle = `rgb(${Math.round(214 + wave)},${Math.round(182 + wave * 0.9)},${Math.round(131 + wave * 0.7)})`;
    bctx.fillRect(0, y, 256, 4);
  }
  for (let i = 0; i < 9000; i++) {
    const v = rand() > 0.5 ? 236 : 168;
    bctx.fillStyle = `rgba(${v},${v - 26},${v - 62},0.35)`;
    bctx.fillRect(rand() * 256, rand() * 256, 2, 2);
  }
  const sand = configureRepeat(new THREE.CanvasTexture(bc), 14, 24, aniso, true);

  // 5. Rich Sunburst Desert Terrain (warm terracotta ochre dunes + gravel)
  const [dc, dctx] = makeCanvas(512, 512);
  dctx.fillStyle = '#b97b4c';
  dctx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 4) {
    const wv = Math.sin(y * 0.08) * 14 + Math.cos(y * 0.025) * 10;
    dctx.fillStyle = `rgb(${Math.min(255, Math.round(185 + wv))},${Math.round(123 + wv * 0.75)},${Math.round(76 + wv * 0.55)})`;
    dctx.fillRect(0, y, 512, 4);
  }
  for (let i = 0; i < 16000; i++) {
    const dark = rand() > 0.45;
    dctx.fillStyle = dark ? 'rgba(92,50,28,0.28)' : 'rgba(228,176,122,0.26)';
    dctx.fillRect(rand() * 512, rand() * 512, rand() > 0.8 ? 4 : 2, 2);
  }
  const desertSand = configureRepeat(new THREE.CanvasTexture(dc), 3, 3, aniso, true);

  // 6. Sedimentary Redrock Canyon Strata Texture (makes desert mesas look cinematic & natural!)
  const [rc, rctx] = makeCanvas(256, 256);
  const strataPalette = ['#9e472b', '#b8623d', '#c97e52', '#873d27', '#a65436', '#d6976c', '#7c3623'];
  let sy = 0;
  while (sy < 256) {
    const bandH = 6 + Math.floor(rand() * 20);
    rctx.fillStyle = strataPalette[Math.floor(rand() * strataPalette.length)];
    rctx.fillRect(0, sy, 256, bandH);
    rctx.fillStyle = 'rgba(0,0,0,0.16)';
    rctx.fillRect(0, sy + bandH - 2, 256, 2);
    sy += bandH;
  }
  for (let i = 0; i < 5000; i++) {
    rctx.fillStyle = rand() > 0.5 ? 'rgba(255,220,180,0.12)' : 'rgba(40,16,8,0.16)';
    rctx.fillRect(rand() * 256, rand() * 256, 3, 2);
  }
  const rockStrata = configureRepeat(new THREE.CanvasTexture(rc), 2, 1, aniso, true);

  // 7. Mossy Everglades Wetland Ground
  const [swc, swctx] = makeCanvas(256, 256);
  swctx.fillStyle = '#364d36';
  swctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 8500; i++) {
    const m = rand();
    swctx.fillStyle =
      m < 0.2 ? 'rgba(22,42,48,0.48)' : m < 0.6 ? 'rgba(72,102,58,0.34)' : 'rgba(98,84,54,0.28)';
    swctx.fillRect(rand() * 256, rand() * 256, 3 + rand() * 4, 2 + rand() * 3);
  }
  const swampGround = configureRepeat(new THREE.CanvasTexture(swc), 3, 3, aniso, true);

  // 8. Weathered Concrete Bridge Panels
  const [cbc, cbctx] = makeCanvas(256, 256);
  cbctx.fillStyle = '#9aa3ac';
  cbctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 64) {
    cbctx.fillStyle = 'rgba(20,26,34,0.25)';
    cbctx.fillRect(0, y, 256, 3);
  }
  for (let i = 0; i < 4500; i++) {
    const v = 135 + Math.floor(rand() * 40);
    cbctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    cbctx.fillRect(rand() * 256, rand() * 256, 2, 2);
  }
  const concreteBridge = configureRepeat(new THREE.CanvasTexture(cbc), 1, 4, aniso, true);

  // 9. Sun-Bleached Pier Wood Planks
  const [wc, wctx] = makeCanvas(256, 256);
  wctx.fillStyle = '#806045';
  wctx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 24) {
    const tone = Math.floor(rand() * 28 - 14);
    wctx.fillStyle = `rgb(${138 + tone},${105 + tone},${76 + tone})`;
    wctx.fillRect(x + 1, 0, 22, 256);
    wctx.fillStyle = 'rgba(34,22,12,0.62)';
    wctx.fillRect(x, 0, 2, 256);
    for (let g = 0; g < 18; g++) {
      wctx.fillStyle = `rgba(50,32,18,${rand() * 0.16})`;
      wctx.fillRect(x + 3 + rand() * 17, 0, 1, 256);
    }
  }
  const woodDeck = configureRepeat(new THREE.CanvasTexture(wc), 6, 2, aniso, true);

  // 10. Soft Radial Contact Shadow Disc
  const [shc, shctx] = makeCanvas(128, 128);
  const rg = shctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  rg.addColorStop(0.0, 'rgba(6,10,16,0.78)');
  rg.addColorStop(0.55, 'rgba(6,10,16,0.42)');
  rg.addColorStop(1.0, 'rgba(6,10,16,0.0)');
  shctx.fillStyle = rg;
  shctx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shc);
  contactShadow.colorSpace = THREE.SRGBColorSpace;

  // 11. Art Deco Hotel Facade (richer warm stucco + reflective deep coastal glass)
  const [fdc, fdctx] = makeCanvas(256, 256);
  fdctx.fillStyle = '#f4eee6';
  fdctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5500; i++) {
    const v = 220 + Math.floor(rand() * 24);
    fdctx.fillStyle = `rgb(${v},${v - 4},${v - 8})`;
    fdctx.fillRect(rand() * 256, rand() * 256, 2, 2);
  }
  for (let r = 0; r < 4; r++) {
    const y = r * 64 + 12;
    fdctx.fillStyle = 'rgba(0,0,0,0.14)';
    fdctx.fillRect(0, r * 64 + 54, 256, 4);
    fdctx.fillStyle = 'rgba(255,255,255,0.62)';
    fdctx.fillRect(0, r * 64 + 51, 256, 3);
    for (let c = 0; c < 4; c++) {
      const x = c * 64 + 11;
      fdctx.fillStyle = 'rgba(26,34,44,0.92)';
      fdctx.fillRect(x - 2, y - 2, 46, 35);
      const wg = fdctx.createLinearGradient(x, y, x + 16, y + 31);
      wg.addColorStop(0, '#5a8eb3');
      wg.addColorStop(0.45, '#25425b');
      wg.addColorStop(1, '#12212f');
      fdctx.fillStyle = wg;
      fdctx.fillRect(x, y, 42, 31);
      // Warm interior drape glow hint
      if (rand() > 0.45) {
        fdctx.fillStyle = 'rgba(255, 204, 130, 0.22)';
        fdctx.fillRect(x + 2, y + 12, 18, 17);
      }
      fdctx.fillStyle = 'rgba(245,240,234,0.85)';
      fdctx.fillRect(x + 20, y, 2, 31);
      fdctx.fillRect(x, y + 15, 42, 2);
    }
  }
  const facadeArtDeco = configureRepeat(new THREE.CanvasTexture(fdc), 1, 1, aniso, true);

  // 12. Modern Downtown Glass Curtain Wall
  const [twc, twctx] = makeCanvas(256, 256);
  twctx.fillStyle = '#22364a';
  twctx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 8; r++) {
    const y = r * 32;
    for (let c = 0; c < 6; c++) {
      const x = c * (256 / 6);
      const brightness = 0.65 + rand() * 0.5;
      twctx.fillStyle = `rgb(${Math.round(62 * brightness)},${Math.round(108 * brightness)},${Math.round(148 * brightness)})`;
      twctx.fillRect(x + 2, y + 3, 256 / 6 - 4, 24);
      twctx.fillStyle = `rgba(255,190,145,${rand() * 0.22})`;
      twctx.fillRect(x + 4, y + 5, 256 / 6 - 14, 9);
    }
    twctx.fillStyle = '#14202c';
    twctx.fillRect(0, y, 256, 3);
  }
  const facadeTower = configureRepeat(new THREE.CanvasTexture(twc), 1, 2, aniso, true);

  // 13. Window Emissive Mask
  const [wec, wectx] = makeCanvas(256, 256);
  wectx.fillStyle = '#000000';
  wectx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 8; r++) {
    const y = r * 32;
    for (let c = 0; c < 6; c++) {
      if (rand() > 0.34) {
        const x = c * (256 / 6);
        const warm = rand() > 0.24;
        wectx.fillStyle = warm
          ? `rgb(${240 + Math.floor(rand() * 15)},${190 + Math.floor(rand() * 35)},${120 + Math.floor(rand() * 30)})`
          : '#7ee6ff';
        wectx.fillRect(x + 4, y + 5, 256 / 6 - 8, 20);
      }
    }
  }
  const windowEmissive = configureRepeat(new THREE.CanvasTexture(wec), 1, 2, aniso, true);

  // 14. Vice/Solis License Plate Texture
  const [lpc, lpctx] = makeCanvas(128, 64);
  lpctx.fillStyle = '#f8fafc';
  lpctx.fillRect(0, 0, 128, 64);
  lpctx.fillStyle = '#f97352';
  lpctx.fillRect(0, 0, 128, 12);
  lpctx.fillStyle = '#14b8a6';
  lpctx.fillRect(0, 54, 128, 10);
  lpctx.textAlign = 'center';
  lpctx.textBaseline = 'middle';
  lpctx.fillStyle = '#0f172a';
  lpctx.font = '800 28px "Barlow Condensed", sans-serif';
  lpctx.fillText('SOLIS 06', 64, 34);
  const licensePlate = new THREE.CanvasTexture(lpc);
  licensePlate.colorSpace = THREE.SRGBColorSpace;

  return {
    asphalt,
    asphaltBump,
    highwayAsphalt,
    sidewalk,
    sand,
    desertSand,
    rockStrata,
    swampGround,
    concreteBridge,
    woodDeck,
    contactShadow,
    facadeArtDeco,
    facadeTower,
    windowEmissive,
    licensePlate,
    dispose: () => {
      asphalt.dispose();
      asphaltBump.dispose();
      highwayAsphalt.dispose();
      sidewalk.dispose();
      sand.dispose();
      desertSand.dispose();
      rockStrata.dispose();
      swampGround.dispose();
      concreteBridge.dispose();
      woodDeck.dispose();
      contactShadow.dispose();
      facadeArtDeco.dispose();
      facadeTower.dispose();
      windowEmissive.dispose();
      licensePlate.dispose();
    },
  };
}
