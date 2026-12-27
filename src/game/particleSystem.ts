import * as THREE from 'three';

/**
 * Zero-allocation typed-array pooled GPU point-sprite particle system:
 * - Additive pool: fire, sparks, muzzle flash bursts, embers
 * - Alpha pool: smoke, drift tire smoke, ambient floating coastal dust
 * - Rain streak pool: camera-anchored slanted GPU falling rain
 */
interface PointPool {
  points: THREE.Points;
  geo: THREE.BufferGeometry;
  mat: THREE.ShaderMaterial;
  count: number;
  cursor: number;
  pos: Float32Array;
  vel: Float32Array;
  color: Float32Array;
  size: Float32Array;
  age: Float32Array;
  life: Float32Array;
  drag: Float32Array;
  gravity: Float32Array;
}

function createPointPool(
  count: number,
  blending: THREE.Blending,
  softness: number
): PointPool {
  const pos = new Float32Array(count * 3);
  const vel = new Float32Array(count * 3);
  const color = new Float32Array(count * 3);
  const size = new Float32Array(count);
  const age = new Float32Array(count);
  const life = new Float32Array(count);
  const drag = new Float32Array(count);
  const gravity = new Float32Array(count);
  const alpha = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    pos[i * 3 + 1] = -9999;
    life[i] = -1;
    alpha[i] = 0;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aColor', new THREE.BufferAttribute(color, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1));

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending,
    uniforms: {
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uSoftness: { value: softness },
    },
    vertexShader: `
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aAlpha;
      varying vec3 vColor;
      varying float vAlpha;
      uniform float uPixelRatio;
      void main() {
        vColor = aColor;
        vAlpha = aAlpha;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float dist = max(1.0, -mv.z);
        gl_PointSize = clamp(aSize * uPixelRatio * 290.0 / dist, 0.0, 96.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vAlpha;
      uniform float uSoftness;
      void main() {
        if (vAlpha <= 0.002) discard;
        vec2 p = gl_PointCoord - 0.5;
        float d = length(p) * 2.0;
        if (d > 1.0) discard;
        float falloff = pow(1.0 - d, uSoftness);
        gl_FragColor = vec4(vColor, vAlpha * falloff);
      }
    `,
  });

  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return { points, geo, mat, count, cursor: 0, pos, vel, color, size, age, life, drag, gravity };
}

export class GpuParticleSystem {
  public readonly group = new THREE.Group();
  private additive: PointPool;
  private alpha: PointPool;
  private rainLines: THREE.LineSegments;
  private rainPos: Float32Array;
  private rainSpeed: Float32Array;
  private rainCount: number;
  private rainEnabled = false;
  private dustAccum = 0;

  constructor(isSoftwareGl: boolean) {
    this.additive = createPointPool(isSoftwareGl ? 240 : 640, THREE.AdditiveBlending, 1.65);
    this.alpha = createPointPool(isSoftwareGl ? 240 : 640, THREE.NormalBlending, 2.2);
    this.group.add(this.additive.points);
    this.group.add(this.alpha.points);

    // Pooled GPU slanted rain streaks (line segments around camera)
    this.rainCount = isSoftwareGl ? 280 : 900;
    this.rainPos = new Float32Array(this.rainCount * 6);
    this.rainSpeed = new Float32Array(this.rainCount);
    for (let i = 0; i < this.rainCount; i++) {
      const rx = (Math.random() - 0.5) * 72;
      const ry = Math.random() * 28;
      const rz = (Math.random() - 0.5) * 72;
      const spd = 22 + Math.random() * 14;
      this.rainSpeed[i] = spd;
      const o = i * 6;
      this.rainPos[o] = rx;
      this.rainPos[o + 1] = ry;
      this.rainPos[o + 2] = rz;
      this.rainPos[o + 3] = rx - 0.14;
      this.rainPos[o + 4] = ry - 1.05;
      this.rainPos[o + 5] = rz - 0.08;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPos, 3));
    const rainMat = new THREE.LineBasicMaterial({
      color: 0xc2e2ff,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(rainGeo, rainMat);
    this.rainLines.visible = false;
    this.rainLines.frustumCulled = false;
    this.group.add(this.rainLines);
  }

  public setRainEnabled(enabled: boolean): void {
    this.rainEnabled = enabled;
    this.rainLines.visible = enabled;
  }

  private emitTo(
    pool: PointPool,
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    r: number,
    g: number,
    b: number,
    size: number,
    life: number,
    drag: number,
    gravity: number
  ): void {
    const i = pool.cursor;
    pool.cursor = (pool.cursor + 1) % pool.count;
    const i3 = i * 3;
    pool.pos[i3] = x;
    pool.pos[i3 + 1] = y;
    pool.pos[i3 + 2] = z;
    pool.vel[i3] = vx;
    pool.vel[i3 + 1] = vy;
    pool.vel[i3 + 2] = vz;
    pool.color[i3] = r;
    pool.color[i3 + 1] = g;
    pool.color[i3 + 2] = b;
    pool.size[i] = size;
    pool.age[i] = 0;
    pool.life[i] = life;
    pool.drag[i] = drag;
    pool.gravity[i] = gravity;
    (pool.geo.attributes.aAlpha as THREE.BufferAttribute).setX(i, 1.0);
  }

  public spawnSmoke(x: number, y: number, z: number, vx: number, vy: number, vz: number, size = 0.55, brightness = 0.72): void {
    this.emitTo(this.alpha, x, y, z, vx, vy, vz, brightness, brightness * 0.98, brightness * 0.95, size, 0.9 + Math.random() * 0.7, 1.8, -0.8);
  }

  public spawnSpark(x: number, y: number, z: number, vx: number, vy: number, vz: number, size = 0.16): void {
    // HDR > 1.0 values trigger crisp UnrealBloom sparks!
    this.emitTo(this.additive, x, y, z, vx, vy, vz, 3.2, 1.75, 0.45, size, 0.25 + Math.random() * 0.3, 1.2, 12.0);
  }

  public spawnFire(x: number, y: number, z: number, vx: number, vy: number, vz: number, size = 0.34): void {
    this.emitTo(this.additive, x, y, z, vx, vy, vz, 2.8, 1.05, 0.2, size, 0.22 + Math.random() * 0.28, 2.4, -2.5);
  }

  public spawnMuzzleBurst(x: number, y: number, z: number, dx: number, dy: number, dz: number): void {
    for (let i = 0; i < 8; i++) {
      const spread = 0.38;
      const vx = dx * (8 + Math.random() * 11) + (Math.random() - 0.5) * spread * 10;
      const vy = dy * (8 + Math.random() * 11) + (Math.random() - 0.5) * spread * 10;
      const vz = dz * (8 + Math.random() * 11) + (Math.random() - 0.5) * spread * 10;
      this.emitTo(this.additive, x, y, z, vx, vy, vz, 3.4, 2.1, 0.65, 0.18 + Math.random() * 0.12, 0.08 + Math.random() * 0.09, 4.5, 1.2);
    }
    this.spawnSmoke(x, y, z, dx * 2.2 + (Math.random() - 0.5) * 0.6, 0.9, dz * 2.2 + (Math.random() - 0.5) * 0.6, 0.42, 0.65);
  }

  public spawnImpactBurst(x: number, y: number, z: number, nx: number, ny: number, nz: number): void {
    for (let i = 0; i < 10; i++) {
      this.spawnSpark(
        x,
        y,
        z,
        nx * (4 + Math.random() * 8) + (Math.random() - 0.5) * 7,
        ny * (4 + Math.random() * 7) + Math.random() * 5,
        nz * (4 + Math.random() * 8) + (Math.random() - 0.5) * 7,
        0.13 + Math.random() * 0.08
      );
    }
    this.spawnSmoke(x, y + 0.1, z, nx * 0.8, 1.2, nz * 0.8, 0.45, 0.58);
  }

  /** Generic legacy-compatible burst helper. */
  public spawnGeneric(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    colorHex: number,
    size: number,
    life: number
  ): void {
    const r = ((colorHex >> 16) & 255) / 255;
    const g = ((colorHex >> 8) & 255) / 255;
    const b = (colorHex & 255) / 255;
    const isBright = r + g > 1.3;
    if (isBright) {
      this.emitTo(this.additive, x, y, z, vx, vy, vz, r * 2.2, g * 2.0, b * 1.4, size * 0.9, life, 1.5, 6.0);
    } else {
      this.emitTo(this.alpha, x, y, z, vx, vy, vz, r, g, b, size * 1.6, life, 1.8, -0.6);
    }
  }

  private stepPool(pool: PointPool, dt: number): void {
    const alphaAttr = pool.geo.attributes.aAlpha as THREE.BufferAttribute;
    const posAttr = pool.geo.attributes.position as THREE.BufferAttribute;
    const colorAttr = pool.geo.attributes.aColor as THREE.BufferAttribute;
    const sizeAttr = pool.geo.attributes.aSize as THREE.BufferAttribute;

    let dirty = false;
    for (let i = 0; i < pool.count; i++) {
      const lf = pool.life[i];
      if (lf <= 0) continue;
      dirty = true;
      const age = pool.age[i] + dt;
      pool.age[i] = age;
      if (age >= lf) {
        pool.life[i] = -1;
        pool.pos[i * 3 + 1] = -9999;
        alphaAttr.setX(i, 0);
        continue;
      }
      const i3 = i * 3;
      const damp = Math.exp(-pool.drag[i] * dt);
      pool.vel[i3] *= damp;
      pool.vel[i3 + 1] = pool.vel[i3 + 1] * damp - pool.gravity[i] * dt;
      pool.vel[i3 + 2] *= damp;
      pool.pos[i3] += pool.vel[i3] * dt;
      pool.pos[i3 + 1] += pool.vel[i3 + 1] * dt;
      pool.pos[i3 + 2] += pool.vel[i3 + 2] * dt;

      const t = age / lf;
      const fade = (1 - t) * (1 - t);
      alphaAttr.setX(i, fade * 0.92);
    }
    if (dirty) {
      posAttr.needsUpdate = true;
      alphaAttr.needsUpdate = true;
      colorAttr.needsUpdate = true;
      sizeAttr.needsUpdate = true;
    }
  }

  public update(dt: number, camPos: THREE.Vector3, isNight: boolean): void {
    // Spawn subtle ambient golden dust motes floating in the sunbeams near camera
    this.dustAccum += dt;
    if (this.dustAccum >= 0.08 && !this.rainEnabled) {
      this.dustAccum = 0;
      const rx = camPos.x + (Math.random() - 0.5) * 28;
      const ry = Math.max(0.6, camPos.y - 3 + Math.random() * 9);
      const rz = camPos.z + (Math.random() - 0.5) * 28;
      const c = isNight ? 0.52 : 0.95;
      this.emitTo(
        this.alpha,
        rx,
        ry,
        rz,
        (Math.random() - 0.5) * 0.5,
        0.15 + Math.random() * 0.25,
        (Math.random() - 0.5) * 0.5,
        c,
        c * 0.92,
        c * 0.78,
        0.09 + Math.random() * 0.08,
        2.6,
        0.3,
        -0.02
      );
    }

    this.stepPool(this.additive, dt);
    this.stepPool(this.alpha, dt);

    if (this.rainEnabled) {
      this.rainLines.position.set(camPos.x, 0, camPos.z);
      const posAttr = this.rainLines.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < this.rainCount; i++) {
        const o = i * 6;
        let y = this.rainPos[o + 1] - this.rainSpeed[i] * dt;
        let x = this.rainPos[o] - 2.6 * dt;
        let z = this.rainPos[o + 2] - 1.4 * dt;
        if (y < -1) {
          y = 24 + Math.random() * 8;
          x = (Math.random() - 0.5) * 72;
          z = (Math.random() - 0.5) * 72;
        }
        this.rainPos[o] = x;
        this.rainPos[o + 1] = y;
        this.rainPos[o + 2] = z;
        this.rainPos[o + 3] = x - 0.14;
        this.rainPos[o + 4] = y - 1.15;
        this.rainPos[o + 5] = z - 0.08;
      }
      posAttr.needsUpdate = true;
    }
  }

  public dispose(): void {
    this.additive.geo.dispose();
    this.additive.mat.dispose();
    this.alpha.geo.dispose();
    this.alpha.mat.dispose();
    this.rainLines.geometry.dispose();
    (this.rainLines.material as THREE.Material).dispose();
  }
}
