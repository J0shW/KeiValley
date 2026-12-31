import { Vector3 } from 'three';
import type { Fishing } from '../game/Fishing';
import type { Spot, Spots } from './Spots';
import type { Cargo, CargoItem } from '../cargo/Cargo';
import type { Player } from '../player/Player';
import type { Villager } from '../people/Villager';
import type { Truck } from '../vehicle/Truck';

export type Action =
  | { type: 'pickUp'; item: CargoItem; prompt: string }
  | { type: 'place'; valid: boolean; prompt: string }
  | { type: 'use'; spot: Spot; prompt: string; /** Can't be done just here. */ off?: boolean }
  | { type: 'fish'; prompt: string }
  | { type: 'enter'; prompt: string }
  | { type: 'talk'; villager: Villager; prompt: string }
  | { type: 'exit'; prompt: string };

const MAX_EXIT_SPEED = 2.2;

/** What the job in hand needs next. It goes before anything else that happens to be within reach. */
export interface Wanted { item(i: CargoItem): boolean; at?: { x: number; z: number } }

/** Works out the single thing E would do right now. */
export function findAction(player: Player, truck: Truck, cargo: Cargo, villagers: Iterable<Villager>, spots: Spots, fishing: Fishing, driving: boolean, eye: Vector3, look: Vector3, wanted?: Wanted): Action | null {
  if (driving) return Math.abs(truck.speed) < MAX_EXIT_SPEED ? { type: 'exit', prompt: 'Get out' } : null;
  if (fishing.busy) { const prompt = fishing.prompt(); return prompt ? { type: 'fish', prompt } : null; }
  if (cargo.busy) return null;
  if (cargo.held) {
    const at = cargo.placement;
    if (!at) return null;
    return { type: 'place', valid: at.valid, prompt: !at.valid ? at.why ?? 'No room there' : at.onTruck ? 'Load onto truck' : 'Put down' };
  }

  if (wanted) {
    const mine = cargo.findTarget(eye, look), board = wanted.at && spots.nearest(player.position, player.forward());
    if (mine && wanted.item(mine.item)) return { type: 'pickUp', item: mine.item, prompt: `Pick up ${cargo.label(mine.item)}` };
    if (board && Math.hypot(board.spot.x - wanted.at!.x, board.spot.z - wanted.at!.z) < 1.5) return { type: 'use', spot: board.spot, prompt: board.prompt };
  }

  // Someone right in front of you comes before anything lying around.
  const fwd = player.forward(), to = new Vector3();
  let near: Villager | null = null, best = 2.3;
  for (const v of villagers) {
    if (v.indoors) continue;
    to.copy(v.position).sub(player.position);
    const dist = to.length();
    if (dist < best && (dist < 0.9 || to.normalize().dot(fwd) > 0.35)) { best = dist; near = v; }
  }
  const seat = near && spots.nearest(player.position, fwd);
  if (near && seat?.spot.seat && to.copy(near.position).sub(player.position).normalize().dot(fwd) < 0.9) return { type: 'use', spot: seat.spot, prompt: seat.prompt };
  if (near) return { type: 'talk', villager: near, prompt: `Talk to ${near.def.name}` };

  const spot = spots.nearest(player.position, fwd), target = cargo.findTarget(eye, look);
  if (spot?.spot.keen?.()) return { type: 'use', spot: spot.spot, prompt: spot.prompt };
  const local = truck.toLocal(player.position.clone().setY(player.position.y + 0.8));
  // Either door will do; distance is measured to the side of the cab.
  const dx = Math.max(0, Math.abs(local.x) - 0.74), dz = Math.max(0, Math.abs(local.z - 0.95) - 0.5);
  const door = Math.hypot(dx, dz), nearDoor = door < 1.15 && Math.abs(local.y - 0.8) < 1 && truck.upright > 0.5;
  if (spot && (!nearDoor || spot.dist < door) && (!target || spot.dist < 0.9)) return { type: 'use', spot: spot.spot, prompt: spot.prompt };
  if (nearDoor && (!target || door * 0.9 < target.score + 0.35)) return { type: 'enter', prompt: 'Drive' };
  if (target) return { type: 'pickUp', item: target.item, prompt: `Pick up ${cargo.label(target.item)}` };
  const cast = player.grounded ? fishing.prompt() : null;
  return cast ? { type: 'fish', prompt: cast } : null;
}
