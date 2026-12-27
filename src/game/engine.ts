import * as THREE from 'three';
import { SolisAudio } from './audio';
import { mergeMeshesIntoGroup } from './batchMerge';
import { createPbrTextureLibrary, type PbrTextureLibrary } from './pbrTextures';
import { RenderingPipeline } from './renderingPipeline';
import { InstancedEnvironment } from './instancedEnvironment';
import { GpuParticleSystem } from './particleSystem';
import {
  createPbrWeapon,
  createSkinnedHumanoid,
  TracerPool,
  type SkinnedHumanoidRig,
  type WeaponRig,
} from './weaponsAndRig';
import {
  AMBIENT_NPC_TEMPLATES,
  CREW_NPCS,
  getCharacterById,
  PLAYABLE_CAST,
  type CharacterProfile,
} from './characters';
import {
  createBeachUmbrellaMesh,
  createBriefcaseMesh,
  createBuildingMesh,
  createCactusMesh,
  createDesertBoulderMesh,
  createDetailedCharacterMesh,
  createHighwayGantryMesh,
  createLifeguardTowerMesh,
  createMesaMesh,
  createPalmTreeMesh,
  createPineMesh,
  createStreetLampMesh,
  createStuntRampMesh,
  createUtilityPoleMesh,
  createVehicleMesh,
  createVillaMesh,
  type CharacterRig,
  type VehicleRig,
} from './models';
import {
  BIOME_LABELS,
  CHUNK_SIZE,
  clampWorldKm,
  generateChunkProps,
  getBiomeAtKm,
  isCoreCityChunk,
  WORLD_WARP_ZONES,
  type BiomeKind,
} from './worldStream';
import {
  clamp,
  createVehicleState,
  resolveCircleCircle,
  stepHeatState,
  stepPlayerPhysics,
  stepVehiclePhysics,
} from './physics';
import { createProceduralTextures, type TextureBundle } from './textures';
import type {
  CameraMode,
  GamePhase,
  GraphicsSettings,
  HudSnapshot,
  InputState,
  MinimapEntity,
  PlayerPhysicsState,
  TimeOfDay,
  ToastNotice,
  Vec2,
  VehiclePhysicsState,
  WeaponId,
} from './types';
import {
  BUILDINGS,
  COLLECTIBLES,
  getDistrictName,
  groundHeightAt,
  INITIAL_VEHICLES,
  isInOcean,
  MISSIONS,
  OCEAN_LEVEL,
  PALM_TREES,
  PIER_RECT,
  PLAYER_SPAWN,
  REPAIR_ZONES,
  ROADS,
  shorelineXAt,
  STATIC_COLLIDERS,
  STUNT_RAMPS,
} from './worldData';

interface VehicleEntity {
  state: VehiclePhysicsState;
  rig: VehicleRig;
  role: 'hero' | 'parked' | 'traffic' | 'police';
  laneDir: number;
  laneAxis: 'ns' | 'ew';
  laneCoord: number;
  respawnX: number;
  respawnZ: number;
  respawnYaw: number;
}

interface PedestrianEntity {
  rig: CharacterRig;
  x: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  walkDist: number;
  patrolMinZ: number;
  patrolMaxZ: number;
  dir: number;
  speed: number;
  fleeTimer: number;
  isCrew: boolean;
  standing: boolean;
  profile?: CharacterProfile;
  ringMesh?: THREE.Mesh;
  rewardClaimed?: boolean;
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  size: number;
  color: THREE.Color;
}

const BEST_CASH_KEY = 'solis_coast_best_cash_v1';
const PARTICLE_COUNT = 160;

// Reusable scratch math objects (zero GC in render loop!)
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _vec3 = new THREE.Vector3();
const _scale3 = new THREE.Vector3();
const _color = new THREE.Color();

export class SolisCoastEngine {
  private container: HTMLElement;
  private onHud: (snap: HudSnapshot) => void;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: TextureBundle;
  private audio = new SolisAudio();
  private isSoftwareGl = false;

  // Lighting & Sky
  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;
  private skyMat!: THREE.ShaderMaterial;
  private waterMesh!: THREE.Mesh;
  private waterGeo!: THREE.PlaneGeometry;
  private lampBulbMat!: THREE.MeshStandardMaterial;
  private neonMats: THREE.MeshStandardMaterial[] = [];
  private windowMats: THREE.MeshStandardMaterial[] = [];
  private palmGroups: THREE.Group[] = [];

  // Entities & Infinite Chunk Streaming
  private vehicles: VehicleEntity[] = [];
  private pedestrians: PedestrianEntity[] = [];
  private playerRig!: CharacterRig;
  private playerState!: PlayerPhysicsState;
  private collectibleMeshes: { id: string; mesh: THREE.Group; collected: boolean; x: number; y: number; z: number; value: number; label: string }[] = [];
  private waypointBeam!: THREE.Group;
  private repairRings: THREE.Mesh[] = [];
  private coreCityObjects: THREE.Object3D[] = [];
  private chunkGroup = new THREE.Group();
  private streamedChunks = new Map<string, THREE.Group>();
  private originKmX = 0;
  private originKmZ = 0;
  private activeBiome: BiomeKind = 'solis-core';
  private activeCharacterId = 'mateo';
  private modalOpen = false;
  private lastChunkKey = '';
  private outerNpcs: { rig: CharacterRig; x: number; z: number; yaw: number; phase: number }[] = [];

  // Next-gen WebGL2 Rendering Pipeline & PBR / Instancing / Particles / Weapons
  private pbr!: PbrTextureLibrary;
  private pipeline!: RenderingPipeline;
  private forest!: InstancedEnvironment;
  private gpuParticles!: GpuParticleSystem;
  private tracers!: TracerPool;
  private fpWeaponGroup = new THREE.Group();
  private fpWeapons!: Record<WeaponId, WeaponRig>;
  private tpWeapon!: WeaponRig;
  private muzzleLight!: THREE.PointLight;
  private skinnedSquad: { rig: SkinnedHumanoidRig; baseZ: number; dir: number; ragdollTimer: number }[] = [];

  // Weapon state
  private weaponId: WeaponId = 'carbine';
  private ammoMap: Record<WeaponId, number> = { carbine: 30, pistol: 15 };
  private readonly magSizes: Record<WeaponId, number> = { carbine: 30, pistol: 15 };
  private reloadTimer = 0;
  private fireCooldown = 0;
  private muzzleTimer = 0;
  private aiming = false;
  private firingHeld = false;
  private recoilKick = 0;

  // Live render stats
  private fpsSmooth = 60;
  private fpsFrames = 0;
  private fpsAccum = 0;
  private lastDrawCalls = 0;
  private lastTriangles = 0;

  // Pooled zero-GC particle buffer
  private particleInst!: THREE.InstancedMesh;
  private particles: Particle[] = [];
  private particleCursor = 0;

  // Game State
  private phase: GamePhase = 'title';
  private timeOfDay: TimeOfDay = 'golden';
  private cameraMode: CameraMode = 'chase';
  private cash = 2500;
  private bestCash = 2500;
  private heat = 0;
  private wantedStars = 0;
  private evasionTimer = 0;
  private evading = false;
  private collectiblesFound = 0;
  private stuntsCompleted = 0;
  private missionsCompleted = 0;
  private activeMissionIdx = 0;
  private missionCheckpointIdx = 0;
  private missionTimeLeft = MISSIONS[0].timeLimit;
  private missionActive = true;
  private gameOverReason: 'wasted' | 'busted' | null = null;
  private playTime = 0;
  private simTime = 0;
  private repairCooldown = 0;
  private toast: ToastNotice | null = null;
  private toastTimer = 0;
  private toastSeq = 0;
  private hitstopTimer = 0;

  // Camera rig state
  private camPos = new THREE.Vector3(24, 14, 38);
  private camTarget = new THREE.Vector3(0, 2, -20);
  private camYawOffset = 0;
  private camPitch = 0.28;
  private camTrauma = 0;
  private draggingLook = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  // Input state
  private input: InputState = {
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
  private keys = new Set<string>();

  // Loop management
  private frameId = 0;
  private disposed = false;
  private lastTimeMs = 0;
  private hudAccum = 0;
  private resizeObs: ResizeObserver | null = null;

  constructor(container: HTMLElement, onHud: (snap: HudSnapshot) => void) {
    this.container = container;
    this.onHud = onHud;

    // Load persisted best cash
    try {
      const saved = Number(localStorage.getItem(BEST_CASH_KEY));
      if (Number.isFinite(saved) && saved > this.bestCash) {
        this.bestCash = saved;
      }
    } catch {
      // ignore storage errors
    }

    // Detect software WebGL (SwiftShader/llvmpipe) to keep software render responsive
    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const w = Math.max(320, container.clientWidth || window.innerWidth);
    const h = Math.max(240, container.clientHeight || window.innerHeight);
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.setAttribute('data-testid', 'solis-canvas');
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0xf0b284, 0.0042);

    // Procedural 5-channel PBR library & WebGL2 Rendering Pipeline (HDRI PMREM, clouds, fog, Reflector, Bloom, ACES grade)
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);
    this.pbr = createPbrTextureLibrary(maxAniso);

    this.camera = new THREE.PerspectiveCamera(58, w / h, 0.2, 680);
    this.scene.add(this.camera);

    this.pipeline = new RenderingPipeline(
      this.renderer,
      this.scene,
      this.camera,
      this.isSoftwareGl,
      w,
      h
    );

    this.buildLightingAndSky();
    const coreStart = this.scene.children.length;
    this.buildWorld();
    const rawCore = this.scene.children.slice(coreStart);
    const skipStatic = new Set<THREE.Object3D>([
      this.waterMesh,
      this.waypointBeam,
      ...this.repairRings,
      ...this.palmGroups,
      ...this.collectibleMeshes.map((c) => c.mesh),
    ]);
    // Batch-merge static city geometry by material signature (keeps animations intact!)
    const staticBatch = new THREE.Group();
    mergeMeshesIntoGroup(rawCore, staticBatch, skipStatic);
    for (const p of this.palmGroups) {
      mergeMeshesIntoGroup([p], p);
    }
    this.scene.add(staticBatch);
    this.coreCityObjects = [
      staticBatch,
      this.waterMesh,
      this.waypointBeam,
      ...this.repairRings,
      ...this.palmGroups,
      ...this.collectibleMeshes.map((c) => c.mesh),
    ];

    // GPU-Instanced Coastal Forest & Rocks (~2,600 instances in 4 draw calls!)
    this.forest = new InstancedEnvironment(this.isSoftwareGl);
    this.scene.add(this.forest.group);

    // Zero-allocation GPU point-sprite particles (additive fire/sparks/muzzle, alpha smoke/dust, GPU rain)
    this.gpuParticles = new GpuParticleSystem(this.isSoftwareGl);
    this.scene.add(this.gpuParticles.group);

    // Glowing HDR tracer round pool
    this.tracers = new TracerPool();
    this.scene.add(this.tracers.mesh);

    // First-person weapon rig mounted directly to camera
    this.buildWeaponRigs();
    // Rigged SkinnedMesh tactical squad showing procedural skin/hair/beard/clothing & AnimationMixer clips
    this.buildSkinnedSquad();

    this.scene.add(this.chunkGroup);
    this.buildParticles();
    this.resetWorldEntities();
    this.applyTimeOfDay('golden');

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind input & resize listeners
    this.bindEvents();

    // Support ?autostart=1 for instant play testing (defer audio until first user gesture)
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      this.startGame(false);
    } else {
      document.body.dataset.state = 'title';
      this.emitHud();
    }

    // Render first frame and kick off continuous loop
    this.lastTimeMs = performance.now();
    this.tick();
  }

  private buildLightingAndSky(): void {
    // Atmospheric custom sky dome gradient with warm drifting FBM clouds & glowing sun halo
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTopColor: { value: new THREE.Color('#1a4278') },
        uMidColor: { value: new THREE.Color('#d9786c') },
        uHorizonColor: { value: new THREE.Color('#f7c692') },
        uSunDir: { value: new THREE.Vector3(0.62, 0.2, -0.76).normalize() },
        uSunColor: { value: new THREE.Color('#fff2c9') },
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uMidColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform float uTime;
        varying vec3 vWorldPos;

        float hash2(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float vnoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x),
            mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }
        float fbm(vec2 p) {
          float s = 0.0;
          float a = 0.52;
          for (int i = 0; i < 4; i++) {
            s += a * vnoise(p);
            p *= 2.08;
            a *= 0.5;
          }
          return s;
        }

        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.28, h));
          col = mix(col, uTopColor, smoothstep(0.24, 0.85, h));

          float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
          col += uSunColor * pow(sunDot, 16.0) * 0.44;
          col += uSunColor * pow(sunDot, 220.0) * 1.45;

          // Layered drifting backlit tropical clouds
          if (dir.y > 0.025) {
            vec2 uv = dir.xz / (dir.y + 0.16) * 1.35 + vec2(uTime * 0.009, uTime * 0.004);
            float n = fbm(uv);
            float cl = smoothstep(0.47, 0.78, n) * smoothstep(0.025, 0.16, h) * (1.0 - smoothstep(0.75, 0.98, h));
            vec3 cloudDark = mix(uTopColor * 1.12, uMidColor * 0.86, 0.55);
            vec3 cloudLit = mix(uHorizonColor * 1.12, uSunColor * 1.16, pow(sunDot, 2.5));
            float rim = clamp(0.35 + pow(sunDot, 3.0) * 0.85 + smoothstep(0.47, 0.62, n) * 0.2, 0.0, 1.0);
            vec3 cloudCol = mix(cloudDark, cloudLit, rim);
            col = mix(col, cloudCol, cl * 0.78);
          }

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(540, 32, 18), this.skyMat);
    this.scene.add(sky);

    // Balanced warm/cool 3-point outdoor rig
    this.hemiLight = new THREE.HemisphereLight(0x8ec5ff, 0x8f7460, 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffdfb0, 2.35);
    this.sunLight.position.set(70, 56, -80);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 280;
    this.sunLight.shadow.camera.left = -80;
    this.sunLight.shadow.camera.right = 80;
    this.sunLight.shadow.camera.top = 80;
    this.sunLight.shadow.camera.bottom = -80;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0x7cc8ff, 0.65);
    this.rimLight.position.set(-70, 32, 65);
    this.scene.add(this.rimLight);

    this.lampBulbMat = new THREE.MeshStandardMaterial({
      color: 0xffefc2,
      emissive: 0xffcc66,
      emissiveIntensity: 0.6,
      roughness: 0.2,
    });
  }

  private buildWorld(): void {
    // 1. Extended coastal land mass west of shoreline with full 5-channel PBR maps
    const terrainMap = this.pbr.terrain.map.clone();
    terrainMap.repeat.set(24, 34);
    terrainMap.needsUpdate = true;
    const terrainNor = this.pbr.terrain.normalMap.clone();
    terrainNor.repeat.set(24, 34);
    terrainNor.needsUpdate = true;
    const terrainRough = this.pbr.terrain.roughnessMap.clone();
    terrainRough.repeat.set(24, 34);
    terrainRough.needsUpdate = true;
    const terrainAo = this.pbr.terrain.aoMap.clone();
    terrainAo.repeat.set(24, 34);
    terrainAo.needsUpdate = true;
    const landMat = new THREE.MeshStandardMaterial({
      color: 0xd9d2c5,
      map: terrainMap,
      normalMap: terrainNor,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughnessMap: terrainRough,
      aoMap: terrainAo,
      aoMapIntensity: 0.7,
      roughness: 1.0,
      metalness: 0.04,
    });
    const land = new THREE.Mesh(new THREE.PlaneGeometry(360, 520), landMat);
    land.rotation.x = -Math.PI / 2;
    land.position.set(-158, -0.04, 0);
    land.receiveShadow = true;
    this.scene.add(land);

    // 2. Sculpted Golden Beach strip curving smoothly into the Atlantic ocean
    const beachGeo = new THREE.PlaneGeometry(66, 480, 12, 48);
    beachGeo.rotateX(-Math.PI / 2);
    const bPos = beachGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < bPos.count; i++) {
      const lx = bPos.getX(i); // -33..+33
      const lz = bPos.getZ(i);
      const u = (lx + 33) / 66; // 0 = boardwalk edge, 1 = submerged sea edge
      const shore = shorelineXAt(lz);
      const wx = 19 + u * (shore - 19 + 14);
      const wy = u < 0.8 ? -u * 1.15 : -1.15 - (u - 0.8) * 6.5;
      bPos.setXYZ(i, wx, wy, lz);
    }
    beachGeo.computeVertexNormals();
    const beachMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.sand,
      roughness: 0.95,
    });
    const beachMesh = new THREE.Mesh(beachGeo, beachMat);
    beachMesh.receiveShadow = true;
    this.scene.add(beachMesh);

    // 3. Animated Turquoise Atlantic Ocean + crisp white shoreline foam strip
    this.waterGeo = new THREE.PlaneGeometry(390, 620, 26, 36);
    this.waterGeo.rotateX(-Math.PI / 2);
    const waterMat = new THREE.MeshPhysicalMaterial({
      color: 0x0e93b3,
      metalness: 0.16,
      roughness: 0.12,
      clearcoat: 0.9,
      clearcoatRoughness: 0.1,
      transparent: true,
      opacity: 0.94,
    });
    this.waterMesh = new THREE.Mesh(this.waterGeo, waterMat);
    this.waterMesh.position.set(222, OCEAN_LEVEL + 1.05, 0);
    this.scene.add(this.waterMesh);

    // Subtle white shoreline surf foam line curving along the beach edge
    const foamMat = new THREE.MeshBasicMaterial({
      color: 0xf4fafc,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
    });
    for (let z = -140; z <= 140; z += 14) {
      const fx = shorelineXAt(z) - 2.4;
      const fSeg = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 15.2), foamMat);
      fSeg.rotation.x = -Math.PI / 2;
      fSeg.position.set(fx, -0.45, z);
      this.scene.add(fSeg);
    }

    // 4. Distant hazy western coastal hills so horizon feels expansive and grounded
    const hillMat = new THREE.MeshStandardMaterial({ color: 0x5c7375, roughness: 0.95 });
    for (let i = 0; i < 6; i++) {
      const hill = new THREE.Mesh(
        new THREE.SphereGeometry(55 + (i % 3) * 20, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
        hillMat
      );
      hill.scale.set(1.0, 0.36 + (i % 2) * 0.12, 1.5);
      hill.position.set(-225 - (i % 2) * 25, -2, -160 + i * 65);
      this.scene.add(hill);
    }

    // 5. Elevated Ocean Drive Boardwalk Promenade (between asphalt and golden sand)
    const walkMat = new THREE.MeshStandardMaterial({
      color: 0xbcb1a4,
      map: this.textures.sidewalk,
      roughness: 0.88,
    });
    const boardwalk = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.28, 260), walkMat);
    boardwalk.position.set(15.2, 0.0, 0);
    boardwalk.receiveShadow = true;
    this.scene.add(boardwalk);

    // Seawall coping strip along boardwalk edge
    const curbMat = new THREE.MeshStandardMaterial({ color: 0x9f9588, roughness: 0.9 });
    const seawall = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 260), curbMat);
    seawall.position.set(20.4, 0.18, 0);
    this.scene.add(seawall);

    // 6. Paved Asphalt Road Network + Lane Markings + Crosswalks
    const lineMatYellow = new THREE.MeshBasicMaterial({
      color: 0xf4c430,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const lineMatWhite = new THREE.MeshBasicMaterial({
      color: 0xf1f5f9,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });

    for (const r of ROADS) {
      const roadTex = this.pbr.asphaltWet.map.clone();
      roadTex.needsUpdate = true;
      roadTex.repeat.set(Math.max(1, r.w / 10), Math.max(1, r.d / 10));
      const roadNor = this.pbr.asphaltWet.normalMap.clone();
      roadNor.needsUpdate = true;
      roadNor.repeat.set(Math.max(1, r.w / 10), Math.max(1, r.d / 10));
      const roadRough = this.pbr.asphaltWet.roughnessMap.clone();
      roadRough.needsUpdate = true;
      roadRough.repeat.set(Math.max(1, r.w / 10), Math.max(1, r.d / 10));
      const roadMetal = this.pbr.asphaltWet.metalnessMap.clone();
      roadMetal.needsUpdate = true;
      roadMetal.repeat.set(Math.max(1, r.w / 10), Math.max(1, r.d / 10));
      const roadAo = this.pbr.asphaltWet.aoMap.clone();
      roadAo.needsUpdate = true;
      roadAo.repeat.set(Math.max(1, r.w / 10), Math.max(1, r.d / 10));

      const mat = new THREE.MeshStandardMaterial({
        color: 0xd8dce4,
        map: roadTex,
        normalMap: roadNor,
        normalScale: new THREE.Vector2(0.14, 0.14),
        roughnessMap: roadRough,
        metalnessMap: roadMetal,
        aoMap: roadAo,
        aoMapIntensity: 0.55,
        roughness: 1.0,
        metalness: 0.1,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(r.w, r.d), mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(r.x, r.orientation === 'ns' ? 0.03 : 0.02, r.z);
      mesh.receiveShadow = true;
      this.scene.add(mesh);

      // Center double-yellow or dashed white lane lines
      if (r.orientation === 'ns') {
        const yLine1 = new THREE.Mesh(new THREE.PlaneGeometry(0.16, r.d - 4), lineMatYellow);
        yLine1.rotation.x = -Math.PI / 2;
        yLine1.position.set(r.x - 0.22, 0.045, r.z);
        this.scene.add(yLine1);

        const yLine2 = new THREE.Mesh(new THREE.PlaneGeometry(0.16, r.d - 4), lineMatYellow);
        yLine2.rotation.x = -Math.PI / 2;
        yLine2.position.set(r.x + 0.22, 0.045, r.z);
        this.scene.add(yLine2);
      } else {
        for (let x = r.x - r.w * 0.45; x <= r.x + r.w * 0.45; x += 9) {
          const dash = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 0.2), lineMatWhite);
          dash.rotation.x = -Math.PI / 2;
          dash.position.set(x, 0.04, r.z);
          this.scene.add(dash);
        }
      }
    }

    // Crisp zebra crosswalks at main Ocean Drive intersections
    const crossZs = [-84, -28, 28, 84];
    for (const cz of crossZs) {
      for (let i = -3; i <= 3; i++) {
        const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 3.2), lineMatWhite);
        stripe.rotation.x = -Math.PI / 2;
        stripe.position.set(i * 1.9, 0.05, cz - 9.2);
        this.scene.add(stripe);
      }
    }

    // 7. Wooden Coastal Pier & Approach Ramp extending over the Atlantic!
    const pierMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.woodDeck,
      roughness: 0.88,
    });
    const pierLen = PIER_RECT.maxX - PIER_RECT.minX;
    const pierWid = PIER_RECT.maxZ - PIER_RECT.minZ;
    const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(pierLen, 0.4, pierWid), pierMat);
    pierDeck.position.set(PIER_RECT.minX + pierLen * 0.5, PIER_RECT.y - 0.2, 42);
    pierDeck.receiveShadow = true;
    this.scene.add(pierDeck);

    // Approach ramp from Ocean Drive (x=8..22) up to pier deck
    const appLen = 14.5;
    const appAngle = Math.atan2(PIER_RECT.y, appLen);
    const appDeck = new THREE.Mesh(
      new THREE.BoxGeometry(Math.hypot(appLen, PIER_RECT.y), 0.3, pierWid),
      pierMat
    );
    appDeck.position.set(8 + appLen * 0.5, PIER_RECT.y * 0.5 - 0.14, 42);
    appDeck.rotation.z = appAngle;
    this.scene.add(appDeck);

    // Wooden pier pilings plunging into ocean
    const pilingMat = new THREE.MeshStandardMaterial({ color: 0x5c4636, roughness: 0.94 });
    for (let px = PIER_RECT.minX + 4; px <= PIER_RECT.maxX - 2; px += 12) {
      for (const pz of [PIER_RECT.minZ + 0.8, PIER_RECT.maxZ - 0.8]) {
        const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.52, 6.2, 8), pilingMat);
        piling.position.set(px, -0.8, pz);
        this.scene.add(piling);
      }
    }

    // Glowing iconic pier welcome arch at entry
    const archMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xf97352,
      emissiveIntensity: 0.7,
      roughness: 0.3,
    });
    this.neonMats.push(archMat);
    for (const pz of [PIER_RECT.minZ + 0.5, PIER_RECT.maxZ - 0.5]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 6.5, 10), pilingMat);
      col.position.set(PIER_RECT.minX + 2, PIER_RECT.y + 3.2, pz);
      this.scene.add(col);
    }
    const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.1, pierWid), archMat);
    crossBeam.position.set(PIER_RECT.minX + 2, PIER_RECT.y + 6.4, 42);
    this.scene.add(crossBeam);

    // 8. Art Deco Hotels & Downtown Glass Skyscrapers
    for (const b of BUILDINGS) {
      this.scene.add(createBuildingMesh(b, this.textures, this.neonMats, this.windowMats));
    }

    // 9. Tropical Palm Trees with gentle breeze sway
    PALM_TREES.forEach((pt, idx) => {
      const palm = createPalmTreeMesh(0.88 + (idx % 4) * 0.12, idx + 1, !this.isSoftwareGl && idx < 10);
      palm.position.set(pt.x, groundHeightAt(pt.x, pt.z), pt.z);
      this.scene.add(palm);
      this.palmGroups.push(palm);
    });

    // 10. Streetlamps along Ocean Drive & Downtown Ave
    for (let z = -102; z <= 102; z += 26) {
      if (z >= 34 && z <= 50) continue;
      const lamp = createStreetLampMesh(this.lampBulbMat);
      lamp.position.set(10.2, 0, z);
      this.scene.add(lamp);
    }

    // 11. Beach Lifeguard Watchtowers & Pastel Beach Umbrellas (classic Miami color pops!)
    const lg1 = createLifeguardTowerMesh('#ff7f6e', '#0d9488');
    lg1.position.set(40, groundHeightAt(40, -6), -6);
    lg1.rotation.y = -Math.PI * 0.5;
    this.scene.add(lg1);

    const lg2 = createLifeguardTowerMesh('#7dd3fc', '#f59e0b');
    lg2.position.set(42, groundHeightAt(42, 72), 72);
    lg2.rotation.y = -Math.PI * 0.5;
    this.scene.add(lg2);

    const umbrellaSpots: [number, number, string][] = [
      [31, -24, '#f97352'],
      [36, -34, '#06b6d4'],
      [32, 6, '#facc15'],
      [44, 14, '#ec4899'],
      [34, 62, '#14b8a6'],
      [39, 86, '#f97352'],
      [30, -64, '#f472b6'],
      [45, -48, '#38bdf8'],
    ];
    for (const [ux, uz, ucol] of umbrellaSpots) {
      const umb = createBeachUmbrellaMesh(ucol);
      umb.position.set(ux, groundHeightAt(ux, uz), uz);
      umb.rotation.y = ux * 0.4 + uz * 0.2;
      this.scene.add(umb);
    }

    // 12. Stunt Ramps
    for (const r of STUNT_RAMPS) {
      const rMesh = createStuntRampMesh(r);
      rMesh.position.y = groundHeightAt(r.x, r.z + r.length * 0.45);
      this.scene.add(rMesh);
    }

    // 13. Pay & Spray / Repair Zones
    for (const rz of REPAIR_ZONES) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(rz.radius - 0.5, rz.radius, 36),
        new THREE.MeshBasicMaterial({
          color: 0x22d3ee,
          transparent: true,
          opacity: 0.72,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(rz.x, 0.08, rz.z);
      this.scene.add(ring);
      this.repairRings.push(ring);
    }

    // 14. Collectible Golden Briefcases
    this.collectibleMeshes = COLLECTIBLES.map((c) => {
      const mesh = createBriefcaseMesh();
      mesh.position.set(c.x, groundHeightAt(c.x, c.z) + 1.15, c.z);
      this.scene.add(mesh);
      return { id: c.id, mesh, collected: false, x: c.x, y: c.y, z: c.z, value: c.value, label: c.label };
    });

    // 15. Active Mission Waypoint Beacon
    this.waypointBeam = new THREE.Group();
    const beamCol = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.5, 42, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    beamCol.position.y = 21;
    this.waypointBeam.add(beamCol);

    const beamRing = new THREE.Mesh(
      new THREE.RingGeometry(3.2, 4.1, 32),
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    beamRing.rotation.x = -Math.PI / 2;
    beamRing.position.y = 0.14;
    this.waypointBeam.add(beamRing);
    this.scene.add(this.waypointBeam);
    this.syncMissionBeacon();
  }

  private buildParticles(): void {
    const geo = new THREE.BoxGeometry(0.32, 0.32, 0.32);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.78 });
    this.particleInst = new THREE.InstancedMesh(geo, mat, PARTICLE_COUNT);
    this.particleInst.frustumCulled = false;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        life: 0.5,
        size: 0.1,
        color: new THREE.Color(0xffffff),
      });
      _mat4.makeTranslation(0, -50, 0);
      this.particleInst.setMatrixAt(i, _mat4);
      this.particleInst.setColorAt(i, _color.setHex(0xffffff));
    }
    this.scene.add(this.particleInst);
  }

  private spawnParticle(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    life: number,
    size: number,
    hex: number
  ): void {
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % PARTICLE_COUNT;
    p.active = true;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.age = 0;
    p.life = life;
    p.size = size;
    p.color.setHex(hex);
    this.gpuParticles?.spawnGeneric(x, y, z, vx, vy, vz, hex, size, life);
  }

  private resetWorldEntities(): void {
    // Clean up existing dynamic rigs
    for (const v of this.vehicles) this.scene.remove(v.rig.group);
    this.vehicles = [];
    for (const p of this.pedestrians) this.scene.remove(p.rig.group);
    this.pedestrians = [];
    if (this.playerRig) this.scene.remove(this.playerRig.group);

    // Spawn sculpted active playable character (Mateo Vega or Elena Rios!)
    const activeChar = getCharacterById(this.activeCharacterId);
    this.playerRig = createDetailedCharacterMesh(activeChar, this.textures.contactShadow, !this.isSoftwareGl);
    this.playerState = {
      x: PLAYER_SPAWN.x,
      y: groundHeightAt(PLAYER_SPAWN.x, PLAYER_SPAWN.z),
      z: PLAYER_SPAWN.z,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: PLAYER_SPAWN.yaw,
      grounded: true,
      coyoteTimer: 0.1,
      stamina: 100,
      hp: 100,
      maxHp: 100,
      armor: 60,
      walkDist: 0,
      inVehicleId: null,
      squashY: 1,
      squashVel: 0,
      radius: 0.45,
    };
    this.playerRig.group.position.set(this.playerState.x, this.playerState.y, this.playerState.z);
    this.playerRig.group.rotation.y = this.playerState.yaw;
    this.optimizeCharacterRig(this.playerRig);
    this.attachTpWeapon();
    this.scene.add(this.playerRig.group);

    // Spawn vehicles (hero GT, parked showcase cars, ambient traffic, police)
    for (const def of INITIAL_VEHICLES) {
      const state = createVehicleState(def);
      const rig = createVehicleMesh(
        def.kind,
        def.color,
        def.accent,
        this.textures.contactShadow,
        !this.isSoftwareGl && def.role === 'hero',
        this.textures.licensePlate,
        this.pbr.vehicleEmissive,
        def.role === 'hero'
      );
      mergeMeshesIntoGroup(
        [rig.bodyTilt],
        rig.bodyTilt,
        new Set<THREE.Object3D>([
          rig.frontLeftPivot,
          rig.frontRightPivot,
          ...rig.wheels,
          ...(rig.tailLightLeft ? [rig.tailLightLeft] : []),
          ...(rig.tailLightRight ? [rig.tailLightRight] : []),
        ]),
        new Set<THREE.Material>([
          rig.tailLightMat,
          rig.headLightMat,
          rig.headBeamMat,
          ...(rig.sirenRedMat ? [rig.sirenRedMat] : []),
          ...(rig.sirenBlueMat ? [rig.sirenBlueMat] : []),
        ])
      );
      for (const w of rig.wheels) {
        mergeMeshesIntoGroup([w], w);
      }
      mergeMeshesIntoGroup([rig.frontLeftPivot], rig.frontLeftPivot, new Set<THREE.Object3D>(rig.wheels));
      mergeMeshesIntoGroup([rig.frontRightPivot], rig.frontRightPivot, new Set<THREE.Object3D>(rig.wheels));
      rig.group.position.set(state.x, state.y, state.z);
      rig.group.rotation.y = state.yaw;
      this.scene.add(rig.group);

      const isEw = Math.abs(Math.sin(def.yaw)) > 0.7;
      this.vehicles.push({
        state,
        rig,
        role: def.role,
        laneAxis: isEw ? 'ew' : 'ns',
        laneDir: isEw ? (Math.sin(def.yaw) > 0 ? -1 : 1) : Math.cos(def.yaw) >= 0 ? -1 : 1,
        laneCoord: isEw ? def.z : def.x,
        respawnX: def.x,
        respawnZ: def.z,
        respawnYaw: def.yaw,
      });
    }

    // 1. Spawn Co-Star Partner standing right across beside the Coral Apex GT on Ocean Drive!
    const partnerProfile = PLAYABLE_CAST.find((c) => c.id !== this.activeCharacterId) || PLAYABLE_CAST[1];
    const partnerRig = createDetailedCharacterMesh(partnerProfile, this.textures.contactShadow, false);
    this.optimizeCharacterRig(partnerRig);
    const prX = 4.4;
    const prZ = 3.8;
    partnerRig.group.position.set(prX, groundHeightAt(prX, prZ), prZ);
    partnerRig.group.rotation.y = 0.65;
    this.scene.add(partnerRig.group);
    const partnerRing = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.15, 24),
      new THREE.MeshBasicMaterial({ color: 0xf97352, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false })
    );
    partnerRing.rotation.x = -Math.PI / 2;
    partnerRing.position.set(prX, groundHeightAt(prX, prZ) + 0.05, prZ);
    this.scene.add(partnerRing);
    this.pedestrians.push({
      rig: partnerRig,
      x: prX,
      z: prZ,
      vx: 0,
      vz: 0,
      yaw: 0.65,
      walkDist: 0,
      patrolMinZ: prZ,
      patrolMaxZ: prZ,
      dir: 0,
      speed: 0,
      fleeTimer: 0,
      isCrew: true,
      standing: true,
      profile: { ...partnerProfile, greeting: 'Press V anytime to swap drivers — let\'s tear up Ocean Drive!', bonusCash: 500 },
      ringMesh: partnerRing,
      rewardClaimed: false,
    });

    // 2. Spawn 6 Named Iconic Crew NPCs stationed across Solis Coast landmarks
    for (const npc of CREW_NPCS) {
      const rig = createDetailedCharacterMesh(npc, this.textures.contactShadow, false);
      this.optimizeCharacterRig(rig);
      const nx = npc.spawnX ?? 14;
      const nz = npc.spawnZ ?? 0;
      const ny = groundHeightAt(nx, nz);
      rig.group.position.set(nx, ny, nz);
      rig.group.rotation.y = npc.spawnYaw ?? 0;
      this.scene.add(rig.group);

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(1.1, 1.32, 24),
        new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(nx, ny + 0.05, nz);
      this.scene.add(ring);

      this.pedestrians.push({
        rig,
        x: nx,
        z: nz,
        vx: 0,
        vz: 0,
        yaw: npc.spawnYaw ?? 0,
        walkDist: 0,
        patrolMinZ: nz,
        patrolMaxZ: nz,
        dir: 0,
        speed: 0,
        fleeTimer: 0,
        isCrew: true,
        standing: true,
        profile: npc,
        ringMesh: ring,
        rewardClaimed: false,
      });
    }

    // 3. Spawn 22 Diverse Strolling & Beachgoing NPCs using 1-draw-call rigged SkinnedMesh humanoids!
    for (let i = 0; i < 22; i++) {
      const tpl = AMBIENT_NPC_TEMPLATES[i % AMBIENT_NPC_TEMPLATES.length];
      const skinned = createSkinnedHumanoid({
        skinHex: new THREE.Color(tpl.skin).getHex(),
        shirtHex: new THREE.Color(tpl.topColor).getHex(),
        pantsHex: new THREE.Color(tpl.bottomColor).getHex(),
        hairHex: new THREE.Color(tpl.hairColor).getHex(),
        hasBeard: Boolean(tpl.beard),
      });
      const rig: CharacterRig = {
        group: skinned.group,
        bodyPivot: skinned.bones.spine as unknown as THREE.Group,
        headGroup: skinned.bones.head as unknown as THREE.Group,
        leftArm: skinned.bones.leftArm as unknown as THREE.Group,
        rightArm: skinned.bones.rightArm as unknown as THREE.Group,
        leftLeg: skinned.bones.leftLeg as unknown as THREE.Group,
        rightLeg: skinned.bones.rightLeg as unknown as THREE.Group,
      };
      const zone = i % 4;
      const px =
        zone === 0
          ? 13.6 + (i % 3) * 1.1 // East boardwalk
          : zone === 1
          ? -11.6 - (i % 2) * 1.0 // West Art Deco sidewalk
          : zone === 2
          ? 27 + (i % 4) * 5.2 // Golden Beach strollers
          : -44 + (i % 2) * 8; // Downtown Ave
      const pz = -92 + ((i * 19) % 184);
      const standingBeach = zone === 2 && i % 2 === 0;
      rig.group.position.set(px, groundHeightAt(px, pz), pz);
      this.scene.add(rig.group);
      this.pedestrians.push({
        rig,
        x: px,
        z: pz,
        vx: 0,
        vz: 0,
        yaw: i % 2 === 0 ? 0 : Math.PI,
        walkDist: i * 1.3,
        patrolMinZ: -102,
        patrolMaxZ: 102,
        dir: i % 2 === 0 ? -1 : 1,
        speed: standingBeach ? 0 : 1.7 + (i % 4) * 0.4,
        fleeTimer: 0,
        isCrew: false,
        standing: standingBeach,
      });
    }

    // Reset collectibles
    for (const c of this.collectibleMeshes) {
      c.collected = false;
      c.mesh.visible = true;
    }

    // Spawn 8 reusable outer-biome roadside NPCs (kept hidden in solis-core, live across outer biomes!)
    for (const o of this.outerNpcs) this.scene.remove(o.rig.group);
    this.outerNpcs = [];
    for (let i = 0; i < 8; i++) {
      const tpl = AMBIENT_NPC_TEMPLATES[(i * 3) % AMBIENT_NPC_TEMPLATES.length];
      const rig = createDetailedCharacterMesh(tpl, this.textures.contactShadow, false);
      rig.group.visible = false;
      this.scene.add(rig.group);
      this.outerNpcs.push({
        rig,
        x: i % 2 === 0 ? -10.4 : 10.4,
        z: -42 + i * 26,
        yaw: i % 2 === 0 ? -Math.PI * 0.45 : Math.PI * 0.45,
        phase: i * 1.1,
      });
    }

    this.cash = 2500;
    this.heat = 0;
    this.wantedStars = 0;
    this.evasionTimer = 0;
    this.evading = false;
    this.collectiblesFound = 0;
    this.stuntsCompleted = 0;
    this.missionsCompleted = 0;
    this.activeMissionIdx = 0;
    this.missionCheckpointIdx = 0;
    this.missionTimeLeft = MISSIONS[0].timeLimit;
    this.missionActive = true;
    this.gameOverReason = null;
    this.playTime = 0;
    this.originKmX = 0;
    this.originKmZ = 0;
    this.activeBiome = 'solis-core';
    this.lastChunkKey = '';
    this.clearStreamedChunks();
    this.setCoreCityVisible(true);
    this.camYawOffset = 0;
    this.camPitch = 0.25;
    this.camTrauma = 0;
    this.syncMissionBeacon();
  }

  private setCoreCityVisible(vis: boolean): void {
    for (const obj of this.coreCityObjects) {
      obj.visible = vis;
    }
    this.waypointBeam.visible = vis && this.missionActive;
  }

  private clearStreamedChunks(): void {
    for (const grp of this.streamedChunks.values()) {
      this.chunkGroup.remove(grp);
    }
    this.streamedChunks.clear();
  }

  /** Streams deterministic 120m x 120m biome chunks seamlessly around the player across a 10,000,000 km map! */
  private syncStreamedChunks(px: number, pz: number): void {
    const cx = Math.floor((px + CHUNK_SIZE * 0.5) / CHUNK_SIZE);
    const cz = Math.floor((pz + CHUNK_SIZE * 0.5) / CHUNK_SIZE);
    const key = `${cx},${cz},${this.originKmX},${this.originKmZ}`;
    if (key === this.lastChunkKey) return;
    this.lastChunkKey = key;

    const kmX = clampWorldKm(this.originKmX + px / 1000);
    const kmZ = clampWorldKm(this.originKmZ + pz / 1000);
    this.activeBiome = getBiomeAtKm(kmX, kmZ);

    const needed = new Set<string>();
    const radius = 2; // 5x5 chunk horizon around player
    for (let dx = -radius; dx <= radius; dx++) {
      for (let dz = -radius; dz <= radius; dz++) {
        const tx = cx + dx;
        const tz = cz + dz;
        if (isCoreCityChunk(tx, tz, this.originKmX, this.originKmZ)) continue;
        const ck = `${tx},${tz}`;
        needed.add(ck);
        if (!this.streamedChunks.has(ck)) {
          const grp = this.buildProceduralChunk(tx, tz, this.activeBiome);
          this.chunkGroup.add(grp);
          this.streamedChunks.set(ck, grp);
        }
      }
    }

    for (const [ck, grp] of this.streamedChunks.entries()) {
      if (!needed.has(ck)) {
        this.chunkGroup.remove(grp);
        this.streamedChunks.delete(ck);
      }
    }
  }

  private buildProceduralChunk(cx: number, cz: number, biome: BiomeKind): THREE.Group {
    const grp = new THREE.Group();
    const ox = cx * CHUNK_SIZE;
    const oz = cz * CHUNK_SIZE;
    grp.position.set(ox, 0, oz);

    // Richly textured biome terrain plane (never flat solid color!)
    const groundMap =
      biome === 'sunburst-desert'
        ? this.textures.desertSand
        : biome === 'everglades'
        ? this.textures.swampGround
        : biome === 'palm-suburbs'
        ? this.textures.sand
        : biome === 'metro-edge'
        ? this.textures.sidewalk
        : undefined;
    const groundColor =
      biome === 'keys-causeway'
        ? 0x0b7b9a
        : biome === 'sunburst-desert'
        ? 0xffffff
        : biome === 'everglades'
        ? 0xffffff
        : biome === 'metro-edge'
        ? 0x454e59
        : 0xc2bea8;
    const groundMat = new THREE.MeshStandardMaterial({
      color: groundColor,
      ...(groundMap ? { map: groundMap } : {}),
      roughness: biome === 'keys-causeway' ? 0.14 : 0.94,
      metalness: biome === 'keys-causeway' ? 0.22 : 0.02,
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(CHUNK_SIZE + 0.5, CHUNK_SIZE + 0.5), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = biome === 'keys-causeway' ? -1.1 : -0.06;
    grp.add(ground);

    // Continuous North-South express highway ribbon with real asphalt grain, white shoulders & guardrails!
    if (cx === 0) {
      const roadMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: this.textures.highwayAsphalt,
        bumpMap: this.textures.asphaltBump,
        bumpScale: 0.04,
        roughness: 0.84,
      });
      const road = new THREE.Mesh(new THREE.PlaneGeometry(18, CHUNK_SIZE + 0.6), roadMat);
      road.rotation.x = -Math.PI / 2;
      road.position.y = 0.02;
      grp.add(road);

      // Steel W-beam highway guardrails flanking both edges
      const railMat = new THREE.MeshStandardMaterial({ color: 0xaab2bd, metalness: 0.68, roughness: 0.38 });
      const postMat = new THREE.MeshStandardMaterial({ color: 0x3b424d, roughness: 0.72 });
      for (const side of [-1, 1]) {
        const rx = side * 9.5;
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.28, CHUNK_SIZE), railMat);
        rail.position.set(rx, 0.68, 0);
        grp.add(rail);
        for (let pz = -54; pz <= 54; pz += 18) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.82, 0.18), postMat);
          post.position.set(rx, 0.4, pz);
          grp.add(post);
        }
      }

      // Utility poles lining right highway shoulder
      if (biome !== 'keys-causeway') {
        for (const pz of [-40, 20]) {
          const pole = createUtilityPoleMesh();
          pole.position.set(13.2, 0, pz);
          grp.add(pole);
        }
      }

      // Iconic green overhead interstate gantry sign every 2 chunks!
      if (Math.abs(cz) % 2 === 1) {
        const sub =
          biome === 'sunburst-desert'
            ? `${Math.abs(Math.round(this.originKmX)).toLocaleString()} KM · REDROCK HWY`
            : biome === 'keys-causeway'
            ? 'ATLANTIC OVERPASS BRIDGE'
            : biome === 'everglades'
            ? 'WETLAND EXPRESSWAY'
            : biome === 'metro-edge'
            ? 'OUTER METROPOLIS LOOP'
            : 'SOLIS COAST EXPRESS';
        const gantry = createHighwayGantryMesh(BIOME_LABELS[biome], sub);
        gantry.position.set(0, 0, -18);
        grp.add(gantry);
      }

      if (biome === 'keys-causeway') {
        const slab = new THREE.Mesh(
          new THREE.BoxGeometry(19.6, 1.4, CHUNK_SIZE + 0.4),
          new THREE.MeshStandardMaterial({
            color: 0xffffff,
            map: this.textures.concreteBridge,
            roughness: 0.86,
          })
        );
        slab.position.y = -0.7;
        grp.add(slab);
      }
    }

    // Deterministic biome flora, villas, layered redrock mesas, boulders, cacti, islets, or towers
    const props = generateChunkProps(cx, cz, biome, this.originKmX, this.originKmZ);
    for (const pr of props) {
      if (pr.kind === 'palm') {
        const palm = createPalmTreeMesh(0.95, Math.abs(cx * 17 + cz * 31 + Math.round(pr.lx)), false);
        palm.position.set(pr.lx, 0, pr.lz);
        grp.add(palm);
      } else if (pr.kind === 'islet') {
        const islet = new THREE.Mesh(
          new THREE.CylinderGeometry(pr.w * 0.45, pr.w * 0.65, pr.h, 9),
          new THREE.MeshStandardMaterial({ color: 0xffffff, map: this.textures.sand, roughness: 0.94 })
        );
        islet.position.set(pr.lx, -0.45, pr.lz);
        grp.add(islet);
      } else if (pr.kind === 'mesa') {
        const mesa = createMesaMesh(pr.w, pr.h, pr.d, pr.color, pr.accent, this.textures.rockStrata);
        mesa.position.set(pr.lx, 0, pr.lz);
        grp.add(mesa);
        // Cluster sandstone boulders at mesa base
        const b1 = createDesertBoulderMesh(1.4, Math.abs(cz + Math.round(pr.lx)));
        b1.position.set(pr.lx * 0.65, 0, pr.lz + 8);
        grp.add(b1);
      } else if (pr.kind === 'cactus') {
        const cac = createCactusMesh(pr.h, pr.color);
        cac.position.set(pr.lx, 0, pr.lz);
        grp.add(cac);
        const rock = createDesertBoulderMesh(0.75, Math.abs(cx * 7 + cz * 13 + Math.round(pr.lz)));
        rock.position.set(pr.lx + (pr.lx > 0 ? -3 : 3), 0, pr.lz - 2);
        grp.add(rock);
      } else if (pr.kind === 'pine') {
        const pine = createPineMesh(pr.h, pr.color, pr.accent);
        pine.position.set(pr.lx, 0, pr.lz);
        grp.add(pine);
      } else if (pr.kind === 'villa') {
        const villa = createVillaMesh(pr.w, pr.h, pr.d, pr.color, pr.accent);
        villa.position.set(pr.lx, 0, pr.lz);
        grp.add(villa);
      } else if (pr.kind === 'tower') {
        const b = createBuildingMesh(
          {
            id: `chunk-${cx}-${cz}-${pr.lz}`,
            x: pr.lx,
            z: pr.lz,
            w: pr.w,
            d: pr.d,
            h: pr.h,
            style: 'tower',
            color: pr.color,
            accent: pr.accent,
            neonColor: pr.accent,
          },
          this.textures,
          this.neonMats,
          this.windowMats
        );
        grp.add(b);
      } else if (pr.kind === 'lamp') {
        const lamp = createStreetLampMesh(this.lampBulbMat);
        lamp.position.set(pr.lx, 0, pr.lz);
        grp.add(lamp);
      }
    }
    return grp;
  }

  /** Instant character swap between featured Solis Coast leads (Mateo Vega <-> Elena Rios). */
  public switchCharacter(): void {
    const idx = PLAYABLE_CAST.findIndex((c) => c.id === this.activeCharacterId);
    const next = PLAYABLE_CAST[(idx + 1) % PLAYABLE_CAST.length];
    this.selectCharacter(next.id);
  }

  /** Swap player character to any of the 9 Solis Coast ensemble members! */
  public selectCharacter(id: string): void {
    const next = getCharacterById(id);
    this.activeCharacterId = next.id;
    const oldVisible = this.playerRig.group.visible;
    this.scene.remove(this.playerRig.group);
    this.playerRig = createDetailedCharacterMesh(next, this.textures.contactShadow, !this.isSoftwareGl);
    this.playerRig.group.position.set(this.playerState.x, this.playerState.y, this.playerState.z);
    this.playerRig.group.rotation.y = this.playerState.yaw;
    this.playerRig.group.visible = oldVisible;
    this.optimizeCharacterRig(this.playerRig);
    this.attachTpWeapon();
    this.scene.add(this.playerRig.group);
    this.pipeline?.render(this.simTime);
    this.showToast(`Now playing as ${next.name}`, next.role, 'gold');
    this.emitHud();
  }

  public getActiveCharacterId(): string {
    return this.activeCharacterId;
  }

  public setModalOpen(open: boolean): void {
    this.modalOpen = open;
    if (open) {
      this.keys.clear();
      this.syncKeysToInput();
    }
  }

  /** Fast-travel across the 10,000,000 km world expanse with zero WebGL floating-point jitter! */
  public warpToZone(zoneId: string): void {
    const zone = WORLD_WARP_ZONES.find((z) => z.id === zoneId);
    if (!zone) return;
    this.audio.unlock(true);
    this.originKmX = zone.originKmX;
    this.originKmZ = zone.originKmZ;
    this.activeBiome = zone.biome;
    const isCore = zone.biome === 'solis-core';
    this.setCoreCityVisible(isCore);
    this.clearStreamedChunks();
    this.lastChunkKey = '';

    // Move player & hero vehicle right to highway entry in the destination biome
    const av = this.getActiveVehicle();
    if (av) {
      av.state.x = zone.localX;
      av.state.z = zone.localZ;
      av.state.y = isCore ? groundHeightAt(zone.localX, zone.localZ) : 0;
      av.state.vx = 0;
      av.state.vy = 0;
      av.state.vz = 0;
      av.state.yaw = zone.yaw;
      this.syncVehicleMesh(av);
    }
    this.playerState.x = zone.localX;
    this.playerState.z = zone.localZ;
    this.playerState.y = isCore ? groundHeightAt(zone.localX, zone.localZ) : 0;
    this.playerState.vx = 0;
    this.playerState.vz = 0;
    this.playerState.yaw = zone.yaw;
    this.playerRig.group.position.set(this.playerState.x, this.playerState.y, this.playerState.z);

    // Keep hero GT nearby if player warped on foot
    if (!av && !isCore && this.vehicles.length > 0) {
      const hero = this.vehicles[0];
      hero.state.x = zone.localX + 3.2;
      hero.state.z = zone.localZ - 2.0;
      hero.state.y = 0;
      hero.state.yaw = zone.yaw;
      this.syncVehicleMesh(hero);
    }

    this.syncStreamedChunks(this.playerState.x, this.playerState.z);
    // Re-center outer traffic & roadside NPCs near warped destination so biomes feel alive immediately!
    if (!isCore) {
      let idx = 0;
      for (const v of this.vehicles) {
        if (v.role === 'traffic' || v.role === 'police') {
          v.state.x = idx % 2 === 0 ? -4.2 : 4.2;
          v.state.z = zone.localZ - 75 + idx * 28;
          v.state.y = 0;
          v.state.yaw = idx % 2 === 0 ? 0 : Math.PI;
          v.laneAxis = 'ns';
          v.laneCoord = v.state.x;
          v.laneDir = idx % 2 === 0 ? -1 : 1;
          this.syncVehicleMesh(v);
          idx++;
        }
      }
      this.outerNpcs.forEach((o, i) => {
        o.x = i % 2 === 0 ? -11.4 : 11.4;
        o.z = zone.localZ - 50 + i * 22;
        o.rig.group.position.set(o.x, 0, o.z);
        o.rig.group.visible = true;
      });
    } else {
      for (const o of this.outerNpcs) o.rig.group.visible = false;
    }

    this.camPos.set(zone.localX + 2.8, 3.8, zone.localZ + 8.6);
    this.camTarget.set(zone.localX + 0.4, 1.5, zone.localZ - 12);
    this.phase = 'playing';
    document.body.dataset.state = 'playing';
    this.showToast(zone.name, `${zone.desc}`, 'success');
    this.emitHud();
  }

  public applyTimeOfDay(tod: TimeOfDay): void {
    this.timeOfDay = tod;
    if (tod === 'golden') {
      this.skyMat.uniforms.uTopColor.value.set('#1f518f');
      this.skyMat.uniforms.uMidColor.value.set('#d9938e');
      this.skyMat.uniforms.uHorizonColor.value.set('#f9dbb9');
      this.skyMat.uniforms.uSunDir.value.set(0.68, 0.22, -0.7).normalize();
      this.skyMat.uniforms.uSunColor.value.set('#fff3d1');
      this.sunLight.color.set('#ffe2b8');
      this.sunLight.intensity = 2.05;
      this.sunLight.position.set(92, 46, -85);
      this.hemiLight.color.set('#89c2ff');
      this.hemiLight.groundColor.set('#6e5d52');
      this.hemiLight.intensity = 0.88;
      this.rimLight.color.set('#74c8ff');
      this.rimLight.intensity = 0.65;
      (this.scene.fog as THREE.FogExp2).color.set('#edc2a6');
      (this.scene.fog as THREE.FogExp2).density = 0.0032;
      this.renderer.toneMappingExposure = 1.06;
      this.lampBulbMat.emissiveIntensity = 0.7;
      for (const nm of this.neonMats) nm.emissiveIntensity = 0.8;
      for (const wm of this.windowMats) wm.emissiveIntensity = 0.18;
      (this.waterMesh.material as THREE.MeshPhysicalMaterial).color.set('#0e93b3');
    } else if (tod === 'noon') {
      this.skyMat.uniforms.uTopColor.value.set('#1f6fd4');
      this.skyMat.uniforms.uMidColor.value.set('#6cb3f2');
      this.skyMat.uniforms.uHorizonColor.value.set('#c7e6fa');
      this.skyMat.uniforms.uSunDir.value.set(0.32, 0.82, -0.46).normalize();
      this.skyMat.uniforms.uSunColor.value.set('#ffffff');
      this.sunLight.color.set('#fffaf0');
      this.sunLight.intensity = 2.7;
      this.sunLight.position.set(45, 110, -50);
      this.hemiLight.color.set('#b4dbff');
      this.hemiLight.groundColor.set('#8c8070');
      this.hemiLight.intensity = 1.05;
      this.rimLight.color.set('#cfe8ff');
      this.rimLight.intensity = 0.55;
      (this.scene.fog as THREE.FogExp2).color.set('#badcf4');
      (this.scene.fog as THREE.FogExp2).density = 0.0032;
      this.renderer.toneMappingExposure = 1.05;
      this.lampBulbMat.emissiveIntensity = 0.1;
      for (const nm of this.neonMats) nm.emissiveIntensity = 0.25;
      for (const wm of this.windowMats) wm.emissiveIntensity = 0.04;
      (this.waterMesh.material as THREE.MeshPhysicalMaterial).color.set('#0294b3');
    } else {
      // Vice Night! Rich deep cobalt indigo twilight with glowing Art Deco neons, golden windows & streetlamps
      this.skyMat.uniforms.uTopColor.value.set('#050918');
      this.skyMat.uniforms.uMidColor.value.set('#121a3d');
      this.skyMat.uniforms.uHorizonColor.value.set('#2b204d');
      this.skyMat.uniforms.uSunDir.value.set(0.42, 0.26, -0.86).normalize();
      this.skyMat.uniforms.uSunColor.value.set('#a8c5ff');
      this.sunLight.color.set('#7a96e8');
      this.sunLight.intensity = 0.46;
      this.sunLight.position.set(60, 50, -60);
      this.hemiLight.color.set('#304680');
      this.hemiLight.groundColor.set('#1b1324');
      this.hemiLight.intensity = 0.58;
      this.rimLight.color.set('#ec4899');
      this.rimLight.intensity = 0.42;
      (this.scene.fog as THREE.FogExp2).color.set('#13142b');
      (this.scene.fog as THREE.FogExp2).density = 0.0046;
      this.renderer.toneMappingExposure = 1.18;
      this.lampBulbMat.emissiveIntensity = 2.8;
      for (const nm of this.neonMats) nm.emissiveIntensity = 2.2;
      for (const wm of this.windowMats) wm.emissiveIntensity = 0.95;
      (this.waterMesh.material as THREE.MeshPhysicalMaterial).color.set('#07223b');
    }
    this.pipeline?.updateEnvironment(tod);
    this.emitHud();
  }

  public startGame(fromUserGesture = true): void {
    this.audio.unlock(fromUserGesture);
    if (this.phase === 'gameover') {
      this.resetWorldEntities();
    }
    this.phase = 'playing';
    document.body.dataset.state = 'playing';
    this.clearHeldKeys();
    (document.activeElement as HTMLElement | null)?.blur?.();
    // Snap cinematic low trailing camera framing player + co-star + Apex GT + Ocean Drive neons
    const anchor = this.getActiveAnchor();
    this.camPos.set(anchor.x - 1.6, anchor.y + 3.05, anchor.z + 6.9);
    this.camTarget.set(anchor.x + 1.8, anchor.y + 1.45, anchor.z - 9);
    this.showToast('Welcome to Solis Coast', 'Press F to drive the coral Apex GT', 'info');
    this.emitHud();
  }

  public restartGame(): void {
    this.audio.unlock();
    this.resetWorldEntities();
    this.phase = 'playing';
    document.body.dataset.state = 'playing';
    this.clearHeldKeys();
    this.camPos.set(PLAYER_SPAWN.x + 2.5, 4.4, PLAYER_SPAWN.z + 9.2);
    this.camTarget.set(PLAYER_SPAWN.x, 1.5, PLAYER_SPAWN.z - 8);
    this.showToast('Fresh Run', 'Explore, stunt, or chase the golden beacons', 'info');
    this.emitHud();
  }

  public returnToTitle(): void {
    this.phase = 'title';
    document.body.dataset.state = 'title';
    this.clearHeldKeys();
    this.emitHud();
  }

  public togglePause(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      document.body.dataset.state = 'paused';
      this.clearHeldKeys();
      this.emitHud();
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
      document.body.dataset.state = 'playing';
      this.clearHeldKeys();
      this.emitHud();
    }
  }

  public cycleCamera(): void {
    const order: CameraMode[] = ['chase', 'far', 'hood', 'fp', 'orbit'];
    const next = order[(order.indexOf(this.cameraMode) + 1) % order.length];
    this.setCameraMode(next);
  }

  public setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
    if (mode === 'fp') {
      this.camPitch = 0.0;
    } else if (this.camPitch < 0.06) {
      this.camPitch = 0.28;
    }
    this.syncWeaponVisibility();
    this.emitHud();
  }

  private optimizeCharacterRig(rig: CharacterRig): void {
    const limbs = new Set<THREE.Object3D>([rig.headGroup, rig.leftArm, rig.rightArm, rig.leftLeg, rig.rightLeg]);
    mergeMeshesIntoGroup([rig.bodyPivot], rig.bodyPivot, limbs);
    for (const limb of limbs) {
      mergeMeshesIntoGroup([limb], limb);
    }
  }

  public setGraphicsSettings(partial: Partial<GraphicsSettings>): void {
    const next: GraphicsSettings = { ...this.pipeline.settings, ...partial };
    this.pipeline.applySettings(next);
    this.gpuParticles.setRainEnabled(next.rain);
    this.emitHud();
  }

  public setWeapon(id: WeaponId): void {
    if (this.weaponId === id) return;
    this.weaponId = id;
    this.reloadTimer = 0;
    this.fpWeapons.carbine.group.visible = id === 'carbine';
    this.fpWeapons.pistol.group.visible = id === 'pistol';
    this.attachTpWeapon();
    this.syncWeaponVisibility();
    this.showToast(id === 'carbine' ? 'M4-X Carbine' : 'Viper .45 Sidearm', 'Press R to reload · Left-click / J to fire', 'info');
    this.emitHud();
  }

  public triggerReload(): void {
    if (this.playerState.inVehicleId || this.reloadTimer > 0) return;
    if (this.ammoMap[this.weaponId] >= this.magSizes[this.weaponId]) return;
    this.reloadTimer = this.weaponId === 'carbine' ? 1.15 : 0.88;
    this.audio.unlock();
    this.audio.playReload(this.weaponId);
    this.skinnedSquad[0]?.rig.playClip('reload');
    this.emitHud();
  }

  public triggerRagdollDemo(): void {
    for (const s of this.skinnedSquad) {
      s.ragdollTimer = 2.6;
      s.rig.playClip('ragdoll');
    }
    this.showToast('Ragdoll Sequence', 'Skinned skeleton animation triggered', 'info');
  }

  private buildWeaponRigs(): void {
    this.fpWeapons = {
      carbine: createPbrWeapon('carbine', this.pbr),
      pistol: createPbrWeapon('pistol', this.pbr),
    };
    this.fpWeapons.pistol.group.visible = false;
    this.fpWeaponGroup.add(this.fpWeapons.carbine.group, this.fpWeapons.pistol.group);
    this.fpWeaponGroup.position.set(0.24, -0.22, -0.44);
    this.fpWeaponGroup.visible = false;
    this.camera.add(this.fpWeaponGroup);

    this.muzzleLight = new THREE.PointLight(0xffb85c, 0, 12, 2);
    this.scene.add(this.muzzleLight);
    this.tpWeapon = createPbrWeapon(this.weaponId, this.pbr);
  }

  private attachTpWeapon(): void {
    if (!this.playerRig || !this.tpWeapon) return;
    if (this.tpWeapon.id !== this.weaponId) {
      this.tpWeapon.group.parent?.remove(this.tpWeapon.group);
      this.tpWeapon = createPbrWeapon(this.weaponId, this.pbr);
    }
    this.tpWeapon.group.position.set(0.02, -0.38, -0.14);
    this.tpWeapon.group.rotation.set(0, 0, 0);
    this.tpWeapon.group.scale.setScalar(0.88);
    this.playerRig.rightArm.add(this.tpWeapon.group);
  }

  private syncWeaponVisibility(): void {
    const onFoot = !this.playerState?.inVehicleId;
    const isFp = onFoot && this.cameraMode === 'fp' && this.phase === 'playing';
    this.fpWeaponGroup.visible = isFp;
    if (this.playerRig) {
      this.playerRig.group.visible = onFoot && !isFp;
    }
    if (this.tpWeapon) {
      this.tpWeapon.group.visible = onFoot && !isFp;
    }
  }

  private buildSkinnedSquad(): void {
    // 3 rigged SkinnedMesh humanoids with distinct procedural skin/hair/beard/clothing variation near boardwalk
    const presets = [
      { x: 10.6, z: 3.5, skinHex: 0xd9a07b, shirtHex: 0x1e3a5f, pantsHex: 0x252a34, hairHex: 0x1e1815, hasBeard: true },
      { x: 11.4, z: -8.5, skinHex: 0x7b4c32, shirtHex: 0x8f2d3e, pantsHex: 0x1f242e, hairHex: 0x141210, hasBeard: false },
      { x: 10.2, z: -18.0, skinHex: 0xf1c7a7, shirtHex: 0x3b6e52, pantsHex: 0x453d32, hairHex: 0x4a3525, hasBeard: true },
    ];
    for (let i = 0; i < presets.length; i++) {
      const p = presets[i];
      const rig = createSkinnedHumanoid(p);
      rig.group.position.set(p.x, groundHeightAt(p.x, p.z), p.z);
      rig.group.rotation.y = Math.PI * 0.5;
      rig.playClip(i === 0 ? 'aim' : i === 1 ? 'walk' : 'idle');
      this.scene.add(rig.group);
      this.skinnedSquad.push({ rig, baseZ: p.z, dir: 1, ragdollTimer: 0 });
    }
  }

  public fireWeapon(): void {
    if (this.phase !== 'playing' || this.playerState.inVehicleId) return;
    if (this.reloadTimer > 0 || this.fireCooldown > 0) return;
    const ammo = this.ammoMap[this.weaponId];
    if (ammo <= 0) {
      this.triggerReload();
      return;
    }
    this.ammoMap[this.weaponId] = ammo - 1;
    this.fireCooldown = this.weaponId === 'carbine' ? 0.11 : 0.22;
    this.muzzleTimer = 0.055;
    this.recoilKick = this.weaponId === 'carbine' ? 0.075 : 0.095;
    this.camTrauma = Math.min(0.65, this.camTrauma + (this.weaponId === 'carbine' ? 0.16 : 0.19));
    this.audio.unlock();
    this.audio.playGunshot(this.weaponId);

    const activeRig = this.cameraMode === 'fp' ? this.fpWeapons[this.weaponId] : this.tpWeapon;
    activeRig.flashMesh.visible = true;
    activeRig.flashMesh.rotation.z = Math.random() * Math.PI * 2;

    const muzzlePos = new THREE.Vector3();
    activeRig.muzzlePoint.getWorldPosition(muzzlePos);

    const aimDir = new THREE.Vector3();
    this.camera.getWorldDirection(aimDir);
    if (this.cameraMode !== 'fp') {
      aimDir.set(-Math.sin(this.playerState.yaw), 0.01, -Math.cos(this.playerState.yaw)).normalize();
    }

    const endPos = muzzlePos.clone().addScaledVector(aimDir, 95);
    // Ground intersection spark check
    if (aimDir.y < -0.02) {
      const t = (0.04 - muzzlePos.y) / aimDir.y;
      if (t > 0 && t < 95) {
        endPos.copy(muzzlePos).addScaledVector(aimDir, t);
      }
    }

    this.muzzleLight.position.copy(muzzlePos);
    this.muzzleLight.intensity = 10.5;
    this.tracers.spawn(muzzlePos, endPos);
    this.gpuParticles.spawnMuzzleBurst(muzzlePos.x, muzzlePos.y, muzzlePos.z, aimDir.x, aimDir.y, aimDir.z);
    this.gpuParticles.spawnImpactBurst(endPos.x, endPos.y, endPos.z, -aimDir.x, Math.max(0.4, -aimDir.y), -aimDir.z);
    this.skinnedSquad[0]?.rig.playClip('fire', 0.04);

    if (this.ammoMap[this.weaponId] === 0) {
      this.triggerReload();
    } else {
      this.emitHud();
    }
  }

  public toggleMute(): void {
    this.audio.unlock();
    this.audio.setMuted(!this.audio.isMuted());
    this.emitHud();
  }

  private clearHeldKeys(): void {
    this.keys.clear();
    this.input.forward = false;
    this.input.backward = false;
    this.input.left = false;
    this.input.right = false;
    this.input.jump = false;
    this.input.jumpJustPressed = false;
    this.input.sprint = false;
    this.input.interactJustPressed = false;
  }

  private showToast(title: string, sub: string | undefined, tone: ToastNotice['tone']): void {
    this.toastSeq += 1;
    this.toast = { id: this.toastSeq, title, sub, tone };
    this.toastTimer = 3.2;
  }

  private addCash(amount: number): void {
    this.cash += Math.round(amount);
    if (this.cash > this.bestCash) {
      this.bestCash = this.cash;
      try {
        localStorage.setItem(BEST_CASH_KEY, String(this.bestCash));
      } catch {
        // ignore
      }
    }
  }

  private getActiveVehicle(): VehicleEntity | null {
    if (!this.playerState.inVehicleId) return null;
    return this.vehicles.find((v) => v.state.id === this.playerState.inVehicleId) || null;
  }

  private getActiveAnchor(): { x: number; y: number; z: number; yaw: number } {
    const v = this.getActiveVehicle();
    if (v) return { x: v.state.x, y: v.state.y, z: v.state.z, yaw: v.state.yaw };
    return { x: this.playerState.x, y: this.playerState.y, z: this.playerState.z, yaw: this.playerState.yaw };
  }

  private syncMissionBeacon(): void {
    const m = MISSIONS[this.activeMissionIdx % MISSIONS.length];
    const cp = m.checkpoints[this.missionCheckpointIdx];
    if (!cp || !this.missionActive) {
      this.waypointBeam.visible = false;
      return;
    }
    this.waypointBeam.visible = true;
    this.waypointBeam.position.set(cp.x, groundHeightAt(cp.x, cp.z), cp.z);
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      e.preventDefault();
    }

    if (this.phase === 'title') {
      if (code === 'Enter' || code === 'Space') {
        this.startGame();
      }
      return;
    }

    if (this.modalOpen) {
      return;
    }
    if (code === 'Escape' || code === 'KeyP') {
      this.togglePause();
      return;
    }
    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }
    if (code === 'KeyC' && this.phase === 'playing') {
      this.cycleCamera();
      return;
    }
    if (code === 'Digit1' && this.phase === 'playing') {
      this.setWeapon('carbine');
      return;
    }
    if (code === 'Digit2' && this.phase === 'playing') {
      this.setWeapon('pistol');
      return;
    }
    if (code === 'Tab' && this.phase === 'playing') {
      e.preventDefault();
      this.setWeapon(this.weaponId === 'carbine' ? 'pistol' : 'carbine');
      return;
    }
    if (code === 'KeyR' && this.phase === 'playing') {
      if (e.shiftKey || this.playerState.inVehicleId) {
        this.restartGame();
      } else {
        this.triggerReload();
      }
      return;
    }
    if (code === 'KeyJ' && this.phase === 'playing') {
      this.firingHeld = true;
      this.fireWeapon();
      return;
    }
    if (code === 'KeyQ' && this.phase === 'playing') {
      this.aiming = !this.aiming;
      this.emitHud();
      return;
    }
    if (code === 'KeyT' && this.phase === 'playing') {
      this.triggerRagdollDemo();
      return;
    }

    if (this.phase !== 'playing') return;

    const alreadyHeld = this.keys.has(code);
    this.keys.add(code);

    if (code === 'Space' && !alreadyHeld) {
      this.input.jumpJustPressed = true;
    }
    if ((code === 'KeyF' || code === 'KeyE') && !alreadyHeld) {
      this.input.interactJustPressed = true;
    }
    this.syncKeysToInput();
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
    if (e.code === 'KeyJ') this.firingHeld = false;
    this.syncKeysToInput();
  };

  private syncKeysToInput(): void {
    this.input.forward = this.keys.has('KeyW') || this.keys.has('ArrowUp');
    this.input.backward = this.keys.has('KeyS') || this.keys.has('ArrowDown');
    this.input.left = this.keys.has('KeyA') || this.keys.has('ArrowLeft');
    this.input.right = this.keys.has('KeyD') || this.keys.has('ArrowRight');
    this.input.jump = this.keys.has('Space');
    this.input.sprint = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
  }

  private handlePointerDown = (e: PointerEvent): void => {
    if (this.phase !== 'playing') return;
    if (e.target !== this.renderer.domElement) return;
    this.audio.unlock();
    if (!this.playerState.inVehicleId && e.button === 0 && this.cameraMode === 'fp') {
      this.firingHeld = true;
      this.fireWeapon();
    } else if (!this.playerState.inVehicleId && e.button === 2) {
      this.aiming = true;
      this.emitHud();
    }
    this.draggingLook = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (!this.draggingLook || this.phase !== 'playing') return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.camYawOffset -= dx * 0.0055;
    this.camPitch = clamp(this.camPitch + dy * 0.004, this.cameraMode === 'fp' ? -0.55 : 0.06, this.cameraMode === 'fp' ? 0.55 : 0.92);
  };

  private handlePointerUp = (e: PointerEvent): void => {
    this.draggingLook = false;
    if (e.button === 0) this.firingHeld = false;
    if (e.button === 2) {
      this.aiming = false;
      this.emitHud();
    }
  };

  private handleBlur = (): void => {
    this.clearHeldKeys();
    this.draggingLook = false;
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    window.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    document.addEventListener('visibilitychange', this.handleBlur);

    this.resizeObs = new ResizeObserver(() => {
      if (this.disposed) return;
      const w = Math.max(320, this.container.clientWidth || window.innerWidth);
      const h = Math.max(240, this.container.clientHeight || window.innerHeight);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      this.pipeline?.resize(w, h);
    });
    this.resizeObs.observe(this.container);
  }

  private findNearestVehicle(maxDist: number): { entity: VehicleEntity; dist: number } | null {
    let best: VehicleEntity | null = null;
    let bestD = maxDist;
    for (const v of this.vehicles) {
      const d = Math.hypot(v.state.x - this.playerState.x, v.state.z - this.playerState.z);
      if (d < bestD) {
        bestD = d;
        best = v;
      }
    }
    return best ? { entity: best, dist: bestD } : null;
  }

  private stepSimulation(dt: number): void {
    this.simTime += dt;
    if (this.skyMat.uniforms.uTime) {
      this.skyMat.uniforms.uTime.value = this.simTime;
    }

    // Gentle ocean wave shimmer
    const wp = this.waterGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < wp.count; i++) {
      const x = wp.getX(i);
      const z = wp.getZ(i);
      wp.setY(i, Math.sin(x * 0.08 + this.simTime * 1.45) * 0.24 + Math.cos(z * 0.06 + this.simTime * 1.1) * 0.2);
    }
    wp.needsUpdate = true;

    // Gentle palm tree breeze sway + GPU instanced forest wind uniform
    this.forest?.update(this.simTime);
    for (let i = 0; i < this.palmGroups.length; i++) {
      const p = this.palmGroups[i];
      p.rotation.z = Math.sin(this.simTime * 1.2 + i * 0.7) * 0.025;
    }

    // Step rigged SkinnedMesh humanoid AnimationMixers
    for (let i = 0; i < this.skinnedSquad.length; i++) {
      const s = this.skinnedSquad[i];
      s.rig.update(dt);
      if (s.ragdollTimer > 0) {
        s.ragdollTimer -= dt;
        if (s.ragdollTimer <= 0) {
          s.rig.playClip(i === 0 ? 'aim' : i === 1 ? 'walk' : 'idle');
        }
      } else if (i === 1) {
        s.rig.group.position.z += s.dir * dt * 1.5;
        if (s.rig.group.position.z > -2) s.dir = -1;
        if (s.rig.group.position.z < -16) s.dir = 1;
        s.rig.group.rotation.y = s.dir > 0 ? 0 : Math.PI;
      }
    }

    // Step weapon timers, recoil, reload, muzzle flash & HDR tracers
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    if (this.firingHeld && this.weaponId === 'carbine' && this.phase === 'playing' && !this.playerState.inVehicleId) {
      this.fireWeapon();
    }
    if (this.muzzleTimer > 0) {
      this.muzzleTimer -= dt;
      if (this.muzzleTimer <= 0) {
        this.fpWeapons.carbine.flashMesh.visible = false;
        this.fpWeapons.pistol.flashMesh.visible = false;
        if (this.tpWeapon) this.tpWeapon.flashMesh.visible = false;
        this.muzzleLight.intensity = 0;
      } else {
        this.muzzleLight.intensity *= 0.72;
      }
    }
    if (this.reloadTimer > 0) {
      this.reloadTimer -= dt;
      const activeFp = this.fpWeapons[this.weaponId];
      activeFp.magazine.position.y = -0.095 - Math.sin((this.reloadTimer / 1.15) * Math.PI) * 0.22;
      if (this.reloadTimer <= 0) {
        this.ammoMap[this.weaponId] = this.magSizes[this.weaponId];
        activeFp.magazine.position.y = this.weaponId === 'carbine' ? -0.095 : -0.09;
        this.emitHud();
      }
    }
    this.recoilKick *= Math.exp(-14 * dt);
    const activeFp = this.fpWeapons[this.weaponId];
    activeFp.bolt.position.z = (this.weaponId === 'carbine' ? -0.04 : -0.045) + this.recoilKick * 0.7;
    const speedOnFoot = Math.hypot(this.playerState?.vx || 0, this.playerState?.vz || 0);
    const bobX = Math.cos(this.simTime * 8.5) * Math.min(1, speedOnFoot / 5) * 0.012;
    const bobY = Math.abs(Math.sin(this.simTime * 8.5)) * Math.min(1, speedOnFoot / 5) * 0.014;
    const targetX = this.aiming ? 0.0 : 0.24 + bobX;
    const targetY = this.aiming ? -0.115 : -0.22 - bobY;
    const targetZ = this.aiming ? -0.32 + this.recoilKick : -0.44 + this.recoilKick;
    this.fpWeaponGroup.position.lerp(_vec3.set(targetX, targetY, targetZ), 1 - Math.exp(-14 * dt));
    this.fpWeaponGroup.rotation.x = this.recoilKick * 0.9 - (this.reloadTimer > 0 ? 0.28 : 0);

    this.tracers?.update(dt);
    this.gpuParticles?.update(dt, this.camera.position, this.timeOfDay === 'night');

    // Floating rotating golden briefcases
    for (const c of this.collectibleMeshes) {
      if (c.collected) continue;
      c.mesh.rotation.y += dt * 1.6;
      c.mesh.position.y = groundHeightAt(c.x, c.z) + 1.15 + Math.sin(this.simTime * 2.5 + c.x) * 0.22;
    }

    // Pulsing repair zone rings (subtle alpha breathing)
    for (const ring of this.repairRings) {
      ring.rotation.z += dt * 0.5;
    }

    // Update ambient AI traffic & police even during Title flyover!
    this.stepVehiclesAI(dt);

    if (this.phase === 'title') {
      // Sweeping golden-hour helicopter flyover framed over beach & ocean looking SW across skyline
      const t = this.simTime * 0.12;
      const cx = 56 + Math.sin(t * 0.8) * 10;
      const cy = 22 + Math.sin(t * 0.5) * 2.5;
      const cz = 36 - Math.cos(t * 0.65) * 26;
      this.camera.position.set(cx, cy, cz);
      this.camera.lookAt(-18, 9, cz - 38);
      this.audio.updateLoop({
        inVehicle: false,
        rpm: 0,
        drifting: false,
        nitroActive: false,
        wantedStars: 0,
        paused: true,
        time: this.simTime,
      });
      this.updateParticles(dt);
      return;
    }

    if (this.phase !== 'playing') {
      this.audio.updateLoop({
        inVehicle: false,
        rpm: 0,
        drifting: false,
        nitroActive: false,
        wantedStars: 0,
        paused: true,
        time: this.simTime,
      });
      return;
    }

    // Decay hitstop (sim freeze while camera shake/particles continue ticking!)
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.updateParticles(dt);
      this.updateCamera(dt);
      return;
    }

    this.playTime += dt;
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toast = null;
    }
    if (this.repairCooldown > 0) this.repairCooldown -= dt;

    // Handle Enter/Exit Vehicle toggle (F or E)
    const activeVeh = this.getActiveVehicle();
    if (this.input.interactJustPressed) {
      if (activeVeh) {
        // Exit vehicle to left side door
        const leftX = -Math.cos(activeVeh.state.yaw) * 2.1;
        const leftZ = Math.sin(activeVeh.state.yaw) * 2.1;
        this.playerState.x = activeVeh.state.x + leftX;
        this.playerState.z = activeVeh.state.z + leftZ;
        this.playerState.y = groundHeightAt(this.playerState.x, this.playerState.z);
        this.playerState.vx = activeVeh.state.vx * 0.25;
        this.playerState.vz = activeVeh.state.vz * 0.25;
        this.playerState.yaw = activeVeh.state.yaw;
        this.playerState.inVehicleId = null;
        this.playerRig.group.visible = true;
        this.audio.playDoorLatch();
      } else {
        const nearestNpc = this.findNearestCrewNpc(4.5);
        const nearest = this.findNearestVehicle(5.8);
        if (nearestNpc && (!nearest || nearestNpc.dist < nearest.dist)) {
          const prof = nearestNpc.npc.profile;
          if (prof) {
            if (!nearestNpc.npc.rewardClaimed && prof.bonusCash) {
              nearestNpc.npc.rewardClaimed = true;
              this.addCash(prof.bonusCash);
              this.audio.playPickup();
              this.showToast(`${prof.name} +$${prof.bonusCash}`, prof.greeting, 'gold');
            } else {
              this.showToast(prof.name, prof.greeting, 'info');
            }
          }
        } else if (nearest) {
          this.playerState.inVehicleId = nearest.entity.state.id;
          this.playerRig.group.visible = false;
          this.audio.playDoorLatch();
          if (nearest.entity.role === 'police' && this.heat < 1.2) {
            this.heat = 1.6;
            this.showToast('Patrol Car Taken!', 'Wanted level increased', 'danger');
          } else {
            this.showToast(`Entered ${nearest.entity.state.name}`, 'W/S Drive · Space Drift · Shift Nitro', 'info');
          }
          nearest.entity.role = 'hero';
        }
      }
    }

    // Active Player vs Active Vehicle update
    const curVeh = this.getActiveVehicle();
    if (curVeh) {
      const s = curVeh.state;
      const throttle = (this.input.forward ? 1 : 0) - (this.input.backward ? 1 : 0);
      const steer = (this.input.left ? 1 : 0) - (this.input.right ? 1 : 0);
      const res = stepVehiclePhysics(
        s,
        { throttle, steer, handbrake: this.input.jump, nitro: this.input.sprint },
        dt,
        STATIC_COLLIDERS
      );

      // Sync player anchor to vehicle
      this.playerState.x = s.x;
      this.playerState.y = s.y;
      this.playerState.z = s.z;
      this.playerState.yaw = s.yaw;

      // Off-road desert/beach tire dust plumes
      if (
        Math.abs(s.speed) > 9 &&
        ((this.activeBiome === 'sunburst-desert' && Math.abs(s.x) > 9.5) ||
          (this.activeBiome === 'solis-core' && s.x > 22 && s.x < 56)) &&
        Math.random() < 0.65
      ) {
        this.spawnParticle(
          s.x + (Math.random() - 0.5) * 1.6,
          s.y + 0.16,
          s.z + (Math.random() - 0.5) * 1.6,
          (Math.random() - 0.5) * 1.8,
          1.1 + Math.random() * 0.8,
          (Math.random() - 0.5) * 1.8,
          0.6,
          0.42,
          this.activeBiome === 'sunburst-desert' ? 0xc28355 : 0xd6b888
        );
      }

      // Drift tire smoke & bonus cash
      if (s.drifting && Math.random() < 0.72) {
        const bx = s.x + Math.sin(s.yaw) * 1.4;
        const bz = s.z + Math.cos(s.yaw) * 1.4;
        this.spawnParticle(
          bx + (Math.random() - 0.5) * 1.3,
          s.y + 0.18,
          bz + (Math.random() - 0.5) * 1.3,
          (Math.random() - 0.5) * 1.6,
          1.2 + Math.random() * 0.9,
          (Math.random() - 0.5) * 1.6,
          0.55,
          0.35 + Math.random() * 0.25,
          0xe2e8f0
        );
        if (s.driftTime > 0.6) {
          this.addCash(Math.round(dt * 120));
        }
      }

      // Nitro exhaust blue-amber sparks
      if (s.nitroActive) {
        const exX = s.x + Math.sin(s.yaw) * 2.25;
        const exZ = s.z + Math.cos(s.yaw) * 2.25;
        this.spawnParticle(
          exX + (Math.random() - 0.5) * 0.8,
          s.y + 0.36,
          exZ + (Math.random() - 0.5) * 0.8,
          Math.sin(s.yaw) * 5,
          0.4,
          Math.cos(s.yaw) * 5,
          0.22,
          0.28,
          Math.random() > 0.5 ? 0x38bdf8 : 0xf59e0b
        );
      }

      if (res.impactStrength > 6) {
        this.camTrauma = Math.min(1, this.camTrauma + res.impactStrength * 0.025);
        this.audio.playImpact(res.impactStrength);
        if (res.impactStrength > 16) {
          this.hitstopTimer = 0.032;
          this.playerState.hp = Math.max(0, this.playerState.hp - (res.impactStrength - 14) * 0.45);
        }
        // Sparks burst
        for (let k = 0; k < 8; k++) {
          this.spawnParticle(
            s.x,
            s.y + 0.7,
            s.z,
            (Math.random() - 0.5) * 10,
            2 + Math.random() * 5,
            (Math.random() - 0.5) * 10,
            0.35,
            0.16,
            0xfbbf24
          );
        }
      }

      if (res.justLaunched) {
        this.audio.playJump();
        this.showToast('AIRBORNE!', 'Hold steady for landing bonus', 'gold');
      }
      if (res.landedStuntAirTime > 0) {
        this.stuntsCompleted += 1;
        const bonus = Math.round(res.landedStuntAirTime * 900);
        this.addCash(bonus);
        this.camTrauma = Math.min(1, this.camTrauma + 0.35);
        this.audio.playPickup();
        this.showToast(`Stunt Jump +$${bonus.toLocaleString()}`, `${res.landedStuntAirTime.toFixed(1)}s airtime`, 'gold');
      }

      // Auto-repair when driving through Pay & Spray bay
      if (this.repairCooldown <= 0) {
        for (const rz of REPAIR_ZONES) {
          if (Math.hypot(s.x - rz.x, s.z - rz.z) < rz.radius) {
            s.hp = s.maxHp;
            s.nitro = 100;
            this.playerState.hp = this.playerState.maxHp;
            this.heat = Math.max(0, this.heat - 2.0);
            this.repairCooldown = 8.0;
            this.audio.playPickup();
            this.showToast('Solis Garage Service', 'Vehicle repaired · Heat cooled down', 'success');
          }
        }
      }

      // Vehicle hull failure
      if (s.hp <= 0) {
        this.triggerGameOver('wasted');
      }

      this.audio.updateLoop({
        inVehicle: true,
        rpm: s.rpm,
        drifting: s.drifting,
        nitroActive: s.nitroActive,
        wantedStars: this.wantedStars,
        paused: false,
        time: this.simTime,
      });
    } else {
      // On-foot player physics
      const res = stepPlayerPhysics(this.playerState, this.input, this.camYawOffset, dt, STATIC_COLLIDERS);
      if (res.jumped) this.audio.playJump();
      this.audio.updateLoop({
        inVehicle: false,
        rpm: 0,
        drifting: false,
        nitroActive: false,
        wantedStars: this.wantedStars,
        paused: false,
        time: this.simTime,
      });
    }

    // Vehicle-vehicle collisions + damage + wanted heat trigger!
    this.resolveVehicleCollisions();

    // Update pedestrians (dodging fast cars!)
    this.stepPedestrians(dt);

    // Collectibles pickup check
    const anchor = this.getActiveAnchor();
    for (const c of this.collectibleMeshes) {
      if (c.collected) continue;
      if (Math.hypot(anchor.x - c.x, anchor.z - c.z) < (curVeh ? 3.2 : 1.9)) {
        c.collected = true;
        c.mesh.visible = false;
        this.collectiblesFound += 1;
        this.addCash(c.value);
        this.audio.playPickup();
        this.showToast(`${c.label} +$${c.value.toLocaleString()}`, `${this.collectiblesFound}/${COLLECTIBLES.length} stashes found`, 'gold');
        for (let k = 0; k < 12; k++) {
          this.spawnParticle(
            c.x,
            groundHeightAt(c.x, c.z) + 1.2,
            c.z,
            (Math.random() - 0.5) * 7,
            3 + Math.random() * 5,
            (Math.random() - 0.5) * 7,
            0.55,
            0.22,
            0xfacc15
          );
        }
      }
    }

    // Active Mission checkpoint timer & progression
    if (this.missionActive) {
      const m = MISSIONS[this.activeMissionIdx % MISSIONS.length];
      const cp = m.checkpoints[this.missionCheckpointIdx];
      this.missionTimeLeft = Math.max(0, this.missionTimeLeft - dt);
      if (cp && Math.hypot(anchor.x - cp.x, anchor.z - cp.z) < 6.8) {
        this.missionCheckpointIdx += 1;
        this.audio.playPickup();
        if (this.missionCheckpointIdx >= m.checkpoints.length) {
          this.missionsCompleted += 1;
          this.addCash(m.reward);
          this.heat = Math.min(5, this.heat + 0.9);
          this.showToast(`Contract Complete +$${m.reward.toLocaleString()}`, `${m.title} cleared`, 'success');
          this.activeMissionIdx = (this.activeMissionIdx + 1) % MISSIONS.length;
          this.missionCheckpointIdx = 0;
          this.missionTimeLeft = MISSIONS[this.activeMissionIdx].timeLimit;
        } else {
          this.addCash(400);
          this.missionTimeLeft = Math.min(m.timeLimit, this.missionTimeLeft + 12);
          this.showToast(`Checkpoint Reached +$400`, `Next: ${m.checkpoints[this.missionCheckpointIdx].label}`, 'info');
        }
        this.syncMissionBeacon();
      } else if (this.missionTimeLeft <= 0) {
        this.showToast('Contract Expired', 'Starting next coastal run', 'danger');
        this.activeMissionIdx = (this.activeMissionIdx + 1) % MISSIONS.length;
        this.missionCheckpointIdx = 0;
        this.missionTimeLeft = MISSIONS[this.activeMissionIdx].timeLimit;
        this.syncMissionBeacon();
      }
    }

    // Wanted Heat & Police line-of-sight check
    let policeClose = false;
    for (const v of this.vehicles) {
      if (v.role !== 'police') continue;
      if (Math.hypot(v.state.x - anchor.x, v.state.z - anchor.z) < 42) {
        policeClose = true;
        break;
      }
    }
    const hNext = stepHeatState(this.heat, this.evasionTimer, policeClose, dt);
    this.heat = hNext.heat;
    this.wantedStars = hNext.stars;
    this.evasionTimer = hNext.evasionTimer;
    this.evading = hNext.evading;

    if (this.playerState.hp <= 0) {
      this.triggerGameOver('wasted');
    }

    // Sync meshes & camera
    this.syncEntityMeshes();
    this.updateParticles(dt);
    this.updateCamera(dt);

    // Clear single-frame edge triggers
    this.input.jumpJustPressed = false;
    this.input.interactJustPressed = false;
  }

  private stepVehiclesAI(dt: number): void {
    const anchor = this.getActiveAnchor();
    for (const v of this.vehicles) {
      if (v.state.id === this.playerState.inVehicleId) continue;

      if (v.role === 'traffic') {
        const s = v.state;
        const isCore = this.activeBiome === 'solis-core';
        const speed = isCore ? 11.5 : 19.5;
        if (!isCore) {
          // Keep highway traffic flowing continuously around player across the entire 10,000,000 km road!
          s.yaw = v.laneDir < 0 ? 0 : Math.PI;
          s.z += v.laneDir * speed * dt;
          if (s.z < anchor.z - 150) s.z = anchor.z + 150;
          if (s.z > anchor.z + 150) s.z = anchor.z - 150;
          const targetX = v.laneDir < 0 ? -4.2 : 4.2;
          s.x += (targetX - s.x) * Math.min(1, dt * 4);
          s.y = 0;
        } else if (v.laneAxis === 'ns') {
          s.yaw = v.laneDir < 0 ? 0 : Math.PI;
          s.z += v.laneDir * speed * dt;
          if (s.z < -112) s.z = 112;
          if (s.z > 112) s.z = -112;
          s.x += (v.laneCoord - s.x) * Math.min(1, dt * 3);
          s.y = groundHeightAt(s.x, s.z);
        } else {
          s.yaw = v.laneDir > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
          s.x += v.laneDir * speed * dt;
          if (s.x < -112) s.x = 4;
          if (s.x > 4) s.x = -112;
          s.y = groundHeightAt(s.x, s.z);
        }
        s.speed = speed;
        s.wheelSpin += (speed / 0.36) * dt;
      } else if (v.role === 'police') {
        const s = v.state;
        const chasing = this.phase === 'playing' && this.wantedStars > 0;
        s.sirenOn = chasing;
        if (chasing) {
          // Intercept player using solid physics!
          const dx = anchor.x - s.x;
          const dz = anchor.z - s.z;
          const dist = Math.hypot(dx, dz);
          const targetYaw = Math.atan2(-dx, -dz);
          let diff = targetYaw - s.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const steer = clamp(diff * 2.2, -1, 1);
          const throttle = dist > 6 ? 0.92 : 0.45;
          stepVehiclePhysics(s, { throttle, steer, handbrake: Math.abs(diff) > 1.1, nitro: this.wantedStars >= 3 }, dt, STATIC_COLLIDERS);

          // Bust check if player is trapped on foot near police
          if (!this.playerState.inVehicleId && dist < 3.4 && this.wantedStars >= 1) {
            this.playerState.hp = Math.max(0, this.playerState.hp - dt * 34);
          }
        } else {
          // Calm patrol loop along avenue
          const speed = 10.0;
          if (v.laneAxis === 'ns') {
            s.yaw = v.laneDir < 0 ? 0 : Math.PI;
            s.z += v.laneDir * speed * dt;
            if (s.z < -108) v.laneDir = 1;
            if (s.z > 108) v.laneDir = -1;
          } else {
            s.yaw = v.laneDir > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
            s.x += v.laneDir * speed * dt;
            if (s.x < -100) v.laneDir = 1;
            if (s.x > -2) v.laneDir = -1;
          }
          s.y = groundHeightAt(s.x, s.z);
          s.speed = speed;
          s.wheelSpin += (speed / 0.36) * dt;
        }
      }
      // Flash police lightbars
      if (v.rig.sirenRedMat && v.rig.sirenBlueMat) {
        if (v.state.sirenOn) {
          const flash = Math.sin(this.simTime * 16) > 0;
          v.rig.sirenRedMat.emissiveIntensity = flash ? 3.5 : 0.25;
          v.rig.sirenBlueMat.emissiveIntensity = flash ? 0.25 : 3.5;
        } else {
          v.rig.sirenRedMat.emissiveIntensity = 0.25;
          v.rig.sirenBlueMat.emissiveIntensity = 0.25;
        }
      }
      this.syncVehicleMesh(v);
    }
  }

  private resolveVehicleCollisions(): void {
    const activeVeh = this.getActiveVehicle();
    for (let i = 0; i < this.vehicles.length; i++) {
      for (let j = i + 1; j < this.vehicles.length; j++) {
        const a = this.vehicles[i];
        const b = this.vehicles[j];
        const hit = resolveCircleCircle(a.state.x, a.state.z, a.state.radius, b.state.x, b.state.z, b.state.radius);
        if (hit.hit) {
          a.state.x += hit.nx * hit.penetration * 0.5;
          a.state.z += hit.nz * hit.penetration * 0.5;
          b.state.x -= hit.nx * hit.penetration * 0.5;
          b.state.z -= hit.nz * hit.penetration * 0.5;

          if (activeVeh && (a === activeVeh || b === activeVeh)) {
            const relSpeed = Math.hypot(a.state.vx - b.state.vx, a.state.vz - b.state.vz);
            if (relSpeed > 4.5) {
              this.audio.playImpact(relSpeed);
              this.camTrauma = Math.min(1, this.camTrauma + 0.32);
              const other = a === activeVeh ? b : a;
              if (other.role === 'police' || relSpeed > 11) {
                this.heat = Math.min(5, this.heat + (other.role === 'police' ? 1.15 : 0.45));
                if (this.wantedStars === 0 && this.heat > 0.3) {
                  this.showToast('Police Alerted', 'Evade patrols or hit Solis Garage', 'danger');
                }
              }
              activeVeh.state.hp = Math.max(0, activeVeh.state.hp - relSpeed * 0.35);
            }
            const push = Math.max(5, relSpeed * 0.45);
            activeVeh.state.vx += hit.nx * (a === activeVeh ? push : -push) * 0.35;
            activeVeh.state.vz += hit.nz * (a === activeVeh ? push : -push) * 0.35;
          }
        }
      }
    }
  }

  private findNearestCrewNpc(maxDist: number): { npc: PedestrianEntity; dist: number } | null {
    let best: PedestrianEntity | null = null;
    let bestD = maxDist;
    for (const p of this.pedestrians) {
      if (!p.isCrew || !p.profile) continue;
      const d = Math.hypot(p.x - this.playerState.x, p.z - this.playerState.z);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best ? { npc: best, dist: bestD } : null;
  }

  private stepPedestrians(dt: number): void {
    const anchor = this.getActiveAnchor();
    const isCore = this.activeBiome === 'solis-core';
    // Stream outer procedural chunks around player as they drive seamlessly past the horizon!
    this.syncStreamedChunks(anchor.x, anchor.z);

    for (const o of this.outerNpcs) {
      o.rig.group.visible = !isCore;
      if (isCore) continue;
      if (o.z > anchor.z + 90) o.z -= 210;
      if (o.z < anchor.z - 120) o.z += 210;
      o.rig.group.position.set(o.x, 0, o.z);
      o.rig.group.rotation.y = Math.atan2(-(anchor.x - o.x), -(anchor.z - o.z));
      o.rig.rightArm.rotation.x = Math.sin(this.simTime * 2.8 + o.phase) * 0.25 - 0.15;
      o.rig.headGroup.rotation.y = Math.sin(this.simTime * 0.9 + o.phase) * 0.22;
    }

    for (const p of this.pedestrians) {
      p.rig.group.visible = isCore;
      if (p.ringMesh) {
        p.ringMesh.visible = isCore;
        if (isCore) p.ringMesh.rotation.z += dt * 0.8;
      }
      if (!isCore) continue;

      if (p.standing) {
        // Gentle idle breathing, head glance + friendly arm wave when player is nearby
        const distToPlayer = Math.hypot(p.x - anchor.x, p.z - anchor.z);
        p.rig.headGroup.rotation.y = Math.sin(this.simTime * 0.8 + p.x) * 0.22;
        if (p.isCrew && distToPlayer < 12) {
          p.yaw = Math.atan2(-(anchor.x - p.x), -(anchor.z - p.z));
          p.rig.rightArm.rotation.x = -2.1 + Math.sin(this.simTime * 5.0) * 0.25;
        } else {
          p.rig.rightArm.rotation.x = Math.sin(this.simTime * 1.4 + p.x) * 0.08;
        }
        p.rig.leftArm.rotation.x = Math.sin(this.simTime * 1.3 + p.z) * 0.06;
        p.rig.leftLeg.rotation.x = 0;
        p.rig.rightLeg.rotation.x = 0;
        p.rig.group.rotation.y = p.yaw;
        continue;
      }

      const dx = p.x - anchor.x;
      const dz = p.z - anchor.z;
      const d = Math.hypot(dx, dz);
      if (d < 9.5 && this.getActiveVehicle() && Math.abs(this.getActiveVehicle()!.state.speed) > 6) {
        // Dodge away from speeding vehicle!
        const inv = 1 / Math.max(0.1, d);
        p.vx = dx * inv * 5.2;
        p.vz = dz * inv * 5.2;
        p.yaw = Math.atan2(-p.vx, -p.vz);
        p.fleeTimer = 1.6;
      } else if (p.fleeTimer > 0) {
        p.fleeTimer -= dt;
      } else {
        p.vx = 0;
        p.vz = p.dir * p.speed;
        p.yaw = p.dir < 0 ? 0 : Math.PI;
        if (p.z < p.patrolMinZ) p.dir = 1;
        if (p.z > p.patrolMaxZ) p.dir = -1;
      }
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      if (isInOcean(p.x, p.z)) p.x -= 0.4;
      p.walkDist += Math.hypot(p.vx, p.vz) * dt;

      const py = groundHeightAt(p.x, p.z);
      p.rig.group.position.set(p.x, py, p.z);
      p.rig.group.rotation.y = p.yaw;
      const swing = Math.sin(p.walkDist * 2.4) * 0.55;
      p.rig.leftLeg.rotation.x = swing;
      p.rig.rightLeg.rotation.x = -swing;
      p.rig.leftArm.rotation.x = -swing * 0.7;
      p.rig.rightArm.rotation.x = swing * 0.7;
    }
  }

  private syncVehicleMesh(v: VehicleEntity): void {
    const s = v.state;
    v.rig.group.position.set(s.x, s.y, s.z);
    v.rig.group.rotation.y = s.yaw;
    v.rig.bodyTilt.rotation.x = s.pitch;
    v.rig.bodyTilt.rotation.z = s.roll;
    v.rig.frontLeftPivot.rotation.y = s.steerAngle;
    v.rig.frontRightPivot.rotation.y = s.steerAngle;
    for (const w of v.rig.wheels) w.rotation.x = -s.wheelSpin;
    v.rig.tailLightMat.emissiveIntensity = s.braking ? 3.8 : this.timeOfDay === 'night' ? 2.1 : 1.45;
    v.rig.headLightMat.emissiveIntensity = this.timeOfDay === 'night' ? 3.2 : 1.65;
    v.rig.headBeamMat.opacity = this.timeOfDay === 'night' ? 0.45 : this.timeOfDay === 'golden' ? 0.08 : 0.0;
    const tlGlow = s.braking ? 3.2 : this.timeOfDay === 'night' ? 2.2 : 0.65;
    if (v.rig.tailLightLeft) v.rig.tailLightLeft.intensity = tlGlow;
    if (v.rig.tailLightRight) v.rig.tailLightRight.intensity = tlGlow;
  }

  private syncEntityMeshes(): void {
    // Player on-foot articulated animation
    const ps = this.playerState;
    if (!ps.inVehicleId) {
      this.playerRig.group.position.set(ps.x, ps.y, ps.z);
      this.playerRig.group.rotation.y = ps.yaw;
      const invXZ = 1 / Math.sqrt(Math.max(0.5, ps.squashY));
      this.playerRig.bodyPivot.scale.set(invXZ, ps.squashY, invXZ);
      const speed = Math.hypot(ps.vx, ps.vz);
      const amp = clamp(speed / 6.0, 0, 1) * 0.75;
      const swing = Math.sin(ps.walkDist * 2.5) * amp;
      this.playerRig.leftLeg.rotation.x = swing;
      this.playerRig.rightLeg.rotation.x = -swing;
      this.playerRig.leftArm.rotation.x = -swing * 0.85;
      this.playerRig.rightArm.rotation.x = swing * 0.85;
    }
    const av = this.getActiveVehicle();
    if (av) this.syncVehicleMesh(av);
  }

  private updateParticles(dt: number): void {
    let dirty = false;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      dirty = true;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        _mat4.makeTranslation(0, -50, 0);
        this.particleInst.setMatrixAt(i, _mat4);
        continue;
      }
      p.vy -= 4.5 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const fade = 1 - p.age / p.life;
      const s = p.size * (0.6 + fade * 0.8);
      _vec3.set(p.x, p.y, p.z);
      _scale3.setScalar(s);
      _mat4.compose(_vec3, _quat, _scale3);
      this.particleInst.setMatrixAt(i, _mat4);
      this.particleInst.setColorAt(i, p.color);
    }
    if (dirty) {
      this.particleInst.instanceMatrix.needsUpdate = true;
      if (this.particleInst.instanceColor) this.particleInst.instanceColor.needsUpdate = true;
    }
  }

  private updateCamera(dt: number): void {
    const curVeh = this.getActiveVehicle();
    const anchor = this.getActiveAnchor();

    // Gently decay manual orbit yaw back behind vehicle when driving
    if (curVeh && !this.draggingLook && Math.abs(curVeh.state.speed) > 4) {
      this.camYawOffset *= Math.exp(-2.8 * dt);
    }

    const baseYaw = (curVeh ? curVeh.state.yaw : 0) + this.camYawOffset;
    const dist =
      this.cameraMode === 'far'
        ? curVeh ? 11.4 : 7.8
        : this.cameraMode === 'hood'
        ? curVeh ? 0.2 : 3.8
        : this.cameraMode === 'orbit'
        ? 13.5
        : curVeh ? 7.4 : 5.2;

    let desiredX: number;
    let desiredY: number;
    let desiredZ: number;
    let lookX = anchor.x;
    let lookY = anchor.y + (curVeh ? 1.35 : 1.5);
    let lookZ = anchor.z;

    if (this.cameraMode === 'fp' && !curVeh) {
      this.playerState.yaw = this.camYawOffset;
      desiredX = this.playerState.x;
      desiredY = this.playerState.y + 1.66;
      desiredZ = this.playerState.z;
      const aimYaw = this.camYawOffset;
      const aimPitch = this.camPitch;
      lookX = desiredX - Math.sin(aimYaw) * Math.cos(aimPitch) * 20;
      lookY = desiredY - Math.sin(aimPitch) * 20;
      lookZ = desiredZ - Math.cos(aimYaw) * Math.cos(aimPitch) * 20;
    } else if (this.cameraMode === 'hood' && curVeh) {
      desiredX = curVeh.state.x - Math.sin(curVeh.state.yaw) * 0.35;
      desiredY = curVeh.state.y + 1.48;
      desiredZ = curVeh.state.z - Math.cos(curVeh.state.yaw) * 0.35;
      lookX = desiredX - Math.sin(curVeh.state.yaw) * 20;
      lookY = desiredY - 0.5;
      lookZ = desiredZ - Math.cos(curVeh.state.yaw) * 20;
    } else if (this.cameraMode === 'orbit') {
      const ang = this.simTime * 0.45 + this.camYawOffset;
      desiredX = anchor.x + Math.sin(ang) * dist;
      desiredY = anchor.y + 6.2;
      desiredZ = anchor.z + Math.cos(ang) * dist;
    } else {
      const pitchLift = Math.sin(this.camPitch) * dist;
      const horiz = Math.cos(this.camPitch) * dist;
      desiredX = anchor.x + Math.sin(baseYaw) * horiz;
      desiredY = Math.max(groundHeightAt(desiredX, anchor.z + Math.cos(baseYaw) * horiz) + 1.3, anchor.y + 1.35 + pitchLift);
      desiredZ = anchor.z + Math.cos(baseYaw) * horiz;
      if (curVeh) {
        lookX = anchor.x - Math.sin(curVeh.state.yaw) * 5.6;
        lookZ = anchor.z - Math.cos(curVeh.state.yaw) * 5.6;
      }
    }

    this.syncWeaponVisibility();

    const damp = 1 - Math.exp(-(curVeh && this.cameraMode === 'hood' || this.cameraMode === 'fp' ? 28 : 7.5) * dt);
    this.camPos.lerp(_vec3.set(desiredX, desiredY, desiredZ), damp);
    this.camTarget.lerp(_vec3.set(lookX, lookY, lookZ), damp * 1.15);

    // Dynamic FOV speed kick + ADS zoom
    const targetFov = curVeh
      ? 56 + clamp(Math.abs(curVeh.state.speed) / 48, 0, 1) * 16 + (curVeh.state.nitroActive ? 6 : 0)
      : this.aiming
      ? 42
      : this.cameraMode === 'fp'
      ? 62
      : 54;
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov += (targetFov - this.camera.fov) * (1 - Math.exp(-8 * dt));
      this.camera.updateProjectionMatrix();
    }

    // Decaying trauma^2 camera shake on collisions, stunts & gunfire
    this.camTrauma = Math.max(0, this.camTrauma - dt * 2.1);
    const shake = this.camTrauma * this.camTrauma;
    const sx = (Math.random() * 2 - 1) * shake * 0.45;
    const sy = (Math.random() * 2 - 1) * shake * 0.35;

    this.camera.position.set(this.camPos.x + sx, this.camPos.y + sy, this.camPos.z);
    this.camera.lookAt(this.camTarget);

    // Player-following texel-snapped shadow frustum eliminates swimming/shimmering shadows!
    const frustumSize = 160;
    const texelSize = frustumSize / 2048;
    const snappedX = Math.round(anchor.x / texelSize) * texelSize;
    const snappedZ = Math.round(anchor.z / texelSize) * texelSize;
    this.sunLight.target.position.set(snappedX, 0, snappedZ);
    this.sunLight.position.set(
      snappedX + (this.timeOfDay === 'noon' ? 40 : 75),
      this.timeOfDay === 'noon' ? 105 : 46,
      snappedZ - 80
    );
  }

  private triggerGameOver(reason: 'wasted' | 'busted'): void {
    this.gameOverReason = reason;
    this.phase = 'gameover';
    document.body.dataset.state = 'gameover';
    this.clearHeldKeys();
    this.emitHud();
  }

  private emitHud(): void {
    const av = this.getActiveVehicle();
    const anchor = this.getActiveAnchor();
    const nearest = !av ? this.findNearestVehicle(5.8) : null;
    const m = MISSIONS[this.activeMissionIdx % MISSIONS.length];
    const cp = m.checkpoints[this.missionCheckpointIdx];

    const minimapEntities: MinimapEntity[] = [];
    for (const v of this.vehicles) {
      if (v.state.id === this.playerState.inVehicleId) continue;
      minimapEntities.push({
        x: v.state.x,
        z: v.state.z,
        kind: v.role === 'police' ? 'police' : v.role === 'traffic' ? 'traffic' : 'parked',
        yaw: v.state.yaw,
      });
    }
    for (const c of this.collectibleMeshes) {
      if (!c.collected) minimapEntities.push({ x: c.x, z: c.z, kind: 'collectible' });
    }
    for (const r of STUNT_RAMPS) minimapEntities.push({ x: r.x, z: r.z, kind: 'ramp' });
    for (const rz of REPAIR_ZONES) minimapEntities.push({ x: rz.x, z: rz.z, kind: 'repair' });
    if (this.activeBiome === 'solis-core') {
      for (const p of this.pedestrians) {
        if (p.isCrew) minimapEntities.push({ x: p.x, z: p.z, kind: 'npc' });
      }
    } else {
      for (const o of this.outerNpcs) {
        minimapEntities.push({ x: o.x, z: o.z, kind: 'npc' });
      }
    }

    const activeWaypoint: Vec2 | null = this.missionActive && cp && this.activeBiome === 'solis-core' ? { x: cp.x, z: cp.z } : null;
    const nearNpc = !av && this.activeBiome === 'solis-core' ? this.findNearestCrewNpc(4.6) : null;
    const activeChar = getCharacterById(this.activeCharacterId);
    const worldKmX = clampWorldKm(this.originKmX + anchor.x / 1000);
    const worldKmZ = clampWorldKm(this.originKmZ + anchor.z / 1000);

    this.onHud({
      phase: this.phase,
      timeOfDay: this.timeOfDay,
      cameraMode: this.cameraMode,
      muted: this.audio.isMuted(),
      cash: this.cash,
      bestCash: this.bestCash,
      hp: Math.round(this.playerState.hp),
      armor: Math.round(this.playerState.armor),
      stamina: Math.round(this.playerState.stamina),
      wantedStars: this.wantedStars,
      heatProgress: this.heat % 1,
      evading: this.evading,
      inVehicle: Boolean(av),
      vehicleName: av ? av.state.name : '',
      vehicleHp: av ? Math.round(av.state.hp) : 100,
      speedMph: av ? Math.round(Math.abs(av.state.speed) * 2.237) : 0,
      gear: av ? av.state.gear : 1,
      rpm: av ? av.state.rpm : 0,
      nitro: av ? Math.round(av.state.nitro) : 100,
      drifting: Boolean(av?.state.drifting),
      nearbyVehicleName: nearest ? nearest.entity.state.name : null,
      nearbyVehicleDist: nearest ? nearest.dist : 99,
      nearbyNpcName: nearNpc?.npc.profile ? nearNpc.npc.profile.name : null,
      nearbyNpcRole: nearNpc?.npc.profile ? nearNpc.npc.profile.role : null,
      characterId: activeChar.id,
      characterName: activeChar.name,
      biomeLabel: BIOME_LABELS[this.activeBiome],
      worldKmX,
      worldKmZ,
      npcCount: this.activeBiome === 'solis-core' ? this.pedestrians.length : this.outerNpcs.length,
      district: this.activeBiome === 'solis-core' ? getDistrictName(anchor.x, anchor.z) : BIOME_LABELS[this.activeBiome],
      collectiblesFound: this.collectiblesFound,
      collectiblesTotal: COLLECTIBLES.length,
      stuntsCompleted: this.stuntsCompleted,
      missionsCompleted: this.missionsCompleted,
      missionActive: this.missionActive && this.activeBiome === 'solis-core',
      missionTitle: m.title,
      missionCheckpointLabel: cp ? cp.label : '',
      missionCheckpointIndex: this.missionCheckpointIdx + 1,
      missionCheckpointTotal: m.checkpoints.length,
      missionTimeLeft: this.missionTimeLeft,
      missionDistance: cp ? Math.round(Math.hypot(cp.x - anchor.x, cp.z - anchor.z)) : 0,
      gameOverReason: this.gameOverReason,
      playTime: this.playTime,
      toast: this.toast,
      playerX: anchor.x,
      playerZ: anchor.z,
      playerYaw: anchor.yaw,
      minimapEntities,
      activeWaypoint,
      weaponId: this.weaponId,
      ammo: this.ammoMap[this.weaponId],
      magSize: this.magSizes[this.weaponId],
      reloading: this.reloadTimer > 0,
      aiming: this.aiming,
      graphics: { ...this.pipeline.settings },
      stats: {
        fps: Math.round(this.fpsSmooth),
        drawCalls: this.lastDrawCalls,
        triangles: this.lastTriangles,
        instancedCount: this.forest?.totalInstances || 0,
      },
    });
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = Math.max(0.001, (now - this.lastTimeMs) / 1000);
    this.lastTimeMs = now;
    const dt = Math.min(rawDt, 0.05);

    this.stepSimulation(dt);
    this.pipeline.render(this.simTime);

    this.lastDrawCalls = this.renderer.info.render.calls;
    this.lastTriangles = this.renderer.info.render.triangles;
    this.fpsFrames += 1;
    this.fpsAccum += rawDt;
    if (this.fpsAccum >= 0.4) {
      this.fpsSmooth = Math.min(144, this.fpsFrames / this.fpsAccum);
      this.fpsFrames = 0;
      this.fpsAccum = 0;
    }

    // Throttle React HUD snapshots to ~10Hz so WebGL stays buttery smooth!
    this.hudAccum += dt;
    if (this.hudAccum >= 0.1) {
      this.hudAccum = 0;
      this.emitHud();
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    window.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    document.removeEventListener('visibilitychange', this.handleBlur);
    this.resizeObs?.disconnect();
    this.pipeline?.dispose();
    this.forest?.dispose();
    this.gpuParticles?.dispose();
    this.tracers?.dispose();
    for (const s of this.skinnedSquad) s.rig.dispose();
    this.pbr?.dispose();
    this.audio.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
