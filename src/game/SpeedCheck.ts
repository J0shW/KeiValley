interface Rig {
  draw(shadows: boolean): void;
  /** `null` puts the picture back as the player has it. */
  look(picture: 'full' | 'simple' | null, scale: number): void;
  hide(what: 'grass' | 'trees', off: boolean): void;
  about(): string;
}
interface Try { name: string; set(): void; unset(): void; still?: boolean }

/**
 * How long this device takes to draw one picture, and which parts of it cost the most. A screen never shows more
 * than sixty a second however fast it's fed, so each picture is drawn over and over until it can't keep up.
 */
export class SpeedCheck {
  on = false;
  /** What it found last time. */
  result: string[] = [];
  private tries: Try[]; private at = 0; private times = 1; private since = 0; private drawn = 0; private done = () => {};

  constructor(private rig: Rig) {
    const back = () => rig.look(null, 1);
    this.tries = [
      { name: 'Full', set: () => rig.look('full', 1), unset: back },
      { name: 'Simple', set: () => rig.look('simple', 1), unset: back },
      { name: 'Simple, fewer pixels', set: () => rig.look('simple', 0.7), unset: back },
      { name: 'Simple, no shadows', still: true, set: () => rig.look('simple', 1), unset: back },
      { name: 'Simple, no grass', set: () => { rig.look('simple', 1); rig.hide('grass', true); }, unset: () => { rig.hide('grass', false); back(); } },
      { name: 'Simple, no trees', set: () => { rig.look('simple', 1); rig.hide('trees', true); }, unset: () => { rig.hide('trees', false); back(); } },
    ];
  }

  start(done: () => void) { this.on = true; this.result = []; this.at = 0; this.done = done; this.begin(); }
  private begin() { this.tries[this.at].set(); this.times = 1; this.since = 0; this.drawn = -6; }

  step(now: number) {
    // The first few are for the shaders to be made ready, and don't count
    if (this.drawn === 0 && !this.since) this.since = now;
    for (let i = 0; i < this.times; i++) this.rig.draw(!this.tries[this.at].still);
    if (this.drawn < 0) { this.drawn++; return; }
    if (now === this.since) { this.drawn = this.times; return; }
    const took = now - this.since, each = took / this.drawn;
    if (took < 700) { this.drawn += this.times; return; }
    // The screen only shows whole steps, so draw enough at once for one step either way not to matter
    if (each * this.times < 60 && this.times < 16) { this.times *= 2; this.since = 0; this.drawn = 0; return; }
    this.result.push(`${this.tries[this.at].name}: ${each.toFixed(1)} ms`);
    this.tries[this.at].unset();
    if (++this.at < this.tries.length) this.begin(); else { this.on = false; this.result.push(this.rig.about()); this.done(); }
  }
}
