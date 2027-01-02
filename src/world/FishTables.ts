import { Group, type Scene, type Vector3 } from 'three';
import { setOut, type Out } from '../cargo/produce';
import { COUNTERS, TOP } from './counters';
import { by, site, type SiteId } from './layout';
import { HALL_TABLES } from './MainlandBuildings';

/** How near you have to be before there's any fish to see. */
const SEEN = 70;
const TRAY = [0.66, 0.17, 0.42], SMALL = [0.6, 0.14, 0.4], TURNED = Math.PI / 2;
const boxes = (...kinds: string[]): Out[] => kinds.map((kind, i) => ({ kind, x: (i - (kinds.length - 1) / 2) * 0.62, yaw: i % 2 ? TURNED : -TURNED, size: TRAY }));
const tuna = (n: number): Out[] => Array.from({ length: n }, (_, i) => ({ kind: 'tuna', x: (i - (n - 1) / 2) * 0.78, z: 0.02, yaw: -TURNED + (i % 2 ? 0.05 : -0.03) }));
/** What's on each of the market's tables, in the order they stand. */
const HALL = [boxes('mackerel', 'sardine', 'seabream', 'mackerel', 'squid'), tuna(4), boxes('seabream', 'mackerel', 'squid', 'yellowtail', 'sardine'), tuna(4)];

/** The fish that's always out for sale, as against what you've brought: on the auction tables, and on the fish counters. */
export class FishTables {
  private all: { x: number; y: number; z: number; yaw: number; of: Out[]; group?: Group }[] = [];
  constructor(private scene: Scene, height: (id: SiteId) => number) {
    HALL.forEach((of, i) => this.all.push({ ...by('fishhall', HALL_TABLES.x[i], HALL_TABLES.z), y: height('fishhall') + HALL_TABLES.top, of }));
    for (const s of Object.keys(COUNTERS) as SiteId[]) {
      const c = COUNTERS[s]!; if (c.laid !== 'fish' || !site(s)) continue;
      this.all.push({ ...by(s, c.x, c.z, c.yaw), y: height(s) + TOP, of: ['seabream', 'mackerel'].map((kind, i) => ({ kind, x: -c.w / 2 + 0.42 + i * 0.66, size: SMALL })) });
    }
  }
  update(eye: Vector3) {
    for (const t of this.all) {
      const near = Math.hypot(t.x - eye.x, t.z - eye.z) < SEEN;
      if (near && !t.group) { t.group = setOut(t.of); t.group.position.set(t.x, t.y, t.z); t.group.rotation.y = t.yaw; this.scene.add(t.group); }
      if (t.group) t.group.visible = near;
    }
  }
}
