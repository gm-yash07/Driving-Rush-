export type HairStyle =
  | 'buzz'
  | 'ponytail'
  | 'swept'
  | 'longSlick'
  | 'curly'
  | 'afro'
  | 'cornrows'
  | 'tufts'
  | 'locs'
  | 'slick';

export type HatStyle = 'none' | 'cap' | 'backcap' | 'bucket' | 'bandana';

export type GlassesStyle = 'none' | 'aviator' | 'dark' | 'tinted' | 'square';
export type GlassesPosition = 'eyes' | 'forehead';
export type ChainStyle = 'none' | 'single' | 'medallion' | 'layered';
export type BottomStyle = 'jeans' | 'shorts' | 'ripped' | 'trousers';

export type OutfitStyle =
  | 'tank'
  | 'cropOpen'
  | 'hawaiianLoud'
  | 'brocadeBomber'
  | 'oversizedTee'
  | 'furJacket'
  | 'denimCrop'
  | 'suitGloves'
  | 'roseFloral'
  | 'overshirt'
  | 'biker'
  | 'hawaiian'
  | 'varsity'
  | 'vest'
  | 'blazer'
  | 'tee'
  | 'crop';

export interface CharacterProfile {
  id: string;
  name: string;
  role: string;
  tagline: string;
  accentHex: string;
  playable: boolean;
  skin: string;
  hairColor: string;
  hairStyle: HairStyle;
  hatStyle: HatStyle;
  hatColor: string;
  glasses: GlassesStyle;
  glassesPos?: GlassesPosition;
  beard: boolean;
  beardColor?: string;
  mustache?: boolean;
  hasChain: boolean;
  chainStyle?: ChainStyle;
  hasHoops: boolean;
  hasGloves?: boolean;
  gloveColor?: string;
  hasStrap?: boolean;
  outfit: OutfitStyle;
  topColor: string;
  innerColor: string;
  trimColor?: string;
  bottomStyle?: BottomStyle;
  bottomColor: string;
  shoeColor: string;
  widthScale: number;
  heightScale: number;
  spawnX?: number;
  spawnZ?: number;
  spawnYaw?: number;
  greeting?: string;
  bonusCash?: number;
}

/**
 * Full 9-character Solis Coast Ensemble Cast — bold Vice-inspired coastal silhouettes,
 * hairstyles, shades, chains, jackets, and floral shirts. All 9 are playable via the 3D Cast Showcase (V)!
 */
export const CAST_PROFILES: CharacterProfile[] = [
  // === Dual Lead Protagonists ===
  {
    id: 'mateo',
    name: 'Mateo Vega',
    role: 'Driver & Street Runner',
    tagline: 'Athletic buzz-cut & charcoal ribbed tank',
    accentHex: '#38bdf8',
    playable: true,
    skin: '#c7936e',
    hairColor: '#2a1d14',
    hairStyle: 'buzz',
    hatStyle: 'none',
    hatColor: '#1e293b',
    glasses: 'none',
    beard: true,
    beardColor: '#2b1e16',
    hasChain: false,
    chainStyle: 'none',
    hasHoops: false,
    outfit: 'tank',
    topColor: '#3a424c',
    innerColor: '#2a3038',
    bottomStyle: 'jeans',
    bottomColor: '#232f3e',
    shoeColor: '#e2e8f0',
    widthScale: 1.1,
    heightScale: 1.03,
  },
  {
    id: 'elena',
    name: 'Elena Rios',
    role: 'Stunt Specialist',
    tagline: 'Yellow tropical overshirt, ice-blue crop & denim shorts',
    accentHex: '#facc15',
    playable: true,
    skin: '#c9936d',
    hairColor: '#241812',
    hairStyle: 'ponytail',
    hatStyle: 'none',
    hatColor: '#0f172a',
    glasses: 'none',
    beard: false,
    hasChain: true,
    chainStyle: 'single',
    hasHoops: true,
    outfit: 'cropOpen',
    topColor: '#f5b82e',
    innerColor: '#cfe6f2',
    trimColor: '#1e7f74',
    bottomStyle: 'shorts',
    bottomColor: '#3f6d9e',
    shoeColor: '#f8fafc',
    widthScale: 0.9,
    heightScale: 0.97,
  },

  // === 7 Iconic Solis Coast Crew Members (All Playable in 3D Cast Showcase!) ===
  {
    id: 'toby',
    name: 'Toby Marsh',
    role: 'Beach Mechanic',
    tagline: 'Backwards yellow cap, amber aviators & loud floral shirt',
    accentHex: '#fb923c',
    playable: false,
    skin: '#dca982',
    hairColor: '#5c3c24',
    hairStyle: 'buzz',
    hatStyle: 'backcap',
    hatColor: '#eab308',
    glasses: 'aviator',
    glassesPos: 'eyes',
    beard: true,
    mustache: true,
    beardColor: '#4f3320',
    hasChain: true,
    chainStyle: 'single',
    hasHoops: false,
    outfit: 'hawaiianLoud',
    topColor: '#1f3654',
    innerColor: '#e5e7eb',
    trimColor: '#f97316',
    bottomStyle: 'shorts',
    bottomColor: '#7c6f5e',
    shoeColor: '#6b4f3a',
    widthScale: 1.24,
    heightScale: 1.0,
    spawnX: -31,
    spawnZ: 45,
    spawnYaw: 0.4,
    greeting: 'Roll into the glowing cyan bay anytime to patch your ride and cool off heat.',
    bonusCash: 600,
  },
  {
    id: 'darius',
    name: 'Big D Cole',
    role: 'Club Promoter',
    tagline: 'Red/gold brocade jacket, triple gold chains & dark shades',
    accentHex: '#f59e0b',
    playable: false,
    skin: '#66402b',
    hairColor: '#120d0a',
    hairStyle: 'buzz',
    hatStyle: 'none',
    hatColor: '#2e1f47',
    glasses: 'square',
    glassesPos: 'eyes',
    beard: true,
    beardColor: '#17110d',
    hasChain: true,
    chainStyle: 'layered',
    hasHoops: false,
    outfit: 'brocadeBomber',
    topColor: '#9b1c26',
    innerColor: '#1e2730',
    trimColor: '#f5b82e',
    bottomStyle: 'trousers',
    bottomColor: '#111827',
    shoeColor: '#f8fafc',
    widthScale: 1.28,
    heightScale: 1.04,
    spawnX: -12,
    spawnZ: 102,
    spawnYaw: Math.PI * 0.45,
    greeting: 'Pelican Lounge stays lit all night. Flip to Vice Night for the full neon vibe!',
    bonusCash: 750,
  },
  {
    id: 'devon',
    name: 'Devon Knox',
    role: 'Audio Producer',
    tagline: 'Cornrow braids, crimson tee, gold medallion & ripped jeans',
    accentHex: '#ef4444',
    playable: false,
    skin: '#7e4f36',
    hairColor: '#140f0c',
    hairStyle: 'cornrows',
    hatStyle: 'none',
    hatColor: '#dc2626',
    glasses: 'none',
    beard: false,
    mustache: true,
    beardColor: '#140f0c',
    hasChain: true,
    chainStyle: 'medallion',
    hasHoops: false,
    outfit: 'oversizedTee',
    topColor: '#b92b3a',
    innerColor: '#921c29',
    bottomStyle: 'ripped',
    bottomColor: '#7898b5',
    shoeColor: '#f8fafc',
    widthScale: 1.02,
    heightScale: 1.02,
    spawnX: -12,
    spawnZ: -54,
    spawnYaw: 1.4,
    greeting: 'Chase the golden beacons down Ocean Drive — stunt jumps off the beach ramps pay huge!',
    bonusCash: 650,
  },
  {
    id: 'sienna',
    name: 'Sienna Cruz',
    role: 'Chart Artist',
    tagline: 'Voluminous curly afro, lime fur jacket & leopard crop top',
    accentHex: '#4ade80',
    playable: false,
    skin: '#b87d56',
    hairColor: '#160f0c',
    hairStyle: 'afro',
    hatStyle: 'none',
    hatColor: '#06b6d4',
    glasses: 'none',
    beard: false,
    hasChain: true,
    chainStyle: 'layered',
    hasHoops: true,
    outfit: 'furJacket',
    topColor: '#5cb82e',
    innerColor: '#eab308',
    trimColor: '#ec4899',
    bottomStyle: 'shorts',
    bottomColor: '#355f91',
    shoeColor: '#f472b6',
    widthScale: 0.92,
    heightScale: 0.95,
    spawnX: 16,
    spawnZ: -12,
    spawnYaw: -1.1,
    greeting: 'Welcome to Ocean Drive! Find all 8 golden stashes along the beach, pier, and alleys.',
    bonusCash: 800,
  },
  {
    id: 'maya',
    name: 'Maya Bell',
    role: 'Street Dancer',
    tagline: 'Braided hair puffs, cropped denim shrug & red/black bandeau',
    accentHex: '#f472b6',
    playable: false,
    skin: '#ba835c',
    hairColor: '#1a110d',
    hairStyle: 'tufts',
    hatStyle: 'none',
    hatColor: '#ec4899',
    glasses: 'none',
    beard: false,
    hasChain: true,
    chainStyle: 'medallion',
    hasHoops: true,
    outfit: 'denimCrop',
    topColor: '#5d7ea6',
    innerColor: '#b91c1c',
    trimColor: '#991b1b',
    bottomStyle: 'shorts',
    bottomColor: '#4c709c',
    shoeColor: '#f8fafc',
    widthScale: 0.9,
    heightScale: 0.96,
    spawnX: 14,
    spawnZ: 18,
    spawnYaw: -1.4,
    greeting: 'Hit V anytime to check the whole Solis Coast crew up close in the 3D Cast Studio!',
    bonusCash: 700,
  },
  {
    id: 'rico',
    name: 'Rico Morales',
    role: 'Downtown Fixer',
    tagline: 'White tailored suit, slick hair, shades & leather gloves',
    accentHex: '#e2e8f0',
    playable: false,
    skin: '#bd855e',
    hairColor: '#1a130f',
    hairStyle: 'longSlick',
    hatStyle: 'none',
    hatColor: '#18181b',
    glasses: 'square',
    glassesPos: 'eyes',
    beard: true,
    mustache: true,
    beardColor: '#1f1612',
    hasChain: true,
    chainStyle: 'single',
    hasHoops: false,
    hasGloves: true,
    gloveColor: '#1f1816',
    hasStrap: true,
    outfit: 'suitGloves',
    topColor: '#e6eaef',
    innerColor: '#2c1f30',
    trimColor: '#4c3024',
    bottomStyle: 'trousers',
    bottomColor: '#dde2e8',
    shoeColor: '#2b1e16',
    widthScale: 1.04,
    heightScale: 1.04,
    spawnX: -62,
    spawnZ: -38,
    spawnYaw: 0.9,
    greeting: 'The highway rolls past the horizon — open Atlas (G) to jump millions of km!',
    bonusCash: 1000,
  },
  {
    id: 'hank',
    name: "Cap'n Hank",
    role: 'Pier Skipper',
    tagline: 'Silver beard, forehead shades & rose tropical shirt',
    accentHex: '#f97352',
    playable: false,
    skin: '#c98c66',
    hairColor: '#9e9b95',
    hairStyle: 'buzz',
    hatStyle: 'none',
    hatColor: '#1e3a5f',
    glasses: 'square',
    glassesPos: 'forehead',
    beard: true,
    mustache: true,
    beardColor: '#c9c6c0',
    hasChain: true,
    chainStyle: 'single',
    hasHoops: false,
    outfit: 'roseFloral',
    topColor: '#a64d57',
    innerColor: '#e6b86a',
    trimColor: '#d9a452',
    bottomStyle: 'shorts',
    bottomColor: '#7a6c5c',
    shoeColor: '#4b3b2c',
    widthScale: 1.18,
    heightScale: 1.01,
    spawnX: 28,
    spawnZ: 39,
    spawnYaw: -Math.PI * 0.5,
    greeting: 'Keys Causeway stretches past the pier — take a fast car across the open sea!',
    bonusCash: 500,
  },
];

export const PLAYABLE_CAST: CharacterProfile[] = CAST_PROFILES.filter((c) => c.playable);
export const CREW_NPCS: CharacterProfile[] = CAST_PROFILES.filter((c) => !c.playable);

/** Diverse randomized templates for ambient strolling & beachgoing NPCs styled to match the ensemble vibe. */
export const AMBIENT_NPC_TEMPLATES: Omit<CharacterProfile, 'id' | 'name' | 'role' | 'tagline' | 'accentHex' | 'playable'>[] = [
  { skin: '#e2b793', hairColor: '#4e3524', hairStyle: 'swept', hatStyle: 'none', hatColor: '#fff', glasses: 'aviator', beard: false, hasChain: false, hasHoops: false, outfit: 'hawaiianLoud', topColor: '#1f3654', innerColor: '#f8fafc', trimColor: '#f97316', bottomStyle: 'shorts', bottomColor: '#cbd5e1', shoeColor: '#f8fafc', widthScale: 1.0, heightScale: 1.0 },
  { skin: '#7d4f36', hairColor: '#120d0a', hairStyle: 'afro', hatStyle: 'none', hatColor: '#fff', glasses: 'none', beard: false, hasChain: true, chainStyle: 'single', hasHoops: true, outfit: 'furJacket', topColor: '#4ade80', innerColor: '#facc15', trimColor: '#ec4899', bottomStyle: 'shorts', bottomColor: '#3f6d9e', shoeColor: '#f8fafc', widthScale: 0.92, heightScale: 0.96 },
  { skin: '#d8a67f', hairColor: '#946c3e', hairStyle: 'ponytail', hatStyle: 'none', hatColor: '#f97352', glasses: 'none', beard: false, hasChain: true, chainStyle: 'single', hasHoops: true, outfit: 'cropOpen', topColor: '#f5b82e', innerColor: '#dbeafe', trimColor: '#14b8a6', bottomStyle: 'shorts', bottomColor: '#3b6ca8', shoeColor: '#f8fafc', widthScale: 0.9, heightScale: 0.95 },
  { skin: '#b57b55', hairColor: '#1e1612', hairStyle: 'cornrows', hatStyle: 'none', hatColor: '#14b8a6', glasses: 'none', beard: false, mustache: true, hasChain: true, chainStyle: 'medallion', hasHoops: false, outfit: 'oversizedTee', topColor: '#c0263c', innerColor: '#991b1b', bottomStyle: 'ripped', bottomColor: '#7898b5', shoeColor: '#f8fafc', widthScale: 1.05, heightScale: 1.02 },
  { skin: '#e8c2a0', hairColor: '#2b1e16', hairStyle: 'buzz', hatStyle: 'backcap', hatColor: '#eab308', glasses: 'aviator', beard: true, hasChain: true, chainStyle: 'single', hasHoops: false, outfit: 'tank', topColor: '#334155', innerColor: '#1e293b', bottomStyle: 'shorts', bottomColor: '#7c6f5e', shoeColor: '#f8fafc', widthScale: 1.08, heightScale: 1.01 },
  { skin: '#5c3824', hairColor: '#120e0b', hairStyle: 'buzz', hatStyle: 'none', hatColor: '#dc2626', glasses: 'square', beard: true, hasChain: true, chainStyle: 'layered', hasHoops: false, outfit: 'brocadeBomber', topColor: '#991b1b', innerColor: '#111827', trimColor: '#facc15', bottomStyle: 'trousers', bottomColor: '#0f172a', shoeColor: '#ffffff', widthScale: 1.18, heightScale: 1.03 },
  { skin: '#cc956e', hairColor: '#3b261b', hairStyle: 'tufts', hatStyle: 'none', hatColor: '#fff', glasses: 'none', beard: false, hasChain: true, chainStyle: 'medallion', hasHoops: true, outfit: 'denimCrop', topColor: '#5c7ea6', innerColor: '#b91c1c', bottomStyle: 'shorts', bottomColor: '#4c709c', shoeColor: '#f8fafc', widthScale: 0.91, heightScale: 0.96 },
  { skin: '#d4a079', hairColor: '#9e9b95', hairStyle: 'buzz', hatStyle: 'none', hatColor: '#15803d', glasses: 'square', glassesPos: 'forehead', beard: true, beardColor: '#c9c6c0', hasChain: true, chainStyle: 'single', hasHoops: false, outfit: 'roseFloral', topColor: '#a64d57', innerColor: '#eab308', bottomStyle: 'shorts', bottomColor: '#7a6c5c', shoeColor: '#3f3f46', widthScale: 1.1, heightScale: 1.0 },
];

export function getCharacterById(id: string): CharacterProfile {
  return CAST_PROFILES.find((c) => c.id === id) || CAST_PROFILES[0];
}
