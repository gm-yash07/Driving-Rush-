import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createVehicleState,
  resolveCircleAABB,
  resolveCircleCircle,
  stepHeatState,
  stepPlayerPhysics,
  stepVehiclePhysics,
} from './physics';
import {
  groundHeightAt,
  isInOcean,
  isOnPier,
  isOnRoad,
  PLAYER_SPAWN,
  STATIC_COLLIDERS,
} from './worldData';
import type { AABB, InputState, PlayerPhysicsState } from './types';

function emptyInput(): InputState {
  return {
    forward: false,
    backward: false,
    left: false,
    right: false,
    jump: false,
    jumpJustPressed: false,
    sprint: false,
    interactJustPressed: false,
    cameraYawDelta: 0,
    cameraPitchDelta: 0,
  };
}

test('world layout places player spawn and hero car on clear Ocean Drive', () => {
  assert.equal(isOnRoad(PLAYER_SPAWN.x, PLAYER_SPAWN.z), true);
  assert.equal(isInOcean(PLAYER_SPAWN.x, PLAYER_SPAWN.z), false);
  assert.equal(isOnPier(60, 42), true);
  assert.equal(isInOcean(60, 42), false); // pier bridges over the water
  assert.equal(isInOcean(85, -10), true); // open Atlantic east of beach
  for (const box of STATIC_COLLIDERS) {
    assert.equal(resolveCircleAABB(PLAYER_SPAWN.x, PLAYER_SPAWN.z, 1.0, box).hit, false);
  }
});

test('vehicle accelerates forward under throttle and engages higher gears', () => {
  const car = createVehicleState({
    id: 'test-gt',
    kind: 'gt',
    name: 'Apex GT',
    x: 0,
    z: 0,
    yaw: 0,
    color: '#f25a38',
    accent: '#1f2937',
  });
  for (let i = 0; i < 180; i++) {
    stepVehiclePhysics(car, { throttle: 1, steer: 0, handbrake: false, nitro: false }, 1 / 60, []);
  }
  assert.ok(car.speed > 25, `expected high speed > 25 m/s, got ${car.speed}`);
  assert.ok(car.z < -30, `expected car to travel north (-Z), got z=${car.z}`);
  assert.ok(car.gear >= 3, `expected gear >= 3, got ${car.gear}`);
});

test('handbrake turn creates real lateral drift velocity', () => {
  const car = createVehicleState({
    id: 'drift-gt',
    kind: 'muscle',
    name: 'Solis Stallion',
    x: 0,
    z: 0,
    yaw: 0,
    color: '#f59e0b',
    accent: '#18181b',
  });
  // Build up speed
  for (let i = 0; i < 120; i++) {
    stepVehiclePhysics(car, { throttle: 1, steer: 0, handbrake: false, nitro: false }, 1 / 60, []);
  }
  const initialYaw = car.yaw;
  // Initiate handbrake drift right/left
  for (let i = 0; i < 35; i++) {
    stepVehiclePhysics(car, { throttle: 0.6, steer: 1, handbrake: true, nitro: false }, 1 / 60, []);
  }
  assert.ok(Math.abs(car.yaw - initialYaw) > 0.25, 'car should rotate noticeably in drift');
  assert.ok(Math.abs(car.lateralSpeed) > 2.5, `expected lateral slip > 2.5, got ${car.lateralSpeed}`);
});

test('nitro boost increases acceleration and drains tank', () => {
  const a = createVehicleState({
    id: 'a',
    kind: 'gt',
    name: 'A',
    x: 0,
    z: 0,
    yaw: 0,
    color: '#fff',
    accent: '#000',
  });
  const b = createVehicleState({
    id: 'b',
    kind: 'gt',
    name: 'B',
    x: 0,
    z: 0,
    yaw: 0,
    color: '#fff',
    accent: '#000',
  });
  for (let i = 0; i < 90; i++) {
    stepVehiclePhysics(a, { throttle: 1, steer: 0, handbrake: false, nitro: false }, 1 / 60, []);
    stepVehiclePhysics(b, { throttle: 1, steer: 0, handbrake: false, nitro: true }, 1 / 60, []);
  }
  assert.ok(b.speed > a.speed + 5, `nitro car (${b.speed}) should exceed normal (${a.speed})`);
  assert.ok(b.nitro < 100, 'nitro should consume fuel when held');
});

test('circle-AABB collision prevents building tunneling and registers impact', () => {
  const wall: AABB = { id: 'wall', minX: -5, maxX: 5, minZ: -12, maxZ: -8, height: 10 };
  const hit = resolveCircleAABB(0, -7.2, 1.5, wall);
  assert.equal(hit.hit, true);
  assert.ok(hit.nz > 0.9, 'normal should point south out of wall');
  assert.ok(hit.penetration > 0.6);

  const car = createVehicleState({
    id: 'crash',
    kind: 'gt',
    name: 'Crash GT',
    x: 0,
    z: -4,
    yaw: 0,
    color: '#fff',
    accent: '#000',
  });
  car.vz = -25;
  let maxImpact = 0;
  for (let i = 0; i < 20; i++) {
    const res = stepVehiclePhysics(car, { throttle: 1, steer: 0, handbrake: false, nitro: false }, 1 / 60, [wall]);
    maxImpact = Math.max(maxImpact, res.impactStrength);
  }
  assert.ok(car.z > wall.maxZ, `car must not pass through wall: z=${car.z}`);
  assert.ok(maxImpact > 10, `expected strong collision impact, got ${maxImpact}`);
});

test('circle-circle resolves vehicle-vehicle overlaps along separation normal', () => {
  const res = resolveCircleCircle(0, 0, 1.6, 2.2, 0, 1.6);
  assert.equal(res.hit, true);
  assert.ok(res.nx < -0.9);
  assert.ok(Math.abs(res.penetration - 1.0) < 0.01);
});

test('ramp elevation rises cleanly from entry lip to launch peak', () => {
  const baseY = groundHeightAt(4.0, 66.5);
  const midY = groundHeightAt(4.0, 62.0);
  const topY = groundHeightAt(4.0, 57.5);
  assert.ok(midY > baseY + 0.8, `mid ramp (${midY}) should be higher than base (${baseY})`);
  assert.ok(topY > midY + 0.8, `top ramp (${topY}) should be higher than mid (${midY})`);
});

test('on-foot player jumps and lands back flush on ground', () => {
  const p: PlayerPhysicsState = {
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0,
    grounded: true,
    coyoteTimer: 0.1,
    stamina: 100,
    hp: 100,
    maxHp: 100,
    armor: 50,
    walkDist: 0,
    inVehicleId: null,
    squashY: 1,
    squashVel: 0,
    radius: 0.45,
  };
  const jumpIn = emptyInput();
  jumpIn.jumpJustPressed = true;
  const r0 = stepPlayerPhysics(p, jumpIn, 0, 1 / 60, []);
  assert.equal(r0.jumped, true);
  assert.ok(p.y > 0);
  let landed = false;
  for (let i = 0; i < 80; i++) {
    const r = stepPlayerPhysics(p, emptyInput(), 0, 1 / 60, []);
    if (r.landed) landed = true;
  }
  assert.equal(landed, true);
  assert.equal(p.grounded, true);
  assert.equal(p.y, groundHeightAt(p.x, p.z));
});

test('wanted heat stars decay after evading police line of sight', () => {
  let state = { heat: 2.2, stars: 3, evasionTimer: 0, evading: false };
  // While police are close, heat stays
  state = stepHeatState(state.heat, state.evasionTimer, true, 5.0);
  assert.equal(state.stars, 3);
  assert.equal(state.evading, false);
  // Once clear for 12s, heat drops substantially
  for (let i = 0; i < 12; i++) {
    state = stepHeatState(state.heat, state.evasionTimer, false, 1.0);
  }
  assert.equal(state.evading, true);
  assert.ok(state.heat < 1.0, `expected heat to decay below 1.0, got ${state.heat}`);
});
