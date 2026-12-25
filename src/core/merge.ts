import { BufferAttribute, Mesh, type BufferGeometry, type Material, type Object3D } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Collapse the plain child meshes of every node into one mesh per material. Nested groups
 * survive, so anything animated by moving a Group keeps working.
 */
export function mergeByMaterial(root: Object3D) {
  for (const child of [...root.children]) if (!(child as Mesh).isMesh) mergeByMaterial(child);
  const byMaterial = new Map<Material, Mesh[]>();
  for (const child of root.children) {
    const m = child as Mesh;
    if (!m.isMesh || m.children.length || Array.isArray(m.material)) continue;
    byMaterial.set(m.material, [...(byMaterial.get(m.material) ?? []), m]);
  }
  for (const [material, meshes] of byMaterial) {
    if (meshes.length < 2) continue;
    const coloured = meshes.some((m) => m.geometry.attributes.color);
    const geos = meshes.map((m) => {
      m.updateMatrix();
      let g: BufferGeometry = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      g = g.applyMatrix4(m.matrix);
      const n = g.attributes.position.count;
      if (!g.attributes.uv) g.setAttribute('uv', new BufferAttribute(new Float32Array(n * 2), 2));
      if (coloured && !g.attributes.color) g.setAttribute('color', new BufferAttribute(new Float32Array(n * 3).fill(1), 3));
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', ...(coloured ? ['color'] : [])].includes(k)) g.deleteAttribute(k);
      return g;
    });
    const merged = new Mesh(mergeGeometries(geos)!, material);
    merged.castShadow = meshes[0].castShadow;
    merged.receiveShadow = meshes[0].receiveShadow;
    root.remove(...meshes);
    root.add(merged);
  }
}
