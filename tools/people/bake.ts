/**
 * Works out everyone's body ahead of time, so the game only has to download it.
 *   npm run people            everyone
 *   npm run people -- mika    just some of them
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { fork } from 'node:child_process';
import { gzipSync } from 'node:zlib';
import { Vector3 } from 'three';
import { BATHER, CAST, GRANDPA, YOU } from '../../src/people/cast';
import { CROWD } from '../../src/people/crowd';
import { KEEPERS } from '../../src/people/keepers';
import { BONES, hem, only, PRINT, rest as joints, STUFF, trunk, type Look, type Weights } from '../../src/player/rig';
import { sculpt } from '../../src/player/sculpt';
import { clothes } from './clothes';
import { head } from './head';
import { bodyFor, WEARS } from '../../src/people/wardrobe';
import type { Part } from './kinds';
import { hue, type V3 } from './shapes';

/** Shapes are written with the cells they'd like; cloth can do with rather bigger ones, since the finest detail is drawn per pixel. */
const OUT = 'src/people/bodies', LEVELS = [1, 2.1], /** For people nobody stops to talk to: across the street, and far down it. */ PASSING = [2.3, 4.4], CLOTH = 1.36;
interface Raw { pos: number[]; nor: number[]; col: number[]; stuff: number[]; uv: number[]; bone: number[]; weight: number[]; idx: number[] }

function build(look: Look, coarse: number): Raw {
  const a = head(look), b = clothes(look), parts = [...a.parts, ...b.parts], strokes = [...a.strokes, ...b.strokes], out: Raw = { pos: [], nor: [], col: [], stuff: [], uv: [], bone: [], weight: [], idx: [] };
  const solid = parts.filter((p) => !p.ghost);
  const field = (x: number, y: number, z: number) => { let d = 0.2; for (const q of solid) { if (x < q.min[0] - 0.08 || x > q.max[0] + 0.08 || y < q.min[1] - 0.08 || y > q.max[1] + 0.08 || z < q.min[2] - 0.08 || z > q.max[2] + 0.08) continue; d = Math.min(d, q.form(x, y, z)); } return d; };
  /** How much sky a point sees past everything near it. */
  const open = (x: number, y: number, z: number, nx: number, ny: number, nz: number) => { let o = 0, w = 0.5; for (const d of [0.006, 0.014, 0.03, 0.06]) { o += (Math.max(0, d - field(x + nx * d, y + ny * d, z + nz * d)) / d) * w; w *= 0.8; } return Math.min(1, Math.max(0, 1 - o * 0.66)); };
  /** Young eyes haven't any shadows under them. */
  const eye = joints(look).eyeL, fresh = (x: number, y: number, z: number, o: number) => (look.young ? o + (1 - o) * 0.75 * Math.max(0, 1 - (Math.hypot(Math.abs(x) - eye[0], (y - eye[1] + 0.006) * 1.1, z - eye[2] - 0.015) / 0.042) ** 2) : o);
  const push = (p: V3, n: V3, c: { r: number; g: number; b: number }, ao: number, stuff: number, uv: readonly [number, number], w: Weights) => {
    out.pos.push(...p); out.nor.push(...n); out.col.push(c.r, c.g, c.b, ao); out.stuff.push(stuff); out.uv.push(...uv);
    const sums = new Map<string, number>(); for (const [k, v] of w) sums.set(k, (sums.get(k) ?? 0) + v);
    const top = ([...sums] as Weights).filter((q) => q[1] > 0.004).sort((q, r) => r[1] - q[1]).slice(0, 4), sum = top.reduce((s, q) => s + q[1], 0);
    let left = 255; for (let i = 0; i < 4; i++) { const v = top[i] ? (i === top.length - 1 ? left : Math.round((top[i][1] / sum) * 255)) : 0; left -= v; out.bone.push(top[i] ? BONES.indexOf(top[i][0]) : 0); out.weight.push(v); }
  };
  for (const q of parts) {
    const small = Math.min(...[0, 1, 2].map((i) => q.max[i] - q.min[i])) < 0.045; // buttons keep their shape from afar
    const m = sculpt(q.form, q.min, q.max, q.cell * (q.cell > 0.0056 ? CLOTH : 1) * (small ? Math.min(coarse, 1.5) : q.bind === hem || q.bind === trunk ? Math.min(coarse, coarse > 3 ? 2 : 1.3) : coarse)), start = out.pos.length / 3;
    for (let i = 0; i < m.pos.length; i += 3) {
      const x = m.pos[i], y = m.pos[i + 1], z = m.pos[i + 2], n: V3 = [m.nor[i], m.nor[i + 1], m.nor[i + 2]], k = typeof q.paint === 'string' ? hue(q.paint) : q.paint(x, y, z);
      push([x, y, z], n, k.clone().convertLinearToSRGB(), q.ghost ? 1 : fresh(x, y, z, open(x, y, z, ...n)), STUFF[q.stuff] + 16 * PRINT[q.print ?? 'none'], q.uv?.(x, y, z) ?? [0, 0], q.bind(x, y, z));
    }
    // Whatever is buried inside something else is never seen, so long as the two move together: the underarm of a sleeve
    // sits inside the jacket until the arm goes up
    const along = (o: Part, x: number, y: number, z: number) => { const mine = new Map<string, number>(); let same = 0; for (const [b, w] of q.bind(x, y, z)) mine.set(b, (mine.get(b) ?? 0) + w); for (const [b, w] of o.bind(x, y, z)) { const m = Math.min(w, mine.get(b) ?? 0); same += m; mine.set(b, (mine.get(b) ?? 0) - m); } return same > 0.88; };
    const deep = new Uint8Array(m.pos.length / 3), others = solid.filter((o) => o !== q && [0, 1, 2].every((i) => o.min[i] < q.max[i] && o.max[i] > q.min[i]));
    for (let i = 0; i < deep.length; i++) { const x = m.pos[i * 3], y = m.pos[i * 3 + 1], z = m.pos[i * 3 + 2]; deep[i] = +(!q.ghost && others.some((o) => x > o.min[0] && x < o.max[0] && y > o.min[1] && y < o.max[1] && z > o.min[2] && z < o.max[2] && o.form(x, y, z) < -0.0065 * Math.min(coarse, 1.3) && along(o, x, y, z))); }
    for (let i = 0; i < m.idx.length; i += 3) if (!(deep[m.idx[i]] && deep[m.idx[i + 1]] && deep[m.idx[i + 2]])) out.idx.push(m.idx[i] + start, m.idx[i + 1] + start, m.idx[i + 2] + start);
  }
  const mid = new Vector3(0, 1.5, 0), t = new Vector3(), up = new Vector3(), side = new Vector3(), at = new Vector3();
  for (const s of strokes) {
    const n = s.pts.length, sides = coarse > 1 ? 4 : 7, start = out.pos.length / 3, c = hue(s.paint).clone().convertLinearToSRGB();
    s.pts.forEach((p, i) => {
      const a0 = s.pts[Math.max(0, i - 1)], b0 = s.pts[Math.min(n - 1, i + 1)], r = s.r[Math.min(i, s.r.length - 1)] * (coarse > 1 ? 1.15 : 1);
      t.set(b0[0] - a0[0], b0[1] - a0[1], b0[2] - a0[2]).normalize(); at.set(...p); up.copy(at).sub(mid); up.addScaledVector(t, -up.dot(t)).normalize(); side.crossVectors(t, up);
      for (let k = 0; k < sides; k++) { const q = (k / sides) * Math.PI * 2, cs = Math.cos(q), sn = Math.sin(q), f = s.flat ?? 1, v = at.clone().addScaledVector(side, cs * r).addScaledVector(up, sn * r * f), nn = side.clone().multiplyScalar(cs * f).addScaledVector(up, sn).normalize(); push([v.x, v.y, v.z], [nn.x, nn.y, nn.z], c, 0.92, STUFF[s.stuff], [0, 0], s.bind(...p)); }
      if (i) for (let k = 0; k < sides; k++) { const o = start + (i - 1) * sides, e = (k + 1) % sides; out.idx.push(o + k, o + sides + k, o + e, o + e, o + sides + k, o + sides + e); }
    });
    for (const [o, flip] of [[start, true], [start + (n - 1) * sides, false]] as const) for (let k = 1; k < sides - 1; k++) out.idx.push(o, ...(flip ? [o + k, o + k + 1] : [o + k + 1, o + k]));
  }
  for (const e of a.orbs) {
    const nu = coarse > 1 ? 12 : 22, nv = coarse > 1 ? 6 : 11, iris = hue(e.iris).clone().convertLinearToSRGB(), lid = hue(e.lid).clone().convertLinearToSRGB();
    // The ball, its pole looking forward; then the lid, a slightly bigger half shell
    for (const shell of [false, true]) {
      const start = out.pos.length / 3, r = shell ? e.r * 1.075 : e.r, end = shell ? 1.72 : 1.9;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const v = (j / nv) * end, u = (i / nu) * Math.PI * 2, n: V3 = [Math.sin(v) * Math.cos(u), Math.sin(v) * Math.sin(u), Math.cos(v)]; push([e.at[0] + n[0] * r, e.at[1] + n[1] * r, e.at[2] + n[2] * r], n, shell ? lid : iris, 1, shell ? STUFF.skin : STUFF.eye, shell ? [0, 0] : [n[0] / e.wide, n[1] / e.wide], only(shell ? 'lids' : e.side < 0 ? 'eyeR' : 'eyeL')(0, 0, 0)); }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const o = start + j * (nu + 1) + i; out.idx.push(o, o + nu + 1, o + 1, o + 1, o + nu + 1, o + nu + 2); }
    }
  }
  return tidy(out);
}

/** Drop points no triangle uses. */
function tidy(m: Raw): Raw {
  const to = new Int32Array(m.pos.length / 3).fill(-1), out: Raw = { pos: [], nor: [], col: [], stuff: [], uv: [], bone: [], weight: [], idx: [] };
  let n = 0;
  for (const i of m.idx) to[i] = 0;
  for (let i = 0; i < to.length; i++) if (!to[i]) { to[i] = n++; for (const [k, w] of [['pos', 3], ['nor', 3], ['col', 4], ['stuff', 1], ['uv', 2], ['bone', 4], ['weight', 4]] as const) for (let j = 0; j < w; j++) out[k].push(m[k][i * w + j]); }
  out.idx = m.idx.map((i) => to[i]);
  return out;
}

/** Numbers become small steps from one point to the next, which squeeze down well. */
function pack(m: Raw): Buffer {
  const n = m.pos.length / 3, lo = [9, 9, 9], hi = [-9, -9, -9], out: Buffer[] = [];
  m.pos.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v); });
  const words = (a: number[], w: number, q: (v: number, k: number) => number) => { for (let k = 0; k < w; k++) { const s = Buffer.alloc(n * 2); let last = 0; for (let i = 0; i < n; i++) { const v = q(a[i * w + k], k) & 65535, d = (v - last) & 65535; last = v; s[i] = d & 255; s[n + i] = d >> 8; } out.push(s); } };
  const bytes = (a: number[], w: number, q: (v: number) => number) => { for (let k = 0; k < w; k++) { const s = Buffer.alloc(n); let last = 0; for (let i = 0; i < n; i++) { const v = q(a[i * w + k]) & 255; s[i] = v - last; last = v; } out.push(s); } };
  const headr = Buffer.alloc(32); headr.writeUInt32LE(n, 0); headr.writeUInt32LE(m.idx.length, 4); lo.forEach((v, i) => headr.writeFloatLE(v, 8 + i * 4)); hi.forEach((v, i) => headr.writeFloatLE(v, 20 + i * 4)); out.push(headr);
  words(m.pos, 3, (v, k) => Math.round(((v - lo[k]) / (hi[k] - lo[k])) * 65535)); words(m.uv, 2, (v) => Math.round(v * 16000));
  bytes(m.nor, 3, (v) => Math.round(v * 127)); bytes(m.col, 4, (v) => Math.round(Math.min(1, Math.max(0, v)) * 85) * 3); bytes(m.stuff, 1, (v) => v); bytes(m.bone, 4, (v) => v); bytes(m.weight, 4, (v) => v);
  const va: number[] = []; let last = 0;
  for (const i of m.idx) { let d = i - last; last = i; d = d < 0 ? -d * 2 - 1 : d * 2; while (d > 127) { va.push((d & 127) | 128); d >>>= 7; } va.push(d); }
  out.push(Buffer.from(va));
  return gzipSync(Buffer.concat(out), { level: 9 });
}

const looks: Record<string, Look> = { ...Object.fromEntries(WEARS.map((w) => [bodyFor(w.id), w.look])), bather: BATHER, grandpa: GRANDPA, ...Object.fromEntries(CAST.map((c) => [c.id, c.look])), ...Object.fromEntries(Object.entries({ ...CROWD, ...KEEPERS }).map(([id, c]) => [id, c.look])) };
const [flag, ...rest] = process.argv.slice(2);
if (flag === '--one') {
  const t0 = Date.now(), id = rest[0], said: string[] = [];
  mkdirSync(OUT, { recursive: true });
  LEVELS.forEach((c, i) => { const m = build(looks[id], id in CROWD ? PASSING[i] : c), z = pack(m); writeFileSync(`${OUT}/${id}-${i}.bin`, z); said.push(`${m.pos.length / 3} points ${(z.length / 1024).toFixed(0)} KB`); });
  console.log(id.padEnd(9), said.join(', '), `${((Date.now() - t0) / 1000).toFixed(0)} s`);
} else {
  const ids = [flag, ...rest].filter(Boolean), todo = ids.length ? ids : Object.keys(looks);
  for (const i of todo) if (!looks[i]) throw new Error(`Nobody called ${i}`);
  const next = () => { const id = todo.shift(); if (id) fork(process.argv[1], ['--one', id]).on('exit', (code) => { if (code) process.exitCode = 1; next(); }); };
  for (let i = 0; i < Math.max(1, cpus().length - 1); i++) next();
}
