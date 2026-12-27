import test from 'node:test';
import assert from 'node:assert/strict';
import { CAST_PROFILES, CREW_NPCS, PLAYABLE_CAST } from './characters';
import {
  clampWorldKm,
  generateChunkProps,
  getBiomeAtKm,
  isCoreCityChunk,
  MAP_HALF_KM,
  MAP_SPAN_KM,
  WORLD_WARP_ZONES,
} from './worldStream';

test('cast catalog contains 2 featured leads, 7 Crew NPCs, and 9 unique playable characters', () => {
  assert.equal(PLAYABLE_CAST.length, 2);
  assert.equal(CREW_NPCS.length, 7);
  assert.equal(CAST_PROFILES.length, 9);
  const ids = new Set(CAST_PROFILES.map((c) => c.id));
  assert.equal(ids.size, CAST_PROFILES.length);
  for (const member of CAST_PROFILES) {
    assert.ok(member.tagline && member.tagline.length > 8, `${member.name} needs tagline`);
    assert.ok(member.accentHex.startsWith('#'), `${member.name} needs accentHex`);
  }
  for (const npc of CREW_NPCS) {
    assert.ok(npc.greeting && npc.greeting.length > 10, `NPC ${npc.name} needs greeting`);
    assert.ok(typeof npc.spawnX === 'number' && typeof npc.spawnZ === 'number');
  }
});

test('expanded world spans full 10,000,000 km coordinate range safely', () => {
  assert.equal(MAP_SPAN_KM, 10_000_000);
  assert.equal(clampWorldKm(9_999_999), MAP_HALF_KM);
  assert.equal(clampWorldKm(-9_999_999), -MAP_HALF_KM);
  assert.equal(clampWorldKm(1250), 1250);
  assert.ok(WORLD_WARP_ZONES.some((z) => Math.abs(z.originKmX) >= 4_000_000));
});

test('biomes transition naturally across core city, suburbs, causeway, desert, and frontier', () => {
  assert.equal(getBiomeAtKm(0, 0), 'solis-core');
  assert.equal(getBiomeAtKm(-48, 120), 'palm-suburbs');
  assert.equal(getBiomeAtKm(3600, -820), 'keys-causeway');
  assert.equal(getBiomeAtKm(-24500, 19200), 'everglades');
  assert.equal(getBiomeAtKm(-4850000, 3120000), 'metro-edge');
});

test('chunk prop generation is deterministic per sector coordinate and biome', () => {
  const a = generateChunkProps(2, -1, 'sunburst-desert', -420000, 185000);
  const b = generateChunkProps(2, -1, 'sunburst-desert', -420000, 185000);
  assert.deepEqual(a, b);
  assert.ok(a.length >= 3);
  assert.equal(isCoreCityChunk(0, 0, 0, 0), true);
  assert.equal(isCoreCityChunk(0, 0, -420000, 185000), false);
});
