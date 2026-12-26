/** node run.mjs <style>-<who>: works out one person's mesh and writes it as a small module. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { bake } from './kit';
import * as real from './real';
import * as cute from './cute';

const [style, who] = process.argv[2].split('-') as ['real' | 'cute', 'genzo' | 'haru' | 'mika'], t0 = Date.now();
const p = ({ real, cute })[style][who](), b = bake(p), n = b.pos.length / 3;
const lo = [1e3, 1e3, 1e3], hi = [-1e3, -1e3, -1e3];
b.pos.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v); });
// One array per component, stepping from each vertex to the next, packs far smaller
const col: Buffer[] = [];
const words = (a: number[], w: number, q: (v: number, k: number) => number) => { for (let k = 0; k < w; k++) { const o = new Uint16Array(n); let last = 0; for (let i = 0; i < n; i++) { const v = q(a[i * w + k], k) & 65535; o[i] = v - last; last = v; } const B = Buffer.from(o.buffer), s = Buffer.alloc(n * 2); for (let i = 0; i < n; i++) { s[i] = B[i * 2]; s[n + i] = B[i * 2 + 1]; } col.push(s); } };
const bytes = (a: number[], w: number, q: (v: number) => number) => { for (let k = 0; k < w; k++) { const s = Buffer.alloc(n); let last = 0; for (let i = 0; i < n; i++) { const v = q(a[i * w + k]) & 255; s[i] = v - last; last = v; } col.push(s); } };
words(b.pos, 3, (v, k) => Math.round(((v - lo[k]) / (hi[k] - lo[k])) * 65535));
words(b.nor, 3, (v) => Math.round(v * 1023) * 32);
bytes(b.col, 4, (v) => Math.round(v * 255)); bytes(b.info, 4, (v) => v); words(b.uv, 2, (v) => Math.round(v * 8000) );
const va: number[] = []; let last = 0;
for (const i of b.idx) { let d = i - last; last = i; d = d < 0 ? -d * 2 - 1 : d * 2; while (d > 127) { va.push((d & 127) | 128); d >>>= 7; } va.push(d); }
col.push(Buffer.from(va));
const z = gzipSync(Buffer.concat(col), { level: 9 });
mkdirSync('data', { recursive: true });
writeFileSync(`data/${style}-${who}.ts`, `export default ${JSON.stringify({ n, tris: b.idx.length, lo, hi, bones: p.bones, eyes: p.eyes ?? [], glass: p.glass, beads: p.beads, height: p.height, data: z.toString('base64') })};\n`);
console.log(process.argv[2], n, 'verts', (z.length / 1e6).toFixed(2), 'MB', ((Date.now() - t0) / 1000).toFixed(0), 's');
