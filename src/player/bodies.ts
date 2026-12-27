import { BufferAttribute, BufferGeometry, Color, Uint16BufferAttribute } from 'three';
import { STUFF } from './rig';

/** Sculpted ahead of time by `npm run people`, in two finenesses each: up close, and from afar. */
const files = import.meta.glob<string>('../people/bodies/*.bin', { eager: true, query: '?url', import: 'default' });
const held = new Map<string, Promise<BufferGeometry>>();

async function unzip(data: ArrayBuffer): Promise<Uint8Array> {
  if (typeof DecompressionStream !== 'undefined') return new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  return (await import('three/examples/jsm/libs/fflate.module.js')).gunzipSync(new Uint8Array(data));
}

/** Someone's body, fetched the first time it's wanted. */
export function bodyOf(id: string, level: 0 | 1): Promise<BufferGeometry> {
  const [who, change] = id.split('~');
  if (change) { const key = `${id}-${level}`; let p = held.get(key); if (!p) { held.set(key, (p = bodyOf(who, level).then((g) => redress(g, +change)))); p.catch(() => held.delete(key)); } return p; }
  const key = `${id}-${level}`;
  let p = held.get(key);
  if (!p) {
    held.set(key, (p = (async () => {
      const r = await fetch(files[`../people/bodies/${key}.bin`]);
      if (!r.ok) throw new Error(`No body for ${key}: ${r.status}`);
      return unpack(await unzip(await r.arrayBuffer()));
    })()));
    p.catch(() => held.delete(key)); // worth another try later
  }
  return p;
}

/** The same person's cut of clothes in another cloth: everything but the colours is shared. */
function redress(from: BufferGeometry, n: number) {
  const g = new BufferGeometry(), src = from.attributes.color.array as Uint8Array, out = src.slice(), stuff = from.attributes.aStuff, c = new Color(), hsl = { h: 0, s: 0, l: 0 };
  for (const k in from.attributes) if (k !== 'color') g.setAttribute(k, from.attributes[k]);
  for (let i = 0; i < stuff.count; i++) {
    const what = stuff.getX(i) % 16; if (what !== STUFF.cloth && what !== STUFF.knit && what !== STUFF.hair) continue;
    c.setRGB(src[i * 4] / 255, src[i * 4 + 1] / 255, src[i * 4 + 2] / 255).getHSL(hsl);
    if (what === STUFF.hair) c.setHSL(hsl.h, hsl.s * 0.8, Math.min(0.8, hsl.l * (n % 2 ? 1.9 : 0.6)));
    else c.setHSL((hsl.h + 0.31 + n * 0.23) % 1, Math.min(0.42, hsl.s * 0.9), Math.max(0.12, Math.min(0.86, hsl.l > 0.7 ? hsl.l - 0.16 : hsl.l < 0.35 ? hsl.l + 0.13 : hsl.l)));
    out[i * 4] = c.r * 255; out[i * 4 + 1] = c.g * 255; out[i * 4 + 2] = c.b * 255;
  }
  g.setAttribute('color', new BufferAttribute(out, 4, true)); g.setIndex(from.index); g.boundingSphere = from.boundingSphere;
  return g;
}

/** The other half of `pack` in tools/people/bake.ts. */
function unpack(b: Uint8Array) {
  const v = new DataView(b.buffer, b.byteOffset), n = v.getUint32(0, true), m = v.getUint32(4, true), lo = [0, 1, 2].map((i) => v.getFloat32(8 + i * 4, true)), hi = [0, 1, 2].map((i) => v.getFloat32(20 + i * 4, true));
  let at = 32;
  const words = (w: number, put: (k: number, i: number, q: number) => void) => { for (let k = 0; k < w; k++, at += n * 2) { let q = 0; for (let i = 0; i < n; i++) { q = (q + b[at + i] + (b[at + n + i] << 8)) & 65535; put(k, i, q); } } };
  const bytes = (w: number, out: Uint8Array | Int8Array, stride: number) => { for (let k = 0; k < w; k++, at += n) { let q = 0; for (let i = 0; i < n; i++) { q = (q + b[at + i]) & 255; out[i * stride + k] = q; } } return out; };
  const pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), size = hi.map((h, k) => (h - lo[k]) / 65535);
  words(3, (k, i, q) => { pos[i * 3 + k] = lo[k] + q * size[k]; });
  words(2, (k, i, q) => { uv[i * 2 + k] = ((q << 16) >> 16) / 16000; });
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('uv', new BufferAttribute(uv, 2));
  // Padded to four bytes a point, which graphics chips prefer
  g.setAttribute('normal', new BufferAttribute(bytes(3, new Int8Array(n * 4), 4), 4, true));
  g.setAttribute('color', new BufferAttribute(bytes(4, new Uint8Array(n * 4), 4), 4, true));
  g.setAttribute('aStuff', new BufferAttribute(Float32Array.from(bytes(1, new Uint8Array(n), 1)), 1));
  const bone = bytes(4, new Uint8Array(n * 4), 4);
  g.setAttribute('skinIndex', new Uint16BufferAttribute(bone, 4)); g.setAttribute('skinWeight', new BufferAttribute(bytes(4, new Uint8Array(n * 4), 4), 4, true));
  const idx = n > 65535 ? new Uint32Array(m) : new Uint16Array(m);
  for (let i = 0, last = 0; i < m; i++) { let d = 0, s = 0, c: number; do { c = b[at++]; d |= (c & 127) << s; s += 7; } while (c & 128); last += d & 1 ? -((d + 1) >> 1) : d >> 1; idx[i] = last; }
  g.setIndex(new BufferAttribute(idx, 1));
  g.computeBoundingSphere(); g.boundingSphere!.radius *= 1.3;
  return g;
}
