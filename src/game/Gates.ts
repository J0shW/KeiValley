import type { Input } from '../core/Input';
import { Vector3 } from 'three';
import type { Cargo } from '../cargo/Cargo';
import { GATES, type GateId, type Truck } from '../vehicle/Truck';
import { TRUCK } from '../vehicle/TruckModel';
import type { State } from './State';

/** Seconds the key is held before a gate moves, so nobody drops one by accident. */
const HOLD = 0.5;
export const GATE_KEY = 'KeyX';
const NAMES: Record<GateId, string> = { left: 'side gate', right: 'side gate', tail: 'tailgate' };

/** Letting down the sides and tail of the truck. Whichever you're standing at answers to one held key. */
export class Gates {
  /** What to say on screen, and how far through the hold, 0 to 1. */
  prompt: string | null = null;
  held = 0;
  onMove: (open: boolean) => void = () => {};
  onRefuse: (why: string) => void = () => {};
  /** Something else on the truck that the same key does, when you aren't at a gate. */
  other: (who: Vector3) => { prompt: string; act: () => void } | null = () => null;
  private at: string | null = null;
  /** Once it has moved, the key has to come up before another will. */
  private spent = false;
  private v = new Vector3();

  constructor(private state: State, private truck: Truck, private cargo: Cargo) {}

  /** As they were left. */
  restore() { for (const id of GATES) this.truck.setGate(id, !!this.state.s.gates?.includes(id), true); }

  /** The gate within arm's reach of somebody standing here. */
  near(who: Vector3): GateId | null {
    const { bed } = TRUCK, l = this.truck.toLocal(who, this.v);
    if (Math.abs(l.y) > 1 || this.truck.upright < 0.85 || Math.abs(this.truck.speed) > 0.4) return null;
    const behind = bed.rear - l.z, out = Math.abs(l.x) - bed.halfWidth;
    if (behind > 0.1 && behind < 1.35 && Math.abs(l.x) < bed.halfWidth + 0.1) return 'tail';
    return out > 0.1 && out < 1.15 && behind < 0.1 && l.z < bed.front + 0.1 ? (l.x > 0 ? 'left' : 'right') : null;
  }

  update(dt: number, input: Input, who: Vector3 | null) {
    const id = who && this.near(who), more = who && !id ? this.other(who) : null, down = input.held(GATE_KEY), at = id ?? more?.prompt ?? null;
    if (at !== this.at || !down) this.held = 0;
    if (!down) this.spent = false;
    this.at = at;
    this.prompt = id ? `${this.truck.gates[id] ? 'Raise' : 'Lower'} the ${NAMES[id]}` : more?.prompt ?? null;
    if (!at || !down || this.spent) return;
    this.held = Math.min(1, this.held + dt / HOLD);
    if (this.held < 1) return;
    this.spent = true; this.held = 0;
    if (id) this.turn(id); else more!.act();
  }

  private turn(id: GateId) {
    const open = !this.truck.gates[id], why = open ? this.truck.fixed(id) ?? (id !== 'tail' && this.cargo.onTail() ? 'That side holds the tailgate up, and there\'s something on it' : null) : this.cargo.inWay(id) ? 'Something on the bed is in the way' : null;
    if (why) { this.onRefuse(why); return; }
    this.truck.setGate(id, open);
    this.cargo.wake();
    this.state.s.gates = GATES.filter((g) => this.truck.gates[g]);
    this.onMove(open);
  }
}
