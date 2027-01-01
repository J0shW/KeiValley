import { BufferAttribute, BufferGeometry, Vector3 } from 'three';
import type { Rng } from '../core/math';

/** Builds crossed leaf cards around blobs, lit as if each blob were a soft sphere. */
export class CardBuilder {
  private pos: number[] = []; private nor: number[] = []; private uv: number[] = []; private col: number[] = []; private idx: number[] = [];
  constructor(private r: Rng) {}
  card(at: Vector3, size: number, facing: Vector3, normal: Vector3, shade: number) {
    const z = facing.clone().normalize(), up = Math.abs(z.y) > 0.95 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0);
    const x = new Vector3().crossVectors(up, z).normalize(), y = new Vector3().crossVectors(z, x);
    const spin = this.r() * Math.PI * 2, c = Math.cos(spin) * size * 0.5, s = Math.sin(spin) * size * 0.5;
    const n = this.pos.length / 3;
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const a = u * c - v * s, b = u * s + v * c;
      this.pos.push(at.x + x.x * a + y.x * b, at.y + x.y * a + y.y * b, at.z + x.z * a + y.z * b);
      this.nor.push(normal.x, normal.y, normal.z);
      this.uv.push(u * 0.5 + 0.5, v * 0.5 + 0.5);
      this.col.push(shade, shade, shade);
    }
    this.idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  blob(c: Vector3, rx: number, ry: number, count: number, size: number, crown?: { y: number; h: number }) {
    for (let i = 0; i < count; i++) {
      // Fibonacci sphere keeps coverage even; jitter keeps it organic.
      const t = (i + 0.5) / count, y = 1 - 2 * t, a = i * 2.39996 + this.r() * 0.5, q = Math.sqrt(1 - y * y);
      const d = new Vector3(Math.cos(a) * q, y, Math.sin(a) * q), k = 0.72 + this.r() * 0.3;
      const p = new Vector3(c.x + d.x * rx * k, c.y + d.y * ry * k, c.z + d.z * rx * k);
      const n = new Vector3(d.x, d.y * 0.8 + 0.45, d.z).normalize();
      const face = d.clone().add(new Vector3(this.r() - 0.5, this.r() - 0.5, this.r() - 0.5).multiplyScalar(1.1));
      const hy = crown ? (p.y - crown.y) / crown.h : (y + 1) / 2;
      this.card(p, size * (0.8 + this.r() * 0.45), face, n, 0.38 + 0.62 * Math.min(1, Math.max(0, hy)));
    }
  }
  /** With `every` above one, only every nth card, each grown to cover for the others. */
  build(every = 1) {
    const g = new BufferGeometry(), keep = (from: number[], size: number) => from.filter((_, i) => Math.floor(i / (size * 4)) % every === 0);
    const pos = keep(this.pos, 3), grow = Math.sqrt(every) * 0.96;
    if (every > 1) for (let i = 0; i < pos.length; i += 12) for (let a = 0; a < 3; a++) {
      const mid = (pos[i + a] + pos[i + a + 3] + pos[i + a + 6] + pos[i + a + 9]) / 4;
      for (let k = 0; k < 4; k++) pos[i + a + k * 3] = mid + (pos[i + a + k * 3] - mid) * grow;
    }
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(keep(this.nor, 3)), 3));
    g.setAttribute('uv', new BufferAttribute(new Float32Array(keep(this.uv, 2)), 2));
    g.setAttribute('color', new BufferAttribute(new Float32Array(keep(this.col, 3)), 3));
    g.setIndex(this.idx.slice(0, (pos.length / 12) * 6));
    return g;
  }
}
