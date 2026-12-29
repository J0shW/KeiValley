import type { Trouble } from '../game/Saves';

const SAYS: Record<Trouble, [string, string]> = {
  blocked: ['Your game isn\'t being saved', 'Keep a copy yourself'],
  full: ['No room left to save', 'Keep a copy yourself'],
  elsewhere: ['Playing in another tab too', 'This one isn\'t saving. Load the latest'],
};
const LATER = 10 * 60e3;

/** Up for as long as saving isn't working, and gone once it is. */
export class SaveNote {
  private note = document.createElement('div');
  private hush = 0;
  private now: Trouble | null = null;

  constructor(private go: (t: Trouble) => void) {
    this.note.id = 'unsaved'; this.note.className = 'slipnote'; this.note.setAttribute('role', 'alert');
    document.body.append(this.note);
  }
  show(t: Trouble | null) {
    if (t !== this.now) { this.now = t; this.hush = 0; }
    this.note.classList.toggle('on', !!t && Date.now() > this.hush);
    if (!t || this.note.dataset.why === t) return;
    this.note.dataset.why = t;
    const go = document.createElement('button'), shut = document.createElement('button'), b = document.createElement('b'), s = document.createElement('span');
    [b.textContent, s.textContent] = SAYS[t]; go.className = 'go'; go.append(b, s); go.onclick = () => this.go(t);
    shut.className = 'shut'; shut.textContent = '×'; shut.setAttribute('aria-label', 'Not now');
    shut.onclick = () => { this.hush = Date.now() + LATER; this.note.classList.remove('on'); };
    this.note.replaceChildren(go, shut);
  }
}
