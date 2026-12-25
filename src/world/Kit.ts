import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, Euler, Group, Matrix4, Mesh, Quaternion, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Physics, RAPIER } from '../core/Physics';
import { buildMaterial, mute, type BuildMaterial } from './materials';

const CHUNK = 80;

export interface Place {
  rx?: number; ry?: number; rz?: number;
  /** Also create a matching collider. */
  solid?: boolean;
  /** Collider that the camera should see straight through (poles, posts). */
  thin?: boolean;
}

/** Box whose UVs are measured in metres, so textures keep their real-world scale. */
export function metreBox(w: number, h: number, d: number) {
  const g = new BoxGeometry(w, h, d);
  const uv = g.attributes.uv as BufferAttribute;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) {
    const i = f * 4 + v;
    uv.setXY(i, uv.getX(i) * dims[f][0], uv.getY(i) * dims[f][1]);
  }
  return g;
}

/**
 * Builds static scenery out of simple parts. Parts are positioned relative to a nestable
 * local frame, then merged per material and map chunk so hundreds of details cost few draw calls.
 */
export class Kit {
  private buckets = new Map<string, { mat: BuildMaterial; geos: BufferGeometry[] }>();
  private frame = new Matrix4();
  private col = new Color();
  private parts = 0;
  /** Places that shine after dark. */
  readonly lamps: { at: Vector3; power: number }[] = [];

  constructor(private physics: Physics) {}

  /** Run `fn` with the local origin moved to x,y,z and turned by ry. */
  at(x: number, y: number, z: number, ry: number, fn: () => void) {
    const saved = this.frame.clone();
    this.frame.multiply(new Matrix4().makeRotationY(ry).setPosition(x, y, z));
    fn();
    this.frame.copy(saved);
  }

  lamp(x: number, y: number, z: number, power = 1) { this.lamps.push({ at: this.toWorld(x, y, z), power }); }

  toWorld(x: number, y: number, z: number) { return new Vector3(x, y, z).applyMatrix4(this.frame); }

  private matrix(x: number, y: number, z: number, p: Place) {
    return new Matrix4()
      .compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(p.rx ?? 0, p.ry ?? 0, p.rz ?? 0, 'YXZ')), new Vector3(1, 1, 1))
      .premultiply(this.frame);
  }

  geo(mat: BuildMaterial, color: string, g: BufferGeometry, x = 0, y = 0, z = 0, p: Place = {}) {
    const m = this.matrix(x, y, z, p);
    g.applyMatrix4(m);
    if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
    const n = g.attributes.position.count;
    if (!g.attributes.uv) g.setAttribute('uv', new BufferAttribute(new Float32Array(n * 2), 2));
    mute(this.col.set(color)).multiplyScalar(0.96 + ((this.parts++ * 37) % 17) / 200); // no two parts quite alike
    const c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) this.col.toArray(c, i * 3);
    g.setAttribute('color', new BufferAttribute(c, 3));
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
    const key = `${mat}|${Math.floor(m.elements[12] / CHUNK)}|${Math.floor(m.elements[14] / CHUNK)}`;
    let b = this.buckets.get(key);
    if (!b) this.buckets.set(key, (b = { mat, geos: [] }));
    b.geos.push(g);
  }

  box(mat: BuildMaterial, color: string, w: number, h: number, d: number, x: number, y: number, z: number, p: Place = {}) {
    this.geo(mat, color, metreBox(w, h, d), x, y, z, p);
    if (p.solid || p.thin) this.solid(w, h, d, x, y, z, p);
  }

  cyl(mat: BuildMaterial, color: string, top: number, bottom: number, h: number, x: number, y: number, z: number, p: Place & { seg?: number } = {}) {
    this.geo(mat, color, new CylinderGeometry(top, bottom, h, p.seg ?? 12), x, y, z, p);
    if (p.solid || p.thin) this.collide(RAPIER.ColliderDesc.cylinder(h / 2, Math.max(top, bottom)), x, y, z, p);
  }

  /** Invisible box collider. */
  solid(w: number, h: number, d: number, x: number, y: number, z: number, p: Place = {}) {
    this.collide(RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2), x, y, z, p);
  }

  private collide(desc: RAPIER.ColliderDesc, x: number, y: number, z: number, p: Place) {
    const pos = new Vector3(), q = new Quaternion();
    this.matrix(x, y, z, p).decompose(pos, q, new Vector3());
    this.physics.addStatic(desc.setTranslation(pos.x, pos.y, pos.z).setRotation(q), p.thin);
  }

  build(parent: Group) {
    for (const { mat, geos } of this.buckets.values()) {
      const merged = mergeGeometries(geos)!;
      const mesh = new Mesh(merged, buildMaterial(mat));
      mesh.castShadow = mat !== 'glow';
      mesh.receiveShadow = true;
      parent.add(mesh);
      geos.forEach((g) => g.dispose());
    }
    this.buckets.clear();
  }
}
