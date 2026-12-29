/** A page that's been open since before the game was last put up keeps playing the old one. How often to ask, in ms. */
const EVERY = 10 * 60e3, SOONEST = 60e3, LATER = 45 * 60e3;
const script = (html: string) => html.match(/assets\/index-[\w-]+\.js/)?.[0];

/**
 * A small note when there's a newer version than the one running. It only ever compares the name of the script this page
 * was started with against the one its own address gives out now, and does nothing where the game isn't served that way.
 */
export class Update {
  private note = document.createElement('div');
  private mine = script([...document.scripts].map((s) => s.src).join(' '));
  private next: string | undefined;
  private asked = -Infinity;
  private hush = 0;

  /** `save` says whether the game is safe to leave. A string is why it can't be left just now. */
  constructor(private save: () => true | string) {
    this.note.id = 'update'; this.note.className = 'slipnote'; this.note.setAttribute('role', 'status');
    document.body.append(this.note);
    if (!this.mine) return;
    setInterval(() => void this.ask(), EVERY);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) void this.ask(); });
    addEventListener('keydown', (e) => { if (e.code === 'KeyU' && !e.repeat && this.showing) this.go(); });
    // Under whatever notes are up
    const tasks = document.getElementById('tasks')!, place = () => this.note.style.setProperty('--under', `${Math.round(Math.max(document.getElementById('clock')!.getBoundingClientRect().bottom, tasks.getBoundingClientRect().bottom))}px`);
    new ResizeObserver(place).observe(tasks); addEventListener('resize', place);
  }
  private get showing() { return this.note.classList.contains('on') && getComputedStyle(this.note).visibility === 'visible'; }

  private async ask() {
    const now = Date.now();
    if (document.hidden || now - this.asked < SOONEST) return;
    this.asked = now;
    try {
      const r = await fetch(location.pathname, { cache: 'reload' }), found = r.ok ? script(await r.text()) : undefined;
      if (!found || found === this.mine || (found === this.next && now < this.hush)) return;
      this.next = found; this.show();
    } catch { /* no signal: ask again another time */ }
  }
  private show() {
    if (this.note.classList.contains('on')) return;
    const go = document.createElement('button'), shut = document.createElement('button');
    go.className = 'go'; go.innerHTML = '<b>New version ready</b><span>Save and reload<kbd>U</kbd></span>'; go.onclick = () => this.go();
    shut.className = 'shut'; shut.textContent = '×'; shut.setAttribute('aria-label', 'Not now');
    shut.onclick = () => { this.hush = Date.now() + LATER; this.note.classList.remove('on'); };
    this.note.replaceChildren(go, shut); this.note.classList.add('on');
  }
  private go() {
    const ok = this.save();
    if (ok === true) location.reload(); else this.note.querySelector('span')!.textContent = ok;
  }
}
