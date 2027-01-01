import type { XZ } from '../world/layout';
import { PIER, QUAY } from '../world/layout';
import type { Terrain } from '../world/Terrain';

interface Node { shut?: boolean; x: number; y: number; z: number; aloft: boolean; to: { n: number; d: number }[] }

const SQUARE = 16, keyOf = (x: number, z: number) => Math.floor(x / SQUARE) * 65536 + Math.floor(z / SQUARE);

/** Where people walk: along the verges of the roads, over the quay, and out to the pier. With `wheels`, where a truck goes. */
export class Paths {
  private nodes: Node[] = [];
  private squares = new Map<number, number[]>();

  constructor(terrain: Terrain, wheels = false) {
    const STEP = 7;
    for (const road of terrain.roads) {
      if (wheels && road.def.kind === 'steps') continue;
      const first = this.nodes.length;
      let last = -1;
      for (let i = 0; i < road.count; i += STEP) {
        // Keep to one side, a little on to the verge. Steps are walked down the middle.
        const p = road.side(i, wheels || road.def.kind === 'steps' ? 0 : road.half - 0.35), n = this.add(p.x, p.z, p.y, terrain.land.spans.some((s) => s.road === road && i >= s.from && i <= s.to));
        if (last >= 0) this.join(last, n);
        last = n;
      }
      const end = road.at(road.count - 1), n = this.add(end.x, end.z, end.y);
      this.join(last, n);
      if (road.def.closed) this.join(n, first);
    }
    // Junctions: wherever two roads come close, you can cross
    const count = this.nodes.length;
    for (let a = 0; a < count; a++) this.around(this.nodes[a].x, this.nodes[a].z, 1, (b) => {
      if (b <= a) return;
      const d = Math.hypot(this.nodes[a].x - this.nodes[b].x, this.nodes[a].z - this.nodes[b].z);
      if (d < 7.5 && Math.abs(this.nodes[a].y - this.nodes[b].y) < 2.6) this.join(a, b);
    });
    // The quay is one open floor
    const quay: number[] = [];
    for (const z of [QUAY.z0 + 3.4, QUAY.z0 + 10]) for (let x = 40; x < QUAY.x1 - 4; x += 11) if (!(x > 88 && x < 103 && z < 140)) quay.push(this.add(x, z));
    for (const a of quay) {
      for (const b of quay) if (a < b && Math.hypot(this.nodes[a].x - this.nodes[b].x, this.nodes[a].z - this.nodes[b].z) < 14) this.join(a, b);
      if (this.nodes[a].z < QUAY.z0 + 5) for (let n = 0; n < count; n++) if (Math.hypot(this.nodes[a].x - this.nodes[n].x, this.nodes[a].z - this.nodes[n].z) < 14) this.join(a, n);
    }
    if (wheels) return;
    const foot = this.add(PIER.x, PIER.z0 - 4), tip = this.add(PIER.x, PIER.z1 - 3);
    this.join(foot, tip);
    for (const a of quay) if (Math.hypot(this.nodes[a].x - PIER.x, this.nodes[a].z - PIER.z0) < 14) this.join(foot, a);
  }

  private add(x: number, z: number, y: number = QUAY.y, aloft = false) {
    const n = this.nodes.push({ x, y, z, aloft, to: [] }) - 1, key = keyOf(x, z), list = this.squares.get(key);
    if (list) list.push(n); else this.squares.set(key, [n]);
    return n;
  }
  /** Everything in the square a point is in and the `rings` of squares about it. */
  private around(x: number, z: number, rings: number, fn: (n: number) => void) {
    for (let j = -rings; j <= rings; j++) for (let i = -rings; i <= rings; i++) this.squares.get(keyOf(x + i * SQUARE, z + j * SQUARE))?.forEach(fn);
  }
  private join(a: number, b: number) {
    if (a === b || this.nodes[a].to.some((t) => t.n === b)) return;
    const d = Math.hypot(this.nodes[a].x - this.nodes[b].x, this.nodes[a].z - this.nodes[b].z);
    this.nodes[a].to.push({ n: b, d }); this.nodes[b].to.push({ n: a, d });
  }
  private nearest(x: number, z: number) {
    let best = 0, bd = Infinity;
    const look = (i: number) => { const n = this.nodes[i]; if (n.aloft || n.shut) return; const d = (n.x - x) ** 2 + (n.z - z) ** 2; if (d < bd) { bd = d; best = i; } };
    for (const rings of [1, 4]) { this.around(x, z, rings, look); if (bd <= (rings * SQUARE) ** 2) return best; }
    this.nodes.forEach((_, i) => look(i));
    return best;
  }

  /** The shortest way through the network: how far, and which node each was reached from. */
  private search(from: XZ, to: XZ, through = false) {
    const a = this.nearest(...from), b = this.nearest(...to), N = this.nodes, cost = new Float64Array(N.length).fill(Infinity), via = new Int32Array(N.length).fill(-1), goal = N[b], open = new Heap();
    cost[a] = 0; open.push(a, 0);
    while (open.size) {
      const cur = open.pop();
      if (cur === b) break;
      for (const { n, d } of N[cur].to) if ((through || !N[n].shut) && cost[cur] + d < cost[n]) { cost[n] = cost[cur] + d; via[n] = cur; open.push(n, cost[n] + Math.hypot(N[n].x - goal.x, N[n].z - goal.z)); }
    }
    return { a, b, via, far: cost[b] };
  }

  /** Nothing gets through here until it's opened again. */
  shut(x: number, z: number, r: number, shut: boolean) { for (const n of this.nodes) if (Math.hypot(n.x - x, n.z - z) < r) n.shut = shut; }

  /** Metres by road. */
  distance(from: XZ, to: XZ) {
    const straight = Math.hypot(from[0] - to[0], from[1] - to[1]), { far } = this.search(from, to);
    return Math.max(straight, Number.isFinite(far) ? far : 0);
  }

  /** Points to walk through to get from one place to another, ending exactly there. */
  between(from: XZ, to: XZ, through = false): XZ[] {
    if (Math.hypot(from[0] - to[0], from[1] - to[1]) < 9) return [to];
    const N = this.nodes;
    let { a, b, via } = this.search(from, to, through);
    // If the only way is shut, that's still the way
    if (via[b] < 0 && a !== b) ({ a, b, via } = this.search(from, to, true));
    if (via[b] < 0 && a !== b) return [to];
    const way: XZ[] = [];
    for (let n = b; n >= 0; n = via[n]) way.unshift([N[n].x, N[n].z]);
    // Cutting across is quicker than walking back to the start of the road
    while (way.length > 1 && Math.hypot(way[1][0] - from[0], way[1][1] - from[1]) < Math.hypot(way[0][0] - way[1][0], way[0][1] - way[1][1])) way.shift();
    while (way.length > 1) { const [p, q] = way.slice(-2); if (Math.hypot(p[0] - to[0], p[1] - to[1]) < Math.hypot(q[0] - p[0], q[1] - p[1])) way.pop(); else break; }
    return [...way, to];
  }
}

/** Whatever is cheapest comes out first. */
class Heap {
  private items: number[] = [];
  private costs: number[] = [];
  get size() { return this.items.length; }
  push(item: number, cost: number) {
    const { items, costs } = this;
    let i = items.length;
    for (; i > 0; ) { const up = (i - 1) >> 1; if (costs[up] <= cost) break; items[i] = items[up]; costs[i] = costs[up]; i = up; }
    items[i] = item; costs[i] = cost;
  }
  pop() {
    const { items, costs } = this, top = items[0], item = items.pop()!, cost = costs.pop()!, n = items.length;
    if (n) {
      let i = 0;
      for (;;) { let k = i * 2 + 1; if (k >= n) break; if (k + 1 < n && costs[k + 1] < costs[k]) k++; if (costs[k] >= cost) break; items[i] = items[k]; costs[i] = costs[k]; i = k; }
      items[i] = item; costs[i] = cost;
    }
    return top;
  }
}
