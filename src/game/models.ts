import * as THREE from 'three';
import type { BuildingSpec, StuntRamp, VehicleKind } from './types';
import type {
  BottomStyle,
  ChainStyle,
  GlassesPosition,
  GlassesStyle,
  HairStyle,
  HatStyle,
  OutfitStyle,
} from './characters';
import {
  createHighwaySignTexture,
  createNeonSignTexture,
  createOutfitTexture,
  type TextureBundle,
} from './textures';

export interface VehicleRig {
  group: THREE.Group;
  bodyTilt: THREE.Group;
  frontLeftPivot: THREE.Group;
  frontRightPivot: THREE.Group;
  wheels: THREE.Object3D[];
  tailLightMat: THREE.MeshStandardMaterial;
  headLightMat: THREE.MeshStandardMaterial;
  headBeamMat: THREE.MeshBasicMaterial;
  sirenRedMat?: THREE.MeshStandardMaterial;
  sirenBlueMat?: THREE.MeshStandardMaterial;
  tailLightLeft?: THREE.PointLight;
  tailLightRight?: THREE.PointLight;
}

export interface CharacterRig {
  group: THREE.Group;
  bodyPivot: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
}

/** Multi-part sculpted sports car / muscle / SUV / cabrio / police cruiser rig with 5-spoke alloys & headlight beams. */
export function createVehicleMesh(
  kind: VehicleKind,
  colorHex: string,
  accentHex: string,
  contactShadowTex: THREE.CanvasTexture,
  castShadow: boolean,
  licensePlateTex?: THREE.CanvasTexture,
  emissiveTex?: THREE.CanvasTexture,
  withTailLights = false
): VehicleRig {
  const group = new THREE.Group();
  const bodyTilt = new THREE.Group();
  group.add(bodyTilt);

  const dims =
    kind === 'suv'
      ? { w: 2.08, l: 4.72, h: 0.98, cabinH: 0.72, cabinL: 2.65, cabinZ: 0.28, rideY: 0.42, wheelR: 0.42 }
      : kind === 'muscle'
      ? { w: 2.02, l: 4.62, h: 0.64, cabinH: 0.52, cabinL: 1.82, cabinZ: 0.25, rideY: 0.34, wheelR: 0.37 }
      : kind === 'police'
      ? { w: 2.02, l: 4.64, h: 0.66, cabinH: 0.56, cabinL: 2.12, cabinZ: 0.12, rideY: 0.34, wheelR: 0.37 }
      : kind === 'cabrio'
      ? { w: 1.98, l: 4.28, h: 0.54, cabinH: 0.42, cabinL: 1.42, cabinZ: 0.2, rideY: 0.31, wheelR: 0.34 }
      : { w: 2.04, l: 4.5, h: 0.52, cabinH: 0.46, cabinL: 1.98, cabinZ: 0.16, rideY: 0.3, wheelR: 0.34 };

  // Automotive metallic clearcoat paint!
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(colorHex),
    metalness: kind === 'police' ? 0.58 : 0.72,
    roughness: 0.2,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(accentHex),
    metalness: 0.42,
    roughness: 0.38,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x111419,
    metalness: 0.25,
    roughness: 0.62,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe6edf5,
    metalness: 0.94,
    roughness: 0.14,
  });
  const caliperMat = new THREE.MeshStandardMaterial({
    color: kind === 'gt' ? 0xf97352 : kind === 'muscle' ? 0xfacc15 : 0xef4444,
    metalness: 0.5,
    roughness: 0.35,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1520,
    metalness: 0.25,
    roughness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });
  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x14161a,
    metalness: 0.04,
    roughness: 0.92,
  });
  let hlMap: THREE.CanvasTexture | undefined;
  let tlMap: THREE.CanvasTexture | undefined;
  if (emissiveTex) {
    tlMap = emissiveTex.clone();
    tlMap.repeat.set(0.5, 1);
    tlMap.offset.set(0, 0);
    tlMap.needsUpdate = true;
    hlMap = emissiveTex.clone();
    hlMap.repeat.set(0.5, 1);
    hlMap.offset.set(0.5, 0);
    hlMap.needsUpdate = true;
  }
  const headLightMat = new THREE.MeshStandardMaterial({
    color: 0xfffdf5,
    emissive: 0xfff4cc,
    ...(hlMap ? { emissiveMap: hlMap } : {}),
    emissiveIntensity: 1.9,
    roughness: 0.12,
  });
  const tailLightMat = new THREE.MeshStandardMaterial({
    color: 0xe11d48,
    emissive: 0xff1e2d,
    ...(tlMap ? { emissiveMap: tlMap } : {}),
    emissiveIntensity: 1.75,
    roughness: 0.16,
  });
  const headBeamCanvas = document.createElement('canvas');
  headBeamCanvas.width = 128;
  headBeamCanvas.height = 128;
  const hbCtx = headBeamCanvas.getContext('2d')!;
  const hbGrad = hbCtx.createLinearGradient(0, 128, 0, 0);
  hbGrad.addColorStop(0.0, 'rgba(255, 242, 198, 0.85)');
  hbGrad.addColorStop(0.45, 'rgba(255, 236, 178, 0.28)');
  hbGrad.addColorStop(1.0, 'rgba(255, 236, 178, 0.0)');
  hbCtx.fillStyle = hbGrad;
  hbCtx.beginPath();
  hbCtx.moveTo(42, 128);
  hbCtx.lineTo(86, 128);
  hbCtx.lineTo(126, 0);
  hbCtx.lineTo(2, 0);
  hbCtx.closePath();
  hbCtx.fill();
  const headBeamTex = new THREE.CanvasTexture(headBeamCanvas);
  headBeamTex.colorSpace = THREE.SRGBColorSpace;

  const headBeamMat = new THREE.MeshBasicMaterial({
    color: 0xfff3c4,
    map: headBeamTex,
    transparent: true,
    opacity: 0.08,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  // Soft wide grounded contact shadow under chassis
  const shadowGeo = new THREE.PlaneGeometry(dims.w + 1.25, dims.l + 1.5);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
  shadowDisc.position.y = 0.03;
  group.add(shadowDisc);

  // Sculpted side-profile extruded chassis
  const sideShape = new THREE.Shape();
  const hl = dims.l * 0.5;
  sideShape.moveTo(-hl, 0);
  sideShape.lineTo(hl, 0);
  sideShape.lineTo(hl, dims.h * 0.8);
  sideShape.quadraticCurveTo(hl * 0.9, dims.h * 1.06, hl * 0.52, dims.h * 1.02);
  sideShape.lineTo(-hl * 0.54, dims.h * 0.96);
  sideShape.quadraticCurveTo(-hl * 0.96, dims.h * 0.88, -hl, dims.h * 0.52);
  sideShape.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(sideShape, {
    depth: dims.w - 0.18,
    bevelEnabled: true,
    bevelThickness: 0.095,
    bevelSize: 0.085,
    bevelSegments: 3,
  });
  bodyGeo.translate(0, 0, -(dims.w - 0.18) * 0.5);
  bodyGeo.rotateY(-Math.PI / 2);

  const lowerBody = new THREE.Mesh(bodyGeo, paintMat);
  lowerBody.position.y = dims.rideY;
  lowerBody.castShadow = castShadow;
  lowerBody.receiveShadow = true;
  bodyTilt.add(lowerBody);

  // Side aero skirts & wheel-well dark housings
  for (const sx of [-1, 1]) {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, dims.l * 0.56), trimMat);
    skirt.position.set(sx * (dims.w * 0.49), dims.rideY + 0.08, 0);
    bodyTilt.add(skirt);

    const intake = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.72), trimMat);
    intake.position.set(sx * (dims.w * 0.51), dims.rideY + dims.h * 0.44, 0.45);
    bodyTilt.add(intake);
  }

  // Sculpted fastback raked cabin greenhouse
  if (kind !== 'cabrio') {
    const cabShape = new THREE.Shape();
    const cl = dims.cabinL * 0.5;
    if (kind === 'suv') {
      cabShape.moveTo(-cl * 1.05, 0);
      cabShape.lineTo(cl * 1.08, 0);
      cabShape.lineTo(cl * 0.96, dims.cabinH);
      cabShape.lineTo(-cl * 0.62, dims.cabinH);
      cabShape.closePath();
    } else if (kind === 'police') {
      cabShape.moveTo(-cl * 1.08, 0);
      cabShape.lineTo(cl * 1.02, 0);
      cabShape.lineTo(cl * 0.58, dims.cabinH);
      cabShape.lineTo(-cl * 0.52, dims.cabinH);
      cabShape.closePath();
    } else {
      cabShape.moveTo(-cl * 1.15, 0);
      cabShape.lineTo(cl * 1.22, 0);
      cabShape.quadraticCurveTo(cl * 0.76, dims.cabinH * 1.06, cl * 0.14, dims.cabinH);
      cabShape.lineTo(-cl * 0.46, dims.cabinH);
      cabShape.closePath();
    }
    const cabGeo = new THREE.ExtrudeGeometry(cabShape, {
      depth: dims.w * 0.78,
      bevelEnabled: true,
      bevelThickness: 0.055,
      bevelSize: 0.045,
      bevelSegments: 2,
    });
    cabGeo.translate(0, 0, -(dims.w * 0.78) * 0.5);
    cabGeo.rotateY(-Math.PI / 2);

    const cabinMesh = new THREE.Mesh(cabGeo, kind === 'police' ? accentMat : glassMat);
    cabinMesh.position.set(0, dims.rideY + dims.h * 0.88, dims.cabinZ);
    cabinMesh.castShadow = castShadow;
    bodyTilt.add(cabinMesh);

    const roofLen = kind === 'suv' ? dims.cabinL * 0.78 : dims.cabinL * 0.46;
    const roofMesh = new THREE.Mesh(
      new THREE.BoxGeometry(dims.w * 0.78, 0.075, roofLen),
      kind === 'police' ? accentMat : paintMat
    );
    roofMesh.position.set(
      0,
      dims.rideY + dims.h * 0.88 + dims.cabinH + 0.015,
      dims.cabinZ + (kind === 'suv' ? 0.14 : -0.06)
    );
    bodyTilt.add(roofMesh);

    if (kind === 'police') {
      const glassBand = new THREE.Mesh(
        new THREE.BoxGeometry(dims.w * 0.86, dims.cabinH * 0.54, dims.cabinL * 0.76),
        glassMat
      );
      glassBand.position.set(0, dims.rideY + dims.h + dims.cabinH * 0.36, dims.cabinZ);
      bodyTilt.add(glassBand);

      const doorStripe = new THREE.Mesh(
        new THREE.BoxGeometry(dims.w + 0.04, dims.h * 0.65, 1.55),
        accentMat
      );
      doorStripe.position.set(0, dims.rideY + dims.h * 0.46, 0.08);
      bodyTilt.add(doorStripe);
    }
  } else {
    // Convertible cockpit + tan leather seats + raked windshield + chrome roll hoops
    const seatMat = new THREE.MeshStandardMaterial({ color: 0xb08968, roughness: 0.68 });
    const interior = new THREE.Mesh(new THREE.BoxGeometry(dims.w * 0.76, 0.24, 1.55), trimMat);
    interior.position.set(0, dims.rideY + dims.h - 0.02, 0.18);
    bodyTilt.add(interior);
    for (const sx of [-0.42, 0.42]) {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 0.22), seatMat);
      seat.position.set(sx, dims.rideY + dims.h + 0.14, 0.48);
      seat.rotation.x = -0.18;
      bodyTilt.add(seat);
    }
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(dims.w * 0.8, 0.5, 0.08), glassMat);
    windshield.position.set(0, dims.rideY + dims.h + 0.22, -0.58);
    windshield.rotation.x = -0.58;
    bodyTilt.add(windshield);
    for (const side of [-0.46, 0.46]) {
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.035, 8, 16, Math.PI), chromeMat);
      hoop.position.set(side, dims.rideY + dims.h + 0.1, 0.78);
      bodyTilt.add(hoop);
    }
  }

  // Sculpted hood power bulge / vents for GT & Muscle
  if (kind === 'gt' || kind === 'muscle') {
    const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.07, 1.15), trimMat);
    scoop.position.set(0, dims.rideY + dims.h + 0.02, -hl * 0.45);
    bodyTilt.add(scoop);
  }

  // Front grille & lower carbon splitter
  const grille = new THREE.Mesh(
    new THREE.BoxGeometry(dims.w * 0.66, dims.h * 0.34, 0.14),
    trimMat
  );
  grille.position.set(0, dims.rideY + dims.h * 0.34, -hl - 0.04);
  bodyTilt.add(grille);

  const splitter = new THREE.Mesh(
    new THREE.BoxGeometry(dims.w * 0.98, 0.08, 0.32),
    trimMat
  );
  splitter.position.set(0, dims.rideY + 0.04, -hl - 0.06);
  bodyTilt.add(splitter);

  // Rear diffuser, quad chrome exhausts & license plate!
  const diffuser = new THREE.Mesh(
    new THREE.BoxGeometry(dims.w * 0.94, 0.18, 0.22),
    trimMat
  );
  diffuser.position.set(0, dims.rideY + 0.13, hl + 0.05);
  bodyTilt.add(diffuser);

  const exGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.26, 10);
  exGeo.rotateX(Math.PI / 2);
  for (const sx of [-0.62, -0.44, 0.44, 0.62]) {
    const ex = new THREE.Mesh(exGeo, chromeMat);
    ex.position.set(sx, dims.rideY + 0.13, hl + 0.12);
    bodyTilt.add(ex);
  }

  if (licensePlateTex) {
    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(0.58, 0.25),
      new THREE.MeshBasicMaterial({ map: licensePlateTex })
    );
    plate.position.set(0, dims.rideY + dims.h * 0.56, hl + 0.125);
    bodyTilt.add(plate);
  }

  // Sculpted carbon GT rear wing with endplates
  if (kind === 'gt' || kind === 'muscle') {
    const wingBlade = new THREE.Mesh(
      new THREE.BoxGeometry(dims.w * 0.94, 0.06, 0.34),
      kind === 'gt' ? trimMat : paintMat
    );
    wingBlade.position.set(0, dims.rideY + dims.h + 0.28, hl - 0.22);
    bodyTilt.add(wingBlade);
    for (const sx of [-0.56, 0.56]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.3, 0.2), trimMat);
      strut.position.set(sx, dims.rideY + dims.h + 0.12, hl - 0.22);
      bodyTilt.add(strut);
    }
    for (const sx of [-dims.w * 0.47, dims.w * 0.47]) {
      const endPlate = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.2, 0.42), accentMat);
      endPlate.position.set(sx, dims.rideY + dims.h + 0.3, hl - 0.22);
      bodyTilt.add(endPlate);
    }
  }

  // Sculpted side mirrors
  for (const sx of [-1, 1]) {
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.11, 0.18), paintMat);
    mirror.position.set(sx * (dims.w * 0.55), dims.rideY + dims.h + 0.12, -0.52);
    bodyTilt.add(mirror);
  }

  // Continuous Rear LED Lightbar + Headlights + Light-Beam Cones!
  const rearBar = new THREE.Mesh(new THREE.BoxGeometry(dims.w * 0.84, 0.09, 0.08), tailLightMat);
  rearBar.position.set(0, dims.rideY + dims.h * 0.68, hl + 0.06);
  bodyTilt.add(rearBar);

  for (const sx of [-1, 1]) {
    const hlMesh = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.12, 0.1), headLightMat);
    hlMesh.position.set(sx * (dims.w * 0.34), dims.rideY + dims.h * 0.62, -hl - 0.05);
    bodyTilt.add(hlMesh);

    const beamGeo = new THREE.PlaneGeometry(1.15, 7.2);
    beamGeo.rotateX(-Math.PI / 2);
    const beam = new THREE.Mesh(beamGeo, headBeamMat);
    beam.position.set(sx * (dims.w * 0.34), dims.rideY + 0.05, -hl - 3.6);
    bodyTilt.add(beam);

    const tlHousing = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.16, 0.09), tailLightMat);
    tlHousing.position.set(sx * (dims.w * 0.32), dims.rideY + dims.h * 0.68, hl + 0.07);
    bodyTilt.add(tlHousing);
  }

  let tailLightLeft: THREE.PointLight | undefined;
  let tailLightRight: THREE.PointLight | undefined;
  if (withTailLights) {
    tailLightLeft = new THREE.PointLight(0xff1e2d, 1.4, 7.5, 2);
    tailLightLeft.position.set(-dims.w * 0.32, dims.rideY + dims.h * 0.68, hl + 0.45);
    bodyTilt.add(tailLightLeft);
    tailLightRight = new THREE.PointLight(0xff1e2d, 1.4, 7.5, 2);
    tailLightRight.position.set(dims.w * 0.32, dims.rideY + dims.h * 0.68, hl + 0.45);
    bodyTilt.add(tailLightRight);
  }

  // Optional subtle racing stripe
  if (kind === 'gt' || kind === 'muscle') {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.02, dims.l * 0.92), accentMat);
    stripe.position.set(0, dims.rideY + dims.h + 0.025, 0);
    bodyTilt.add(stripe);
  }

  // Police flashing lightbar
  let sirenRedMat: THREE.MeshStandardMaterial | undefined;
  let sirenBlueMat: THREE.MeshStandardMaterial | undefined;
  if (kind === 'police') {
    const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.08, 0.28), trimMat);
    barBase.position.set(0, dims.rideY + dims.h + dims.cabinH * 0.9, 0.1);
    bodyTilt.add(barBase);

    sirenRedMat = new THREE.MeshStandardMaterial({
      color: 0xff2b2b,
      emissive: 0xff1111,
      emissiveIntensity: 0.4,
      roughness: 0.2,
    });
    sirenBlueMat = new THREE.MeshStandardMaterial({
      color: 0x2563eb,
      emissive: 0x3b82f6,
      emissiveIntensity: 0.4,
      roughness: 0.2,
    });

    const redLamp = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.12, 0.22), sirenRedMat);
    redLamp.position.set(-0.33, dims.rideY + dims.h + dims.cabinH * 0.97, 0.1);
    bodyTilt.add(redLamp);

    const blueLamp = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.12, 0.22), sirenBlueMat);
    blueLamp.position.set(0.33, dims.rideY + dims.h + dims.cabinH * 0.97, 0.1);
    bodyTilt.add(blueLamp);
  }

  // 4 Realistic Multi-Part Wheels (Tire + Dark Barrel + 5-Spoke Alloy Rim + Brake Caliper!)
  const wheels: THREE.Object3D[] = [];
  const frontLeftPivot = new THREE.Group();
  const frontRightPivot = new THREE.Group();
  const tireGeo = new THREE.CylinderGeometry(dims.wheelR, dims.wheelR, 0.31, 20);
  tireGeo.rotateZ(Math.PI / 2);
  const barrelGeo = new THREE.CylinderGeometry(dims.wheelR * 0.68, dims.wheelR * 0.68, 0.32, 16);
  barrelGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(dims.wheelR * 0.2, dims.wheelR * 0.2, 0.35, 10);
  hubGeo.rotateZ(Math.PI / 2);
  const spokeGeo = new THREE.BoxGeometry(0.34, dims.wheelR * 1.24, 0.065);
  const caliperGeo = new THREE.BoxGeometry(0.18, dims.wheelR * 0.38, dims.wheelR * 0.26);

  const wheelTrack = dims.w * 0.49;
  const frontZ = -dims.l * 0.31;
  const rearZ = dims.l * 0.31;

  const makeWheel = (): THREE.Group => {
    const wg = new THREE.Group();
    const tire = new THREE.Mesh(tireGeo, rubberMat);
    tire.castShadow = castShadow;
    wg.add(tire);
    wg.add(new THREE.Mesh(barrelGeo, trimMat));
    for (let s = 0; s < 5; s++) {
      const spoke = new THREE.Mesh(spokeGeo, chromeMat);
      spoke.rotation.x = (s / 5) * Math.PI;
      wg.add(spoke);
    }
    wg.add(new THREE.Mesh(hubGeo, chromeMat));
    const caliper = new THREE.Mesh(caliperGeo, caliperMat);
    caliper.position.set(0, dims.wheelR * 0.28, -dims.wheelR * 0.26);
    wg.add(caliper);
    return wg;
  };

  frontLeftPivot.position.set(-wheelTrack, dims.wheelR, frontZ);
  const flWheel = makeWheel();
  frontLeftPivot.add(flWheel);
  group.add(frontLeftPivot);
  wheels.push(flWheel);

  frontRightPivot.position.set(wheelTrack, dims.wheelR, frontZ);
  const frWheel = makeWheel();
  frontRightPivot.add(frWheel);
  group.add(frontRightPivot);
  wheels.push(frWheel);

  const rlWheel = makeWheel();
  rlWheel.position.set(-wheelTrack, dims.wheelR, rearZ);
  group.add(rlWheel);
  wheels.push(rlWheel);

  const rrWheel = makeWheel();
  rrWheel.position.set(wheelTrack, dims.wheelR, rearZ);
  group.add(rrWheel);
  wheels.push(rrWheel);

  return {
    group,
    bodyTilt,
    frontLeftPivot,
    frontRightPivot,
    wheels,
    tailLightMat,
    headLightMat,
    headBeamMat,
    sirenRedMat,
    sirenBlueMat,
    tailLightLeft,
    tailLightRight,
  };
}

/** Smooth high-detail painted face texture (eyes, iris, brows, nose shadow, lips, groomed beards & mustaches). */
function createFaceTexture(
  skinHex: string,
  hairHex: string,
  beard: boolean,
  beardColor?: string,
  mustache?: boolean
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = skinHex;
  ctx.fillRect(0, 0, 512, 512);

  // Warm forehead & cheekbone shading for sculptural depth
  const cheekL = ctx.createRadialGradient(170, 290, 12, 170, 290, 76);
  cheekL.addColorStop(0, 'rgba(186, 82, 64, 0.24)');
  cheekL.addColorStop(1, 'rgba(186, 82, 64, 0.0)');
  ctx.fillStyle = cheekL;
  ctx.fillRect(88, 210, 168, 160);

  const cheekR = ctx.createRadialGradient(342, 290, 12, 342, 290, 76);
  cheekR.addColorStop(0, 'rgba(186, 82, 64, 0.24)');
  cheekR.addColorStop(1, 'rgba(186, 82, 64, 0.0)');
  ctx.fillStyle = cheekR;
  ctx.fillRect(256, 210, 168, 160);

  // Subtle ambient shadow under eyes & temples
  const eyeShadow = ctx.createRadialGradient(256, 232, 30, 256, 232, 150);
  eyeShadow.addColorStop(0, 'rgba(28, 16, 10, 0.09)');
  eyeShadow.addColorStop(1, 'rgba(28, 16, 10, 0.0)');
  ctx.fillStyle = eyeShadow;
  ctx.fillRect(96, 156, 320, 150);

  const bCol = beardColor || hairHex;
  const isSilverBeard = bCol.toLowerCase().includes('c9') || bCol.toLowerCase().includes('9e');

  // Groomed full beard or crisp coastal stubble
  if (beard) {
    ctx.save();
    ctx.globalAlpha = isSilverBeard ? 0.92 : mustache ? 0.78 : 0.48;
    const bg = ctx.createLinearGradient(0, 308, 0, 484);
    bg.addColorStop(0, bCol);
    bg.addColorStop(1, bCol);
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(116, 306);
    ctx.quadraticCurveTo(132, 428, 256, 444);
    ctx.quadraticCurveTo(380, 428, 396, 306);
    ctx.lineTo(372, 298);
    ctx.quadraticCurveTo(354, 376, 256, 384);
    ctx.quadraticCurveTo(158, 376, 140, 298);
    ctx.closePath();
    ctx.fill();
    // Hair texture strokes across chin
    ctx.strokeStyle = isSilverBeard ? 'rgba(255,255,255,0.45)' : 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 2.5;
    for (let x = 148; x < 364; x += 9) {
      ctx.beginPath();
      ctx.moveTo(x, 342);
      ctx.lineTo(x + (x - 256) * 0.04, 422);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Sculpted eyebrows (proportioned for equirectangular head UV — prevents horizontal stretching!)
  ctx.strokeStyle = isSilverBeard ? '#8b8882' : hairHex;
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(202, 204);
  ctx.quadraticCurveTo(222, 193, 240, 202);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(272, 202);
  ctx.quadraticCurveTo(290, 193, 310, 204);
  ctx.stroke();

  // Natural proportional human eyes with upper lid shadow, iris & catchlight
  for (const ex of [222, 290]) {
    ctx.fillStyle = '#1b1411';
    ctx.beginPath();
    ctx.ellipse(ex, 224, 18, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.ellipse(ex, 225, 15, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3b2416';
    ctx.beginPath();
    ctx.arc(ex, 225, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0b0908';
    ctx.beginPath();
    ctx.arc(ex, 225, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex + 2.4, 222.5, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle nose bridge highlight & soft side shadow
  ctx.strokeStyle = 'rgba(0,0,0,0.16)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(250, 218);
  ctx.lineTo(248, 286);
  ctx.lineTo(264, 288);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,238,220,0.22)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(256, 218);
  ctx.lineTo(256, 280);
  ctx.stroke();

  // Crisp proportional mustache (Toby, Devon, Rico, Cap'n Hank)
  if (mustache) {
    ctx.fillStyle = bCol;
    ctx.beginPath();
    ctx.moveTo(256, 306);
    ctx.quadraticCurveTo(230, 304, 220, 326);
    ctx.quadraticCurveTo(236, 321, 256, 318);
    ctx.quadraticCurveTo(276, 321, 292, 326);
    ctx.quadraticCurveTo(282, 304, 256, 306);
    ctx.closePath();
    ctx.fill();
  }

  // Natural contoured lips
  ctx.fillStyle = beard ? 'rgba(128, 62, 58, 0.72)' : 'rgba(148, 64, 62, 0.8)';
  ctx.beginPath();
  ctx.ellipse(256, 336, 24, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(60, 22, 20, 0.52)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(234, 336);
  ctx.lineTo(278, 336);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Smooth athletic sculpted Vice-style character rig supporting all 9 iconic ensemble silhouettes & accessories. */
export function createDetailedCharacterMesh(
  profile: {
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
  },
  contactShadowTex: THREE.CanvasTexture,
  isPlayer: boolean
): CharacterRig {
  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  const shadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
  });
  const sPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 1.18), shadowMat);
  sPlane.rotation.x = -Math.PI / 2;
  sPlane.position.y = 0.025;
  group.add(sPlane);

  const outfit = profile.outfit;
  const trimHex = profile.trimColor || '#facc15';
  const bottomStyle: BottomStyle = profile.bottomStyle || 'jeans';
  const chainStyle: ChainStyle = profile.chainStyle || (profile.hasChain ? 'single' : 'none');

  const isCrop =
    outfit === 'crop' || outfit === 'cropOpen' || outfit === 'furJacket' || outfit === 'denimCrop';
  const isOpenJacket =
    outfit === 'overshirt' ||
    outfit === 'biker' ||
    outfit === 'vest' ||
    outfit === 'blazer' ||
    outfit === 'varsity' ||
    outfit === 'cropOpen' ||
    outfit === 'hawaiianLoud' ||
    outfit === 'brocadeBomber' ||
    outfit === 'furJacket' ||
    outfit === 'denimCrop' ||
    outfit === 'suitGloves';

  const fabricTex = createOutfitTexture(outfit, profile.topColor, profile.innerColor, trimHex);

  const skinMat = new THREE.MeshStandardMaterial({ color: profile.skin, roughness: 0.52 });
  const topMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    ...(fabricTex ? { map: fabricTex } : {}),
    roughness: outfit === 'biker' ? 0.3 : outfit === 'brocadeBomber' ? 0.36 : outfit === 'furJacket' ? 0.94 : 0.7,
    metalness: outfit === 'brocadeBomber' ? 0.24 : outfit === 'biker' ? 0.22 : 0.04,
  });
  const innerMat = new THREE.MeshStandardMaterial({
    color: profile.innerColor,
    roughness: 0.68,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: trimHex,
    roughness: outfit === 'furJacket' ? 0.88 : 0.44,
    metalness: outfit === 'brocadeBomber' ? 0.42 : 0.06,
  });
  const bottomMat = new THREE.MeshStandardMaterial({
    color: profile.bottomColor,
    roughness: bottomStyle === 'trousers' ? 0.58 : 0.8,
  });
  const shoeMat = new THREE.MeshStandardMaterial({ color: profile.shoeColor, roughness: 0.4 });
  const hairMat = new THREE.MeshStandardMaterial({ color: profile.hairColor, roughness: 0.72 });
  const beardMat = new THREE.MeshStandardMaterial({
    color: profile.beardColor || profile.hairColor,
    roughness: 0.84,
  });
  const hatMat = new THREE.MeshStandardMaterial({ color: profile.hatColor, roughness: 0.58 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.94, roughness: 0.14 });
  const strapMat = new THREE.MeshStandardMaterial({ color: 0x6b3e26, roughness: 0.48, metalness: 0.1 });
  const gloveMat = new THREE.MeshStandardMaterial({
    color: profile.gloveColor || '#1e1917',
    roughness: 0.34,
    metalness: 0.18,
  });
  const shadeLensMat = new THREE.MeshPhysicalMaterial({
    color: profile.glasses === 'tinted' || profile.glasses === 'aviator' ? 0xb45309 : 0x090f1a,
    metalness: 0.82,
    roughness: 0.06,
    clearcoat: 1.0,
  });

  // Smooth athletic Lathe-tapered torso with naturally sloped rounded shoulders
  const torsoPts = [
    new THREE.Vector2(0.01, -0.26),
    new THREE.Vector2(0.162, -0.24),
    new THREE.Vector2(0.178, -0.08),
    new THREE.Vector2(0.214, 0.1),
    new THREE.Vector2(0.228, 0.2),
    new THREE.Vector2(0.198, 0.265),
    new THREE.Vector2(0.128, 0.298),
    new THREE.Vector2(0.01, 0.305),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoPts, 20);
  const torso = new THREE.Mesh(torsoGeo, topMat);
  torso.scale.set(profile.widthScale, isCrop ? 0.78 : 1.0, 0.66);
  torso.position.y = isCrop ? 1.27 : 1.18;
  torso.castShadow = isPlayer;
  bodyPivot.add(torso);

  // Exposed athletic midriff for crop-top silhouettes (Elena, Sienna, Maya)
  if (isCrop) {
    const mid = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.16, 6, 14), skinMat);
    mid.scale.set(profile.widthScale * 0.94, 1, 0.62);
    mid.position.y = 0.98;
    bodyPivot.add(mid);
  }

  // Tailored layered open jackets, flush inner shirts, lapels & faux-fur collar!
  if (isOpenJacket) {
    const innerH = isCrop ? 0.22 : 0.44;
    const innerY = isCrop ? 1.25 : 1.19;
    const innerW = (isCrop ? 0.235 : 0.18) * profile.widthScale;
    const innerChest = new THREE.Mesh(
      new THREE.CylinderGeometry(innerW * 0.56, innerW * 0.48, innerH, 14),
      innerMat
    );
    innerChest.scale.set(1.02, 1.0, 0.36);
    innerChest.position.set(0, innerY, -0.118);
    bodyPivot.add(innerChest);

    // Subtle bare upper collarbone skin scoop for crop tops & open tanks
    if (isCrop || outfit === 'hawaiianLoud') {
      const scoop = new THREE.Mesh(new THREE.BoxGeometry(innerW * 0.58, 0.08, 0.05), skinMat);
      scoop.position.set(0, 1.4, -0.132);
      bodyPivot.add(scoop);
    }

    // Crisp side jacket front panels framing the inner shirt cleanly!
    const panelH = isCrop ? 0.29 : 0.49;
    const panelY = isCrop ? 1.26 : 1.19;
    for (const sx of [-1, 1]) {
      const panel = new THREE.Mesh(
        new THREE.BoxGeometry(0.105 * profile.widthScale, panelH, 0.075),
        topMat
      );
      panel.position.set(sx * 0.112 * profile.widthScale, panelY, -0.114);
      panel.rotation.y = sx * -0.22;
      bodyPivot.add(panel);
    }

    // Extra leopard/gold spot detail flush on Sienna's bandeau
    if (outfit === 'furJacket') {
      const spotMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.72 });
      for (const [sx, sy] of [
        [-0.05, 1.28],
        [-0.01, 1.22],
        [0.04, 1.27],
        [0.06, 1.2],
        [-0.03, 1.19],
        [0.01, 1.3],
      ]) {
        const sp = new THREE.Mesh(new THREE.SphereGeometry(0.013, 6, 6), spotMat);
        sp.scale.set(1.0, 0.85, 0.4);
        sp.position.set(sx * profile.widthScale, sy, -0.156);
        bodyPivot.add(sp);
      }
      // Plush rounded lime-green faux-fur collar wrapping the shoulders & neck!
      for (let i = 0; i < 12; i++) {
        const a = Math.PI * 0.08 + (i / 11) * Math.PI * 0.84;
        const puff = new THREE.Mesh(new THREE.SphereGeometry(0.058, 9, 8), topMat);
        puff.position.set(
          Math.cos(a) * 0.175 * profile.widthScale,
          1.43,
          Math.sin(a) * 0.11 - 0.01
        );
        bodyPivot.add(puff);
      }
      // Sleek flush hot-pink faux-fur lining trim hugging inner jacket edges
      for (const sx of [-1, 1]) {
        const pinkTrim = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.29, 0.036), trimMat);
        pinkTrim.position.set(sx * 0.068 * profile.widthScale, 1.26, -0.146);
        pinkTrim.rotation.y = sx * -0.18;
        bodyPivot.add(pinkTrim);
      }
    } else if (outfit === 'denimCrop') {
      // Bold red/black athletic bandeau stripe for Maya Bell
      const bandStripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.19 * profile.widthScale, 0.032, 0.028),
        new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.6 })
      );
      bandStripe.position.set(0, 1.21, -0.154);
      bodyPivot.add(bandStripe);
    } else if (outfit === 'suitGloves') {
      // Crisp tailored suit jacket notched lapels flush on blazer front (Rico Morales)
      for (const sx of [-1, 1]) {
        const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.34, 0.028), topMat);
        lapel.position.set(sx * 0.072 * profile.widthScale, 1.29, -0.148);
        lapel.rotation.z = sx * 0.22;
        lapel.rotation.y = sx * -0.16;
        bodyPivot.add(lapel);
      }
      // Dark pocket square flush on left breast
      const sq = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.02, 0.014), innerMat);
      sq.position.set(-0.132 * profile.widthScale, 1.31, -0.152);
      bodyPivot.add(sq);
    } else if (outfit === 'brocadeBomber') {
      // Gold ribbed bomber collar & subtle front zipper edges (Big D Cole)
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.122, 0.026, 8, 18, Math.PI * 1.42), trimMat);
      collar.rotation.x = Math.PI / 2;
      collar.rotation.z = -Math.PI * 0.21;
      collar.position.set(0, 1.435, -0.01);
      bodyPivot.add(collar);
      for (const sx of [-1, 1]) {
        const goldEdge = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.48, 0.028), trimMat);
        goldEdge.position.set(sx * 0.068 * profile.widthScale, 1.19, -0.148);
        bodyPivot.add(goldEdge);
      }
    } else {
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.028, 8, 16, Math.PI * 1.38), topMat);
      collar.rotation.x = Math.PI / 2;
      collar.rotation.z = -Math.PI * 0.19;
      collar.position.set(0, 1.43, -0.015);
      bodyPivot.add(collar);
    }
  } else if (outfit === 'roseFloral') {
    // Open camp-collar tropical shirt exposing tanned chest V
    const chestV = new THREE.Mesh(new THREE.ConeGeometry(0.082, 0.22, 6), skinMat);
    chestV.rotation.x = Math.PI;
    chestV.scale.set(1.0, 1.0, 0.3);
    chestV.position.set(0, 1.36, -0.136);
    bodyPivot.add(chestV);
    for (const sx of [-1, 1]) {
      const collarFlap = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 0.028), topMat);
      collarFlap.position.set(sx * 0.075, 1.42, -0.118);
      collarFlap.rotation.z = sx * 0.42;
      collarFlap.rotation.y = sx * -0.22;
      bodyPivot.add(collarFlap);
    }
  } else if (outfit === 'tank') {
    // Exposed collarbone/chest scoop for Mateo's athletic ribbed tank
    const neckScoop = new THREE.Mesh(new THREE.CylinderGeometry(0.092 * profile.widthScale, 0.068 * profile.widthScale, 0.11, 12), skinMat);
    neckScoop.scale.set(1.0, 1.0, 0.42);
    neckScoop.position.set(0, 1.41, -0.105);
    bodyPivot.add(neckScoop);
  }

  // Diagonal leather shoulder holster / bag strap hugging torso (Rico Morales!)
  if (profile.hasStrap) {
    const strap = new THREE.Mesh(
      new THREE.TorusGeometry(0.225 * profile.widthScale, 0.018, 6, 24),
      strapMat
    );
    strap.scale.set(0.84, 1.15, 0.7);
    strap.rotation.y = 0.04;
    strap.rotation.z = 0.56;
    strap.position.set(0.01, 1.24, -0.01);
    bodyPivot.add(strap);
  }

  // Smooth pelvis & tailored belt with gold buckle
  const hips = new THREE.Mesh(
    new THREE.SphereGeometry(0.195 * profile.widthScale, 16, 12),
    bottomMat
  );
  hips.scale.set(1.0, 0.72, 0.68);
  hips.position.y = 0.87;
  bodyPivot.add(hips);

  const belt = new THREE.Mesh(
    new THREE.TorusGeometry(0.18 * profile.widthScale, 0.024, 6, 20),
    new THREE.MeshStandardMaterial({ color: 0x1a1510, roughness: 0.35 })
  );
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1.0, 0.68, 1.0);
  belt.position.y = 0.94;
  bodyPivot.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.048, 0.032), goldMat);
  buckle.position.set(0, 0.94, -0.13);
  bodyPivot.add(buckle);

  // Draped Gold Cuban Chains hugging the chest vertically instead of sticking straight out!
  if (chainStyle === 'single' || chainStyle === 'medallion' || chainStyle === 'layered') {
    const addChainArc = (y: number, radius: number, tube: number, zOff: number) => {
      const arc = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 8, 20, Math.PI), goldMat);
      arc.rotation.z = Math.PI;
      arc.rotation.x = 0.16;
      arc.position.set(0, y, zOff);
      bodyPivot.add(arc);
    };
    addChainArc(1.425, 0.072 * Math.min(profile.widthScale, 1.15), 0.009, -0.138);

    if (chainStyle === 'medallion' || chainStyle === 'layered') {
      addChainArc(1.42, 0.092 * Math.min(profile.widthScale, 1.15), 0.011, -0.145);
      const med = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.01, 16), goldMat);
      med.rotation.x = Math.PI / 2;
      med.position.set(0, 1.32, -0.158);
      bodyPivot.add(med);
    }

    if (chainStyle === 'layered') {
      addChainArc(1.415, 0.114 * Math.min(profile.widthScale, 1.15), 0.013, -0.149);
      const med2 = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.011, 16), goldMat);
      med2.rotation.x = Math.PI / 2;
      med2.position.set(0, 1.275, -0.162);
      bodyPivot.add(med2);
    }
  }

  // Smooth Neck
  const neck = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.085, 6, 12), skinMat);
  neck.position.set(0, 1.49, 0);
  bodyPivot.add(neck);

  // Head Group (allows subtle idle look-around!)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.66, 0);
  bodyPivot.add(headGroup);

  const faceTex = createFaceTexture(
    profile.skin,
    profile.hairColor,
    profile.beard,
    profile.beardColor,
    profile.mustache
  );
  const faceMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.52 });
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 24, 18), faceMat);
  head.rotation.y = Math.PI * 0.5;
  head.scale.set(0.92, 1.08, 0.94);
  head.castShadow = isPlayer;
  headGroup.add(head);

  // Subtle rounded natural nose bridge & ears for strong 360° profile silhouettes!
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.017, 10, 8), skinMat);
  nose.scale.set(0.82, 1.42, 0.92);
  nose.position.set(0, -0.016, -0.143);
  headGroup.add(nose);

  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 7), skinMat);
    ear.scale.set(0.55, 1.15, 0.85);
    ear.position.set(sx * 0.14, -0.01, 0.012);
    headGroup.add(ear);
  }

  // Subtle chin beard contour strictly UNDER the mouth (never covers eyes/lips!)
  if (profile.beard && (profile.mustache || outfit === 'brocadeBomber')) {
    const chinBeard = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), beardMat);
    chinBeard.scale.set(0.92, 0.48, 0.72);
    chinBeard.position.set(0, -0.118, -0.045);
    headGroup.add(chinBeard);
  }

  if (profile.hasHoops) {
    for (const sx of [-1, 1]) {
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.007, 7, 16), goldMat);
      hoop.position.set(sx * 0.148, -0.044, 0.012);
      hoop.rotation.y = Math.PI / 2;
      headGroup.add(hoop);
    }
  }

  // Hair cap cleanly angled BACK over the crown so forehead, brows & eyes are 100% visible!
  const capHair = new THREE.Mesh(
    new THREE.SphereGeometry(0.155, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.44),
    hairMat
  );
  capHair.rotation.x = 0.52;
  capHair.position.set(0, 0.046, 0.032);
  headGroup.add(capHair);

  if (profile.hairStyle === 'swept' || profile.hairStyle === 'slick') {
    const wave = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.12, 6, 10), hairMat);
    wave.rotation.z = Math.PI / 2;
    wave.scale.set(1.0, 1.0, 1.25);
    wave.position.set(0, 0.145, 0.01);
    headGroup.add(wave);
  } else if (profile.hairStyle === 'longSlick') {
    // Rico Morales' shoulder-length swept dark hair framing temples & shoulders (eyes clear!)
    const topSweep = new THREE.Mesh(new THREE.CapsuleGeometry(0.064, 0.14, 6, 10), hairMat);
    topSweep.rotation.z = Math.PI / 2;
    topSweep.position.set(0, 0.142, 0.035);
    headGroup.add(topSweep);
    for (const sx of [-1, 1]) {
      const side = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.24, 6, 10), hairMat);
      side.position.set(sx * 0.128, -0.055, 0.068);
      side.rotation.z = sx * -0.14;
      side.rotation.x = 0.14;
      headGroup.add(side);
    }
    const back = new THREE.Mesh(new THREE.CapsuleGeometry(0.086, 0.24, 6, 10), hairMat);
    back.scale.set(1.32, 1.0, 0.68);
    back.position.set(0, -0.075, 0.12);
    headGroup.add(back);
  } else if (profile.hairStyle === 'ponytail') {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 8), hairMat);
    bun.position.set(0, 0.065, 0.14);
    headGroup.add(bun);
    const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.25, 6, 10), hairMat);
    tail.position.set(0, -0.065, 0.205);
    tail.rotation.x = 0.44;
    headGroup.add(tail);
  } else if (profile.hairStyle === 'afro') {
    // Sienna Cruz's big voluminous curly afro halo framing the uncovered face!
    const puffCoords: [number, number, number, number][] = [
      [0, 0.18, 0.025, 0.095],
      [-0.095, 0.165, 0.02, 0.086],
      [0.095, 0.165, 0.02, 0.086],
      [-0.17, 0.065, 0.035, 0.088],
      [0.17, 0.065, 0.035, 0.088],
      [-0.19, -0.03, 0.048, 0.085],
      [0.19, -0.03, 0.048, 0.085],
      [-0.168, -0.11, 0.068, 0.08],
      [0.168, -0.11, 0.068, 0.08],
      [-0.118, 0.12, 0.11, 0.086],
      [0.118, 0.12, 0.11, 0.086],
      [0, 0.125, 0.13, 0.092],
      [-0.13, 0.0, 0.14, 0.084],
      [0.13, 0.0, 0.14, 0.084],
      [0, -0.01, 0.16, 0.09],
      [-0.1, -0.1, 0.13, 0.08],
      [0.1, -0.1, 0.13, 0.08],
      [0, -0.1, 0.15, 0.082],
    ];
    for (const [cx, cy, cz, cr] of puffCoords) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(cr, 9, 8), hairMat);
      puff.position.set(cx, cy, cz);
      headGroup.add(puff);
    }
  } else if (profile.hairStyle === 'cornrows') {
    // Devon Knox's crisp parallel cornrow scalp braids hugging crown cleanly
    for (let i = -3; i <= 3; i++) {
      const ridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.015, 0.25, 5, 8), hairMat);
      ridge.rotation.x = Math.PI * 0.49;
      ridge.position.set(i * 0.031, 0.148 - Math.abs(i) * 0.015, 0.035);
      headGroup.add(ridge);

      const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.14, 5, 7), hairMat);
      tail.position.set(i * 0.03, -0.015, 0.148);
      tail.rotation.x = 0.2;
      headGroup.add(tail);
    }
  } else if (profile.hairStyle === 'tufts') {
    // Maya Bell's iconic high braided hair puffs + front framing wisps
    for (const [tx, ty, tz, tr] of [
      [-0.115, 0.165, 0.04, 0.068],
      [0.115, 0.165, 0.04, 0.068],
      [-0.08, 0.125, 0.13, 0.062],
      [0.08, 0.125, 0.13, 0.062],
      [0, 0.055, 0.155, 0.07],
    ]) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(tr, 10, 8), hairMat);
      puff.position.set(tx, ty, tz);
      headGroup.add(puff);
    }
    for (const sx of [-1, 1]) {
      const wisp = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.12, 5, 7), hairMat);
      wisp.position.set(sx * 0.128, -0.015, -0.06);
      wisp.rotation.z = sx * -0.18;
      headGroup.add(wisp);
    }
  } else if (profile.hairStyle === 'curly') {
    for (const [cx, cy, cz] of [
      [-0.13, 0.06, 0.05],
      [0.13, 0.06, 0.05],
      [0, 0.155, 0.025],
      [-0.1, 0.01, 0.12],
      [0.1, 0.01, 0.12],
      [0, 0.04, 0.14],
    ]) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.074, 9, 8), hairMat);
      puff.position.set(cx, cy, cz);
      headGroup.add(puff);
    }
  } else if (profile.hairStyle === 'locs') {
    for (let i = -3; i <= 3; i++) {
      const loc = new THREE.Mesh(new THREE.CapsuleGeometry(0.021, 0.24, 5, 7), hairMat);
      loc.position.set(i * 0.042, -0.045, 0.115 + (Math.abs(i) % 2) * 0.02);
      loc.rotation.x = 0.24;
      headGroup.add(loc);
    }
  }

  // Headwear (slightly higher so brows/eyes/shades read clearly)
  if (profile.hatStyle === 'cap' || profile.hatStyle === 'backcap') {
    const crown = new THREE.Mesh(
      new THREE.SphereGeometry(0.162, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.48),
      hatMat
    );
    crown.position.set(0, 0.068, 0.01);
    headGroup.add(crown);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.122, 0.122, 0.022, 14), hatMat);
    const front = profile.hatStyle === 'cap' ? -1 : 1;
    brim.scale.set(1.0, 1.0, 1.28);
    brim.position.set(0, 0.075, front * 0.145);
    brim.rotation.x = front * -0.14;
    headGroup.add(brim);
  } else if (profile.hatStyle === 'bucket') {
    const bTop = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.17, 0.12, 14), hatMat);
    bTop.position.set(0, 0.115, 0);
    headGroup.add(bTop);
    const bBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.23, 0.036, 14), hatMat);
    bBrim.position.set(0, 0.06, 0);
    headGroup.add(bBrim);
  } else if (profile.hatStyle === 'bandana') {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.154, 0.026, 6, 16), hatMat);
    band.rotation.x = Math.PI / 2;
    band.position.set(0, 0.09, 0);
    headGroup.add(band);
  }

  // Sunglasses built around local z=0 so forehead positioning hugs brow cleanly!
  if (profile.glasses !== 'none') {
    const gGroup = new THREE.Group();
    if (profile.glassesPos === 'forehead') {
      gGroup.position.set(0, 0.098, -0.115);
      gGroup.rotation.x = -0.58;
    } else {
      gGroup.position.set(0, 0.02, -0.144);
    }
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.3, metalness: 0.6 });
    for (const sx of [-0.048, 0.048]) {
      if (profile.glasses === 'square') {
        const lens = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.046, 0.018), shadeLensMat);
        lens.position.set(sx, 0, -0.006);
        gGroup.add(lens);
        const rim = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.054, 0.012), frameMat);
        rim.position.set(sx, 0, 0);
        gGroup.add(rim);
      } else {
        const lens = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), shadeLensMat);
        lens.scale.set(1.08, profile.glasses === 'aviator' ? 0.86 : 0.64, 0.42);
        lens.position.set(sx, 0, -0.004);
        gGroup.add(lens);
      }
    }
    const bridge = new THREE.Mesh(
      new THREE.BoxGeometry(0.048, 0.012, 0.018),
      profile.glasses === 'square' ? frameMat : goldMat
    );
    bridge.position.set(0, 0.01, -0.006);
    gGroup.add(bridge);
    headGroup.add(gGroup);
  }

  // Smooth Capsule Arms with deltoid shoulder & elbow joint spheres for zero gaps!
  const bareUpper = outfit === 'tank' || outfit === 'vest';
  const longSleeve =
    outfit === 'blazer' ||
    outfit === 'biker' ||
    outfit === 'varsity' ||
    outfit === 'brocadeBomber' ||
    outfit === 'furJacket' ||
    outfit === 'denimCrop' ||
    outfit === 'suitGloves';

  const makeArm = (side: number): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.205 * profile.widthScale, 1.38, 0);

    const upperR = outfit === 'furJacket' ? 0.07 : 0.058;
    const upperMat = bareUpper ? skinMat : topMat;
    const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(upperR * 1.16, 12, 10), upperMat);
    pivot.add(shoulderCap);

    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(upperR, 0.23, 8, 12), upperMat);
    upper.position.set(side * 0.012, -0.14, 0);
    upper.rotation.z = side * 0.06;
    pivot.add(upper);

    const elbowCap = new THREE.Mesh(
      new THREE.SphereGeometry(outfit === 'furJacket' ? 0.066 : 0.05, 10, 8),
      longSleeve ? topMat : skinMat
    );
    elbowCap.position.set(side * 0.02, -0.275, -0.01);
    pivot.add(elbowCap);

    const forearm = new THREE.Mesh(
      new THREE.CapsuleGeometry(outfit === 'furJacket' ? 0.065 : 0.048, 0.22, 8, 12),
      longSleeve ? topMat : skinMat
    );
    forearm.position.set(side * 0.022, -0.4, -0.018);
    pivot.add(forearm);

    // Hot-pink cuffs for Sienna's lime faux-fur jacket
    if (outfit === 'furJacket') {
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.02, 8, 16), trimMat);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.set(side * 0.024, -0.5, -0.022);
      pivot.add(cuff);
    }

    const hand = new THREE.Mesh(
      new THREE.SphereGeometry(0.048, 10, 8),
      profile.hasGloves ? gloveMat : skinMat
    );
    hand.scale.set(0.92, 1.15, 0.74);
    hand.position.set(side * 0.024, -0.555, -0.026);
    pivot.add(hand);

    bodyPivot.add(pivot);
    return pivot;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // Smooth Capsule Legs with seamless knee overlap (shorts expose tanned legs; ripped jeans show knee skin patches!)
  const makeLeg = (side: number): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.108 * profile.widthScale, 0.81, 0);

    if (bottomStyle === 'shorts') {
      const shortLeg = new THREE.Mesh(new THREE.CapsuleGeometry(0.084, 0.17, 6, 12), bottomMat);
      shortLeg.position.y = -0.1;
      shortLeg.castShadow = isPlayer;
      pivot.add(shortLeg);

      const thighSkin = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.18, 6, 12), skinMat);
      thighSkin.position.y = -0.24;
      pivot.add(thighSkin);

      const calfSkin = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.3, 6, 12), skinMat);
      calfSkin.position.y = -0.49;
      calfSkin.castShadow = isPlayer;
      pivot.add(calfSkin);
    } else {
      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.078, 0.28, 6, 12), bottomMat);
      thigh.position.y = -0.18;
      thigh.castShadow = isPlayer;
      pivot.add(thigh);

      const calf = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.28, 6, 12), bottomMat);
      calf.position.y = -0.49;
      calf.castShadow = isPlayer;
      pivot.add(calf);

      if (bottomStyle === 'ripped') {
        const ripPatch = new THREE.Mesh(new THREE.BoxGeometry(0.086, 0.045, 0.024), skinMat);
        ripPatch.position.set(0, -0.34, -0.064);
        pivot.add(ripPatch);
      }
    }

    const shoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.13, 6, 10), shoeMat);
    shoe.rotation.x = Math.PI / 2;
    shoe.scale.set(1.06, 1.0, 0.75);
    shoe.position.set(0, -0.74, -0.05);
    pivot.add(shoe);

    const sole = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.058, 0.135, 5, 8),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.55 })
    );
    sole.rotation.x = Math.PI / 2;
    sole.scale.set(1.08, 1.0, 0.34);
    sole.position.set(0, -0.775, -0.05);
    pivot.add(sole);

    bodyPivot.add(pivot);
    return pivot;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  bodyPivot.scale.set(1, profile.heightScale, 1);

  return { group, bodyPivot, headGroup, leftArm, rightArm, leftLeg, rightLeg };
}

/** Legacy lightweight wrapper delegating to sculpted rig. */
export function createCharacterMesh(
  shirtHex: string,
  pantsHex: string,
  skinHex: string,
  hairHex: string,
  contactShadowTex: THREE.CanvasTexture,
  isPlayer: boolean
): CharacterRig {
  return createDetailedCharacterMesh(
    {
      skin: skinHex,
      hairColor: hairHex,
      hairStyle: 'swept',
      hatStyle: 'none',
      hatColor: '#1e293b',
      glasses: 'dark',
      beard: false,
      hasChain: false,
      hasHoops: false,
      outfit: 'overshirt',
      topColor: shirtHex,
      innerColor: '#f8fafc',
      bottomColor: pantsHex,
      shoeColor: '#f8fafc',
      widthScale: 1.0,
      heightScale: 1.0,
    },
    contactShadowTex,
    isPlayer
  );
}

/** Layered sedimentary desert sandstone mesa / butte formation. */
export function createMesaMesh(
  w: number,
  h: number,
  d: number,
  colorHex: string,
  accentHex: string,
  strataTex?: THREE.CanvasTexture
): THREE.Group {
  const g = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({
    color: strataTex ? 0xffffff : colorHex,
    ...(strataTex ? { map: strataTex } : {}),
    roughness: 0.94,
  });
  const capMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    ...(strataTex ? { map: strataTex } : {}),
    roughness: 0.9,
  });

  // Broad talus apron at base
  const apron = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.56, w * 0.78, h * 0.24, 9), baseMat);
  apron.scale.set(1, 1, d / w);
  apron.position.y = h * 0.12;
  g.add(apron);

  // Mid vertical cliff wall
  const cliff = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.42, w * 0.52, h * 0.52, 8), baseMat);
  cliff.scale.set(1, 1, d / w);
  cliff.position.y = h * 0.46;
  cliff.rotation.y = 0.4;
  g.add(cliff);

  // Flat weathered caprock table
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.36, w * 0.41, h * 0.26, 8), capMat);
  cap.scale.set(1, 1, d / w);
  cap.position.y = h * 0.84;
  g.add(cap);

  return g;
}

/** Scattered sandstone desert boulder cluster. */
export function createDesertBoulderMesh(scale = 1.0, seed = 1): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: seed % 2 === 0 ? 0x9c6244 : 0xb37452, roughness: 0.95 });
  const r = new THREE.Mesh(new THREE.DodecahedronGeometry(1.1 * scale, 1), mat);
  r.scale.set(1.3, 0.72, 1.05);
  r.position.y = 0.4 * scale;
  r.rotation.set(seed * 0.3, seed * 1.1, 0.2);
  g.add(r);
  return g;
}

/** Realistic highway timber utility pole with crossbar & insulators. */
export function createUtilityPoleMesh(): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c4636, roughness: 0.94 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 8.6, 7), woodMat);
  pole.position.y = 4.3;
  g.add(pole);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.14, 0.16), woodMat);
  arm.position.set(0, 7.9, 0);
  g.add(arm);
  return g;
}

/** Green overhead interstate highway gantry sign spanning the expressway! */
export function createHighwayGantryMesh(line1: string, line2: string): THREE.Group {
  const g = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x8b95a5, metalness: 0.72, roughness: 0.35 });
  for (const sx of [-9.4, 9.4]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 8.2, 8), steelMat);
    leg.position.set(sx, 4.1, 0);
    g.add(leg);
  }
  const truss = new THREE.Mesh(new THREE.BoxGeometry(19.2, 0.45, 0.45), steelMat);
  truss.position.set(0, 7.8, 0);
  g.add(truss);

  const signTex = createHighwaySignTexture(line1, line2);
  const signMat = new THREE.MeshStandardMaterial({
    map: signTex,
    roughness: 0.45,
    metalness: 0.15,
    emissive: 0x164e34,
    emissiveIntensity: 0.18,
  });
  const board = new THREE.Mesh(new THREE.BoxGeometry(10.5, 3.2, 0.22), signMat);
  board.position.set(0, 7.6, 0.35);
  g.add(board);
  return g;
}

/** Stylized desert saguaro cactus with twin arms. */
export function createCactusMesh(h: number, colorHex: string): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.86 });
  const trunk = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, h - 0.5, 6, 9), mat);
  trunk.position.y = h * 0.5;
  g.add(trunk);
  for (const [sx, ay] of [
    [-1, h * 0.48],
    [1, h * 0.62],
  ]) {
    const horiz = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.55, 5, 7), mat);
    horiz.rotation.z = Math.PI / 2;
    horiz.position.set(sx * 0.48, ay, 0);
    g.add(horiz);
    const up = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, h * 0.26, 5, 7), mat);
    up.position.set(sx * 0.86, ay + h * 0.18, 0);
    g.add(up);
  }
  return g;
}

/** Wetland cypress/pine tree for Everglades chunks. */
export function createPineMesh(h: number, foliageHex: string, trunkHex: string): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.38, h * 0.48, 8),
    new THREE.MeshStandardMaterial({ color: trunkHex, roughness: 0.92 })
  );
  trunk.position.y = h * 0.24;
  g.add(trunk);
  const fMat = new THREE.MeshStandardMaterial({ color: foliageHex, roughness: 0.82 });
  for (let i = 0; i < 3; i++) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(3.0 - i * 0.65, h * 0.44, 8), fMat);
    cone.position.y = h * 0.42 + i * (h * 0.22);
    g.add(cone);
  }
  return g;
}

/** Pastel coastal villa for Palm Suburbs chunks. */
export function createVillaMesh(w: number, h: number, d: number, colorHex: string, accentHex: string): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.72 })
  );
  body.position.y = h * 0.5;
  g.add(body);
  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(w + 1.0, 0.65, d + 1.0),
    new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.56 })
  );
  roof.position.y = h + 0.32;
  g.add(roof);
  const balcony = new THREE.Mesh(
    new THREE.BoxGeometry(w * 0.72, 0.25, 1.8),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 })
  );
  balcony.position.set(0, h * 0.52, d * 0.5 + 0.8);
  g.add(balcony);
  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(w * 0.66, h * 0.38, d + 0.14),
    new THREE.MeshPhysicalMaterial({ color: 0x162c3d, roughness: 0.14, metalness: 0.5, clearcoat: 0.8 })
  );
  glass.position.y = h * 0.56;
  g.add(glass);
  return g;
}

/** Realistic curved tropical royal palm tree with drooping tapered frond blades & coconuts. */
export function createPalmTreeMesh(scale = 1.0, seed = 1, castShadow = false): THREE.Group {
  const g = new THREE.Group();
  const leanX = Math.sin(seed * 1.9) * 0.95;
  const leanZ = Math.cos(seed * 2.3) * 0.95;
  const height = 9.2 + (seed % 3) * 1.2;

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(leanX * 0.42, height * 0.35, leanZ * 0.42),
    new THREE.Vector3(leanX * 0.92, height * 0.72, leanZ * 0.92),
    new THREE.Vector3(leanX * 0.78, height, leanZ * 0.78),
  ]);

  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x6c533c,
    roughness: 0.92,
    metalness: 0.02,
  });
  const trunk = new THREE.Mesh(new THREE.TubeGeometry(curve, 11, 0.25, 8, false), trunkMat);
  trunk.castShadow = castShadow;
  g.add(trunk);

  const top = curve.getPoint(1);
  const nutMat = new THREE.MeshStandardMaterial({ color: 0x4b3826, roughness: 0.85 });
  for (let c = 0; c < 3; c++) {
    const a = (c / 3) * Math.PI * 2 + seed;
    const nut = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 7), nutMat);
    nut.position.set(top.x + Math.cos(a) * 0.3, top.y - 0.18, top.z + Math.sin(a) * 0.3);
    g.add(nut);
  }

  const frondShape = new THREE.Shape();
  frondShape.moveTo(-0.08, 0);
  frondShape.lineTo(0.08, 0);
  frondShape.quadraticCurveTo(0.52, 1.35, 0.32, 2.9);
  frondShape.lineTo(0, 4.1);
  frondShape.lineTo(-0.32, 2.9);
  frondShape.quadraticCurveTo(-0.52, 1.35, -0.08, 0);
  const fGeo = new THREE.ShapeGeometry(frondShape, 7);
  fGeo.rotateX(Math.PI / 2);
  const fp = fGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < fp.count; i++) {
    const z = fp.getZ(i);
    const t = Math.max(0, z / 4.1);
    const archY = Math.sin(t * Math.PI * 0.82) * 0.92 - t * t * 1.55;
    fp.setY(i, archY);
  }
  fGeo.computeVertexNormals();

  const frondMat = new THREE.MeshStandardMaterial({
    color: 0x22632b,
    roughness: 0.7,
    side: THREE.DoubleSide,
  });
  const frondLightMat = new THREE.MeshStandardMaterial({
    color: 0x35823b,
    roughness: 0.64,
    side: THREE.DoubleSide,
  });

  const frondCount = 12;
  for (let i = 0; i < frondCount; i++) {
    const angle = (i / frondCount) * Math.PI * 2 + seed * 0.35;
    const frondMesh = new THREE.Mesh(fGeo, i % 2 === 0 ? frondMat : frondLightMat);
    frondMesh.position.copy(top);
    frondMesh.rotation.y = angle;
    frondMesh.rotation.x = i % 3 === 0 ? -0.25 : 0.1;
    g.add(frondMesh);
  }

  g.scale.setScalar(scale);
  return g;
}

/** Pastel beach umbrella with canopy & angled wooden pole. */
export function createBeachUmbrellaMesh(colorHex: string): THREE.Group {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.06, 2.7, 7),
    new THREE.MeshStandardMaterial({ color: 0xd9c3a3, roughness: 0.82 })
  );
  pole.position.y = 1.3;
  pole.rotation.z = 0.09;
  g.add(pole);

  const canopy = new THREE.Mesh(
    new THREE.ConeGeometry(2.15, 0.68, 8),
    new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.75 })
  );
  canopy.position.set(-0.1, 2.48, 0);
  canopy.rotation.z = 0.09;
  g.add(canopy);
  return g;
}

const NEON_SIGN_NAMES = ['OCEAN', 'SOLIS', 'CORAL', 'PALACE', 'LOUNGE', 'SUNSET', 'PALM', 'BAY'];

/** Multi-part Art Deco coastal hotel / glass high-rise tower with vertical neon blade signs & storefront bays. */
export function createBuildingMesh(
  b: BuildingSpec,
  textures: TextureBundle,
  neonMats: THREE.MeshStandardMaterial[],
  windowMats: THREE.MeshStandardMaterial[]
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(b.x, 0, b.z);

  const isTower = b.style === 'tower';
  const facadeTex = isTower ? textures.facadeTower : textures.facadeArtDeco;
  const facadeMat = new THREE.MeshStandardMaterial({
    color: isTower ? 0xffffff : new THREE.Color(b.color),
    map: facadeTex,
    emissive: isTower ? 0xffd7a1 : 0xffe4b8,
    emissiveMap: textures.windowEmissive,
    emissiveIntensity: 0.16,
    roughness: isTower ? 0.18 : 0.72,
    metalness: isTower ? 0.62 : 0.06,
  });
  windowMats.push(facadeMat);

  const trimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(b.accent),
    roughness: 0.4,
    metalness: 0.25,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x454c57,
    roughness: 0.9,
  });

  // Main tower mass
  const main = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), facadeMat);
  main.position.y = b.h * 0.5;
  main.receiveShadow = true;
  g.add(main);

  // Ground-floor podium base with warm dark storefront glass band
  const podium = new THREE.Mesh(
    new THREE.BoxGeometry(b.w + 0.5, 4.0, b.d + 0.5),
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(b.color).multiplyScalar(0.8),
      roughness: 0.78,
    })
  );
  podium.position.y = 2.0;
  g.add(podium);

  const shopGlass = new THREE.Mesh(
    new THREE.BoxGeometry(b.w + 0.64, 2.6, b.d * 0.84),
    new THREE.MeshPhysicalMaterial({
      color: 0x101c28,
      emissive: 0xffd089,
      emissiveIntensity: 0.34,
      metalness: 0.38,
      roughness: 0.1,
      clearcoat: 1.0,
    })
  );
  shopGlass.position.y = 1.5;
  g.add(shopGlass);

  // Art Deco stepped crown / penthouse + rooftop AC box
  const crownH = isTower ? 6.8 : 3.4;
  const crown = new THREE.Mesh(
    new THREE.BoxGeometry(b.w * 0.68, crownH, b.d * 0.68),
    new THREE.MeshStandardMaterial({ color: b.color, roughness: 0.52 })
  );
  crown.position.y = b.h + crownH * 0.5;
  g.add(crown);

  const cap = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.9, 0.85, b.d + 0.9), roofMat);
  cap.position.y = b.h + 0.42;
  g.add(cap);

  if (isTower) {
    const spire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.55, 13, 8),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.84, roughness: 0.22 })
    );
    spire.position.y = b.h + crownH + 6.5;
    g.add(spire);
  } else {
    // Classic Art Deco center vertical fin facing Ocean Drive (+X)
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.85, b.h + crownH + 2.4, 1.5), trimMat);
    fin.position.set(b.w * 0.5 + 0.25, (b.h + crownH + 2.4) * 0.5, 0);
    g.add(fin);

    // Projecting vertical glowing neon hotel blade sign!
    const signLabel =
      (b.name ? b.name.split(' ')[0] : NEON_SIGN_NAMES[Math.abs(Math.round(b.z)) % NEON_SIGN_NAMES.length]);
    const signTex = createNeonSignTexture(signLabel, b.neonColor || b.accent);
    const bladeMat = new THREE.MeshStandardMaterial({
      map: signTex,
      emissive: new THREE.Color(b.neonColor || b.accent),
      emissiveMap: signTex,
      emissiveIntensity: 0.85,
      roughness: 0.28,
    });
    neonMats.push(bladeMat);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(2.4, 7.6, 0.36), bladeMat);
    blade.position.set(b.w * 0.5 + 1.4, Math.min(b.h - 2.0, 10.5), b.d * 0.32);
    g.add(blade);
  }

  // Front accent neon trim band
  if (b.neonColor) {
    const nMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(b.neonColor),
      emissive: new THREE.Color(b.neonColor),
      emissiveIntensity: 0.85,
      roughness: 0.2,
    });
    neonMats.push(nMat);

    const roofNeon = new THREE.Mesh(new THREE.BoxGeometry(b.w + 1.0, 0.48, b.d + 1.0), nMat);
    roofNeon.position.y = b.h - 0.5;
    g.add(roofNeon);

    const awningNeon = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.38, b.d * 0.74), nMat);
    awningNeon.position.set(b.w * 0.5 + 0.48, 4.1, 0);
    g.add(awningNeon);
  }

  if (b.hasAwning) {
    const awning = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.28, b.d * 0.64), trimMat);
    awning.position.set(b.w * 0.5 + 1.6, 3.85, 0);
    awning.rotation.z = -0.14;
    g.add(awning);
  }

  return g;
}

/** Iconic angled coastal stunt ramp with high-visibility chevron stripes. */
export function createStuntRampMesh(r: StuntRamp): THREE.Group {
  const g = new THREE.Group();
  g.position.set(r.x, 0, r.z);
  g.rotation.y = r.yaw;

  const shape = new THREE.Shape();
  shape.moveTo(-r.length * 0.5, 0);
  shape.lineTo(r.length * 0.5, 0);
  shape.lineTo(-r.length * 0.5, r.height);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, { depth: r.width, bevelEnabled: false });
  geo.translate(0, 0, -r.width * 0.5);
  geo.rotateY(-Math.PI / 2);

  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x3b4252, roughness: 0.85 });
  g.add(new THREE.Mesh(geo, concreteMat));

  const railMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xc2410c,
    emissiveIntensity: 0.45,
    roughness: 0.38,
  });
  const slopeLen = Math.hypot(r.length, r.height);
  const slopeAngle = Math.atan2(r.height, r.length);
  for (const sx of [-r.width * 0.48, r.width * 0.48]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.32, slopeLen), railMat);
    rail.position.set(sx, r.height * 0.5 + 0.14, 0);
    rail.rotation.x = slopeAngle;
    g.add(rail);
  }
  const lip = new THREE.Mesh(
    new THREE.BoxGeometry(r.width, 0.12, 0.65),
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xeab308,
      emissiveIntensity: 0.5,
      roughness: 0.35,
    })
  );
  lip.position.set(0, r.height + 0.04, -r.length * 0.5 + 0.32);
  g.add(lip);

  return g;
}

/** Iconic pastel Miami-style coastal lifeguard watchtower on stilts. */
export function createLifeguardTowerMesh(colorHex: string, roofHex: string): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xc8ad8a, roughness: 0.88 });
  const cabinMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.62 });
  const roofMat = new THREE.MeshStandardMaterial({ color: roofHex, roughness: 0.54 });
  const winMat = new THREE.MeshStandardMaterial({ color: 0x162230, roughness: 0.18, metalness: 0.45 });

  for (const sx of [-1.1, 1.1]) {
    for (const sz of [-1.1, 1.1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.2, 0.22), woodMat);
      leg.position.set(sx, 1.6, sz);
      g.add(leg);
    }
  }
  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.24, 3.4), woodMat);
  deck.position.y = 3.2;
  g.add(deck);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.3, 2.2, 2.3), cabinMat);
  cabin.position.y = 4.4;
  g.add(cabin);
  const win = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.72, 2.36), winMat);
  win.position.y = 4.75;
  g.add(win);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.3, 1.15, 4), roofMat);
  roof.rotation.y = Math.PI * 0.25;
  roof.position.y = 6.08;
  g.add(roof);
  return g;
}

/** Street lamp with curved arm and warm emissive bulb. */
export function createStreetLampMesh(bulbMat: THREE.MeshStandardMaterial): THREE.Group {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x1e242f, metalness: 0.7, roughness: 0.36 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 6.8, 7), poleMat);
  pole.position.y = 3.4;
  g.add(pole);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 0.12), poleMat);
  arm.position.set(-0.65, 6.72, 0);
  g.add(arm);
  const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.14, 0.34), bulbMat);
  bulb.position.set(-1.3, 6.6, 0);
  g.add(bulb);
  return g;
}

/** Collectible golden coastal stash briefcase. */
export function createBriefcaseMesh(): THREE.Group {
  const g = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    metalness: 0.88,
    roughness: 0.16,
    emissive: 0xd97706,
    emissiveIntensity: 0.48,
  });
  const handleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 });

  g.add(new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.64, 0.28), goldMat));
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.035, 8, 14, Math.PI), handleMat);
  handle.position.y = 0.32;
  g.add(handle);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.68, 0.82, 24),
    new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = -0.68;
  g.add(ring);
  return g;
}
