import { Vector3 } from 'three';
import type { Cargo, CargoItem } from '../cargo/Cargo';
import type { Player } from '../player/Player';
import type { Truck } from '../vehicle/Truck';

export type Action =
  | { type: 'pickUp'; item: CargoItem; prompt: string }
  | { type: 'place'; valid: boolean; prompt: string }
  | { type: 'enter'; prompt: string }
  | { type: 'exit'; prompt: string };

const MAX_EXIT_SPEED = 2.2;

/** Works out the single thing E would do right now. */
export function findAction(player: Player, truck: Truck, cargo: Cargo, driving: boolean, eye: Vector3, look: Vector3): Action | null {
  if (driving) return Math.abs(truck.speed) < MAX_EXIT_SPEED ? { type: 'exit', prompt: 'Get out' } : null;
  if (cargo.busy) return null;
  if (cargo.held) {
    const at = cargo.placement;
    if (!at) return null;
    return { type: 'place', valid: at.valid, prompt: !at.valid ? 'No room there' : at.onTruck ? 'Load onto truck' : 'Put down' };
  }

  const target = cargo.findTarget(eye, look);
  const local = truck.toLocal(player.position.clone().setY(player.position.y + 0.8));
  // Either door will do; distance is measured to the side of the cab.
  const dx = Math.max(0, Math.abs(local.x) - 0.74), dz = Math.max(0, Math.abs(local.z - 0.95) - 0.5);
  const door = Math.hypot(dx, dz), nearDoor = door < 1.15 && Math.abs(local.y - 0.8) < 1 && truck.upright > 0.5;
  if (nearDoor && (!target || door * 0.9 < target.score + 0.35)) return { type: 'enter', prompt: 'Drive' };
  if (target) return { type: 'pickUp', item: target.item, prompt: `Pick up ${cargo.label(target.item)}` };
  return null;
}
