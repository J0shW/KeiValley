import type { Game } from '../Game';
import { Deliveries, NAMES, type Job } from '../game/Deliveries';
import { PLACE } from '../game/places';
import type { Step } from './quests';

/** Keys are written in [brackets]; the second wording is for fingers. */
type Hint = [keys: string, fingers: string];

/**
 * Watches over your shoulder for the first chapter. It looks at how things actually stand each
 * time, rather than playing a script, so doing things in your own order never confuses it.
 */
export class Coach {
  private from: { x: number; z: number } | null = null;
  private walked = false;
  private drove = 0;
  private last = 0;
  /** Has been driving long enough not to need it said again. */
  private wheel() {
    const now = performance.now(), dt = Math.min(0.1, (now - this.last) / 1000); this.last = now;
    if (Math.abs(this.g.truck.speed) > 3) this.drove += dt;
    return this.drove > 20;
  }
  constructor(private g: Game) {}

  reset() { this.from = null; this.walked = false; }

  hint(): string | null {
    const { g } = this, s = g.story;
    if (s.chapter > 0 || g.dialogue.open || g.panel.open || g.card.open) return null;
    const h = this.next();
    return h && h[g.input.touch ? 1 : 0];
  }

  private next(): Hint | null {
    const { g } = this, p = g.player.position;
    this.from ??= { x: p.x, z: p.z };
    if (!this.walked && Math.hypot(p.x - this.from.x, p.z - this.from.z) > 3) this.walked = true;
    if (!this.walked && !g.story.active().length && !g.driving) return ['Walk with [W] [A] [S] [D], and look around with the mouse. Hold [Shift] to run.', 'Slide your left thumb to walk, and your right thumb to look around. Push all the way to run.'];

    // Talk about whatever the arrow points to, and nothing else
    const on = g.tracked()?.title, q = g.story.active().find((a) => a.title === on);
    const job = g.state.s.jobs.find((j) => j.title === on);
    if (!q && job) return this.job(job);
    if (!q) {
      const o = g.story.offers().find((a) => a.title === on), v = o && g.villagers.get(o.from)!;
      if (!v) return null;
      const far = Math.round(v.position.distanceTo(p)), name = NAMES[o.from];
      if (g.driving) return far < 18 ? [`Pull over and press [E] to get out. ${name} wants a word.`, `Pull over and tap Get out. ${name} wants a word.`] : [`${name} is asking for you. Follow the arrow on the note.`, `${name} is asking for you. Follow the arrow on the note.`];
      return far < 7 ? [`Walk up to ${name} and press [E] to talk.`, `Walk up to ${name} and tap Talk.`] : [`${name} is asking for you. Look for the red mark, or follow the arrow on the note.`, `${name} is asking for you. Look for the red mark, or follow the arrow on the note.`];
    }
    const step = g.story.step(q);
    if (step.kind === 'carry') {
      const missing = g.story.missing(q, step);
      return missing.length ? this.carry(q.id, missing.reduce((n, m) => n + m.n, 0), PLACE[step.to].drop, PLACE[step.to].name) : step.who ? this.tell(step.who) : null;
    }
    if (step.kind === 'talk') return this.tell(step.who);
    if (step.kind === 'go') return g.driving ? ['Follow the arrow, and come to a stop when you get there. [Space] is the handbrake.', 'Follow the arrow, and brake to a stop when you get there.'] : ['Walk up to the cab door and press [E] to drive.', 'Walk up to the cab door and tap Drive.'];
    return this.deed(step);
  }

  private tell(who: Parameters<Game['villagers']['get']>[0]): Hint {
    const name = NAMES[who];
    if (this.g.driving) return [`Now tell ${name}. Stop, and press [E] to get out.`, `Now tell ${name}. Stop, and tap Get out.`];
    return [`Find ${name} and press [E] to talk.`, `Find ${name} and tap Talk.`];
  }

  /** Any load, from picking it up to setting it down. */
  private carry(job: string, need: number, drop: { x: number; z: number; r: number }, place: string): Hint | null {
    // Twice round and nobody needs telling
    if ((this.g.state.s.deeds.deliver ?? 0) > 1) return null;
    const { g } = this, at = g.driving ? g.truck.model.group.position : g.player.position, far = Math.hypot(at.x - drop.x, at.z - drop.z), held = g.cargo.held;
    const loaded = g.cargo.loaded().filter((i) => i.job === job).length, stray = g.cargo.astray(job, drop);
    if (held && far < 9) return ['Aim inside the chalk ring and press [E] to set it down.', 'Look at the chalk ring and tap Put down.'];
    if (held && far < 20) return ['Carry it into the chalk ring.', 'Carry it into the chalk ring.'];
    if (held) return g.cargo.placement?.onTruck ? ['There is the outline of where it will go. [E] loads it. [R] turns it round first.', 'There is the outline of where it will go. Tap Load onto truck, or Turn box first.'] : ['Carry it to the back of the truck, and look at the bed.', 'Carry it to the back of the truck, and look at the bed.'];
    const near = stray ? Math.hypot(stray.x - at.x, stray.z - at.z) : 0;
    if (stray && loaded < need) return g.driving && near < 14 ? ['Stop here and get out with [E]. There is something to load.', 'Stop here and tap Get out. There is something to load.'] : !g.driving && near < 7 ? [loaded ? 'One aboard. Now the other: [E] to pick it up.' : 'Stand by a crate and press [E] to pick it up.', loaded ? 'One aboard. Now fetch the other.' : 'Stand by a crate and tap Pick up.'] : ['Follow the arrow to the goods. They are waiting for you.', 'Follow the arrow to the goods. They are waiting for you.'];
    if (loaded && !g.driving) return far < 18 ? ['Take a crate from the truck with [E], and carry it into the chalk ring.', 'Pick up a crate from the truck, and carry it into the chalk ring.'] : ['All aboard. Walk up to the cab door and press [E] to drive.', 'All aboard. Walk up to the cab door and tap Drive.'];
    if (g.driving && far >= 14 && this.wheel()) return null;
    if (g.driving) return far < 14 ? ['This is it. Brake with [S], then [E] to get out.', 'This is it. Brake, then tap Get out.'] : Math.abs(g.truck.speed) < 1 ? [`[W] goes, [S] brakes, [A] and [D] steer. Follow the arrow to ${place}.`, `Hold Go, and steer with your left thumb. Follow the arrow to ${place}.`] : [`Follow the arrow on the note to ${place}. Easy on the corners: nothing is tied down.`, `Follow the arrow on the note to ${place}. Easy on the corners: nothing is tied down.`];
    return null as unknown as Hint;
  }

  /** A job from the board, or a favour. */
  private job(j: Job): Hint | null {
    const { g } = this;
    const { missing } = g.deliveries.progress(j);
    if (!missing.length && j.who) return this.tell(j.who);
    if (!j.from) return [`This one wants ${Deliveries.list(missing)}. If you would rather start simple, there may be a parcel on the board.`, `This one wants ${Deliveries.list(missing)}. If you would rather start simple, there may be a parcel on the board.`];
    return this.carry(j.id, missing.reduce((n, m) => n + m.n, 0), PLACE[j.to].drop, PLACE[j.to].name);
  }

  private deed(s: Extract<Step, { kind: 'do' }>): Hint | null {
    const { g } = this;
    if (s.deed === 'accept') return ['The board is outside the village hall. Follow the arrow, press [E] to read it, and choose Take it.', 'The board is outside the village hall. Follow the arrow, tap Read the delivery board, then Take it.'];
    if (s.deed === 'deliver') {
      const j = g.state.s.jobs[0];
      if (!j) return ['Take a job from the board outside the hall.', 'Take a job from the board outside the hall.'];
      return this.job(j);
    }
    if (s.deed === 'plant') return ['Stand by a bed in your garden and press [E] to plant. [R] chooses a different seed.', 'Stand by a bed in your garden and tap Plant. Switch seed chooses another.'];
    if (s.deed === 'water') return ['Now press [E] at each bed to water it.', 'Now tap Water at each bed.'];
    if (s.deed === 'sleep') return ['Your front door is the end of the day. Press [E] there to sleep. Or do something else first, there is no hurry.', 'Your front door is the end of the day. Tap Sleep there. Or do something else first, there is no hurry.'];
    if (s.deed === 'catch') return g.fishing.busy ? ['Wait for it. When the float goes under, press [E].', 'Wait for it. When the float goes under, tap Pull.'] : ['Stand at the edge of the pier, face the sea, and press [E] to cast.', 'Stand at the edge of the pier, face the sea, and tap Cast.'];
    return null;
  }
}
