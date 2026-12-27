/**
 * Seamless procedural infinite-world streaming math for Solis Coast.
 * Real WebGL coordinates remain near origin while displayed world GPS coordinates
 * span a 10,000,000 km (-5,000,000 km to +5,000,000 km) planetary expanse without
 * floating-point vertex jitter!
 */

export const MAP_SPAN_KM = 10_000_000;
export const MAP_HALF_KM = MAP_SPAN_KM / 2; // 5,000,000 km radius from origin
export const CHUNK_SIZE = 120; // meters per streamed procedural sector

export type BiomeKind =
  | 'solis-core'
  | 'palm-suburbs'
  | 'keys-causeway'
  | 'everglades'
  | 'sunburst-desert'
  | 'metro-edge';

export interface WarpZone {
  id: string;
  name: string;
  biome: BiomeKind;
  desc: string;
  originKmX: number;
  originKmZ: number;
  localX: number;
  localZ: number;
  yaw: number;
}

export const WORLD_WARP_ZONES: WarpZone[] = [
  {
    id: 'ocean-drive',
    name: 'Ocean Drive',
    biome: 'solis-core',
    desc: 'Iconic Art Deco beachfront strip & downtown',
    originKmX: 0,
    originKmZ: 0,
    localX: -0.6,
    localZ: 7.4,
    yaw: 0,
  },
  {
    id: 'solis-pier',
    name: 'Solis Pier',
    biome: 'solis-core',
    desc: 'Wooden boardwalk stretching into the Atlantic',
    originKmX: 0,
    originKmZ: 0,
    localX: 44,
    localZ: 42,
    yaw: -Math.PI * 0.5,
  },
  {
    id: 'palm-suburbs',
    name: 'Palm Suburbs',
    biome: 'palm-suburbs',
    desc: 'Coastal villas & palm-lined avenue',
    originKmX: -48,
    originKmZ: 120,
    localX: 0,
    localZ: 0,
    yaw: 0,
  },
  {
    id: 'keys-causeway',
    name: 'Keys Causeway',
    biome: 'keys-causeway',
    desc: 'Ocean bridge highways & coral islets',
    originKmX: 3600,
    originKmZ: -820,
    localX: 0,
    localZ: 0,
    yaw: 0,
  },
  {
    id: 'everglades',
    name: 'Everglade Flats',
    biome: 'everglades',
    desc: 'Sun-hazed wetlands & pine levees',
    originKmX: -24500,
    originKmZ: 19200,
    localX: 0,
    localZ: 0,
    yaw: 0,
  },
  {
    id: 'sunburst-desert',
    name: 'Sunburst Desert',
    biome: 'sunburst-desert',
    desc: 'Endless golden highway & redrock mesas',
    originKmX: -420000,
    originKmZ: 185000,
    localX: 0,
    localZ: 0,
    yaw: 0,
  },
  {
    id: 'far-frontier',
    name: 'Outer Frontier',
    biome: 'metro-edge',
    desc: 'Satellite glass skyline near the edge',
    originKmX: -4850000,
    originKmZ: 3120000,
    localX: 0,
    localZ: 0,
    yaw: 0,
  },
];

export const BIOME_LABELS: Record<BiomeKind, string> = {
  'solis-core': 'Solis Coast',
  'palm-suburbs': 'Palm Suburbs',
  'keys-causeway': 'Keys Causeway',
  everglades: 'Everglade Flats',
  'sunburst-desert': 'Sunburst Desert',
  'metro-edge': 'Outer Metropolis',
};

/** Deterministic fast integer hash returning 0..1. */
export function hash2D(ix: number, iz: number, salt = 0): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(salt, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

/** Clamp planetary GPS kilometer coordinate inside the 10,000,000 km world span. */
export function clampWorldKm(km: number): number {
  if (km < -MAP_HALF_KM) return -MAP_HALF_KM;
  if (km > MAP_HALF_KM) return MAP_HALF_KM;
  return km;
}

/** Determine natural biome from global kilometer coordinates. */
export function getBiomeAtKm(kmX: number, kmZ: number): BiomeKind {
  const dist = Math.hypot(kmX, kmZ);
  if (dist < 0.28) return 'solis-core';
  if (kmX > 1.5 && dist < 8000) return 'keys-causeway';
  if (dist < 300) return 'palm-suburbs';
  if (kmZ > 5000 && kmX > -100000 && kmX < 5000) return 'everglades';
  if (dist > 1500000) return 'metro-edge';
  const r = Math.sin(kmX * 0.00017) + Math.cos(kmZ * 0.00019);
  if (r > 0.35) return 'metro-edge';
  if (r < -0.25) return 'sunburst-desert';
  return 'palm-suburbs';
}

export interface ChunkPropSpec {
  kind: 'villa' | 'tower' | 'mesa' | 'palm' | 'cactus' | 'pine' | 'lamp' | 'islet';
  lx: number;
  lz: number;
  w: number;
  h: number;
  d: number;
  color: string;
  accent: string;
}

/** Generate deterministic procedural roadside landmarks & flora for a 120m×120m outer chunk. */
export function generateChunkProps(
  cx: number,
  cz: number,
  biome: BiomeKind,
  originKmX: number,
  originKmZ: number
): ChunkPropSpec[] {
  const out: ChunkPropSpec[] = [];
  const seedX = cx + Math.round(originKmX * 0.1);
  const seedZ = cz + Math.round(originKmZ * 0.1);
  const isHighwayX = cx === 0;

  if (biome === 'keys-causeway') {
    // Ocean islets & palms flanking the causeway highway
    for (let i = 0; i < 4; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const lx = side * (22 + hash2D(seedX, seedZ, i + 1) * 30);
      const lz = (hash2D(seedX, seedZ, i + 10) - 0.5) * 90;
      out.push({ kind: 'islet', lx, lz, w: 12 + hash2D(seedX, seedZ, i + 20) * 14, h: 1.8, d: 12, color: '#e5cfa6', accent: '#0e93b3' });
      out.push({ kind: 'palm', lx, lz, w: 1, h: 9, d: 1, color: '#2e7d3a', accent: '#735b43' });
    }
    if (isHighwayX) {
      out.push({ kind: 'lamp', lx: 9.5, lz: -30, w: 1, h: 7, d: 1, color: '#262d38', accent: '#ffdd88' });
      out.push({ kind: 'lamp', lx: 9.5, lz: 30, w: 1, h: 7, d: 1, color: '#262d38', accent: '#ffdd88' });
    }
    return out;
  }

  if (biome === 'sunburst-desert') {
    for (let i = 0; i < 5; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const lx = side * (22 + hash2D(seedX, seedZ, i + 3) * 34);
      const lz = (hash2D(seedX, seedZ, i + 13) - 0.5) * 95;
      if (i < 2) {
        out.push({
          kind: 'mesa',
          lx,
          lz,
          w: 18 + hash2D(seedX, seedZ, i + 23) * 18,
          h: 12 + hash2D(seedX, seedZ, i + 33) * 18,
          d: 16 + hash2D(seedX, seedZ, i + 43) * 16,
          color: '#c27952',
          accent: '#9a5436',
        });
      } else {
        out.push({ kind: 'cactus', lx, lz, w: 1, h: 4 + hash2D(seedX, seedZ, i + 53) * 3, d: 1, color: '#3b7345', accent: '#27522f' });
      }
    }
    return out;
  }

  if (biome === 'everglades') {
    for (let i = 0; i < 7; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const lx = side * (18 + hash2D(seedX, seedZ, i + 5) * 38);
      const lz = (hash2D(seedX, seedZ, i + 15) - 0.5) * 95;
      out.push({ kind: 'pine', lx, lz, w: 1, h: 10 + hash2D(seedX, seedZ, i + 25) * 5, d: 1, color: '#2b5938', accent: '#5c4636' });
    }
    return out;
  }

  if (biome === 'metro-edge') {
    const colors = ['#cedae6', '#dbe3ec', '#c5d3e0', '#e3d8cd'];
    const neons = ['#38bdf8', '#f97352', '#a78bfa', '#22d3ee'];
    for (let i = 0; i < 3; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const lx = side * (26 + hash2D(seedX, seedZ, i + 7) * 20);
      const lz = -34 + i * 34;
      const h = 28 + hash2D(seedX, seedZ, i + 17) * 44;
      out.push({
        kind: 'tower',
        lx,
        lz,
        w: 18 + hash2D(seedX, seedZ, i + 27) * 10,
        h,
        d: 18 + hash2D(seedX, seedZ, i + 37) * 10,
        color: colors[Math.floor(hash2D(seedX, seedZ, i + 47) * colors.length)],
        accent: neons[Math.floor(hash2D(seedX, seedZ, i + 57) * neons.length)],
      });
    }
    return out;
  }

  // Default: palm-suburbs pastel villas & palms
  const villaCols = ['#f7d9ce', '#d4eee8', '#f9f0e1', '#fce2d8', '#dcebf7'];
  const roofCols = ['#f97352', '#14b8a6', '#eab308', '#ec4899'];
  for (let i = 0; i < 3; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const lx = side * (24 + hash2D(seedX, seedZ, i + 9) * 20);
    const lz = -34 + i * 34;
    out.push({
      kind: 'villa',
      lx,
      lz,
      w: 14 + hash2D(seedX, seedZ, i + 19) * 6,
      h: 7 + hash2D(seedX, seedZ, i + 29) * 6,
      d: 12 + hash2D(seedX, seedZ, i + 39) * 6,
      color: villaCols[Math.floor(hash2D(seedX, seedZ, i + 49) * villaCols.length)],
      accent: roofCols[Math.floor(hash2D(seedX, seedZ, i + 59) * roofCols.length)],
    });
    out.push({ kind: 'palm', lx: side * 13.5, lz: lz + 6, w: 1, h: 9, d: 1, color: '#2e7d3a', accent: '#735b43' });
  }
  return out;
}

/** True if this local chunk overlaps the handcrafted Solis Coast core district. */
export function isCoreCityChunk(cx: number, cz: number, originKmX: number, originKmZ: number): boolean {
  if (Math.hypot(originKmX, originKmZ) > 0.25) return false;
  return Math.abs(cx) <= 1 && Math.abs(cz) <= 1;
}

export function formatCoordKm(km: number): string {
  const abs = Math.abs(km);
  if (abs < 10) return `${km.toFixed(2)} km`;
  if (abs < 1000) return `${Math.round(km).toLocaleString()} km`;
  return `${Math.round(km).toLocaleString()} km`;
}
