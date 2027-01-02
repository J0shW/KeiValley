import { Box3, BufferAttribute, BufferGeometry, Color, DoubleSide, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, Group, PlaneGeometry, Raycaster, Vector3, type Object3D } from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { foxBell, luckyCat } from './goods';
import { lite } from './shapes';
import * as boxes from './boxes';
import * as food from './food';
import * as goods from './goods';
import * as first from './things';
import * as t from './trinkets';
import { CARGO, type CargoKind } from '../../src/cargo/CrateModels';

/** What goes in the cab, and how tall, in metres. Parts called by name come away on their own, turning about `pin`. */
interface Item { make: () => Group; tall: number; loose?: { name: string; pin: [number, number, number] }; hangs?: boolean }
const LIGHT: Record<string, Item> = {
  'toy-daruma': { make: t.daruma, tall: 0.07 }, 'toy-frog': { make: t.frog, tall: 0.068 }, 'toy-truck': { make: t.tinTruck, tall: 0.05 }, 'toy-onigiri': { make: t.happyRice, tall: 0.062 }, 'toy-squid': { make: t.littleSquid, tall: 0.078 }, 'toy-duck': { make: t.duck, tall: 0.07 },
  'star-stone': { make: t.meteorite, tall: 0.056 }, 'snow-light': { make: t.snowLantern, tall: 0.068 }, 'tea-tin': { make: t.teaTin, tall: 0.068 }, 'race-cup': { make: t.cup, tall: 0.07 },
  'lucky-cat': { make: luckyCat, tall: 0.11, loose: { name: 'arm', pin: [0.68, 1.35, 0.22] } }, 'fox-bell': { make: foxBell, tall: 0.088, hangs: true },
};
/** What goes on the truck bed. Each is turned and eased to fill its own box, which is what it stacks by. `long` ones lie along the bed; the rice lies on its back. */
const LOADS: Partial<Record<CargoKind, { make: () => Group; long?: boolean; flat?: boolean }>> = {
  rice: { make: first.rice, flat: true }, tea: { make: goods.tea }, lumber: { make: goods.lumber, long: true }, beam: { make: goods.beam, long: true }, bamboo: { make: goods.bamboo, long: true }, rope: { make: goods.rope }, net: { make: goods.nets },
  tiles: { make: goods.tiles }, paint: { make: first.paint }, bulbs: { make: goods.bulbs }, diesel: { make: goods.diesel, long: true },
};
const BIG = 5, eased: string[] = [];
function loaded(kind: CargoKind) {
  const { make, long, flat } = LOADS[kind]!, thing = make(), turn = new Group(), all = new Group(), size = new Vector3(), at = new Vector3();
  thing.rotation.set(0, 0, 0); turn.add(thing); turn.rotation.set(flat ? -Math.PI / 2 : 0, long ? Math.PI / 2 : 0, 0); all.add(turn); all.updateMatrixWorld(true);
  const b = new Box3().setFromObject(all, true); b.getSize(size); b.getCenter(at); const k = CARGO[kind].size.map((s, i) => (s * BIG) / size.getComponent(i)) as [number, number, number];
  all.scale.set(...k); all.position.set(-at.x * k[0], -at.y * k[1], -at.z * k[2]); const m = Math.cbrt(k[0] * k[1] * k[2]); eased.push(`${kind} ${k.map((q) => (q / m).toFixed(2)).join('/')}`);
  const out = new Group(); out.add(all); return out;
}
/** One of each thing off the farm, out of the woods and out of the sea, for filling crates with. `long` is how big across at its biggest, in metres; `most`, how many faces it can have. */
const only = (make: () => Group, i: number) => () => { const g = new Group(); g.add(make().children[i]); return g; };
const ONE: Record<string, { make: () => Group; long: number; most: number; pose?: [number, number, number] }> = {
  mikan: { make: food.mikan, long: 0.105, most: 230 }, tomato: { make: first.tomato, long: 0.105, most: 260 }, cucumber: { make: only(food.cucumbers, 0), long: 0.26, most: 200 }, eggplant: { make: first.aubergine, long: 0.18, most: 300 },
  carrot: { make: only(food.carrots, 0), long: 0.27, most: 380 }, daikon: { make: first.daikon, long: 0.52, most: 560 }, negi: { make: only(food.negi, 2), long: 0.58, most: 260 },
  mackerel: { make: food.mackerel, long: 0.5, most: 560, pose: [-Math.PI / 2, 0, 0] }, seabream: { make: food.seabream, long: 0.44, most: 640, pose: [-Math.PI / 2, 0, 0] }, sardine: { make: only(food.sardines, 0), long: 0.27, most: 300, pose: [-Math.PI / 2, 0, 0] },
  trout: { make: food.trout, long: 0.46, most: 480, pose: [-Math.PI / 2, 0, 0] }, yellowtail: { make: food.yellowtail, long: 0.6, most: 560, pose: [-Math.PI / 2, 0, 0] }, tuna: { make: food.tuna, long: 1.1, most: 1100, pose: [-Math.PI / 2, 0, 0] }, squid: { make: food.squid, long: 0.36, most: 620, pose: [0, Math.PI, 0] },
  mushroom: { make: only(first.mushroom, 0), long: 0.095, most: 200 }, loquat: { make: only(food.loquats, 0), long: 0.085, most: 120, pose: [0, 0, 1.2] }, persimmon: { make: first.persimmon, long: 0.1, most: 260 }, yuzu: { make: only(food.yuzu, 0), long: 0.11, most: 220 },
  chestnut: { make: only(food.chestnuts, 1), long: 0.068, most: 90, pose: [-1.2, 0, 0] }, shoot: { make: only(food.shoots, 0), long: 0.21, most: 480, pose: [0, 0, -Math.PI / 2] }, flower: { make: food.flowers, long: 0.34, most: 900 }, herb: { make: food.herbs, long: 0.29, most: 700, pose: [-1.35, 0, 0] },
};
const PACKED: Record<string, () => Group> = {
  crate: boxes.crate, basket: boxes.basket, fishbox: boxes.fishbox, tunabox: boxes.tunabox, bed: boxes.bed,
  'slip-mikan': boxes.slip('みかん', '#c4581c'), 'slip-tomato': boxes.slip('トマト', '#a92f22', 'tomato'), 'slip-cucumber': boxes.slip('きゅうり', '#3f6a34', 'cucumber'), 'slip-eggplant': boxes.slip('なす', '#56356b', 'eggplant'), 'slip-carrot': boxes.slip('にんじん', '#b8561a', 'carrot'), 'slip-daikon': boxes.slip('大根', '#4c7a3c', 'daikon'), 'slip-negi': boxes.slip('ねぎ', '#3f6a34', 'negi'),
  'slip-mackerel': boxes.slip('サバ', '#2a6a9c', 'mackerel'), 'slip-seabream': boxes.slip('タイ', '#a8443a', 'seabream'), 'slip-sardine': boxes.slip('イワシ', '#2a6a9c', 'sardine'), 'slip-squid': boxes.slip('イカ', '#8a4a44', 'squid'), 'slip-trout': boxes.slip('マス', '#6c5426', 'trout'), 'slip-yellowtail': boxes.slip('ブリ', '#2a6a7c', 'yellowtail'), 'slip-tuna': boxes.slip('マグロ', '#263f5c', 'tuna'),
};
const faces = (o: Group) => { let n = 0; o.traverse((q) => { const g = (q as Mesh).geometry; if (g) n += (g.index?.count ?? g.attributes.position.count) / 3; }); return n; };
/** As many points as it's allowed and no more, lying the way it'd settle, with its middle at nought. */
function one(id: string) {
  const { make, long, most, pose = [0, 0, 0] } = ONE[id]; let thing = make(); while (faces(thing) > most && lite.share > 0.2) { lite.share *= 0.92; thing = make(); }
  const o = thing.children.length === 1 && thing.children[0].children.length ? thing.children[0] : thing; o.rotation.set(0, 0, 0); const turn = new Group(), all = new Group(), b = new Box3(), size = new Vector3(), at = new Vector3(); turn.rotation.set(...pose); turn.add(thing); all.add(turn); all.updateMatrixWorld(true);
  b.setFromObject(all, true); b.getSize(size); b.getCenter(at); const k = (long * BIG) / Math.max(size.x, size.y, size.z); all.scale.setScalar(k); all.position.copy(at).multiplyScalar(-k); eased.push(`${id} ${lite.share.toFixed(2)}`); lite.share = 1; const out = new Group(); out.add(all); return out;
}
const SIZE = 1024, PAD = 3, KINDS = ['plain', 'metal', 'lit'] as const;
/** Some are modelled inside out, which doesn't show in the studio. Here it would. */
function outward(g: BufferGeometry) {
  const p = g.attributes.position, n = g.attributes.normal, ix = g.index!, a = new Vector3(), b = new Vector3(), c = new Vector3(), mid = new Vector3(); let room = 0;
  for (let i = 0; i < p.count; i++) mid.add(a.fromBufferAttribute(p as never, i)); mid.divideScalar(p.count);
  for (let i = 0; i < ix.count; i += 3) room += a.fromBufferAttribute(p as never, ix.getX(i)).sub(mid).dot(b.fromBufferAttribute(p as never, ix.getX(i + 1)).sub(mid).cross(c.fromBufferAttribute(p as never, ix.getX(i + 2)).sub(mid)));
  if (room < 0) for (let i = 0; i < ix.count; i += 3) { const q = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, q); }
  let facing = 0; for (let i = 0; i < ix.count; i += 3) { a.fromBufferAttribute(p as never, ix.getX(i)); b.fromBufferAttribute(p as never, ix.getX(i + 1)).sub(a); c.fromBufferAttribute(p as never, ix.getX(i + 2)).sub(a); facing += b.cross(c).dot(a.fromBufferAttribute(n as never, ix.getX(i))); }
  if (facing < 0) for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
}
const named = (o: Object3D | null): string => (!o ? '' : o.name || named(o.parent));
interface Tile { w: number; h: number; draw: (g: CanvasRenderingContext2D) => void; x: number; y: number }

export function lighten(what: 'trinkets' | 'loads' | 'produce' = 'trinkets') {
  const load = what !== 'trinkets', crops = what === 'produce', items: [string, Item][] = crops ? [...Object.keys(ONE).map((k): [string, Item] => [k, { make: () => one(k), tall: 1, hangs: true }]), ...Object.entries(PACKED).map(([k, make]): [string, Item] => [k, { make, tall: 1, hangs: true }])] : load ? (Object.keys(LOADS) as CargoKind[]).map((k) => [k, { make: () => loaded(k), tall: CARGO[k].size[1], hangs: true }]) : Object.entries(LIGHT), same = new Map<unknown, Tile>(); lite.load = load; eased.length = 0;
  const tiles: Tile[] = [], swatches = new Map<string, Tile>();
  const tile = (w: number, h: number, draw: Tile['draw']) => { const q = { w, h, draw, x: 0, y: 0 }; tiles.push(q); return q; };
  const swatch = (c: string) => { let q = swatches.get(c); if (!q) swatches.set(c, (q = tile(4, 4, (g) => { g.fillStyle = c; g.fillRect(0, 0, 4, 4); }))); return q; };
  const pos: number[] = [], nor: number[] = [], shade: number[] = [], index: number[] = [], spots: { q: Tile; u: number; v: number }[] = [], parts: Record<string, { at: [number, number, number]; of: Record<string, [number, number]> }> = {}, S = load ? 1.4 : 0.14;
  const t0: string[] = [];
  for (const [id, { make, tall, loose, hangs }] of items) {
    const began = performance.now(), had = tiles.length;
    lite.on = true; const thing = make(); lite.on = false;
    if (!load) thing.rotation.y = 0; thing.updateMatrixWorld(true);
    let low = Infinity, high = -Infinity, mx = 0, mz = 0, n = 0; const v = new Vector3(), found: { mesh: Mesh; geo: BufferGeometry; kind: (typeof KINDS)[number]; q: Tile; fits: boolean; name: string }[] = [];
    thing.traverse((o) => {
      const mesh = o as Mesh; if (!mesh.isMesh) return; const m = mesh.material as MeshPhysicalMaterial, { full } = mesh.userData;
      const glows = !load && m.emissive && m.emissive.getHex() && m.emissiveIntensity > 0.25, kind = glows ? 'lit' : m.metalness > 0.5 && (!load || id === 'diesel') ? 'metal' : 'plain'; let q: Tile, fits = false, geo = mesh.geometry.clone();
      if (full && m.vertexColors) { // painted by hand, a dot at a time
        const fine = id === 'net' || crops ? 0.5 : 0.75, w = Math.round(Math.min(330, Math.max(20, full.nu * fine))), h = Math.round(Math.min(240, Math.max(14, full.nv * fine))), uv = new Float32Array(geo.attributes.position.count * 2), nu = mesh.geometry.userData.nu as number; fits = true;
        q = tile(w, h, (g) => { const im = g.createImageData(w, h), at = new Vector3(); for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k += 4) { const a = i / (w - 1), b = 1 - j / (h - 1); full.at(a, b, at); const c = (full.paint(a, b, at) as Color).clone().convertLinearToSRGB(); im.data[k] = c.r * 255; im.data[k + 1] = c.g * 255; im.data[k + 2] = c.b * 255; im.data[k + 3] = 255; } const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d')!.putImageData(im, 0, 0); g.drawImage(c, 0, 0); });
        const nv = uv.length / 2 / (nu + 1) - 1; for (let j = 0, k = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { uv[k++] = i / nu; uv[k++] = j / nv; } geo.setAttribute('uv', new BufferAttribute(uv, 2));
      } else if (m.map && (!m.map.userData.grain || (load && mesh.userData.grained))) { const from = m.map.image as HTMLCanvasElement, old = load && same.get(m.map), z = Math.min(1, (load && m.map.userData.grain && from.width === from.height ? 72 : from.width > from.height ? (crops && !m.map.userData.grain ? 176 : 320) : load ? 230 : 150) / from.width), w = Math.round(from.width * z), h = Math.round(from.height * z); fits = true; q = old || tile(w, h, (g) => { g.imageSmoothingQuality = 'high'; g.drawImage(from, 0, 0, w, h); }); if (load) same.set(m.map, q); }
      else { // one colour will do
        const c = (glows ? m.emissive : m.color).clone(); if (m.map) { const one = document.createElement('canvas'); one.width = one.height = 1; const g = one.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(m.map.image as HTMLCanvasElement, 0, 0, 1, 1); const d = g.getImageData(0, 0, 1, 1).data; c.multiply(new Color().setRGB(d[0] / 255, d[1] / 255, d[2] / 255, 'srgb')); } q = swatch(`#${c.getHexString()}`);
      }
      geo.deleteAttribute('color'); if (!fits) geo.deleteAttribute('uv'); geo.applyMatrix4(mesh.matrixWorld); geo = mergeVertices(geo, 1e-5);
      const p = geo.attributes.position; outward(geo); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p as never, i); low = Math.min(low, v.y); high = Math.max(high, v.y); mx += v.x; mz += v.z; n++; } found.push({ mesh, geo, kind, q, fits, name: loose && named(mesh) === loose.name ? `${id}/${loose.name}` : id });
    });
    mx = load ? 0 : id === 'toy-truck' ? 0 : id === 'lucky-cat' || hangs ? 0 : mx / n; mz = hangs || id === 'lucky-cat' ? 0 : mz / n; const k = load ? 1 / BIG : tall / (high - low); if (load) low = 0;
    // How much of the sky each point can see, which is what settles them on the dashboard
    const solid = new MeshBasicMaterial({ side: DoubleSide }), all = found.map((f) => { const m = new Mesh(f.geo, solid); f.geo.computeBoundingSphere(); return m; }), ground = new Mesh(new PlaneGeometry(40, 40).rotateX(-Math.PI / 2).translate(0, low - 0.01, 0), solid), ray = new Raycaster(), d = new Vector3(), nn = new Vector3(); if (!hangs) all.push(ground); ray.far = (high - low) * 0.55;
    for (const f of [...found].sort((a, b) => (a.name === b.name ? KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind) : a.name < b.name ? -1 : 1))) {
      const pin = f.name.includes('/') ? loose!.pin : ([mx, low, mz] as [number, number, number]), part = (parts[f.name] ??= { at: f.name.includes('/') ? [(pin[0] - mx) * k, (pin[1] - low) * k, (pin[2] - mz) * k] : [0, 0, 0], of: {} }), run = (part.of[f.kind] ??= [index.length, 0]), base = pos.length / 3, p = f.geo.attributes.position, q = f.geo.attributes.normal, uv = f.geo.attributes.uv, lit = f.kind === 'lit';
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p as never, i); nn.fromBufferAttribute(q as never, i).normalize(); pos.push((v.x - pin[0]) * k, (v.y - pin[1]) * k, (v.z - pin[2]) * k); nor.push(nn.x, nn.y, nn.z); spots.push({ q: f.q, u: f.fits ? uv.getX(i) : 0.5, v: f.fits ? uv.getY(i) : 0.5 });
        let open = 0; const N = lit ? 0 : load ? 14 : 26; for (let s = 0; s < N; s++) { const y = 1 - (2 * (s + 0.5)) / N, r = Math.sqrt(1 - y * y), a = s * 2.39996 + i; d.set(Math.cos(a) * r, y, Math.sin(a) * r).add(nn).normalize(); ray.ray.origin.copy(v).addScaledVector(nn, 0.02).addScaledVector(d, 0.01); ray.ray.direction.copy(d); if (!ray.intersectObjects(all, false).length) open++; } shade.push(lit ? 1 : 0.35 + 0.65 * (open / N));
      }
      const ix = f.geo.index!; for (let i = 0; i < ix.count; i++) index.push(base + ix.getX(i)); run[1] += ix.count;
    }
    t0.push(`${id} ${Math.round(performance.now() - began)}ms ${tiles.slice(had).reduce((a, q) => a + (q.w + 6) * (q.h + 6), 0) / 10485.76 | 0}% ${found.reduce((a, f) => a + f.geo.index!.count / 3, 0)} faces ${found.length} parts ${Object.entries(tiles.slice(had).reduce((a, q) => { const k = `${q.w}x${q.h}`; a[k] = (a[k] ?? 0) + 1; return a; }, {} as Record<string, number>)).map((q) => q.join(' x')).join(', ')}`);
  }
  console.warn(t0.join('\n'));
  // Everything's paint, packed on to one sheet
  const sheet = document.createElement('canvas'); sheet.width = sheet.height = SIZE; const g = sheet.getContext('2d')!; let x = 0, y = 0, row = 0;
  // Writing keeps its see-through edges, so nothing between the tiles can be see-through as well, or it'd creep in from far off
  if (load) { g.fillStyle = '#8a7350'; g.fillRect(0, 0, SIZE, SIZE); }
  for (const q of [...tiles].sort((a, b) => b.h - a.h)) { const w = q.w + PAD * 2, h = q.h + PAD * 2; if (x + w > SIZE) { x = 0; y += row; row = 0; } if (y + h > SIZE) throw new Error('The sheet is full'); q.x = x + PAD; q.y = y + PAD; x += w; row = Math.max(row, h); const c = document.createElement('canvas'); c.width = q.w; c.height = q.h; q.draw(c.getContext('2d')!); for (let r = PAD; r >= 0; r--) for (const [dx, dy] of [[-r, 0], [r, 0], [0, -r], [0, r], [-r, -r], [r, r], [-r, r], [r, -r]]) g.drawImage(c, q.x + dx, q.y + dy); g.clearRect(q.x, q.y, q.w, q.h); g.drawImage(c, q.x, q.y); }
  const tallest = y + row, N = pos.length / 3, head = new TextEncoder().encode(JSON.stringify({ n: N, i: index.length, s: S, parts }).padEnd(4096 * 2)), I16 = new Int16Array(pos.map((q) => Math.round((q / S) * 32767))), I8 = new Int8Array(nor.map((q) => Math.round(q * 127))), A8 = new Uint8Array(shade.map((q) => Math.round(q * 255))), U = new Uint16Array(spots.flatMap(({ q, u, v: b }) => [((q.x + 0.5 + Math.min(1, Math.max(0, u)) * (q.w - 1)) / SIZE) * 65535, (1 - (q.y + 0.5 + (1 - Math.min(1, Math.max(0, b))) * (q.h - 1)) / SIZE) * 65535])), IX = new Uint16Array(index);
  if (N > 65535) throw new Error('Too many points'); const out = new Uint8Array(head.length + I16.byteLength + U.byteLength + IX.byteLength + I8.byteLength + A8.byteLength); let o = 0; for (const a of [head, I16, U, IX, I8, A8]) { out.set(new Uint8Array(a.buffer, a.byteOffset, a.byteLength), o); o += a.byteLength; }
  let s = ''; for (let i = 0; i < out.length; i += 8192) s += String.fromCharCode(...out.subarray(i, i + 8192)); return { bin: btoa(s), sheet: sheet.toDataURL('image/webp', 0.9), says: `${eased.join(', ')}\n${N} points, ${index.length / 3} faces, sheet ${tallest} of ${SIZE}\n${Object.entries(parts).map(([k, v]) => `${k} ${Object.values(v.of).reduce((a, b) => a + b[1] / 3, 0)}`).join(', ')}` };
}
