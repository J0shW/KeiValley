import { SphereGeometry } from 'three';
import { laundry, pottedPlants, STYLES } from '../world/Buildings';
import { bicycle } from '../world/Details';
import type { Kit } from '../world/Kit';
import type { Site } from '../world/layout';
import { board } from '../world/MainlandBuildings';
import { plant } from './fixModels';
import { shutter } from './townModels';

/** The front of an ordinary house: shut up for years, or lived in. Goes over the top of what `house` builds. */
export function homeFront(kit: Kit, site: Site, on: boolean, name: { id: string; text: string; bike: string }) {
  const s = STYLES[site.style ?? 0], front = -(site.d - s.d) / 2 + 0.6 + s.d / 2 + 0.06, ew = s.w - 3.4, ex = -s.w / 2 + ew / 2 + 0.3, door = s.w / 2 - 1.4, hw = site.w / 2 - 0.2, hd = site.d / 2 - 0.2, two = s.floors === 2, w2 = s.w - 1.6, up = front - 0.06 - s.d / 2 + (s.d - 1.5) / 2 + 0.05;
  if (!on) {
    shutter(kit, ew, 1.95, ex, 1.47, front + 0.06); shutter(kit, 1.7, 2.05, door, 1.46, front + 0.06);
    if (two) { shutter(kit, 2.6, 1.15, -w2 / 4 - 0.1, 4.77, up + 0.06); shutter(kit, 1.8, 1.15, w2 / 4 + 0.2, 4.77, up + 0.06); }
    kit.box('timber', '#6d5a46', 0.08, 1.5, 0.08, hw - 1.8, 0.7, hd - 0.5, { thin: true });
    board(kit, 'akiya', '空き家', hw - 1.8, 1.35, hd - 0.44, 1.3, '#efe6cc', '#7a4a3a', 0.5);
    for (let i = 0; i < 14; i++) kit.at(-hw + 1.2 + (i * 1.37) % (hw * 1.5), 0, front + 1.4 + ((i * 0.83) % 2.4), i, () => plant(kit, i, false, 1.4));
    return;
  }
  kit.lamp(ex, 1.5, front + 0.8, 0.8); kit.lamp(door, 2.4, front + 0.5, 0.5); if (two) kit.lamp(-w2 / 4, 4.8, up + 0.8, 0.35);
  laundry(kit, -hw + 2.6, hd - 1.8); pottedPlants(kit, door - 1.85, front + 1.5, 4);
  bicycle(kit, door + 1.1, front + 2.1, 0.4, name.bike);
  kit.geo('plain', '#f4f1e6', new SphereGeometry(0.12, 14, 10), hw - 2.6, 0.12, hd - 0.8);
  board(kit, `home-${name.id}`, name.text, door + 1.2, 1.9, front + 0.06, 0.55, '#e7d4a8', '#33281f', 0.24);
}
