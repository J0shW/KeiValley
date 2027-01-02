import { BufferAttribute, BufferGeometry, DoubleSide, Group, Matrix3, Mesh, MeshLambertMaterial, MeshStandardMaterial, Sphere, SRGBColorSpace, TextureLoader, Vector3, type Color, type Matrix4 } from 'three';

/** The same models the menu pictures were taken of, made light by `tools/pictures/lighten.mjs`: one file, one sheet of paint. */
export interface Baked { part: (name: string) => Group; at: (name: string) => [number, number, number]; /** How far it reaches from its middle, each way. */ reach: (name: string) => Vector3; /** A lot of them put together as one thing. `tint` is over the paint. */ pile: (of: Placed[]) => Mesh }
export interface Placed { name: string; where: Matrix4; tint?: Color; /** How much light gets to a point at this height. */ light?: (y: number) => number }
interface Run { [kind: string]: [start: number, count: number] }
/** Fetched once, the first time it's asked for, and again every few seconds if the signal's gone. `matt` is for what's out in the open by the dozen, and is cheaper. */
export function baked(model: string, paint: string, matt = false) {
  let coming: Promise<Baked> | null = null;
  return () => (coming ??= (async () => { for (;;) try { return await fetchThem(model, paint, matt); } catch { await new Promise((r) => setTimeout(r, 6000)); } })());
}
async function fetchThem(model: string, paint: string, matt: boolean): Promise<Baked> {
  const [raw, map] = await Promise.all([fetch(model).then((r) => { if (!r.ok) throw new Error(`${r.status}`); return r.arrayBuffer(); }), new TextureLoader().loadAsync(paint)]);
  map.colorSpace = SRGBColorSpace; map.anisotropy = 4;
  const HEAD = 8192, { n, i, s, parts } = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 0, HEAD)).trimEnd()) as { n: number; i: number; s: number; parts: Record<string, { at: [number, number, number]; of: Run }> };
  let o = HEAD; const take = <T>(make: (at: number) => T, bytes: number) => { const a = make(o); o += bytes; return a; };
  const where = take((at) => new Int16Array(raw, at, n * 3), n * 6), uv = take((at) => new Uint16Array(raw, at, n * 2), n * 4), index = take((at) => new Uint16Array(raw, at, i), i * 2), normal = take((at) => new Int8Array(raw, at, n * 3), n * 3), shade = take((at) => new Uint8Array(raw, at, n), n);
  const position = new Float32Array(n * 3), colour = new Uint8Array(n * 3); for (let q = 0; q < n * 3; q++) { position[q] = (where[q] / 32767) * s; colour[q] = shade[(q / 3) | 0]; }
  const all = { position: new BufferAttribute(position, 3), normal: new BufferAttribute(normal, 3, true), uv: new BufferAttribute(uv, 2, true), color: new BufferAttribute(colour, 3, true) }, faces = new BufferAttribute(index, 1);
  const look: Record<string, MeshStandardMaterial | MeshLambertMaterial> = {
    plain: matt ? new MeshLambertMaterial({ map, vertexColors: true, side: DoubleSide, alphaTest: 0.5 }) : new MeshStandardMaterial({ map, vertexColors: true, side: DoubleSide, roughness: 0.45 }), metal: new MeshStandardMaterial({ map, vertexColors: true, side: DoubleSide, roughness: 0.3, metalness: 0.7 }),
    lit: new MeshStandardMaterial({ map, roughness: 0.6, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 1.1 }),
  };
  // They all share one list of points, so how big each one is has to be worked out from its own
  const shapes = new Map<string, [BufferGeometry, string][]>(), v = new Vector3();
  const shape = (name: string) => Object.entries(parts[name].of).map(([kind, [start, count]]): [BufferGeometry, string] => {
    const geo = new BufferGeometry(); for (const [k, a] of Object.entries(all)) geo.setAttribute(k, a); geo.setIndex(faces); geo.setDrawRange(start, count);
    let far = 0; for (let q = start; q < start + count; q++) far = Math.max(far, v.fromBufferAttribute(all.position, index[q]).lengthSq()); geo.boundingSphere = new Sphere(new Vector3(), Math.sqrt(far)); return [geo, kind];
  });
  const used = new Map<string, { kind: string; start: number; count: number; from: number; to: number }[]>();
  const uses = (name: string) => { let u = used.get(name); if (!u) used.set(name, (u = Object.entries(parts[name].of).map(([kind, [start, count]]) => { let from = n, to = 0; for (let q = start; q < start + count; q++) { from = Math.min(from, index[q]); to = Math.max(to, index[q] + 1); } return { kind, start, count, from, to }; }))); return u; };
  const pile = (of: Placed[]) => {
    const all = of.flatMap((o) => uses(o.name).map((u) => ({ ...o, ...u }))), points = all.reduce((a, u) => a + u.to - u.from, 0), P = new Float32Array(points * 3), N = new Int8Array(points * 3), U = new Uint16Array(points * 2), C = new Uint8Array(points * 3), I = new Uint16Array(all.reduce((a, u) => a + u.count, 0)), turn = new Matrix3(); let at = 0, face = 0;
    for (const { where: m, tint, light, start, count, from, to } of all) {
      turn.getNormalMatrix(m);
      for (let q = from; q < to; q++) { const o = at + q - from; v.fromArray(position, q * 3).applyMatrix4(m).toArray(P, o * 3); const k = (light?.(v.y) ?? 1) * shade[q]; C[o * 3] = k * (tint?.r ?? 1); C[o * 3 + 1] = k * (tint?.g ?? 1); C[o * 3 + 2] = k * (tint?.b ?? 1); v.fromArray(normal, q * 3).applyMatrix3(turn).normalize().multiplyScalar(127).round().toArray(N, o * 3); U[o * 2] = uv[q * 2]; U[o * 2 + 1] = uv[q * 2 + 1]; }
      for (let q = 0; q < count; q++) I[face++] = index[start + q] - from + at; at += to - from;
    }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(P, 3)); g.setAttribute('normal', new BufferAttribute(N, 3, true)); g.setAttribute('uv', new BufferAttribute(U, 2, true)); g.setAttribute('color', new BufferAttribute(C, 3, true)); g.setIndex(new BufferAttribute(I, 1)); return new Mesh(g, look.plain);
  };
  return {
    pile, reach: (name) => { const out = new Vector3(); for (const { from, to } of uses(name)) for (let q = from; q < to; q++) out.max(v.set(Math.abs(position[q * 3]), Math.abs(position[q * 3 + 1]), Math.abs(position[q * 3 + 2]))); return out; },
    at: (name) => parts[name].at,
    part: (name) => { let of = shapes.get(name); if (!of) shapes.set(name, (of = shape(name))); const g = new Group(); for (const [geo, kind] of of) g.add(new Mesh(geo, look[kind])); return g; },
  };
}
