import * as THREE from 'three';

/**
 * GPU-Instanced Coastal Forests & Rock Scatter (4 total draw calls for ~2,400 instances!):
 * - Leaf/frond wind sway animated directly in the vertex shader via material.onBeforeCompile
 * - Per-instance scale, rotation, tilt & botanical/mineral color tint variation
 * - Distance LOD: near full trunks+canopies, far lightweight canopy crowns
 */
export class InstancedEnvironment {
  public readonly group = new THREE.Group();
  public readonly totalInstances: number;
  private timeUniform = { value: 0 };
  private disposables: { dispose: () => void }[] = [];

  constructor(isSoftwareGl: boolean) {
    const nearTreeCount = isSoftwareGl ? 320 : 900;
    const farTreeCount = isSoftwareGl ? 380 : 1100;
    const rockCount = isSoftwareGl ? 220 : 600;
    this.totalInstances = nearTreeCount + farTreeCount + rockCount;

    const seeded = (n: number): number => {
      const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
      return s - Math.floor(s);
    };

    // 1. Shared geometries (tiny vertex count, crisp silhouette)
    const trunkGeo = new THREE.CylinderGeometry(0.16, 0.34, 5.2, 6);
    trunkGeo.translate(0, 2.6, 0);

    const canopyGeo = new THREE.IcosahedronGeometry(2.35, 1);
    canopyGeo.scale(1.05, 0.85, 1.05);
    canopyGeo.translate(0, 5.4, 0);

    const farCrownGeo = new THREE.ConeGeometry(2.6, 6.4, 5);
    farCrownGeo.translate(0, 3.2, 0);

    const rockGeo = new THREE.DodecahedronGeometry(1.05, 0);
    rockGeo.scale(1.3, 0.68, 1.05);

    this.disposables.push(trunkGeo, canopyGeo, farCrownGeo, rockGeo);

    // 2. Materials with GPU vertex-shader wind sway on canopy & far crowns
    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0x6f553c,
      roughness: 0.92,
      metalness: 0.02,
    });

    const canopyMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.82,
      metalness: 0.02,
    });
    this.injectWindSway(canopyMat, 0.28, 1.85);

    const farMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.9,
      metalness: 0.01,
    });
    this.injectWindSway(farMat, 0.22, 1.45);

    const rockMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.94,
      metalness: 0.04,
    });
    this.disposables.push(trunkMat, canopyMat, farMat, rockMat);

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, nearTreeCount);
    const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, nearTreeCount);
    const farCrowns = new THREE.InstancedMesh(farCrownGeo, farMat, farTreeCount);
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);

    trunks.receiveShadow = true;
    canopies.receiveShadow = true;
    trunks.castShadow = !isSoftwareGl;
    canopies.castShadow = !isSoftwareGl;

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    // Near coastal forest belt west of the city core (avoids Ocean Drive & downtown core)
    let placedNear = 0;
    let seedIdx = 1;
    while (placedNear < nearTreeCount) {
      const r1 = seeded(seedIdx++);
      const r2 = seeded(seedIdx++);
      const r3 = seeded(seedIdx++);
      const r4 = seeded(seedIdx++);
      const x = -112 - r1 * 145;
      const z = (r2 - 0.5) * 440;
      const scale = 0.78 + r3 * 0.75;
      const tiltX = (r4 - 0.5) * 0.08;
      const tiltZ = (seeded(seedIdx++) - 0.5) * 0.08;
      const yBase = x < -180 ? -0.4 + Math.sin(z * 0.03) * 0.8 : -0.05;

      dummy.position.set(x, yBase, z);
      dummy.rotation.set(tiltX, r4 * Math.PI * 2, tiltZ);
      dummy.scale.set(scale, scale * (0.9 + r1 * 0.3), scale);
      dummy.updateMatrix();
      trunks.setMatrixAt(placedNear, dummy.matrix);
      canopies.setMatrixAt(placedNear, dummy.matrix);

      // Subtle subtropical green -> warm olive -> sunlit sage variation
      color.setHSL(0.27 + (r3 - 0.5) * 0.07, 0.38 + r4 * 0.2, 0.28 + r1 * 0.16);
      canopies.setColorAt(placedNear, color);
      placedNear++;
    }

    // Far LOD ridge forest band encircling the western hills & outer horizon
    let placedFar = 0;
    while (placedFar < farTreeCount) {
      const r1 = seeded(seedIdx++);
      const r2 = seeded(seedIdx++);
      const r3 = seeded(seedIdx++);
      const side = placedFar % 3;
      let x = -210 - r1 * 130;
      let z = (r2 - 0.5) * 520;
      if (side === 1) {
        x = (r1 - 0.5) * 260 - 110;
        z = -245 - r2 * 95;
      } else if (side === 2) {
        x = (r1 - 0.5) * 260 - 110;
        z = 245 + r2 * 95;
      }
      const scale = 1.05 + r3 * 1.15;
      dummy.position.set(x, -0.35, z);
      dummy.rotation.set(0, r3 * Math.PI * 2, 0);
      dummy.scale.set(scale, scale * (0.95 + r1 * 0.45), scale);
      dummy.updateMatrix();
      farCrowns.setMatrixAt(placedFar, dummy.matrix);

      color.setHSL(0.28 + (r2 - 0.5) * 0.06, 0.32 + r3 * 0.15, 0.24 + r1 * 0.12);
      farCrowns.setColorAt(placedFar, color);
      placedFar++;
    }

    // Coastal boulders & hillside granite rocks
    let placedRock = 0;
    while (placedRock < rockCount) {
      const r1 = seeded(seedIdx++);
      const r2 = seeded(seedIdx++);
      const r3 = seeded(seedIdx++);
      const isBeach = placedRock < rockCount * 0.24;
      const x = isBeach ? 21.5 + r1 * 16.5 : -98 - r1 * 195;
      const z = (r2 - 0.5) * (isBeach ? 290 : 440);
      const scale = isBeach ? 0.35 + r3 * 0.85 : 0.65 + r3 * 2.1;
      dummy.position.set(x, isBeach ? -0.35 : -0.15, z);
      dummy.rotation.set(r1 * 0.35, r2 * Math.PI * 2, r3 * 0.35);
      dummy.scale.set(scale, scale * (0.7 + r1 * 0.45), scale * (0.85 + r2 * 0.3));
      dummy.updateMatrix();
      rocks.setMatrixAt(placedRock, dummy.matrix);

      const lum = isBeach ? 0.52 + r3 * 0.18 : 0.36 + r1 * 0.22;
      color.setRGB(lum * 1.03, lum, lum * 0.94);
      rocks.setColorAt(placedRock, color);
      placedRock++;
    }

    trunks.instanceMatrix.needsUpdate = true;
    canopies.instanceMatrix.needsUpdate = true;
    farCrowns.instanceMatrix.needsUpdate = true;
    rocks.instanceMatrix.needsUpdate = true;
    if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
    if (farCrowns.instanceColor) farCrowns.instanceColor.needsUpdate = true;
    if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;

    trunks.computeBoundingSphere();
    canopies.computeBoundingSphere();
    farCrowns.computeBoundingSphere();
    rocks.computeBoundingSphere();

    this.group.add(trunks, canopies, farCrowns, rocks);
  }

  private injectWindSway(mat: THREE.MeshStandardMaterial, amplitude: number, speed: number): void {
    const timeUniform = this.timeUniform;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uWindTime = timeUniform;
      shader.vertexShader =
        `uniform float uWindTime;\n` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          #ifdef USE_INSTANCING
            vec3 instOrigin = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
            float phase = instOrigin.x * 0.09 + instOrigin.z * 0.07;
          #else
            float phase = 0.0;
          #endif
          float hWeight = clamp((position.y - 2.6) / 4.2, 0.0, 1.0);
          float gust = sin(uWindTime * ${speed.toFixed(2)} + phase) * 0.72 + cos(uWindTime * ${(speed * 1.7).toFixed(2)} + phase * 1.6) * 0.28;
          transformed.x += gust * ${amplitude.toFixed(2)} * hWeight;
          transformed.z += gust * ${(amplitude * 0.55).toFixed(2)} * hWeight;
          `
        );
    };
  }

  public update(simTime: number): void {
    this.timeUniform.value = simTime;
  }

  public dispose(): void {
    for (const d of this.disposables) d.dispose();
  }
}
