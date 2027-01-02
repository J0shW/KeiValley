import { BufferAttribute, BufferGeometry, CircleGeometry, CylinderGeometry, DoubleSide, Group, Mesh, MeshStandardMaterial, SRGBColorSpace, TextureLoader } from 'three';

/** The same models the menu pictures were taken of, made light by `tools/pictures/lighten.mjs`: one file, one sheet of paint. */
interface Run { [kind: string]: [start: number, count: number] }
interface Trinkets { part: (name: string) => Group; at: (name: string) => [number, number, number] }
let coming: Promise<Trinkets> | null = null;
/** Fetched the first time something's put up in the cab, and again every few seconds if the signal's gone. */
const trinkets = () => (coming ??= (async () => { for (;;) try { return await fetchThem(); } catch { await new Promise((r) => setTimeout(r, 6000)); } })());
async function fetchThem(): Promise<Trinkets> {
  const [raw, map] = await Promise.all([fetch(new URL('./trinkets/all.bin', import.meta.url).href).then((r) => { if (!r.ok) throw new Error(`${r.status}`); return r.arrayBuffer(); }), new TextureLoader().loadAsync(new URL('./trinkets/all.webp', import.meta.url).href)]);
  map.colorSpace = SRGBColorSpace; map.anisotropy = 4;
  const HEAD = 8192, { n, i, s, parts } = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 0, HEAD)).trimEnd()) as { n: number; i: number; s: number; parts: Record<string, { at: [number, number, number]; of: Run }> };
  let o = HEAD; const take = <T>(make: (at: number) => T, bytes: number) => { const a = make(o); o += bytes; return a; };
  const where = take((at) => new Int16Array(raw, at, n * 3), n * 6), uv = take((at) => new Uint16Array(raw, at, n * 2), n * 4), index = take((at) => new Uint16Array(raw, at, i), i * 2), normal = take((at) => new Int8Array(raw, at, n * 3), n * 3), shade = take((at) => new Uint8Array(raw, at, n), n);
  const position = new Float32Array(n * 3), colour = new Uint8Array(n * 3); for (let q = 0; q < n * 3; q++) { position[q] = (where[q] / 32767) * s; colour[q] = shade[(q / 3) | 0]; }
  const all = { position: new BufferAttribute(position, 3), normal: new BufferAttribute(normal, 3, true), uv: new BufferAttribute(uv, 2, true), color: new BufferAttribute(colour, 3, true) }, faces = new BufferAttribute(index, 1);
  const look: Record<string, MeshStandardMaterial> = {
    plain: new MeshStandardMaterial({ map, vertexColors: true, side: DoubleSide, roughness: 0.45 }), metal: new MeshStandardMaterial({ map, vertexColors: true, side: DoubleSide, roughness: 0.3, metalness: 0.7 }),
    lit: new MeshStandardMaterial({ map, roughness: 0.6, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 1.1 }),
  };
  return {
    at: (name) => parts[name].at,
    part: (name) => { const g = new Group(); for (const [kind, [start, count]] of Object.entries(parts[name].of)) { const geo = new BufferGeometry(); for (const [k, a] of Object.entries(all)) geo.setAttribute(k, a); geo.setIndex(faces); geo.setDrawRange(start, count); const m = new Mesh(geo, look[kind]); m.frustumCulled = false; g.add(m); } return g; },
  };
}

/** Where each has settled along the dashboard, on the passenger's side of the dials. */
const PLACE: Record<string, [number, number]> = { 'toy-duck': [-0.01, 1.35], 'toy-squid': [0.125, 1.43], 'toy-daruma': [0.35, 1.38], 'toy-frog': [0.415, 1.345], 'toy-truck': [0.49, 1.345], 'toy-onigiri': [0.55, 1.36], 'star-stone': [0.15, 1.335], 'snow-light': [0.07, 1.34], 'tea-tin': [0.285, 1.345], 'race-cup': [0.455, 1.43] };
const CAT = [0.22, 1.405], MIRROR = [0.075, 1.5, 1.12];

/** Everything standing on the dashboard or hanging from the mirror. `arm` is the lucky cat's, for waving. */
export function buildToys(worn: string[], arm: Group) {
  const all = new Group(), put = (id: string, x: number, y: number, z: number, turn: number, full?: (g: Group, t: Trinkets) => void) => {
    const g = new Group(); g.position.set(x, y, z); g.rotation.y = turn; all.add(g); trinkets().then((t) => { g.add(t.part(id)); full?.(g, t); });
  };
  for (const [id, [x, z]] of Object.entries(PLACE)) if (worn.includes(id)) put(id, x, 1.1, z, Math.PI + 0.25 + x * 0.5);
  if (worn.includes('lucky-cat')) put('lucky-cat', CAT[0], 1.1, CAT[1], Math.PI + 0.35, (g, t) => { arm.position.set(...t.at('lucky-cat/arm')); arm.add(t.part('lucky-cat/arm')); g.add(arm); });
  if (worn.includes('fox-bell')) {
    const [x, y, z] = MIRROR, cord = 0.07; put('fox-bell', x, y - cord - 0.088, z, Math.PI + 0.3);
    const q = new Mesh(new CylinderGeometry(0.0016, 0.0016, cord, 5), new MeshStandardMaterial({ color: '#e9ddc4', roughness: 0.9 })); q.position.set(x, y - cord / 2, z); all.add(q);
  }
  return all;
}

/** The Plough, the W, Orion and some loose change, stuck on the roof lining. x across, z forward, and how big. */
const STARS: [number, number, number][] = [
  [-0.5, 0.92, 1.4], [-0.42, 0.88, 1.3], [-0.36, 0.83, 1.2], [-0.29, 0.79, 1.1], [-0.27, 0.71, 1.3], [-0.17, 0.72, 1.2], [-0.16, 0.81, 1.4],
  [0.16, 0.95, 1.2], [0.22, 0.88, 1.3], [0.28, 0.94, 1.2], [0.35, 0.89, 1.2], [0.4, 0.97, 1.1],
  [0.28, 0.72, 1.6], [0.44, 0.7, 1.2], [0.34, 0.63, 1], [0.365, 0.625, 1], [0.39, 0.62, 1], [0.31, 0.53, 1.2], [0.47, 0.52, 1.6],
  [-0.48, 0.6, 0.8], [-0.36, 0.55, 1], [-0.1, 0.56, 0.9], [0.05, 0.63, 0.8], [0.02, 0.9, 1], [-0.02, 0.76, 0.7], [0.12, 0.5, 0.8], [-0.24, 0.95, 0.8],
];
export function buildStars(y: number) {
  const m = new MeshStandardMaterial({ color: '#d8e8b8', emissive: '#b9ef9a', emissiveIntensity: 0.55, roughness: 0.6 }), g = new Group();
  for (const [x, z, s] of STARS) {
    const five = new CircleGeometry(0.0095 * s, 10), p = five.attributes.position;
    for (let i = 2; i < p.count; i += 2) p.setXY(i, p.getX(i) * 0.45, p.getY(i) * 0.45);
    const q = new Mesh(five, m); q.rotation.set(Math.PI / 2, 0, x * 7 + z * 11); q.position.set(x, y, z); g.add(q);
  }
  return g;
}
