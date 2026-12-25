/** Speech panel. One line at a time; the game decides when to advance. */
export class Dialogue {
  private root = document.createElement('div');
  private who = document.createElement('b');
  private text = document.createElement('p');
  private more = document.createElement('span');
  private lines: string[] = [];
  private at = 0;
  private after?: () => void;
  private since = 0;

  constructor(onTap: () => void) {
    this.root.id = 'dialogue';
    this.root.append(this.who, this.text, this.more);
    this.root.setAttribute('aria-live', 'polite');
    document.body.append(this.root);
    this.root.addEventListener('pointerdown', (e) => { e.preventDefault(); onTap(); });
  }

  get open() { return this.lines.length > 0; }

  start(who: string, lines: string[], after?: () => void) {
    this.who.textContent = who;
    this.lines = lines;
    this.after = after;
    this.at = 0;
    this.show();
    this.root.classList.add('on');
    document.body.classList.add('talking');
  }

  private show() {
    this.text.textContent = this.lines[this.at];
    this.more.textContent = this.at < this.lines.length - 1 ? 'Next' : 'Close';
    this.since = performance.now();
  }

  /** Next line, or close. Ignores a double press landing on a line nobody has read. */
  next() {
    if (!this.open || performance.now() - this.since < 180) return;
    if (++this.at < this.lines.length) { this.show(); return; }
    this.close();
  }

  private close() {
    const { after } = this;
    this.lines = [];
    this.after = undefined;
    this.root.classList.remove('on');
    document.body.classList.remove('talking');
    after?.();
  }
}
