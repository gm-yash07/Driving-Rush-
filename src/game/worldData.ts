import type {
  AABB,
  BuildingSpec,
  CollectibleSpec,
  MissionSpec,
  RepairZone,
  RoadSegment,
  StuntRamp,
  Vec2,
} from './types';

export const WORLD_HALF_EXTENT = 136;
export const PLAY_MIN_X = -5_000_000;
export const PLAY_MAX_X = 5_000_000;
export const PLAY_MIN_Z = -5_000_000;
export const PLAY_MAX_Z = 5_000_000;
export const OCEAN_LEVEL = -1.6;
export const PIER_Y = 1.4;

export const PIER_RECT = {
  minX: 22,
  maxX: 94,
  minZ: 36,
  maxZ: 48,
  y: PIER_Y,
};

/** Smooth curving Atlantic coastline east of the beach (X coordinate of water edge). */
export function shorelineXAt(z: number): number {
  return 58 + Math.sin(z * 0.028) * 6.5 + Math.cos(z * 0.013) * 3.0;
}

/** True if (x, z) is on the wooden coastal pier deck. */
export function isOnPier(x: number, z: number): boolean {
  return (
    x >= PIER_RECT.minX &&
    x <= PIER_RECT.maxX &&
    z >= PIER_RECT.minZ &&
    z <= PIER_RECT.maxZ
  );
}

/** True if (x, z) is deep ocean water (not on the pier). */
export function isInOcean(x: number, z: number): boolean {
  if (isOnPier(x, z)) return false;
  return x > shorelineXAt(z) - 0.5;
}

export const ROADS: RoadSegment[] = [
  // Primary North-South Boulevards
  { id: 'ocean-drive', x: 0, z: 0, w: 16, d: 236, orientation: 'ns', hasCrosswalk: true },
  { id: 'downtown-ave', x: -54, z: 0, w: 14, d: 236, orientation: 'ns', hasCrosswalk: true },
  { id: 'west-blvd', x: -106, z: 0, w: 12, d: 236, orientation: 'ns' },
  // Cross Streets East-West
  { id: 'north-cross', x: -53, z: -84, w: 118, d: 14, orientation: 'ew', hasCrosswalk: true },
  { id: 'palm-cross', x: -53, z: -28, w: 118, d: 14, orientation: 'ew', hasCrosswalk: true },
  { id: 'marina-cross', x: -53, z: 28, w: 118, d: 14, orientation: 'ew', hasCrosswalk: true },
  { id: 'south-cross', x: -53, z: 84, w: 118, d: 14, orientation: 'ew', hasCrosswalk: true },
  // Pier approach spur from Ocean Drive
  { id: 'pier-approach', x: 14, z: 42, w: 18, d: 12, orientation: 'ew' },
];

/** Returns true if point is on paved road asphalt. */
export function isOnRoad(x: number, z: number): boolean {
  for (let i = 0; i < ROADS.length; i++) {
    const r = ROADS[i];
    if (Math.abs(x - r.x) <= r.w * 0.5 && Math.abs(z - r.z) <= r.d * 0.5) {
      return true;
    }
  }
  return false;
}

export const BUILDINGS: BuildingSpec[] = [
  // === Ocean Drive West Frontage (Iconic Pastel Art Deco Hotels) ===
  {
    id: 'hotel-coral',
    x: -24,
    z: -56,
    w: 22,
    d: 30,
    h: 24,
    style: 'artdeco',
    color: '#f7d6cb',
    accent: '#f97352',
    neonColor: '#ff7b5c',
    hasAwning: true,
    name: 'Coral Colony',
  },
  {
    id: 'hotel-solis',
    x: -24,
    z: 0,
    w: 22,
    d: 28,
    h: 28,
    style: 'hotel',
    color: '#f9f0e1',
    accent: '#22d3ee',
    neonColor: '#38e8ff',
    hasAwning: true,
    name: 'Solis Grand',
  },
  {
    id: 'hotel-mint',
    x: -24,
    z: 58,
    w: 20,
    d: 20,
    h: 17,
    style: 'artdeco',
    color: '#cfece6',
    accent: '#14b8a6',
    neonColor: '#5eead4',
    hasAwning: true,
    name: 'Veranda Suites',
  },
  // North Ocean corner landmark
  {
    id: 'tower-beacon',
    x: -24,
    z: -104,
    w: 24,
    d: 20,
    h: 48,
    style: 'tower',
    color: '#e6edf4',
    accent: '#f59e0b',
    neonColor: '#fbbf24',
    name: 'Mirador Tower',
  },
  // South Ocean corner club
  {
    id: 'club-pelican',
    x: -24,
    z: 105,
    w: 22,
    d: 20,
    h: 15,
    style: 'artdeco',
    color: '#fce5cf',
    accent: '#ec4899',
    neonColor: '#f472b6',
    hasAwning: true,
    name: 'Pelican Lounge',
  },

  // === Downtown Block (between Downtown Ave -54 and West Blvd -106) ===
  {
    id: 'tower-apex',
    x: -80,
    z: -56,
    w: 28,
    d: 28,
    h: 64,
    style: 'tower',
    color: '#cedae6',
    accent: '#0ea5e9',
    neonColor: '#38bdf8',
    name: 'Solis Financial',
  },
  {
    id: 'tower-prism',
    x: -80,
    z: -2,
    w: 26,
    d: 26,
    h: 54,
    style: 'tower',
    color: '#dde6ef',
    accent: '#f97352',
    neonColor: '#fb923c',
    name: 'Prism Center',
  },
  {
    id: 'plaza-bayside',
    x: -80,
    z: 56,
    w: 28,
    d: 26,
    h: 22,
    style: 'plaza',
    color: '#ede3d5',
    accent: '#eab308',
    neonColor: '#fde047',
    hasAwning: true,
    name: 'Bayside Market',
  },
  {
    id: 'tower-north-west',
    x: -80,
    z: -104,
    w: 28,
    d: 18,
    h: 42,
    style: 'tower',
    color: '#d3e1ee',
    accent: '#6366f1',
    neonColor: '#818cf8',
    name: 'Orion Heights',
  },
  {
    id: 'hotel-south-west',
    x: -80,
    z: 105,
    w: 26,
    d: 18,
    h: 28,
    style: 'hotel',
    color: '#f5ded8',
    accent: '#f43f5e',
    neonColor: '#fb7185',
    hasAwning: true,
    name: 'Paloma Club',
  },
];

// Build fast static AABB colliders for buildings
export function buildStaticColliders(): AABB[] {
  const out: AABB[] = [];
  for (const b of BUILDINGS) {
    out.push({
      id: b.id,
      minX: b.x - b.w * 0.5,
      maxX: b.x + b.w * 0.5,
      minZ: b.z - b.d * 0.5,
      maxZ: b.z + b.d * 0.5,
      height: b.h,
      kind: 'building',
    });
  }
  return out;
}

export const STATIC_COLLIDERS: AABB[] = buildStaticColliders();

export const STUNT_RAMPS: StuntRamp[] = [
  {
    id: 'ramp-ocean-south',
    x: 4.0,
    z: 62,
    yaw: 0, // launch north along Ocean Drive
    width: 5.5,
    length: 10.5,
    height: 2.8,
    name: 'Boardwalk Boost',
  },
  {
    id: 'ramp-beach-jump',
    x: 34,
    z: -16,
    yaw: 0, // launch north along the sand beach
    width: 6.0,
    length: 11.0,
    height: 3.1,
    name: 'Dune Launch',
  },
  {
    id: 'ramp-downtown',
    x: -54,
    z: 12,
    yaw: 0, // launch north down Downtown Ave
    width: 5.2,
    length: 9.8,
    height: 2.5,
    name: 'Avenue Skyhop',
  },
];

export const REPAIR_ZONES: RepairZone[] = [
  { x: -34, z: 42, radius: 6.5 },
  { x: -80, z: 28, radius: 5.8 },
];

export const PALM_TREES: Vec2[] = (() => {
  const pts: Vec2[] = [];
  // Ocean Drive east boardwalk promenade (skipping pier opening at z 34..50)
  for (let z = -108; z <= 108; z += 18) {
    if (z >= 32 && z <= 52) continue;
    pts.push({ x: 12.2, z });
  }
  // West sidewalk palms along Ocean Drive
  for (let z = -98; z <= 98; z += 28) {
    if (Math.abs(z + 28) < 9 || Math.abs(z - 28) < 9 || Math.abs(z + 84) < 9 || Math.abs(z - 84) < 9) {
      continue;
    }
    pts.push({ x: -10.5, z });
  }
  // Scattered beach palms
  const beachSeeds: Vec2[] = [
    { x: 25, z: -76 },
    { x: 28, z: -48 },
    { x: 26, z: -12 },
    { x: 27, z: 16 },
    { x: 26, z: 74 },
    { x: 32, z: 98 },
    { x: 39, z: -88 },
    { x: 41, z: -32 },
    { x: 38, z: 66 },
    { x: -42, z: -56 },
    { x: -42, z: 0 },
    { x: -42, z: 58 },
    { x: -65, z: -56 },
    { x: -65, z: 0 },
    { x: -65, z: 56 },
  ];
  return pts.concat(beachSeeds);
})();

export const COLLECTIBLES: CollectibleSpec[] = [
  { id: 'stash-1', x: 18, y: 1.0, z: -6, value: 1500, label: 'Boardwalk Case' },
  { id: 'stash-2', x: 86, y: 2.2, z: 42, value: 2500, label: 'Pier End Drop' },
  { id: 'stash-3', x: 42, y: 1.0, z: -56, value: 1800, label: 'North Beach Cache' },
  { id: 'stash-4', x: -12, y: 1.0, z: -96, value: 2000, label: 'Mirador Stash' },
  { id: 'stash-5', x: -96, y: 1.0, z: -44, value: 2200, label: 'Financial Alley' },
  { id: 'stash-6', x: -66, y: 1.0, z: 52, value: 1800, label: 'Bayside Parcel' },
  { id: 'stash-7', x: 36, y: 1.0, z: 88, value: 2000, label: 'South Dune Pack' },
  { id: 'stash-8', x: -14, y: 1.0, z: 102, value: 2500, label: 'Pelican VIP Case' },
];

export const MISSIONS: MissionSpec[] = [
  {
    id: 'ocean-express',
    title: 'Ocean Express',
    reward: 6500,
    timeLimit: 75,
    checkpoints: [
      { x: 0, z: -46, label: 'Coral Colony' },
      { x: -54, z: -84, label: 'North Cross' },
      { x: -54, z: 28, label: 'Downtown Plaza' },
      { x: 66, z: 42, label: 'Solis Pier' },
    ],
  },
  {
    id: 'sunset-run',
    title: 'Sunset Drift Run',
    reward: 9000,
    timeLimit: 80,
    checkpoints: [
      { x: 34, z: -52, label: 'North Shore' },
      { x: 0, z: 84, label: 'Pelican Corner' },
      { x: -106, z: 28, label: 'West Boulevard' },
      { x: -54, z: -56, label: 'Prism Center' },
      { x: 0, z: 0, label: 'Solis Grand' },
    ],
  },
  {
    id: 'pier-heist',
    title: 'Marina Dash',
    reward: 11500,
    timeLimit: 70,
    checkpoints: [
      { x: 88, z: 42, label: 'Pier End' },
      { x: -28, z: 42, label: 'Service Bay' },
      { x: -106, z: -84, label: 'North West Loop' },
      { x: 0, z: -102, label: 'Mirador Strip' },
    ],
  },
];

export interface SpawnVehicleDef {
  id: string;
  kind: 'gt' | 'muscle' | 'suv' | 'police' | 'cabrio';
  name: string;
  x: number;
  z: number;
  yaw: number;
  color: string;
  accent: string;
  role: 'hero' | 'parked' | 'traffic' | 'police';
}

export const INITIAL_VEHICLES: SpawnVehicleDef[] = [
  // Hero parked exotic car right beside the player on Ocean Drive!
  {
    id: 'hero-gt',
    kind: 'gt',
    name: 'Apex GT',
    x: 2.8,
    z: 6.0,
    yaw: 0,
    color: '#f25a38',
    accent: '#1f2937',
    role: 'hero',
  },
  // Additional showcase parked cars
  {
    id: 'parked-cabrio',
    kind: 'cabrio',
    name: 'Lagoon Spyder',
    x: -4.2,
    z: -42.0,
    yaw: 0,
    color: '#06b6d4',
    accent: '#f8fafc',
    role: 'parked',
  },
  {
    id: 'parked-muscle',
    kind: 'muscle',
    name: 'Solis Stallion',
    x: 28.0,
    z: 42.0,
    yaw: Math.PI * 0.5,
    color: '#f59e0b',
    accent: '#18181b',
    role: 'parked',
  },
  {
    id: 'parked-suv',
    kind: 'suv',
    name: 'Bayside Rover',
    x: -50.0,
    z: 52.0,
    yaw: 0,
    color: '#f1f5f9',
    accent: '#334155',
    role: 'parked',
  },
  // Roaming ambient traffic cars
  {
    id: 'traffic-1',
    kind: 'cabrio',
    name: 'Costa Convertible',
    x: 4.0,
    z: -24.0,
    yaw: 0,
    color: '#ec4899',
    accent: '#fce7f3',
    role: 'traffic',
  },
  {
    id: 'traffic-2',
    kind: 'suv',
    name: 'Dune Cruiser',
    x: -4.0,
    z: 48.0,
    yaw: Math.PI,
    color: '#2dd4bf',
    accent: '#0f172a',
    role: 'traffic',
  },
  {
    id: 'traffic-3',
    kind: 'muscle',
    name: 'Tide V8',
    x: -50.5,
    z: -36.0,
    yaw: 0,
    color: '#eab308',
    accent: '#1e293b',
    role: 'traffic',
  },
  {
    id: 'traffic-4',
    kind: 'gt',
    name: 'Mirador Coupe',
    x: -57.5,
    z: 36.0,
    yaw: Math.PI,
    color: '#f8fafc',
    accent: '#ef4444',
    role: 'traffic',
  },
  {
    id: 'traffic-5',
    kind: 'suv',
    name: 'Palm Estate',
    x: -106,
    z: -12,
    yaw: 0,
    color: '#64748b',
    accent: '#e2e8f0',
    role: 'traffic',
  },
  // Police patrol cruisers
  {
    id: 'police-1',
    kind: 'police',
    name: 'SCPD Interceptor',
    x: -54,
    z: -74,
    yaw: Math.PI * 0.5,
    color: '#0f172a',
    accent: '#f8fafc',
    role: 'police',
  },
  {
    id: 'police-2',
    kind: 'police',
    name: 'SCPD Interceptor',
    x: 4.0,
    z: -92,
    yaw: Math.PI,
    color: '#0f172a',
    accent: '#f8fafc',
    role: 'police',
  },
];

// Player starts right beside the coral Apex GT driver door on Ocean Drive, facing North with a clear vista
export const PLAYER_SPAWN = {
  x: -0.6,
  z: 7.4,
  yaw: -0.25,
};

/** Continuous ground elevation at (x, z) including beach slope, pier deck, and stunt ramps. */
export function groundHeightAt(x: number, z: number): number {
  let y = 0;

  // Pier elevated deck
  if (isOnPier(x, z)) {
    y = PIER_RECT.y;
  } else if (x > 20 && x <= shorelineXAt(z) + 2) {
    // Gentle sandy beach slope down toward Atlantic ocean
    const t = Math.max(0, Math.min(1, (x - 20) / Math.max(1, shorelineXAt(z) - 20)));
    y = -t * 1.15;
  } else if (x > shorelineXAt(z) + 2) {
    y = OCEAN_LEVEL - 1.2;
  } else if (x >= 10 && x <= 20) {
    // Boardwalk promenade slightly raised above asphalt
    y = 0.14;
  }

  // Ramp surface heights
  for (let i = 0; i < STUNT_RAMPS.length; i++) {
    const r = STUNT_RAMPS[i];
    const dx = x - r.x;
    const dz = z - r.z;
    const cos = Math.cos(-r.yaw);
    const sin = Math.sin(-r.yaw);
    const localX = dx * cos - dz * sin;
    const localZ = dx * sin + dz * cos;
    if (Math.abs(localX) <= r.width * 0.5 && Math.abs(localZ) <= r.length * 0.5) {
      // localZ = +length/2 is bottom entry, localZ = -length/2 is top launch lip
      const frac = 1 - (localZ + r.length * 0.5) / r.length;
      const rampY = y + frac * r.height;
      if (rampY > y) y = rampY;
    }
  }

  // Gentle approach slope onto the pier from Ocean Drive
  if (x > 8 && x < PIER_RECT.minX && Math.abs(z - 42) <= 6) {
    const t = Math.max(0, Math.min(1, (x - 8) / (PIER_RECT.minX - 8)));
    y = Math.max(y, t * PIER_RECT.y);
  }

  return y;
}

/** Returns friendly coastal district label for HUD display. */
export function getDistrictName(x: number, z: number): string {
  if (isOnPier(x, z)) return 'Solis Pier';
  if (x > 20) return 'Golden Beach';
  if (x > -14) return 'Ocean Drive';
  if (z < -68) return 'Mirador Heights';
  if (z > 68) return 'Pelican Marina';
  if (x < -64) return 'Downtown District';
  return 'Art Deco Quarter';
}
