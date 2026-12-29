/** Three pats on the bottom of a bucket: a slider to stop in the middle, and how the last few went. */
export class Pack {
  private el = document.createElement('div');
  private mark = document.createElement('i'); private zone = document.createElement('b'); private dots = document.createElement('div');
  constructor() {
    this.el.id = 'pack';
    const bar = document.createElement('div'), says = document.createElement('p');
    bar.className = 'bar'; bar.append(this.zone, this.mark); says.textContent = 'Pat it in the middle';
    this.dots.className = 'dots'; for (let i = 0; i < 3; i++) this.dots.append(document.createElement('span'));
    this.el.append(says, bar, this.dots); document.body.append(this.el);
  }
  show(on: boolean) { this.el.classList.toggle('on', on); }
  /** `at` along the bar, 0 to 1; `half` the width of the good part. */
  draw(at: number, half: number, pats: boolean[]) {
    this.mark.style.left = `${at * 100}%`; this.zone.style.left = `${(0.5 - half) * 100}%`; this.zone.style.width = `${half * 200}%`;
    [...this.dots.children].forEach((d, i) => { d.className = pats[i] === undefined ? '' : pats[i] ? 'good' : 'soft'; });
  }
}
