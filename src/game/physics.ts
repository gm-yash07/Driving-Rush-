import type {
  AABB,
  CollisionHit,
  InputState,
  PlayerPhysicsState,
  VehicleKind,
  VehiclePhysicsState,
} from './types';
import {
  groundHeightAt,
  isInOcean,
  PLAY_MAX_X,
  PLAY_MAX_Z,
  PLAY_MIN_X,
  PLAY_MIN_Z,
  STUNT_RAMPS,
} from './worldData';

export interface VehicleHandling {
  maxSpeed: number; // m/s (~2.237 mph per m/s)
  accel: number; // m/s^2
  brakeDecel: number;
  reverseMax: number;
  turnRate: number; // rad/s base
  gripLateral: number; // normal lateral damping
  driftGrip: number; // lateral damping under handbrake
  drag: number;
  nitroMult: number;
  length: number;
  width: number;
  radius: number;
}

export const VEHICLE_HANDLING: Record<VehicleKind, VehicleHandling> = {
  gt: {
    maxSpeed: 48, // ~107 mph arcade-real
    accel: 24,
    brakeDecel: 34,
    reverseMax: 15,
    turnRate: 2.35,
    gripLateral: 8.6,
    driftGrip: 2.1,
    drag: 0.34,
    nitroMult: 1.48,
    length: 4.5,
    width: 2.05,
    radius: 1.6,
  },
  cabrio: {
    maxSpeed: 44,
    accel: 21,
    brakeDecel: 32,
    reverseMax: 14,
    turnRate: 2.5,
    gripLateral: 8.2,
    driftGrip: 2.3,
    drag: 0.36,
    nitroMult: 1.42,
    length: 4.3,
    width: 2.0,
    radius: 1.55,
  },
  muscle: {
    maxSpeed: 43,
    accel: 22.5,
    brakeDecel: 28,
    reverseMax: 14,
    turnRate: 2.2,
    gripLateral: 7.0,
    driftGrip: 1.75,
    drag: 0.38,
    nitroMult: 1.45,
    length: 4.7,
    width: 2.1,
    radius: 1.65,
  },
  suv: {
    maxSpeed: 36,
    accel: 16.5,
    brakeDecel: 26,
    reverseMax: 12,
    turnRate: 1.95,
    gripLateral: 6.8,
    driftGrip: 2.4,
    drag: 0.44,
    nitroMult: 1.32,
    length: 4.85,
    width: 2.2,
    radius: 1.8,
  },
  police: {
    maxSpeed: 45,
    accel: 23,
    brakeDecel: 33,
    reverseMax: 15,
    turnRate: 2.4,
    gripLateral: 8.5,
    driftGrip: 2.0,
    drag: 0.35,
    nitroMult: 1.4,
    length: 4.65,
    width: 2.1,
    radius: 1.65,
  },
};

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function createVehicleState(def: {
  id: string;
  kind: VehicleKind;
  name: string;
  x: number;
  z: number;
  yaw: number;
  color: string;
  accent: string;
}): VehiclePhysicsState {
  const h = VEHICLE_HANDLING[def.kind];
  const y = groundHeightAt(def.x, def.z);
  return {
    id: def.id,
    kind: def.kind,
    name: def.name,
    x: def.x,
    y,
    z: def.z,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: def.yaw,
    steerAngle: 0,
    speed: 0,
    lateralSpeed: 0,
    wheelSpin: 0,
    pitch: 0,
    roll: 0,
    pitchVel: 0,
    rollVel: 0,
    grounded: true,
    airTime: 0,
    handbraking: false,
    braking: false,
    drifting: false,
    driftTime: 0,
    nitro: 100,
    nitroActive: false,
    hp: 100,
    maxHp: 100,
    gear: 1,
    rpm: 0.15,
    radius: h.radius,
    length: h.length,
    width: h.width,
    color: def.color,
    accent: def.accent,
    sirenOn: false,
  };
}

/** Resolve solid collision between a circle (actor/vehicle) and an axis-aligned bounding box. */
export function resolveCircleAABB(
  cx: number,
  cz: number,
  radius: number,
  box: AABB
): CollisionHit {
  const closestX = clamp(cx, box.minX, box.maxX);
  const closestZ = clamp(cz, box.minZ, box.maxZ);
  const dx = cx - closestX;
  const dz = cz - closestZ;
  const distSq = dx * dx + dz * dz;
  if (distSq >= radius * radius) {
    return { hit: false, nx: 0, nz: 0, penetration: 0 };
  }
  if (distSq > 1e-8) {
    const dist = Math.sqrt(distSq);
    return {
      hit: true,
      nx: dx / dist,
      nz: dz / dist,
      penetration: radius - dist,
    };
  }
  // Center is inside box: push out through nearest face
  const dLeft = Math.abs(cx - box.minX);
  const dRight = Math.abs(box.maxX - cx);
  const dTop = Math.abs(cz - box.minZ);
  const dBot = Math.abs(box.maxZ - cz);
  const m = Math.min(dLeft, dRight, dTop, dBot);
  if (m === dLeft) return { hit: true, nx: -1, nz: 0, penetration: dLeft + radius };
  if (m === dRight) return { hit: true, nx: 1, nz: 0, penetration: dRight + radius };
  if (m === dTop) return { hit: true, nx: 0, nz: -1, penetration: dTop + radius };
  return { hit: true, nx: 0, nz: 1, penetration: dBot + radius };
}

/** Resolve circle-circle bounce between two solid actors/vehicles. */
export function resolveCircleCircle(
  ax: number,
  az: number,
  ar: number,
  bx: number,
  bz: number,
  br: number
): CollisionHit {
  const dx = ax - bx;
  const dz = az - bz;
  const minD = ar + br;
  const distSq = dx * dx + dz * dz;
  if (distSq >= minD * minD) {
    return { hit: false, nx: 0, nz: 0, penetration: 0 };
  }
  if (distSq < 1e-8) {
    return { hit: true, nx: 1, nz: 0, penetration: minD };
  }
  const dist = Math.sqrt(distSq);
  return {
    hit: true,
    nx: dx / dist,
    nz: dz / dist,
    penetration: minD - dist,
  };
}

export interface VehicleStepResult {
  impactStrength: number;
  landedStuntAirTime: number;
  justLaunched: boolean;
}

/** Advances realistic arcade-sim vehicle physics for one clamped timestep. */
export function stepVehiclePhysics(
  v: VehiclePhysicsState,
  input: {
    throttle: number; // -1..1
    steer: number; // -1 (right) .. +1 (left)
    handbrake: boolean;
    nitro: boolean;
  },
  dt: number,
  colliders: AABB[]
): VehicleStepResult {
  const h = VEHICLE_HANDLING[v.kind];
  const prevY = v.y;
  const prevGrounded = v.grounded;

  // Forward (yaw=0 faces -Z) and Right (+X) unit vectors
  const sinY = Math.sin(v.yaw);
  const cosY = Math.cos(v.yaw);
  const fx = -sinY;
  const fz = -cosY;
  const rx = cosY;
  const rz = -sinY;

  // Project world velocity into vehicle local frame
  let forwardVel = v.vx * fx + v.vz * fz;
  let rightVel = v.vx * rx + v.vz * rz;

  // Nitro boost logic
  const usingNitro = input.nitro && v.nitro > 1 && input.throttle > 0.1;
  v.nitroActive = usingNitro;
  if (usingNitro) {
    v.nitro = Math.max(0, v.nitro - dt * 28);
  } else {
    v.nitro = Math.min(100, v.nitro + dt * (v.drifting ? 14 : 6.5));
  }

  // Steer smoothing (speed-sensitive Ackermann limit)
  const targetSteer = input.steer * 0.56;
  const steerLerp = 1 - Math.exp(-10 * dt);
  v.steerAngle += (targetSteer - v.steerAngle) * steerLerp;

  let accelCmd = 0;
  v.braking = false;
  v.handbraking = input.handbrake;

  if (v.grounded) {
    if (input.throttle > 0) {
      if (forwardVel < -1.5) {
        accelCmd = h.brakeDecel * input.throttle;
        v.braking = true;
      } else {
        const speedRatio = clamp(forwardVel / (h.maxSpeed * (usingNitro ? h.nitroMult : 1)), 0, 1);
        accelCmd = h.accel * input.throttle * (1 - 0.58 * speedRatio) * (usingNitro ? h.nitroMult : 1);
      }
    } else if (input.throttle < 0) {
      if (forwardVel > 1.5) {
        accelCmd = h.brakeDecel * input.throttle;
        v.braking = true;
      } else {
        accelCmd = h.accel * 0.65 * input.throttle;
      }
    } else {
      // Engine braking / rolling resistance
      accelCmd = -Math.sign(forwardVel) * Math.min(Math.abs(forwardVel) * 2.2, 6.5);
    }

    if (input.handbrake) {
      accelCmd -= Math.sign(forwardVel) * Math.min(Math.abs(forwardVel) * 3.8, 18);
      v.braking = true;
    }

    forwardVel += accelCmd * dt;

    // Aerodynamic drag & top speed cap
    const maxFwd = h.maxSpeed * (usingNitro ? h.nitroMult : 1);
    forwardVel -= forwardVel * Math.abs(forwardVel) * h.drag * 0.012 * dt;
    forwardVel = clamp(forwardVel, -h.reverseMax, maxFwd);

    // Steering angular velocity (smoothly fades near zero speed so car doesn't spin in place)
    const speedMag = Math.abs(forwardVel);
    const speedFactor = clamp(speedMag / 5.5, 0, 1);
    const highSpeedDamp = 1 / (1 + speedMag * 0.024);
    const reverseSign = forwardVel >= -0.2 ? 1 : -1;
    const driftTurnBoost = input.handbrake ? 1.42 : 1.0;
    const yawRate = input.steer * h.turnRate * speedFactor * highSpeedDamp * reverseSign * driftTurnBoost;

    // First write updated forward momentum in the OLD world frame (car inertia!)
    v.vx = fx * forwardVel + rx * rightVel;
    v.vz = fz * forwardVel + rz * rightVel;

    // Rotate the chassis heading while world velocity tries to carry straight
    v.yaw += yawRate * dt;
    const nSin = Math.sin(v.yaw);
    const nCos = Math.cos(v.yaw);
    const nfx = -nSin;
    const nfz = -nCos;
    const nrx = nCos;
    const nrz = -nSin;

    // Re-project world momentum onto the NEW chassis axes to get authentic tire slip angle
    forwardVel = v.vx * nfx + v.vz * nfz;
    rightVel = v.vx * nrx + v.vz * nrz;

    // Lateral tire grip (lower grip under handbrake = silky power slides!)
    const grip = input.handbrake ? h.driftGrip : h.gripLateral;
    rightVel *= Math.exp(-grip * dt);

    // Final world velocity after tire force response
    v.vx = nfx * forwardVel + nrx * rightVel;
    v.vz = nfz * forwardVel + nrz * rightVel;

    // Second-order spring suspension pitch (squat/dive) & roll (cornering tilt)
    const targetPitch = clamp(-accelCmd * 0.0042, -0.1, 0.1);
    const targetRoll = clamp(-yawRate * forwardVel * 0.0026, -0.14, 0.14);
    v.pitchVel += (targetPitch - v.pitch) * 68 * dt;
    v.pitchVel *= Math.exp(-9.5 * dt);
    v.pitch += v.pitchVel * dt;

    v.rollVel += (targetRoll - v.roll) * 62 * dt;
    v.rollVel *= Math.exp(-9.0 * dt);
    v.roll += v.rollVel * dt;
  } else {
    // Airborne drag & gentle nose settle
    v.vx *= Math.exp(-0.22 * dt);
    v.vz *= Math.exp(-0.22 * dt);
    v.pitch *= Math.exp(-1.5 * dt);
    v.roll *= Math.exp(-1.5 * dt);
  }

  // Gravity & integration
  v.vy -= 21.5 * dt;
  v.x += v.vx * dt;
  v.z += v.vz * dt;
  v.y += v.vy * dt;

  // Ramp launch detection (giving extra upward kick when speeding off ramp lip!)
  let justLaunched = false;
  const groundY = groundHeightAt(v.x, v.z);
  const onAnyRamp = isPointOnRamp(v.x, v.z);

  if (v.y <= groundY + 0.04) {
    if (prevGrounded && onAnyRamp && groundY > prevY + 0.02) {
      const rampSlopeVy = (groundY - prevY) / Math.max(dt, 0.004);
      v.vy = Math.max(v.vy, rampSlopeVy);
    } else if (!prevGrounded && v.airTime > 0.35) {
      // Landing suspension compression thump
      v.pitchVel -= 1.2;
    }
    v.y = groundY;
    if (v.vy < 0) v.vy = 0;
    v.grounded = true;
  } else {
    // If vehicle just popped off a ramp lip at high speed, boost lift slightly for exhilarating jumps
    if (prevGrounded && !onAnyRamp && prevY > 0.6 && Math.abs(forwardVel) > 16) {
      v.vy = Math.max(v.vy, Math.min(Math.abs(forwardVel) * 0.34, 14));
      justLaunched = true;
    }
    v.grounded = false;
  }

  let landedStuntAirTime = 0;
  if (!v.grounded) {
    v.airTime += dt;
  } else {
    if (!prevGrounded && v.airTime >= 0.85) {
      landedStuntAirTime = v.airTime;
    }
    v.airTime = 0;
  }

  // Clamp to world boundaries & ocean edge
  let impactStrength = 0;
  if (v.x < PLAY_MIN_X) {
    v.x = PLAY_MIN_X;
    impactStrength = Math.max(impactStrength, Math.abs(v.vx));
    v.vx = Math.abs(v.vx) * 0.3;
  } else if (v.x > PLAY_MAX_X) {
    v.x = PLAY_MAX_X;
    impactStrength = Math.max(impactStrength, Math.abs(v.vx));
    v.vx = -Math.abs(v.vx) * 0.3;
  }
  if (v.z < PLAY_MIN_Z) {
    v.z = PLAY_MIN_Z;
    impactStrength = Math.max(impactStrength, Math.abs(v.vz));
    v.vz = Math.abs(v.vz) * 0.3;
  } else if (v.z > PLAY_MAX_Z) {
    v.z = PLAY_MAX_Z;
    impactStrength = Math.max(impactStrength, Math.abs(v.vz));
    v.vz = -Math.abs(v.vz) * 0.3;
  }

  // Soft ocean surf barrier so player cars never sink invisibly into abyss
  if (isInOcean(v.x, v.z)) {
    v.x -= v.vx * dt * 1.4 + 0.35;
    impactStrength = Math.max(impactStrength, Math.abs(v.vx) * 0.5);
    v.vx *= -0.35;
    v.vz *= 0.8;
    v.y = groundHeightAt(v.x, v.z);
  }

  // Static building AABB collisions
  for (let i = 0; i < colliders.length; i++) {
    const col = resolveCircleAABB(v.x, v.z, v.radius, colliders[i]);
    if (col.hit) {
      v.x += col.nx * col.penetration;
      v.z += col.nz * col.penetration;
      const vn = v.vx * col.nx + v.vz * col.nz;
      if (vn < 0) {
        const hitMag = -vn;
        impactStrength = Math.max(impactStrength, hitMag);
        // Restitution + scraping tangential friction
        v.vx -= (1.32 * vn) * col.nx;
        v.vz -= (1.32 * vn) * col.nz;
        v.vx *= 0.86;
        v.vz *= 0.86;
        if (hitMag > 8) {
          v.hp = Math.max(0, v.hp - hitMag * 0.55);
        }
      }
    }
  }

  // Update telemetry readouts
  v.speed = forwardVel;
  v.lateralSpeed = rightVel;
  v.wheelSpin += (forwardVel / 0.36) * dt;
  v.drifting = v.grounded && Math.abs(rightVel) > 3.6 && Math.abs(forwardVel) > 7.0;
  v.driftTime = v.drifting ? v.driftTime + dt : 0;

  // Automatic 5-speed transmission curve for HUD & engine audio
  if (forwardVel < -1.0) {
    v.gear = 0; // Reverse
    v.rpm = clamp(Math.abs(forwardVel) / h.reverseMax, 0.2, 0.95);
  } else {
    const spdNorm = clamp(forwardVel / h.maxSpeed, 0, 1);
    if (spdNorm < 0.18) {
      v.gear = 1;
      v.rpm = 0.16 + (spdNorm / 0.18) * 0.72;
    } else if (spdNorm < 0.38) {
      v.gear = 2;
      v.rpm = 0.36 + ((spdNorm - 0.18) / 0.2) * 0.56;
    } else if (spdNorm < 0.6) {
      v.gear = 3;
      v.rpm = 0.42 + ((spdNorm - 0.38) / 0.22) * 0.52;
    } else if (spdNorm < 0.82) {
      v.gear = 4;
      v.rpm = 0.46 + ((spdNorm - 0.6) / 0.22) * 0.5;
    } else {
      v.gear = 5;
      v.rpm = 0.5 + ((spdNorm - 0.82) / 0.18) * 0.48;
    }
    if (usingNitro) v.rpm = Math.min(1, v.rpm + 0.14);
  }

  return { impactStrength, landedStuntAirTime, justLaunched };
}

export function isPointOnRamp(x: number, z: number): boolean {
  for (let i = 0; i < STUNT_RAMPS.length; i++) {
    const r = STUNT_RAMPS[i];
    const dx = x - r.x;
    const dz = z - r.z;
    const cos = Math.cos(-r.yaw);
    const sin = Math.sin(-r.yaw);
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;
    if (Math.abs(lx) <= r.width * 0.5 && Math.abs(lz) <= r.length * 0.5) {
      return true;
    }
  }
  return false;
}

/** Responsive third-person on-foot character physics with camera-relative movement & jump. */
export function stepPlayerPhysics(
  p: PlayerPhysicsState,
  input: InputState,
  cameraYaw: number,
  dt: number,
  colliders: AABB[]
): { jumped: boolean; landed: boolean } {
  let moveX = 0;
  let moveZ = 0;
  const sinC = Math.sin(cameraYaw);
  const cosC = Math.cos(cameraYaw);
  // camera forward is (-sinC, -cosC), camera right is (cosC, -sinC)
  if (input.forward) {
    moveX -= sinC;
    moveZ -= cosC;
  }
  if (input.backward) {
    moveX += sinC;
    moveZ += cosC;
  }
  if (input.right) {
    moveX += cosC;
    moveZ -= sinC;
  }
  if (input.left) {
    moveX -= cosC;
    moveZ += sinC;
  }

  const moveLen = Math.hypot(moveX, moveZ);
  const moving = moveLen > 0.01;
  if (moving) {
    moveX /= moveLen;
    moveZ /= moveLen;
  }

  const wantsSprint = input.sprint && moving && p.stamina > 2;
  if (wantsSprint) {
    p.stamina = Math.max(0, p.stamina - dt * 22);
  } else {
    p.stamina = Math.min(100, p.stamina + dt * (moving ? 9 : 20));
  }

  const topSpeed = wantsSprint ? 10.6 : 6.2;
  const targetVx = moveX * topSpeed;
  const targetVz = moveZ * topSpeed;
  const accelRate = p.grounded ? 15 : 5.5;
  const damp = 1 - Math.exp(-accelRate * dt);
  p.vx += (targetVx - p.vx) * damp;
  p.vz += (targetVz - p.vz) * damp;

  if (moving) {
    const desiredYaw = Math.atan2(-moveX, -moveZ);
    let diff = desiredYaw - p.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    p.yaw += diff * (1 - Math.exp(-14 * dt));
  }

  // Coyote time + edge-triggered jump
  if (p.grounded) {
    p.coyoteTimer = 0.1;
  } else {
    p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
  }

  let jumped = false;
  if (input.jumpJustPressed && p.coyoteTimer > 0) {
    p.vy = 8.4;
    p.grounded = false;
    p.coyoteTimer = 0;
    p.squashY = 1.18;
    jumped = true;
  }

  // Gravity & integration
  const prevGrounded = p.grounded;
  p.vy -= 22.0 * dt;
  p.x += p.vx * dt;
  p.z += p.vz * dt;
  p.y += p.vy * dt;

  // World & water clamping
  p.x = clamp(p.x, PLAY_MIN_X, PLAY_MAX_X);
  p.z = clamp(p.z, PLAY_MIN_Z, PLAY_MAX_Z);
  if (isInOcean(p.x, p.z)) {
    p.x -= 0.45;
    p.vx = Math.min(0, p.vx);
  }

  // Building collisions
  for (let i = 0; i < colliders.length; i++) {
    const hit = resolveCircleAABB(p.x, p.z, p.radius, colliders[i]);
    if (hit.hit) {
      p.x += hit.nx * hit.penetration;
      p.z += hit.nz * hit.penetration;
    }
  }

  const gy = groundHeightAt(p.x, p.z);
  let landed = false;
  if (p.y <= gy) {
    if (!prevGrounded && p.vy < -3) {
      p.squashY = 0.8;
      landed = true;
    }
    p.y = gy;
    p.vy = 0;
    p.grounded = true;
  } else {
    p.grounded = false;
  }

  // Spring squash-and-stretch back to 1.0
  p.squashVel += (1 - p.squashY) * 140 * dt;
  p.squashVel *= Math.exp(-14 * dt);
  p.squashY = clamp(p.squashY + p.squashVel * dt, 0.72, 1.26);

  // Sync walk animation phase to real ground distance traveled
  if (p.grounded) {
    p.walkDist += Math.hypot(p.vx, p.vz) * dt;
  }

  return { jumped, landed };
}

/** Wanted Heat escalation & evasion decay state helper. */
export function stepHeatState(
  heat: number,
  evasionTimer: number,
  policeNearby: boolean,
  dt: number
): { heat: number; stars: number; evasionTimer: number; evading: boolean } {
  let nextHeat = clamp(heat, 0, 5);
  let nextEvasion = evasionTimer;
  const evading = nextHeat > 0.05 && !policeNearby;

  if (nextHeat > 0) {
    if (policeNearby) {
      nextEvasion = 0;
    } else {
      nextEvasion += dt;
      if (nextEvasion > 3.5) {
        nextHeat = Math.max(0, nextHeat - dt * 0.24);
      }
    }
  } else {
    nextEvasion = 0;
  }

  const stars = nextHeat < 0.25 ? 0 : Math.min(5, Math.ceil(nextHeat));
  return { heat: nextHeat, stars, evasionTimer: nextEvasion, evading };
}
