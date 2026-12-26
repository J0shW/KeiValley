import { Bone as Joint, BufferAttribute, BufferGeometry, CanvasTexture, Group, Material, Matrix4, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, SphereGeometry, Skeleton, SkinnedMesh, SRGBColorSpace, Vector3 } from 'three';
import { folk } from './cloth';

export const BONES = ['hips', 'spine', 'head', 'armR', 'foreR', 'armL', 'foreL', 'prop'] as const;
export type Bone = (typeof BONES)[number];
export const PARENT: Record<Bone, Bone | null> = { hips: null, spine: 'hips', head: 'spine', armR: 'spine', foreR: 'armR', armL: 'spine', foreL: 'armL', prop: 'spine' };
export type Who = 'genzo' | 'haru' | 'mika';
export interface Packed { glass?: { at: number[]; r: number }; beads?: { at: number[]; r: number[]; turn: number; iris?: string }[]; n: number; tris: number; lo: number[]; hi: number[]; bones: Record<Bone, number[]>; eyes: { at: number[]; r: number; iris: string; lid: string; wide?: number }[]; height: number; data: string }

/** Someone standing on the stage: a skeleton, what hangs on it, and how they move. */
export interface Actor { group: Group; joints: Record<Bone, Joint>; height: number; face: Vector3; blink(shut: number): void; look?(x: number, y: number): void; verts: number }

export function skeleton(rest: Record<Bone, number[]>, over: Partial<Record<Bone, Bone>> = {}) {
  const j = {} as Record<Bone, Joint>;
  for (const b of BONES) {
    const o = (j[b] = new Joint()), p = over[b] ?? PARENT[b]; o.name = b;
    o.position.set(rest[b][0], rest[b][1], rest[b][2]);
    if (p) { o.position.sub(new Vector3(...(rest[p] as [number, number, number]))); j[p].add(o); }
  }
  return j;
}

export async function unpack(p: Packed, neat: boolean, over?: Partial<Record<Bone, Bone>>): Promise<Actor> {
  const raw = Uint8Array.from(atob(p.data), (c) => c.charCodeAt(0));
  const b = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), n = p.n;
  let at = 0;
  const words = (w: number, f: (v: number, k: number) => number) => { const o = new Float32Array(n * w); for (let k = 0; k < w; k++) { let v = 0; for (let i = 0; i < n; i++) { v = (v + b[at + i] + (b[at + n + i] << 8)) & 65535; o[i * w + k] = f(v, k); } at += n * 2; } return o; };
  const bytes = (w: number) => { const o = new Uint8Array(n * w); for (let k = 0; k < w; k++) { let v = 0; for (let i = 0; i < n; i++) { v = (v + b[at + i]) & 255; o[i * w + k] = v; } at += n; } return o; };
  const sign = (v: number) => (v > 32767 ? v - 65536 : v);
  const pos = words(3, (v, k) => p.lo[k] + (v / 65535) * (p.hi[k] - p.lo[k])), nor = words(3, (v) => sign(v) / 32736), col = bytes(4), info = bytes(4), uv = words(2, (v) => sign(v) / 8000);
  const idx = new Uint32Array(p.tris); let last = 0;
  for (let i = 0; i < p.tris; i++) { let v = 0, s = 0, c: number; do { c = b[at++]; v |= (c & 127) << s; s += 7; } while (c > 127); last += v & 1 ? -((v + 1) >> 1) : v >> 1; idx[i] = last; }
  const si = new Uint8Array(n * 4), sw = new Float32Array(n * 4), kind = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { si[i * 4] = info[i * 4 + 2] >> 4; si[i * 4 + 1] = info[i * 4 + 2] & 15; sw[i * 4 + 1] = info[i * 4 + 3] / 255; sw[i * 4] = 1 - sw[i * 4 + 1]; kind[i * 2] = info[i * 4]; kind[i * 2 + 1] = info[i * 4 + 1]; }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('normal', new BufferAttribute(nor, 3)); g.setAttribute('aTint', new BufferAttribute(col, 4, true)); g.setAttribute('aKind', new BufferAttribute(kind, 2)); g.setAttribute('uv', new BufferAttribute(uv, 2));
  g.setAttribute('skinIndex', new BufferAttribute(si, 4)); g.setAttribute('skinWeight', new BufferAttribute(sw, 4)); g.setIndex(new BufferAttribute(idx, 1));
  const joints = skeleton(p.bones, over), group = new Group(); group.add(joints.hips); group.updateMatrixWorld(true);
  const mesh = new SkinnedMesh(g, folk(neat)); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh); group.updateMatrixWorld(true); mesh.bind(new Skeleton(BONES.map((k) => joints[k])), new Matrix4());
  const lids: Mesh[] = [], balls: Mesh[] = [];
  for (const e of p.eyes) {
    const off = new Vector3(e.at[0] - p.bones.head[0], e.at[1] - p.bones.head[1], e.at[2] - p.bones.head[2]);
    const ball = new Mesh(new SphereGeometry(e.r, 28, 20), new MeshPhysicalMaterial({ map: iris(e.iris, e.wide), roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 0.75 }));
    ball.position.copy(off); ball.rotation.order = 'YXZ'; joints.head.add(ball); balls.push(ball);
    const lid = new Mesh(new SphereGeometry(e.r * 1.07, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), new MeshPhysicalMaterial({ color: e.lid, roughness: 0.6 }));
    lid.position.copy(off); joints.head.add(lid); lids.push(lid);
  }
  if (p.glass) {
    const m = new Mesh(new SphereGeometry(p.glass.r, 40, 28), new MeshPhysicalMaterial({ color: '#2f9c86', roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.62, envMapIntensity: 2.4 }));
    m.position.set(p.glass.at[0] - p.bones.prop[0], p.glass.at[1] - p.bones.prop[1], p.glass.at[2] - p.bones.prop[2]); m.castShadow = true; joints.prop.add(m);
  }
  const beads = (p.beads ?? []).map((e) => {
    const o = new Group(), shine = new MeshPhysicalMaterial({ color: '#17100d', roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.04 }), glint = new MeshBasicMaterial({ color: '#fffaf0' });
    o.position.set(e.at[0] - p.bones.head[0], e.at[1] - p.bones.head[1], e.at[2] - p.bones.head[2]); o.rotation.y = e.turn;
    const add = (m: Material, x: number, y: number, z: number, a: number, b: number, c: number) => { const q = new Mesh(new SphereGeometry(1, 26, 18), m); q.position.set(x, y, z); q.scale.set(a, b, c); o.add(q); };
    const [a, b, c] = e.r; add(shine, 0, 0, 0, a, b, c);
    if (e.iris) add(new MeshPhysicalMaterial({ color: e.iris, roughness: 0.3, emissive: e.iris, emissiveIntensity: 0.25 }), 0, -b * 0.3, c * 0.3, a * 0.74, b * 0.56, c * 0.78);
    add(glint, -a * 0.3, b * 0.42, c * 0.86, a * 0.25, b * 0.22, c * 0.16); add(glint, a * 0.32, -b * 0.34, c * 0.9, a * 0.12, b * 0.1, c * 0.14);
    joints.head.add(o); return o;
  });
  return { group, joints, height: p.height, verts: n, face: new Vector3(p.bones.head[0], p.height - 0.17, p.bones.head[2]), blink: (s) => { for (const l of lids) { l.rotation.x = -0.75 + s * 1.62; l.visible = s > 0.02; } for (const b of beads) b.scale.y = 1 - s * 0.93; }, look: (x, y) => { for (const e of balls) e.rotation.set(y, x, 0); } };
}

const irises = new Map<string, CanvasTexture>();
/** An eye painted on a sphere: the middle of the picture faces forwards. */
function iris(color: string, wide = 1) {
  const key = color + wide; let t = irises.get(key); if (t) return t;
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d')!;
  x.fillStyle = '#e9e0d6'; x.fillRect(0, 0, 512, 512);
  const cx = 384, cy = 256; // +z on three's sphere is three quarters of the way round
  const g = x.createRadialGradient(cx, cy, 30, cx, cy, 150); g.addColorStop(0, 'rgba(190,90,70,0)'); g.addColorStop(1, 'rgba(176,96,80,.5)'); x.fillStyle = g; x.fillRect(0, 0, 512, 512);
  x.save(); x.translate(cx, cy); x.scale(0.5 * wide, wide);
  const R = 82, i = x.createRadialGradient(0, 0, 20, 0, 0, R); i.addColorStop(0, '#1a100a'); i.addColorStop(0.3, color); i.addColorStop(0.75, color); i.addColorStop(0.93, '#19120e'); i.addColorStop(1, 'rgba(25,18,14,0)');
  x.fillStyle = i; x.beginPath(); x.arc(0, 0, R, 0, 7); x.fill();
  for (let k = 0; k < 90; k++) { const a = (k / 90) * 6.283, l = 0.5 + ((k * 7919) % 97) / 220; x.strokeStyle = k % 2 ? 'rgba(255,225,170,.2)' : 'rgba(0,0,0,.2)'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(Math.cos(a) * 30, Math.sin(a) * 30); x.lineTo(Math.cos(a) * R * l, Math.sin(a) * R * l); x.stroke(); }
  x.fillStyle = '#080504'; x.beginPath(); x.arc(0, 0, 32, 0, 7); x.fill(); x.restore();
  const s = x.createLinearGradient(0, 150, 0, 256); s.addColorStop(0, 'rgba(40,20,14,.75)'); s.addColorStop(1, 'rgba(40,20,14,0)'); x.fillStyle = s; x.fillRect(0, 0, 512, 260);
  t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.offset.x = 0.5; t.wrapS = 1000; irises.set(key, t); return t;
}
