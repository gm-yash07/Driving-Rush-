import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Generates a conservative material bucketing key so visually identical
 * MeshStandardMaterial / MeshBasicMaterial / MeshPhysicalMaterial instances
 * created inside procedural generators collapse into a single batched draw call.
 */
function materialKey(mat: THREE.Material, castShadow: boolean, receiveShadow: boolean): string {
  const m = mat as THREE.MeshStandardMaterial & { clearcoat?: number };
  const c = m.color ? m.color.getHexString() : 'none';
  const em = m.emissive ? m.emissive.getHexString() : 'none';
  return [
    mat.type,
    c,
    em,
    m.emissiveIntensity ?? 0,
    Math.round((m.roughness ?? 1) * 100),
    Math.round((m.metalness ?? 0) * 100),
    Math.round((m.clearcoat ?? 0) * 100),
    m.map?.uuid ?? '',
    m.normalMap?.uuid ?? '',
    m.bumpMap?.uuid ?? '',
    m.roughnessMap?.uuid ?? '',
    m.metalnessMap?.uuid ?? '',
    m.aoMap?.uuid ?? '',
    m.emissiveMap?.uuid ?? '',
    mat.transparent ? `t${Math.round(mat.opacity * 100)}` : 'o',
    mat.side,
    mat.depthWrite ? 1 : 0,
    mat.polygonOffset ? `p${mat.polygonOffsetFactor}` : '',
    castShadow ? 'cs' : '',
    receiveShadow ? 'rs' : '',
  ].join('|');
}

function normalizeGeoForMerge(src: THREE.BufferGeometry, matrix: THREE.Matrix4): THREE.BufferGeometry | null {
  if (!src.attributes.position) return null;
  const g = src.index ? src.toNonIndexed() : src.clone();
  g.applyMatrix4(matrix);
  if (!g.attributes.normal) {
    g.computeVertexNormals();
  }
  const vertCount = g.attributes.position.count;
  if (!g.attributes.uv) {
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(vertCount * 2), 2));
  }
  // Keep strictly position, normal, uv so mergeGeometries never rejects attribute mismatches
  for (const attr of Object.keys(g.attributes)) {
    if (attr !== 'position' && attr !== 'normal' && attr !== 'uv') {
      g.deleteAttribute(attr);
    }
  }
  return g;
}

/**
 * Merges static non-excluded meshes inside a group (or list of root objects) by material signature.
 * Preserves exact transforms, materials, shadows, transparency, and polygon offsets.
 */
export function mergeMeshesIntoGroup(
  roots: THREE.Object3D[],
  targetParent: THREE.Object3D,
  skipObjects: Set<THREE.Object3D> = new Set(),
  skipMaterials: Set<THREE.Material> = new Set()
): THREE.Mesh[] {
  const buckets = new Map<
    string,
    { mat: THREE.Material; castShadow: boolean; receiveShadow: boolean; geos: THREE.BufferGeometry[] }
  >();
  const toRemove: { mesh: THREE.Mesh; parent: THREE.Object3D }[] = [];

  const isSkipped = (obj: THREE.Object3D): boolean => {
    let cur: THREE.Object3D | null = obj;
    while (cur) {
      if (skipObjects.has(cur)) return true;
      cur = cur.parent;
    }
    return false;
  };

  for (const root of roots) {
    root.updateMatrixWorld(true);
  }
  targetParent.updateMatrixWorld(true);
  const invTarget = targetParent.matrixWorld.clone().invert();
  const relMat = new THREE.Matrix4();

  const collect = (node: THREE.Object3D) => {
    if (skipObjects.has(node)) return;
    if ((node as THREE.Mesh).isMesh) {
      const mesh = node as THREE.Mesh;
      if (
        !(mesh as THREE.InstancedMesh).isInstancedMesh &&
        !(mesh as THREE.SkinnedMesh).isSkinnedMesh &&
        !Array.isArray(mesh.material) &&
        !skipMaterials.has(mesh.material) &&
        !(mesh.material as THREE.ShaderMaterial).isShaderMaterial &&
        !isSkipped(mesh)
      ) {
        relMat.multiplyMatrices(invTarget, mesh.matrixWorld);
        const normGeo = normalizeGeoForMerge(mesh.geometry, relMat);
        if (normGeo) {
          const key = materialKey(mesh.material, mesh.castShadow, mesh.receiveShadow);
          let b = buckets.get(key);
          if (!b) {
            b = {
              mat: mesh.material,
              castShadow: mesh.castShadow,
              receiveShadow: mesh.receiveShadow,
              geos: [],
            };
            buckets.set(key, b);
          }
          b.geos.push(normGeo);
          if (mesh.parent) {
            toRemove.push({ mesh, parent: mesh.parent });
          }
        }
      }
    }
    for (const child of [...node.children]) {
      collect(child);
    }
  };

  for (const root of roots) {
    collect(root);
  }

  // Remove merged originals
  for (const item of toRemove) {
    item.parent.remove(item.mesh);
  }

  const created: THREE.Mesh[] = [];
  for (const b of buckets.values()) {
    if (b.geos.length === 0) continue;
    const merged = b.geos.length === 1 ? b.geos[0] : mergeGeometries(b.geos, false);
    if (!merged) continue;
    if (b.geos.length > 1) {
      for (const g of b.geos) g.dispose();
    }
    const m = new THREE.Mesh(merged, b.mat);
    m.castShadow = b.castShadow;
    m.receiveShadow = b.receiveShadow;
    targetParent.add(m);
    created.push(m);
  }
  return created;
}
