import * as THREE from 'three';
import type { PbrMaterialMaps, PbrTextureLibrary } from './pbrTextures';
import type { WeaponId } from './types';

function makePbrMat(
  set: PbrMaterialMaps,
  tintHex: number,
  repeatX = 1,
  repeatY = 1,
  roughScale = 1.0,
  metalScale = 1.0,
  envIntensity = 0.85
): THREE.MeshStandardMaterial {
  const clone = (t: THREE.DataTexture): THREE.DataTexture => {
    const c = t.clone();
    c.repeat.set(repeatX, repeatY);
    c.needsUpdate = true;
    return c;
  };
  return new THREE.MeshStandardMaterial({
    color: tintHex,
    map: clone(set.map),
    normalMap: clone(set.normalMap),
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughnessMap: clone(set.roughnessMap),
    metalnessMap: clone(set.metalnessMap),
    aoMap: clone(set.aoMap),
    aoMapIntensity: 0.75,
    roughness: roughScale,
    metalness: metalScale,
    envMapIntensity: envIntensity,
  });
}

export interface WeaponRig {
  group: THREE.Group;
  muzzlePoint: THREE.Object3D;
  flashMesh: THREE.Mesh;
  magazine: THREE.Mesh;
  bolt: THREE.Mesh;
  id: WeaponId;
}

/** Builds a detailed multi-part PBR weapon using gunmetal, knurled polymer & carved walnut wood maps. */
export function createPbrWeapon(id: WeaponId, pbr: PbrTextureLibrary): WeaponRig {
  const group = new THREE.Group();
  const metalMat = makePbrMat(pbr.gunmetal, 0xd4dbe4, 1, 1, 1.15, 0.58, 0.62);
  const darkMetalMat = makePbrMat(pbr.gunmetal, 0x6b7480, 1, 1, 1.25, 0.48, 0.52);
  const polyMat = makePbrMat(pbr.polymer, 0xffffff, 2, 2, 1.0, 0.15, 0.5);
  const woodMat = makePbrMat(pbr.walnutWood, 0xffffff, 1, 1, 0.95, 0.05, 0.65);

  const muzzlePoint = new THREE.Object3D();
  let magazine: THREE.Mesh;
  let bolt: THREE.Mesh;

  if (id === 'carbine') {
    // Upper & lower receiver
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.095, 0.36), metalMat);
    receiver.position.set(0, 0.02, -0.04);
    receiver.castShadow = true;
    group.add(receiver);

    // Carved walnut stock & grip accents
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.115, 0.28), woodMat);
    stock.position.set(0, -0.005, 0.26);
    stock.rotation.x = 0.08;
    group.add(stock);

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.14, 0.065), polyMat);
    grip.position.set(0, -0.09, 0.065);
    grip.rotation.x = 0.32;
    group.add(grip);

    // Knurled handguard + picatinny top rail
    const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.072, 0.28), polyMat);
    handguard.position.set(0, 0.02, -0.34);
    group.add(handguard);

    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.018, 0.56), darkMetalMat);
    rail.position.set(0, 0.075, -0.18);
    group.add(rail);

    // Red-dot holographic optic housing + glowing reticle glass
    const optic = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.048, 0.085), darkMetalMat);
    optic.position.set(0, 0.105, -0.06);
    group.add(optic);
    const lens = new THREE.Mesh(
      new THREE.PlaneGeometry(0.036, 0.03),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
    );
    lens.position.set(0, 0.108, -0.06);
    group.add(lens);

    // Fluted barrel + flash hider
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.017, 0.46, 10), metalMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.032, -0.44);
    group.add(barrel);

    const muzzleBrake = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.055, 8), darkMetalMat);
    muzzleBrake.rotation.x = Math.PI / 2;
    muzzleBrake.position.set(0, 0.032, -0.68);
    group.add(muzzleBrake);

    // Removable curved magazine
    magazine = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.19, 0.075), darkMetalMat);
    magazine.position.set(0, -0.095, -0.14);
    magazine.rotation.x = -0.18;
    group.add(magazine);

    // Animated reciprocating charging bolt
    bolt = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.026, 0.08), metalMat);
    bolt.position.set(0.034, 0.036, -0.04);
    group.add(bolt);

    muzzlePoint.position.set(0, 0.032, -0.74);
  } else {
    // Tactical Sidearm Pistol
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.052, 0.24), polyMat);
    frame.position.set(0, -0.01, -0.04);
    group.add(frame);

    bolt = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.048, 0.25), metalMat);
    bolt.position.set(0, 0.032, -0.045);
    group.add(bolt);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.012, 0.22, 8), darkMetalMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.035, -0.1);
    group.add(barrel);

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.135, 0.062), woodMat);
    grip.position.set(0, -0.08, 0.05);
    grip.rotation.x = 0.26;
    group.add(grip);

    magazine = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.125, 0.048), darkMetalMat);
    magazine.position.set(0, -0.09, 0.05);
    magazine.rotation.x = 0.26;
    group.add(magazine);

    // Tritium glowing night sights
    const sight = new THREE.Mesh(
      new THREE.BoxGeometry(0.01, 0.012, 0.012),
      new THREE.MeshBasicMaterial({ color: 0x4ade80 })
    );
    sight.position.set(0, 0.062, -0.155);
    group.add(sight);

    muzzlePoint.position.set(0, 0.035, -0.24);
  }
  group.add(muzzlePoint);

  // HDR emissive muzzle flash starburst decal (> 2.5 intensity so bloom pops!)
  const flashMat = new THREE.MeshBasicMaterial({
    map: pbr.muzzleFlash,
    color: new THREE.Color(3.6, 2.2, 0.9),
    transparent: true,
    opacity: 0.96,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const flashGeo = new THREE.PlaneGeometry(id === 'carbine' ? 0.42 : 0.28, id === 'carbine' ? 0.42 : 0.28);
  const flashMesh = new THREE.Mesh(flashGeo, flashMat);
  flashMesh.position.copy(muzzlePoint.position);
  flashMesh.visible = false;
  const cross = new THREE.Mesh(flashGeo, flashMat);
  cross.rotation.y = Math.PI / 2;
  flashMesh.add(cross);
  group.add(flashMesh);

  return { group, muzzlePoint, flashMesh, magazine, bolt, id };
}

export type HumanoidClipName = 'idle' | 'walk' | 'run' | 'aim' | 'fire' | 'reload' | 'ragdoll';

export interface SkinnedHumanoidRig {
  group: THREE.Group;
  skinnedMesh: THREE.SkinnedMesh;
  skeleton: THREE.Skeleton;
  mixer: THREE.AnimationMixer;
  actions: Record<HumanoidClipName, THREE.AnimationAction>;
  activeClip: HumanoidClipName;
  bones: {
    root: THREE.Bone;
    spine: THREE.Bone;
    head: THREE.Bone;
    leftArm: THREE.Bone;
    rightArm: THREE.Bone;
    leftLeg: THREE.Bone;
    rightLeg: THREE.Bone;
  };
  playClip: (name: HumanoidClipName, fadeSec?: number) => void;
  update: (dt: number) => void;
  dispose: () => void;
}

/**
 * True rigged SkinnedMesh humanoid built with a 7-bone THREE.Skeleton, procedural vertex-colored
 * skin tone / hair / beard / clothing variation, and full AnimationMixer clip set:
 * idle, walk, run, aim, fire, reload, ragdoll.
 */
export function createSkinnedHumanoid(opts: {
  skinHex: number;
  shirtHex: number;
  pantsHex: number;
  hairHex: number;
  hasBeard?: boolean;
}): SkinnedHumanoidRig {
  const root = new THREE.Bone();
  root.name = 'root';
  root.position.set(0, 0.96, 0);

  const spine = new THREE.Bone();
  spine.name = 'spine';
  spine.position.set(0, 0.25, 0);
  root.add(spine);

  const head = new THREE.Bone();
  head.name = 'head';
  head.position.set(0, 0.42, 0);
  spine.add(head);

  const leftArm = new THREE.Bone();
  leftArm.name = 'leftArm';
  leftArm.position.set(-0.27, 0.28, 0);
  spine.add(leftArm);

  const rightArm = new THREE.Bone();
  rightArm.name = 'rightArm';
  rightArm.position.set(0.27, 0.28, 0);
  spine.add(rightArm);

  const leftLeg = new THREE.Bone();
  leftLeg.name = 'leftLeg';
  leftLeg.position.set(-0.11, -0.05, 0);
  root.add(leftLeg);

  const rightLeg = new THREE.Bone();
  rightLeg.name = 'rightLeg';
  rightLeg.position.set(0.11, -0.05, 0);
  root.add(rightLeg);

  const boneList = [root, spine, head, leftArm, rightArm, leftLeg, rightLeg]; // indices 0..6

  // Build single merged skinned BufferGeometry with per-part vertex colors & skin weights!
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const skinIndices: number[] = [];
  const skinWeights: number[] = [];
  const indices: number[] = [];

  const pushBox = (
    w: number,
    h: number,
    d: number,
    ox: number,
    oy: number,
    oz: number,
    boneIdx: number,
    hex: number
  ) => {
    const g = new THREE.BoxGeometry(w, h, d);
    g.translate(ox, oy, oz);
    const nonIdx = g.toNonIndexed();
    const pos = nonIdx.attributes.position;
    const nor = nonIdx.attributes.normal;
    const c = new THREE.Color(hex);
    const baseVert = positions.length / 3;
    for (let i = 0; i < pos.count; i++) {
      positions.push(pos.getX(i), pos.getY(i), pos.getZ(i));
      normals.push(nor.getX(i), nor.getY(i), nor.getZ(i));
      colors.push(c.r, c.g, c.b);
      skinIndices.push(boneIdx, 0, 0, 0);
      skinWeights.push(1, 0, 0, 0);
      indices.push(baseVert + i);
    }
    g.dispose();
    nonIdx.dispose();
  };

  // Torso (spine=1)
  pushBox(0.38, 0.56, 0.22, 0, 1.24, 0, 1, opts.shirtHex);
  // Pelvis (root=0)
  pushBox(0.34, 0.16, 0.2, 0, 0.94, 0, 0, opts.pantsHex);
  // Head + Hair + optional Beard (head=2)
  pushBox(0.24, 0.26, 0.24, 0, 1.66, 0, 2, opts.skinHex);
  pushBox(0.255, 0.09, 0.255, 0, 1.77, 0.01, 2, opts.hairHex);
  if (opts.hasBeard) {
    pushBox(0.22, 0.1, 0.11, 0, 1.56, -0.09, 2, opts.hairHex);
  }
  // Arms (left=3, right=4)
  pushBox(0.11, 0.52, 0.11, -0.27, 1.26, 0, 3, opts.skinHex);
  pushBox(0.125, 0.22, 0.125, -0.27, 1.4, 0, 3, opts.shirtHex);
  pushBox(0.11, 0.52, 0.11, 0.27, 1.26, 0, 4, opts.skinHex);
  pushBox(0.125, 0.22, 0.125, 0.27, 1.4, 0, 4, opts.shirtHex);
  // Legs + Boots (left=5, right=6)
  pushBox(0.14, 0.78, 0.14, -0.11, 0.48, 0, 5, opts.pantsHex);
  pushBox(0.145, 0.12, 0.21, -0.11, 0.06, -0.03, 5, 0x1a1d24);
  pushBox(0.14, 0.78, 0.14, 0.11, 0.48, 0, 6, opts.pantsHex);
  pushBox(0.145, 0.12, 0.21, 0.11, 0.06, -0.03, 6, 0x1a1d24);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  geo.setIndex(indices);

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.72,
    metalness: 0.06,
  });

  const skinnedMesh = new THREE.SkinnedMesh(geo, mat);
  skinnedMesh.castShadow = true;
  skinnedMesh.receiveShadow = true;
  const skeleton = new THREE.Skeleton(boneList);
  skinnedMesh.add(root);
  skinnedMesh.bind(skeleton);

  const group = new THREE.Group();
  group.add(skinnedMesh);

  // Build AnimationClips for idle, walk, run, aim, fire, reload, ragdoll
  const quatTrack = (boneName: string, times: number[], eulers: [number, number, number][]): THREE.QuaternionKeyframeTrack => {
    const vals: number[] = [];
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    for (const [rx, ry, rz] of eulers) {
      e.set(rx, ry, rz);
      q.setFromEuler(e);
      vals.push(q.x, q.y, q.z, q.w);
    }
    return new THREE.QuaternionKeyframeTrack(`${boneName}.quaternion`, times, vals);
  };

  const clips: Record<HumanoidClipName, THREE.AnimationClip> = {
    idle: new THREE.AnimationClip('idle', 2.0, [
      quatTrack('spine', [0, 1, 2], [[0.02, 0, 0], [-0.02, 0, 0], [0.02, 0, 0]]),
      quatTrack('leftArm', [0, 1, 2], [[0.05, 0, -0.05], [-0.03, 0, -0.05], [0.05, 0, -0.05]]),
      quatTrack('rightArm', [0, 1, 2], [[-0.03, 0, 0.05], [0.05, 0, 0.05], [-0.03, 0, 0.05]]),
    ]),
    walk: new THREE.AnimationClip('walk', 0.9, [
      quatTrack('leftLeg', [0, 0.45, 0.9], [[0.5, 0, 0], [-0.5, 0, 0], [0.5, 0, 0]]),
      quatTrack('rightLeg', [0, 0.45, 0.9], [[-0.5, 0, 0], [0.5, 0, 0], [-0.5, 0, 0]]),
      quatTrack('leftArm', [0, 0.45, 0.9], [[-0.4, 0, 0], [0.4, 0, 0], [-0.4, 0, 0]]),
      quatTrack('rightArm', [0, 0.45, 0.9], [[0.4, 0, 0], [-0.4, 0, 0], [0.4, 0, 0]]),
    ]),
    run: new THREE.AnimationClip('run', 0.56, [
      quatTrack('spine', [0, 0.28, 0.56], [[-0.14, 0, 0], [-0.14, 0.06, 0], [-0.14, 0, 0]]),
      quatTrack('leftLeg', [0, 0.28, 0.56], [[0.85, 0, 0], [-0.85, 0, 0], [0.85, 0, 0]]),
      quatTrack('rightLeg', [0, 0.28, 0.56], [[-0.85, 0, 0], [0.85, 0, 0], [-0.85, 0, 0]]),
      quatTrack('leftArm', [0, 0.28, 0.56], [[-0.8, 0, 0], [0.75, 0, 0], [-0.8, 0, 0]]),
      quatTrack('rightArm', [0, 0.28, 0.56], [[0.75, 0, 0], [-0.8, 0, 0], [0.75, 0, 0]]),
    ]),
    aim: new THREE.AnimationClip('aim', 0.4, [
      quatTrack('rightArm', [0, 0.4], [[1.48, 0, -0.08], [1.48, 0, -0.08]]),
      quatTrack('leftArm', [0, 0.4], [[1.35, 0.28, 0], [1.35, 0.28, 0]]),
      quatTrack('spine', [0, 0.4], [[0, -0.14, 0], [0, -0.14, 0]]),
    ]),
    fire: new THREE.AnimationClip('fire', 0.14, [
      quatTrack('rightArm', [0, 0.05, 0.14], [[1.48, 0, -0.08], [1.72, 0, -0.08], [1.48, 0, -0.08]]),
      quatTrack('spine', [0, 0.05, 0.14], [[0, -0.14, 0], [0.08, -0.14, 0], [0, -0.14, 0]]),
    ]),
    reload: new THREE.AnimationClip('reload', 1.2, [
      quatTrack('leftArm', [0, 0.4, 0.85, 1.2], [[1.35, 0.2, 0], [0.7, 0.1, 0.2], [1.32, 0.25, 0], [1.35, 0.28, 0]]),
      quatTrack('rightArm', [0, 0.6, 1.2], [[1.48, 0, -0.08], [1.18, 0.15, -0.12], [1.48, 0, -0.08]]),
    ]),
    ragdoll: new THREE.AnimationClip('ragdoll', 0.6, [
      quatTrack('root', [0, 0.35, 0.6], [[0, 0, 0], [-1.35, 0.2, 0.18], [-1.52, 0.2, 0.22]]),
      quatTrack('leftArm', [0, 0.6], [[0, 0, -0.2], [1.2, 0, -1.1]]),
      quatTrack('rightArm', [0, 0.6], [[0, 0, 0.2], [1.0, 0, 1.2]]),
      quatTrack('leftLeg', [0, 0.6], [[0, 0, 0], [0.45, 0, -0.28]]),
      quatTrack('rightLeg', [0, 0.6], [[0, 0, 0], [-0.2, 0, 0.34]]),
    ]),
  };

  const mixer = new THREE.AnimationMixer(skinnedMesh);
  const actions = {} as Record<HumanoidClipName, THREE.AnimationAction>;
  (Object.keys(clips) as HumanoidClipName[]).forEach((name) => {
    const a = mixer.clipAction(clips[name]);
    if (name === 'ragdoll' || name === 'fire' || name === 'reload') {
      a.loop = THREE.LoopOnce;
      a.clampWhenFinished = true;
    }
    actions[name] = a;
  });

  let activeClip: HumanoidClipName = 'idle';
  actions.idle.play();

  const playClip = (name: HumanoidClipName, fadeSec = 0.14) => {
    if (activeClip === name && name !== 'fire') return;
    const prev = actions[activeClip];
    const next = actions[name];
    next.reset();
    next.fadeIn(fadeSec).play();
    prev.fadeOut(fadeSec);
    activeClip = name;
  };

  return {
    group,
    skinnedMesh,
    skeleton,
    mixer,
    actions,
    activeClip,
    bones: { root, spine, head, leftArm, rightArm, leftLeg, rightLeg },
    playClip,
    update: (dt: number) => mixer.update(dt),
    dispose: () => {
      mixer.stopAllAction();
      geo.dispose();
      mat.dispose();
    },
  };
}

/** Pooled glowing HDR tracer line segments with automatic fadeout. */
export class TracerPool {
  public readonly mesh: THREE.LineSegments;
  private maxTracers = 36;
  private cursor = 0;
  private pos: Float32Array;
  private ages: Float32Array;
  private life = 0.14;

  constructor() {
    this.pos = new Float32Array(this.maxTracers * 6);
    this.ages = new Float32Array(this.maxTracers);
    this.ages.fill(-1);
    for (let i = 0; i < this.maxTracers; i++) {
      this.pos[i * 6 + 1] = -9999;
      this.pos[i * 6 + 4] = -9999;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    const mat = new THREE.LineBasicMaterial({
      color: new THREE.Color(3.2, 2.3, 0.85), // > 1.0 HDR so UnrealBloom lights up tracers!
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.mesh = new THREE.LineSegments(geo, mat);
    this.mesh.frustumCulled = false;
  }

  public spawn(start: THREE.Vector3, end: THREE.Vector3): void {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.maxTracers;
    const o = i * 6;
    this.pos[o] = start.x;
    this.pos[o + 1] = start.y;
    this.pos[o + 2] = start.z;
    this.pos[o + 3] = end.x;
    this.pos[o + 4] = end.y;
    this.pos[o + 5] = end.z;
    this.ages[i] = 0;
    (this.mesh.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }

  public update(dt: number): void {
    let dirty = false;
    for (let i = 0; i < this.maxTracers; i++) {
      if (this.ages[i] < 0) continue;
      dirty = true;
      this.ages[i] += dt;
      if (this.ages[i] >= this.life) {
        this.ages[i] = -1;
        const o = i * 6;
        this.pos[o + 1] = -9999;
        this.pos[o + 4] = -9999;
      }
    }
    if (dirty) {
      (this.mesh.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }
  }

  public dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
