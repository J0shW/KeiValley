import { BoxGeometry, BufferAttribute, Color, ConeGeometry, CylinderGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, Quaternion, SphereGeometry, Vector3, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { lie } from './Fields';
import { by, onIsland } from './layout';
import { season, year } from './Season';
import { paddyDistance } from './terraces';
import type { Terrain } from './Terrain';

const tint = (g: BufferGeometry, color: string) => {
  const n = g.index ? g.toNonIndexed() : g, c = new Color(color), a = new Float32Array(n.attributes.position.count * 3);
  for (let i = 0; i < a.length; i += 3) c.toArray(a, i);
  n.setAttribute('color', new BufferAttribute(a, 3)); n.deleteAttribute('uv');
  return n;
};
/** Under a cherry, where there's room to sit. */
export const PICNICS = [{ x: 91.4, z: 97 }, { x: 105.5, z: 105.1 }, { x: 17.2, z: 101.2 }];

/** Things people put out for part of the year, and take in again. */
export class Seasonal {
  readonly group = new Group();
  private sets: { group: Group; when: () => boolean }[] = [];

  constructor(terrain: Terrain) {
    const mat = new MeshLambertMaterial({ vertexColors: true });
    const set = (when: () => boolean) => { const group = new Group(); group.visible = false; this.sets.push({ group, when }); this.group.add(group); return group; };
    const put = (to: Group, parts: BufferGeometry[], x: number, y: number, z: number, yaw = 0) => { const m = new Mesh(mergeGeometries(parts)!, mat); m.position.set(x, y, z); m.rotation.y = yaw; m.castShadow = m.receiveShadow = true; to.add(m); return m; };

    // A blue sheet, a stacked lunch box and a bottle of something
    const picnic = set(() => year.uBloom.value > 0.5);
    for (const p of PICNICS) {
      const h = (x: number, z: number) => terrain.heightAt(p.x + x, p.z + z), up = new Vector3(h(-1, 0) - h(1, 0), 2, h(0, -1) - h(0, 1)).normalize();
      const m = put(picnic, [
        tint(new BoxGeometry(2.5, 0.015, 1.9), '#2f6fb4'), tint(new BoxGeometry(2.54, 0.012, 0.05).translate(0, 0.006, 0.93), '#e8e8e0'), tint(new BoxGeometry(2.54, 0.012, 0.05).translate(0, 0.006, -0.93), '#e8e8e0'),
        ...[0, 1, 2].map((i) => tint(new BoxGeometry(0.3, 0.075, 0.3).translate(0.2 + (i === 2 ? 0.36 : 0), 0.05 + (i === 1 ? 0.08 : 0), 0.05), i === 1 ? '#a3271c' : '#2a1a17')),
        ...[0, 1, 2, 3, 4].map((i) => tint(new CylinderGeometry(0.012, 0.052, 0.085, 3).translate(-0.28 + (i % 3) * 0.13, 0.05, -0.1 + Math.floor(i / 3) * 0.13), '#f7f6ee')),
        tint(new CylinderGeometry(0.045, 0.045, 0.24, 10).translate(-0.62, 0.13, 0.3), '#3d6b45'), tint(new CylinderGeometry(0.016, 0.03, 0.09, 8).translate(-0.62, 0.29, 0.3), '#3d6b45'),
        ...[0, 1, 2].map((i) => tint(new CylinderGeometry(0.03, 0.024, 0.05, 9).translate(-0.4 + i * 0.42, 0.033, 0.42 - (i % 2) * 0.8), '#e9e2d0')),
        ...[[-0.8, -0.5], [0.85, 0.5], [0.8, -0.6]].map(([x, z], i) => tint(new CylinderGeometry(0.26, 0.28, 0.09, 14).translate(x, 0.05, z), ['#b8433a', '#d9b45a', '#5d7f8f'][i])),
      ], p.x, terrain.heightAt(p.x, p.z) + 0.05, p.z);
      m.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), up).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), 0.4));
    }

    // Cut rice, hung over poles to dry
    const racks = set(() => season.t > 2.62 && season.t < 3.02), at: Matrix4[] = [];
    for (const p of terrain.land.paddies) {
      if (!onIsland(p)) continue;
      const { dx, dz } = lie(p);
      // A rack wherever one fits, lengthways
      for (let k = -2; k < 3; k++) { const x = p.x - dz * k * 5, z = p.z + dx * k * 5; if ([-3.4, 0, 3.4].every((u) => paddyDistance(p, x + dx * u, z + dz * u) < -0.9)) at.push(new Matrix4().makeRotationY(-Math.atan2(dz, dx)).setPosition(x, p.level - 0.14, z)); }
    }
    const rack: BufferGeometry[] = [tint(new CylinderGeometry(0.03, 0.03, 6.4, 6).rotateZ(Math.PI / 2).translate(0, 1.15, 0), '#9b8156')];
    for (const x of [-3, 0, 3]) for (const s of [-1, 1]) rack.push(tint(new CylinderGeometry(0.025, 0.03, 1.4, 5).rotateX(s * 0.42).translate(x, 0.62, -s * 0.27), '#8a7048'));
    for (let i = 0; i < 30; i++) for (const s of [-1, 1]) rack.push(tint(new ConeGeometry(0.13, 0.72, 5, 1).scale(1, 1, 0.55).rotateX(s * -0.16).translate(-2.95 + i * 0.203, 0.84 - (i % 3) * 0.02, s * 0.1), i % 2 ? '#c9a452' : '#b8923f'));
    const dry = new InstancedMesh(mergeGeometries(rack)!, mat, at.length); at.forEach((m, i) => dry.setMatrixAt(i, m)); dry.castShadow = dry.receiveShadow = true; dry.computeBoundingSphere(); racks.add(dry);

    // Persimmons drying under the eaves at home
    const home = by('home', 1.4, 0.75), hung: BufferGeometry[] = [];
    for (let s = 0; s < 5; s++) { hung.push(tint(new CylinderGeometry(0.004, 0.004, 1, 3).translate(s * 0.2 - 0.4, 1.95, 0), '#d8cba8')); for (let k = 0; k < 6; k++) hung.push(tint(new SphereGeometry(0.042, 8, 6).scale(1, 1.15, 1).translate(s * 0.2 - 0.4 + (k % 2 ? 0.02 : -0.02), 2.3 - k * 0.155, 0), k % 3 ? '#c4581d' : '#d9742a')); }
    put(set(() => season.t > 2.4 && season.t < 3.5), hung, home.x, terrain.heightAt(home.x, home.z) + 0.02, home.z, home.yaw);

    // Somebody's snowmen
    const snow = set(() => year.uSnow.value > 0.35);
    for (const [k, p] of [by('home', -5.6, 4.6), by('school', 6, 9), by('hall', 6.4, 8.6)].entries()) {
      const s = [1, 1.25, 0.8][k];
      put(snow, [
        tint(new SphereGeometry(0.42, 16, 11).translate(0, 0.32, 0), '#dfe5ee'), tint(new SphereGeometry(0.29, 14, 10).translate(0, 0.86, 0), '#e4e9f1'), tint(new CylinderGeometry(0.17, 0.2, 0.2, 12).translate(0.02, 1.17, -0.02), ['#b8433a', '#4a78a8', '#c9a63c'][k]),
        ...[-1, 1].map((x) => tint(new SphereGeometry(0.026, 7, 5).translate(x * 0.1, 0.92, 0.265), '#1d1d1f')), tint(new ConeGeometry(0.03, 0.17, 7).rotateX(Math.PI / 2).translate(0, 0.86, 0.36), '#e07a2a'),
        ...[-1, 1].map((x) => tint(new CylinderGeometry(0.01, 0.016, 0.55, 5).rotateZ(x * -1.0).translate(x * 0.6, 0.6, 0.02), '#5a4433')),
      ].map((g) => g.scale(s, s, s)), p.x, terrain.heightAt(p.x, p.z) - 0.02, p.z, p.yaw);
    }
  }
  update() { for (const { group, when } of this.sets) group.visible = when(); }
}
