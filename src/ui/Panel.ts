import type { Input } from '../core/Input';
import { ICONS, type Icon } from './icons';

export interface Button { label: string; act: () => void; off?: boolean; /** The one in force, out of a set. */ on?: boolean }
export interface Row { title: string; detail?: string; /** A swatch beside the title. */ color?: string; /** A likeness beside the title. */ face?: HTMLElement; /** Stamped on the right. */ stamp?: string; /** Out of five. */ hearts?: number; quiet?: boolean; buttons?: Button[]; /** A set of buttons to choose one from. */ pick?: Button[]; /** Touching anywhere on the row does this. */ go?: () => void; /** Marked out from the rest. */ on?: boolean; /** Section heading. */ head?: boolean }
export interface View {
  title: string;
  /** Right of the title: money, room left. */
  aside?: string;
  tabs?: { label: string; icon: Icon; on: boolean; go: () => void }[];
  rows?: Row[];
  picture?: HTMLElement;
  /** Shown when there are no rows. */
  empty?: string;
}

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = '') => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
};

/** One card that every counter, noticeboard and notebook uses. Works by mouse, touch or keys. */
export class Panel {
  private root = make('div');
  private view: (() => View) | null = null;
  private focus = 0;
  private opened = 0;
  /** The game waits while this is up. */
  pausing = false;
  onClose: () => void = () => {};

  constructor() {
    this.root.id = 'panel';
    this.root.setAttribute('role', 'dialog');
    document.body.append(this.root);
  }

  get open() { return !!this.view; }

  /** `view` is called again after every action, so rows always show the present state of things. */
  show(view: () => View, pausing = false) {
    this.view = view;
    this.pausing = pausing;
    this.focus = 0;
    this.opened = performance.now();
    document.exitPointerLock?.();
    document.body.classList.add('paneled');
    this.draw();
    this.root.querySelector('.rows')?.scrollTo(0, 0);
  }
  close() {
    if (!this.view) return;
    this.view = null;
    this.pausing = false;
    document.body.classList.remove('paneled');
    this.onClose();
  }

  private buttons() { return [...this.root.querySelectorAll<HTMLButtonElement>('.rows button:not(:disabled)')]; }

  private draw() {
    const v = this.view?.();
    if (!v) return;
    const scroll = this.root.querySelector('.rows')?.scrollTop ?? 0;
    const head = make('header'), title = make('h2', '', v.title), shut = make('button', 'shut', 'Close');
    this.root.setAttribute('aria-label', v.title);
    shut.onclick = () => this.close();
    head.append(title);
    if (v.aside) head.append(make('span', 'aside', v.aside));
    head.append(shut);
    const parts: HTMLElement[] = [head];
    if (v.tabs) {
      const nav = make('nav');
      for (const t of v.tabs) { 
        const b = make('button', t.on ? 'on' : '');
        b.innerHTML = ICONS[t.icon];
        b.append(make('span', '', t.label));
        b.onclick = () => { t.go(); this.focus = 0; this.draw(); this.root.querySelector('.rows')?.scrollTo(0, 0); };
        nav.append(b);
      }
      parts.push(nav);
    }
    this.root.classList.toggle('book', !!v.tabs);
    const rows = make('div', 'rows');
    if (v.picture) rows.append(v.picture);
    for (const r of v.rows ?? []) {
      if (r.head) { rows.append(make('h3', '', r.title)); continue; }
      const row = make('div', 'row'), text = make('div', 'text'), name = make('b', '', r.title);
      row.classList.toggle('quiet', !!r.quiet);
      row.classList.toggle('on', !!r.on);
      if (r.go) { const go = r.go; row.classList.add('go'); row.onclick = (e) => { if (!(e.target as HTMLElement).closest('button')) { go(); this.draw(); } }; }
      if (r.face) row.append(r.face);
      else if (r.color) { const s = make('i'); s.style.background = r.color; row.append(s); }
      text.append(name);
      if (r.hearts !== undefined) { const h = make('div', 'hearts'); h.setAttribute('aria-label', `${r.hearts} of 5 towards the next step`); for (let i = 0; i < 5; i++) h.append(make('i', i < r.hearts ? 'on' : '')); name.append(h); }
      if (r.detail) text.append(make('span', '', r.detail));
      row.append(text);
      if (r.stamp) row.append(make('em', 'stamp', r.stamp));
      const set = r.pick ? make('div', 'pick') : row;
      if (r.pick) { set.setAttribute('role', 'group'); set.setAttribute('aria-label', r.title); row.classList.add('choice'); row.append(set); }
      for (const b of r.pick ?? r.buttons ?? []) {
        const e = make('button', b.on ? 'on' : '', b.label);
        if (r.pick) e.setAttribute('aria-pressed', String(!!b.on));
        e.disabled = !!b.off;
        e.onclick = () => { b.act(); this.draw(); };
        set.append(e);
      }
      rows.append(row);
    }
    if (!v.rows?.length && v.empty) rows.append(make('p', 'empty', v.empty));
    parts.push(rows);
    this.root.replaceChildren(...parts);
    rows.scrollTop = scroll;
    this.mark();
  }
  private mark(scroll = false) {
    const all = this.buttons();
    this.focus = Math.max(0, Math.min(this.focus, all.length - 1));
    all.forEach((b, i) => b.classList.toggle('focus', i === this.focus));
    if (scroll) all[this.focus]?.scrollIntoView({ block: 'nearest' });
  }

  /** Called once a frame while open. */
  keys(i: Input) {
    if (performance.now() - this.opened < 160) return;
    if (['Escape', 'KeyQ', 'KeyB', 'Backspace'].some((k) => i.hit(k))) { this.close(); return; }
    const down = i.hit('KeyS') || i.hit('ArrowDown'), up = i.hit('KeyW') || i.hit('ArrowUp');
    if (down || up) { this.focus += down ? 1 : -1; this.mark(true); if (!this.buttons().length) this.root.querySelector('.rows')?.scrollBy(0, down ? 70 : -70); }
    const step = (i.hit('KeyD') || i.hit('ArrowRight') || i.hit('Tab') ? 1 : 0) - (i.hit('KeyA') || i.hit('ArrowLeft') ? 1 : 0);
    if (step) {
      const tabs = [...this.root.querySelectorAll<HTMLButtonElement>('nav button')], at = tabs.findIndex((t) => t.classList.contains('on'));
      if (tabs.length) tabs[(at + step + tabs.length) % tabs.length].click();
    }
    if (i.hit('KeyE') || i.hit('Enter') || i.hit('Space')) this.buttons()[this.focus]?.click();
  }
}
