import type { Paths } from '../people/Paths';
import type { XZ } from '../world/layout';
import { PLACE, type PlaceId } from './places';

const spot = (p: PlaceId | XZ): XZ => (typeof p === 'string' ? [PLACE[p].drop.x, PLACE[p].drop.z] : p);

/** What a trip is worth: by the road actually driven, with something extra for the hills. */
export class Fares {
  private known = new Map<string, number>();
  constructor(private paths: Paths, private ground: (x: number, z: number) => number) {}

  /** Metres by road, with each metre of climb counted as four more. */
  effort(from: PlaceId | XZ, to: PlaceId | XZ) {
    const key = `${from}>${to}`, a = spot(from), b = spot(to);
    let far = this.known.get(key);
    if (far === undefined) this.known.set(key, (far = this.paths.distance(a, b) + Math.max(0, this.ground(...b) - this.ground(...a)) * 4));
    return far;
  }
  /** A road has opened or closed, so everything wants measuring again. */
  forget() { this.known.clear(); }
  /** For carrying things from one place to another. */
  haul(from: PlaceId | XZ, to: PlaceId | XZ, boxes: number) { return tidy(260 + this.effort(from, to) * 0.42 + boxes * 70); }
}

export const tidy = (yen: number) => Math.round(yen / 10) * 10;
