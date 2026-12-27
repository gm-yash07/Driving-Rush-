export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type TimeOfDay = 'golden' | 'noon' | 'night';

export type CameraMode = 'chase' | 'far' | 'hood' | 'orbit' | 'fp';

export type WeaponId = 'carbine' | 'pistol';

export interface GraphicsSettings {
  planarReflections: boolean;
  volumetricFog: boolean;
  raymarchedClouds: boolean;
  bloom: boolean;
  colorGrading: boolean;
  rain: boolean;
  wetness: number; // 0..1
  exposure: number; // 0.6..1.8
}

export interface RenderStats {
  fps: number;
  drawCalls: number;
  triangles: number;
  instancedCount: number;
}

export type VehicleKind = 'gt' | 'muscle' | 'suv' | 'police' | 'cabrio';

export type BuildingStyle = 'artdeco' | 'tower' | 'plaza' | 'hotel';

export interface Vec2 {
  x: number;
  z: number;
}

export interface AABB {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
  kind?: 'building' | 'prop' | 'seawall' | 'pierRail';
}

export interface BuildingSpec {
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  style: BuildingStyle;
  color: string;
  accent: string;
  neonColor?: string;
  hasAwning?: boolean;
  name?: string;
}

export interface RoadSegment {
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
  orientation: 'ns' | 'ew';
  hasCrosswalk?: boolean;
}

export interface StuntRamp {
  id: string;
  x: number;
  z: number;
  yaw: number; // direction car travels UP the ramp (0 = -Z)
  width: number;
  length: number;
  height: number;
  name: string;
}

export interface CollectibleSpec {
  id: string;
  x: number;
  y: number;
  z: number;
  value: number;
  label: string;
}

export interface MissionCheckpoint {
  x: number;
  z: number;
  label: string;
}

export interface MissionSpec {
  id: string;
  title: string;
  reward: number;
  timeLimit: number;
  checkpoints: MissionCheckpoint[];
}

export interface RepairZone {
  x: number;
  z: number;
  radius: number;
}

export interface VehiclePhysicsState {
  id: string;
  kind: VehicleKind;
  name: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number; // 0 faces -Z (North), positive turns left (CCW)
  steerAngle: number;
  speed: number; // signed forward speed (m/s)
  lateralSpeed: number; // signed right-axis slip speed (m/s)
  wheelSpin: number;
  pitch: number; // suspension squat/dive (rad)
  roll: number; // body roll in corners (rad)
  pitchVel: number;
  rollVel: number;
  grounded: boolean;
  airTime: number;
  handbraking: boolean;
  braking: boolean;
  drifting: boolean;
  driftTime: number;
  nitro: number; // 0..100
  nitroActive: boolean;
  hp: number; // 0..100
  maxHp: number;
  gear: number; // 0=R, 1..5
  rpm: number; // 0..1
  radius: number;
  length: number;
  width: number;
  color: string;
  accent: string;
  sirenOn: boolean;
}

export interface PlayerPhysicsState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  grounded: boolean;
  coyoteTimer: number;
  stamina: number; // 0..100
  hp: number; // 0..100
  maxHp: number;
  armor: number; // 0..100
  walkDist: number;
  inVehicleId: string | null;
  squashY: number;
  squashVel: number;
  radius: number;
}

export interface InputState {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  jump: boolean; // space: jump on foot, handbrake in car
  jumpJustPressed: boolean;
  sprint: boolean; // shift: sprint on foot, nitro in car
  interactJustPressed: boolean; // E or F
  cameraYawDelta: number;
  cameraPitchDelta: number;
}

export interface MinimapEntity {
  x: number;
  z: number;
  kind: 'traffic' | 'police' | 'parked' | 'collectible' | 'mission' | 'ramp' | 'repair' | 'npc';
  yaw?: number;
}

export interface ToastNotice {
  id: number;
  title: string;
  sub?: string;
  tone: 'gold' | 'info' | 'danger' | 'success';
}

export interface HudSnapshot {
  phase: GamePhase;
  timeOfDay: TimeOfDay;
  cameraMode: CameraMode;
  muted: boolean;
  cash: number;
  bestCash: number;
  hp: number;
  armor: number;
  stamina: number;
  wantedStars: number; // 0..5 integer
  heatProgress: number; // 0..1 within current/decay bar
  evading: boolean;
  inVehicle: boolean;
  vehicleName: string;
  vehicleHp: number;
  speedMph: number;
  gear: number;
  rpm: number;
  nitro: number;
  drifting: boolean;
  nearbyVehicleName: string | null;
  nearbyVehicleDist: number;
  nearbyNpcName: string | null;
  nearbyNpcRole: string | null;
  characterId: string;
  characterName: string;
  biomeLabel: string;
  worldKmX: number;
  worldKmZ: number;
  npcCount: number;
  district: string;
  collectiblesFound: number;
  collectiblesTotal: number;
  stuntsCompleted: number;
  missionsCompleted: number;
  missionActive: boolean;
  missionTitle: string;
  missionCheckpointLabel: string;
  missionCheckpointIndex: number;
  missionCheckpointTotal: number;
  missionTimeLeft: number;
  missionDistance: number;
  gameOverReason: 'wasted' | 'busted' | null;
  playTime: number;
  toast: ToastNotice | null;
  // Minimap live coords
  playerX: number;
  playerZ: number;
  playerYaw: number;
  minimapEntities: MinimapEntity[];
  activeWaypoint: Vec2 | null;
  // Weapons & Graphics pipeline
  weaponId: WeaponId;
  ammo: number;
  magSize: number;
  reloading: boolean;
  aiming: boolean;
  graphics: GraphicsSettings;
  stats: RenderStats;
}

export interface CollisionHit {
  hit: boolean;
  nx: number;
  nz: number;
  penetration: number;
}
