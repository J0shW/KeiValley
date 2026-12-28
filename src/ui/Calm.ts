/** When the extras on screen step aside: once you're under way, always there, or away until asked for. */
export type Calming = 'auto' | 'show' | 'quiet';

/** Seconds on the move before things settle, how long they stay when asked for, and how long you stand before they return. */
const SETTLE = 5, ASKED = 6, STOOD = 1.2;

export interface Moment {
  /** Nothing is open over the top. */
  playing: boolean; driving: boolean;
  /** Metres a second. */
  speed: number;
  reversing: boolean;
  /** Changes when there's something new to read: another quest, a hint, money in or out. */
  news: string;
}

/** Lets the view have the screen. The look of it is all in the stylesheet, under `.quiet`. */
export class Calm {
  private left = SETTLE;
  private still = 0;
  private news = '';
  private wasDriving = false;
  /** Sent off by hand, so it stays off until asked for. */
  private away = false;
  quiet = false;

  /** Somebody touched the view, or one of the buttons that settle. */
  stir() { this.away = false; this.left = Math.max(this.left, ASKED); }
  /** Asked for, or sent off, whichever it isn't. */
  flip() { if (this.quiet) this.stir(); else this.away = true; }

  update(dt: number, how: Calming, m: Moment) {
    if (!m.playing || how === 'show') { this.left = SETTLE; this.away = this.away && !m.playing; this.set(this.away); return; }
    if (m.driving !== this.wasDriving) { this.wasDriving = m.driving; this.away = false; this.left = Math.max(this.left, SETTLE); this.still = 0; }
    this.still = m.speed < (m.driving ? 0.6 : 0.3) ? this.still + dt : 0;
    if (how === 'auto') {
      if (m.news !== this.news) { this.away = false; this.left = Math.max(this.left, SETTLE); }
      if (m.reversing || this.still > (m.driving ? 0.3 : STOOD)) this.left = Math.max(this.left, SETTLE);
    }
    this.news = m.news;
    this.left = Math.max(0, this.left - dt);
    this.set(this.away || this.left === 0);
  }
  private set(on: boolean) { if (on === this.quiet) return; this.quiet = on; document.body.classList.toggle('quiet', on); }
}
