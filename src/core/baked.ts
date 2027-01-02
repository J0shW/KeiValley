import { BufferAttribute, BufferGeometry, DoubleSide, Group, Mesh, MeshLambertMaterial, MeshStandardMaterial, Sphere, SRGBColorSpace, TextureLoader, Vector3 } from 'three';

/** The same models the menu pictures were taken of, made light by `tools/pictures/lighten.mjs`: one file, one sheet of paint. */
export interface Baked { part: (name: string) => Group; at: (name: string) => [number, number, number] }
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
  return {
    at: (name) => parts[name].at,
    part: (name) => { let of = shapes.get(name); if (!of) shapes.set(name, (of = shape(name))); const g = new Group(); for (const [geo, kind] of of) g.add(new Mesh(geo, look[kind])); return g; },
  };
}
