/** Pixels a second, how many times across, and seconds on screen for anybody who'd rather it kept still. */
const PACE = 62, TIMES = 2, STILL = 9;

/** The strip along the very bottom of the screen that says what's on the radio. */
export class Ticker {
  private root = document.createElement('div');
  private line = document.createElement('p');
  private next: [string, string] | null = null;
  private run: Animation | null = null;
  private timer = 0;

  constructor() {
    this.root.id = 'ticker'; this.root.setAttribute('role', 'status');
    this.root.append(this.line);
    document.body.append(this.root);
  }
  /** `what` stands out, and `where` follows it. Waits until there's nothing over the top of it. */
  say(what: string, where = '') { this.next = [what, where]; }
  hush() { this.next = null; this.away(); }
  private away() { clearTimeout(this.timer); this.run?.cancel(); this.run = null; this.root.classList.remove('on'); }

  /** Every frame. `clear`: nothing is covering the screen. */
  update(clear: boolean) {
    if (!this.next || !clear) return;
    const [what, where] = this.next; this.next = null; this.away();
    this.line.replaceChildren(Object.assign(document.createElement('i'), { textContent: '♪' }), Object.assign(document.createElement('b'), { textContent: what }), Object.assign(document.createElement('span'), { textContent: where }));
    this.root.classList.add('on');
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.root.classList.toggle('still', still);
    if (still) { this.timer = window.setTimeout(() => this.away(), STILL * 1000); return; }
    const wide = this.root.clientWidth, long = this.line.scrollWidth;
    this.run = this.line.animate([{ transform: `translateX(${wide}px)` }, { transform: `translateX(${-long}px)` }], { duration: ((wide + long) / PACE) * 1000, iterations: TIMES });
    this.run.onfinish = () => this.away();
  }
}
