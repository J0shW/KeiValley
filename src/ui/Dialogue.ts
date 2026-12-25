export interface Choice { label: string; act?: () => void }

/** Speech panel. One line at a time; the game decides when to advance. */
export class Dialogue {
  private root = document.createElement('div');
  private who = document.createElement('b');
  private face = document.createElement('div');
  private text = document.createElement('p');
  private more = document.createElement('span');
  private answers = document.createElement('div');
  private lines: string[] = [];
  private at = 0;
  private after?: () => void;
  private choices: Choice[] = [];
  private pick = 0;
  private since = 0;

  /** Called once an answer has been given, when the mouse is free to go back to looking around. */
  onAnswered?: () => void;

  constructor(onTap: () => void) {
    this.root.id = 'dialogue';
    this.answers.className = 'answers';
    this.face.className = 'face';
    this.root.append(this.face, this.who, this.text, this.answers, this.more);
    this.root.setAttribute('aria-live', 'polite');
    document.body.append(this.root);
    this.root.addEventListener('pointerdown', (e) => { e.preventDefault(); if (!this.choosing) onTap(); });
    // With the mouse captured, a click anywhere moves things along
    document.addEventListener('pointerdown', () => { if (document.pointerLockElement && this.open && !this.choosing) onTap(); });
  }

  get open() { return this.lines.length > 0; }
  private get choosing() { return this.choices.length > 0 && this.at === this.lines.length - 1; }

  /** Say some lines. `after` runs when they've been read; `choices` are offered with the last one. */
  start(who: string, lines: string[], after?: () => void, choices: Choice[] = [], face?: HTMLElement) {
    this.who.textContent = who;
    this.face.replaceChildren(...(face ? [face] : []));
    this.root.classList.toggle('faced', !!face);
    this.lines = lines;
    this.after = after;
    this.choices = choices;
    this.at = this.pick = 0;
    this.show();
    this.root.classList.add('on');
    document.body.classList.add('talking');
  }

  private show() {
    this.text.textContent = this.lines[this.at];
    this.more.textContent = this.at < this.lines.length - 1 ? 'Next' : 'Close';
    this.more.style.display = this.choosing ? 'none' : '';
    this.answers.replaceChildren(...(this.choosing ? this.choices : []).map((c, i) => {
      const b = document.createElement('button');
      b.textContent = c.label;
      b.classList.toggle('focus', i === this.pick);
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.pick = i; this.next(); });
      return b;
    }));
    if (this.choosing) document.exitPointerLock?.();
    this.since = performance.now();
  }

  /** Move between the answers on offer. */
  move(step: number) {
    if (!this.choosing || !step) return;
    this.pick = (this.pick + step + this.choices.length) % this.choices.length;
    [...this.answers.children].forEach((b, i) => b.classList.toggle('focus', i === this.pick));
  }

  /** Next line, or close. Ignores a double press landing on a line nobody has read. */
  next() {
    if (!this.open || performance.now() - this.since < 180) return;
    if (++this.at < this.lines.length) { this.show(); return; }
    this.close();
  }

  private close() {
    const { after } = this, chosen = this.choices[this.pick];
    this.lines = [];
    this.choices = [];
    this.after = undefined;
    this.root.classList.remove('on');
    document.body.classList.remove('talking');
    after?.();
    chosen?.act?.();
    if (chosen) this.onAnswered?.();
  }
}
