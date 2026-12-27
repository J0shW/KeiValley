import type { XZ } from '../world/layout';
import { PIER, QUAY } from '../world/layout';
import type { Terrain } from '../world/Terrain';

interface Node { x: number; y: number; z: number; aloft: boolean; to: { n: number; d: number }[] }

/** Where people walk: along the verges of the roads, over the quay, and out to the pier. */
export class Paths {
  private nodes: Node[] = [];

  constructor(terrain: Terrain) {
    const STEP = 7;
    for (const road of terrain.roads) {
      const first = this.nodes.length;
      let last = -1;
      for (let i = 0; i < road.count; i += STEP) {
        // Keep to one side, a little on to the verge. Steps are walked down the middle.
        const p = road.side(i, road.def.kind === 'steps' ? 0 : road.half - 0.35), n = this.add(p.x, p.z, p.y, terrain.land.spans.some((s) => s.road === road && i >= s.from && i <= s.to));
        if (last >= 0) this.join(last, n);
        last = n;
      }
      const end = road.at(road.count - 1), n = this.add(end.x, end.z, end.y);
      this.join(last, n);
      if (road.def.closed) this.join(n, first);
    }
    // Junctions: wherever two roads come close, you can cross
    const count = this.nodes.length;
    for (let a = 0; a < count; a++) for (let b = a + 1; b < count; b++) {
      const d = Math.hypot(this.nodes[a].x - this.nodes[b].x, this.nodes[a].z - this.nodes[b].z);
      if (d < 7.5 && Math.abs(this.nodes[a].y - this.nodes[b].y) < 2.6) this.join(a, b);
    }
    // The quay is one open floor
    const quay: number[] = [];
    for (const z of [QUAY.z0 + 3.4, QUAY.z0 + 10]) for (let x = 40; x < QUAY.x1 - 4; x += 11) if (!(x > 88 && x < 103 && z < 140)) quay.push(this.add(x, z));
    for (const a of quay) {
      for (const b of quay) if (a < b && Math.hypot(this.nodes[a].x - this.nodes[b].x, this.nodes[a].z - this.nodes[b].z) < 14) this.join(a, b);
      if (this.nodes[a].z < QUAY.z0 + 5) for (let n = 0; n < count; n++) if (Math.hypot(this.nodes[a].x - this.nodes[n].x, this.nodes[a].z - this.nodes[n].z) < 14) this.join(a, n);
    }
    const foot = this.add(PIER.x, PIER.z0 - 4), tip = this.add(PIER.x, PIER.z1 - 3);
    this.join(foot, tip);
    for (const a of quay) if (Math.hypot(this.nodes[a].x - PIER.x, this.nodes[a].z - PIER.z0) < 14) this.join(foot, a);
  }

  private add(x: number, z: number, y: number = QUAY.y, aloft = false) { this.nodes.push({ x, y, z, aloft, to: [] }); return this.nodes.length - 1; }
  private join(a: number, b: number) {
    if (a === b || this.nodes[a].to.some((t) => t.n === b)) return;
    const d = Math.hypot(this.nodes[a].x - this.nodes[b].x, this.nodes[a].z - this.nodes[b].z);
    this.nodes[a].to.push({ n: b, d }); this.nodes[b].to.push({ n: a, d });
  }
  private nearest(x: number, z: number) {
    let best = 0, bd = Infinity;
    this.nodes.forEach((n, i) => { if (n.aloft) return; const d = (n.x - x) ** 2 + (n.z - z) ** 2; if (d < bd) { bd = d; best = i; } });
    return best;
  }

  /** The shortest way through the network: how far, and which node each was reached from. */
  private search(from: XZ, to: XZ) {
    const a = this.nearest(...from), b = this.nearest(...to), N = this.nodes, cost = new Float64Array(N.length).fill(Infinity), via = new Int32Array(N.length).fill(-1), open = new Set([a]), goal = N[b];
    cost[a] = 0;
    while (open.size) {
      let cur = -1, least = Infinity;
      for (const n of open) { const f = cost[n] + Math.hypot(N[n].x - goal.x, N[n].z - goal.z); if (f < least) { least = f; cur = n; } }
      if (cur === b) break;
      open.delete(cur);
      for (const { n, d } of N[cur].to) if (cost[cur] + d < cost[n]) { cost[n] = cost[cur] + d; via[n] = cur; open.add(n); }
    }
    return { a, b, via, far: cost[b] };
  }

  /** Metres by road. */
  distance(from: XZ, to: XZ) {
    const straight = Math.hypot(from[0] - to[0], from[1] - to[1]), { far } = this.search(from, to);
    return Math.max(straight, Number.isFinite(far) ? far : 0);
  }

  /** Points to walk through to get from one place to another, ending exactly there. */
  between(from: XZ, to: XZ): XZ[] {
    if (Math.hypot(from[0] - to[0], from[1] - to[1]) < 9) return [to];
    const N = this.nodes, { a, b, via } = this.search(from, to);
    if (via[b] < 0 && a !== b) return [to];
    const way: XZ[] = [];
    for (let n = b; n >= 0; n = via[n]) way.unshift([N[n].x, N[n].z]);
    // Cutting across is quicker than walking back to the start of the road
    while (way.length > 1 && Math.hypot(way[1][0] - from[0], way[1][1] - from[1]) < Math.hypot(way[0][0] - way[1][0], way[0][1] - way[1][1])) way.shift();
    while (way.length > 1) { const [p, q] = way.slice(-2); if (Math.hypot(p[0] - to[0], p[1] - to[1]) < Math.hypot(q[0] - p[0], q[1] - p[1])) way.pop(); else break; }
    return [...way, to];
  }
}
