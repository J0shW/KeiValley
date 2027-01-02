import type { Input } from '../core/Input';
import type { Mode } from './Hud';
import { BUTTON_ICONS } from './icons';

const RADIUS = 52; // how far the thumb travels for full deflection, in CSS pixels
const DEAD = 0.12;
const RUN = 0.93; // pushing the stick to its edge runs
const LOOK_GAIN = 2.1;

/** Steered with one thumb, and pedals under the other. */
const atWheel = (m: Mode | null) => m === 'drive' || m === 'ride';
/** Where a left thumb rests: the bottom left corner. Everywhere else looks around. */
const inCorner = (x: number, y: number) => x < Math.min(innerWidth * 0.46, 250) && y > innerHeight - Math.min(innerHeight * 0.55, 270);

/** A touch this short and this still is a tap, not a look around. */
const TAP = 280, STRAY = 10;

/** [key it stands in for, label, style, picture]. A round one shows only its picture. */
const BUTTONS: Record<Mode, [string, string, string, (keyof typeof BUTTON_ICONS)?][]> = {
  walk: [['Space', 'Jump', 'a tool', 'jump'], ['KeyR', 'Switch seed', 'b tool swap'], ['Escape', 'Menu', 'top1', 'menu'], ['KeyB', 'Bag', 'top2', 'bag']],
  carry: [['Space', 'Jump', 'a tool', 'jump'], ['KeyR', 'Turn box', 'b tool', 'turn'], ['Escape', 'Menu', 'top1', 'menu']],
  ride: [['KeyW', 'Go', 'gas'], ['KeyS', 'Brake', 'brake'], ['Escape', 'Menu', 'top1', 'menu'], ['KeyV', 'View', 'tool view', 'view'], ['KeyH', 'Horn', 'tool horn', 'horn'], ['KeyR', 'Get off', 'b tool swap']],
  row: [['Escape', 'Menu', 'top1', 'menu'], ['KeyB', 'Bag', 'top2', 'bag']],
  drive: [['KeyW', 'Go', 'gas'], ['KeyS', 'Brake', 'brake'], ['Escape', 'Menu', 'top1', 'menu'], ['KeyV', 'View', 'tool view', 'view'], ['KeyH', 'Horn', 'tool horn', 'horn'], ['Space', 'Park', 'tool park', 'park'], ['KeyC', 'Cruise', 'tool cruise', 'cruise'], ['KeyT', 'Song', 'tool song', 'song'], ['KeyT', 'Tip', 'tool tip', 'tip']],
};

/**
 * On-screen controls for phones and tablets: a floating stick in the bottom left corner, drag
 * anywhere else to look, and buttons that stand in for keys. They appear on the first touch and
 * step aside again if a keyboard is used.
 */
export class TouchControls {
  private root = document.createElement('div');
  private stick = document.createElement('div');
  private knob = document.createElement('i');
  private buttons = document.createElement('div');
  private stickId: number | null = null;
  private lookId: number | null = null;
  private origin = { x: 0, y: 0 };
  private lookAt = { x: 0, y: 0 };
  private lookFrom = { x: 0, y: 0, at: 0 };
  private mode: Mode | null = null;
  /** The view was tapped, or a button that isn't a pedal. */
  onStir: () => void = () => {};
  private heldKeys = new Set<string>();

  constructor(private input: Input, canvas: HTMLElement, prompt: HTMLElement) {
    this.root.id = 'touch';
    this.stick.className = 'stick';
    this.stick.append(this.knob);
    this.root.append(this.stick, this.buttons);
    document.body.append(this.root);

    if (matchMedia('(pointer: coarse)').matches) this.enable(true);
    addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') this.enable(true); }, true);
    addEventListener('keydown', () => this.enable(false));
    addEventListener('contextmenu', (e) => { if (this.input.touch) e.preventDefault(); });
    addEventListener('blur', () => this.releaseAll());
    document.addEventListener('visibilitychange', () => this.releaseAll());

    canvas.addEventListener('pointerdown', (e) => this.begin(e));
    canvas.addEventListener('pointermove', (e) => this.drag(e));
    for (const type of ['pointerup', 'pointercancel'] as const) canvas.addEventListener(type, (e) => this.end(e));

    // The prompt itself is the interact button.
    // Tapping the clock opens the options, where you can rest until later
    document.getElementById('clock')!.addEventListener('pointerdown', (e) => { if (this.input.touch) { e.preventDefault(); this.input.tap('KeyO'); } });
    // Tapping the quest note opens the list, to follow another
    document.getElementById('tasks')!.addEventListener('pointerdown', (e) => { if (this.input.touch) { e.preventDefault(); this.input.tap('KeyL'); } });
    // Held down like a key, for things nobody should do by accident
    const hold = document.getElementById('hold')!;
    hold.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch') return;
      e.preventDefault(); hold.setPointerCapture(e.pointerId);
      this.heldKeys.add('KeyX'); this.input.press('KeyX');
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) hold.addEventListener(type, () => { if (this.heldKeys.delete('KeyX')) this.input.release('KeyX'); });
    prompt.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch') return;
      e.preventDefault();
      this.input.tap(prompt.classList.contains('note') ? 'KeyR' : 'KeyE');
    });
  }

  setMode(mode: Mode) {
    if (mode === this.mode) return;
    const wheelChange = atWheel(mode) || atWheel(this.mode);
    this.mode = mode;
    this.releaseKeys();
    // Picking something up mid-stride shouldn't interrupt walking; getting in or out should.
    if (wheelChange) this.releaseStick();
    this.stick.classList.toggle('steer', atWheel(mode));
    this.buttons.replaceChildren(...BUTTONS[mode].map((b) => this.button(...b)));
  }

  private enable(on: boolean) {
    if (this.input.touch === on) return;
    this.input.touch = on;
    document.body.classList.toggle('touch', on);
    if (!on) this.releaseAll();
  }

  private button(key: string, label: string, style: string, picture?: keyof typeof BUTTON_ICONS) {
    const b = document.createElement('button');
    b.className = style;
    b.setAttribute('aria-label', label);
    if (picture) b.innerHTML = BUTTON_ICONS[picture];
    if (!style.startsWith('top')) b.append(Object.assign(document.createElement('span'), { textContent: label }));
    const pedal = style === 'gas' || style === 'brake';
    b.tabIndex = -1;
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      b.classList.add('on');
      if (!pedal) this.onStir();
      this.heldKeys.add(key);
      this.input.press(key);
    });
    const up = () => {
      b.classList.remove('on');
      if (this.heldKeys.delete(key)) this.input.release(key);
    };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(type, up);
    return b;
  }

  private begin(e: PointerEvent) {
    if (e.pointerType !== 'touch') return;
    e.preventDefault();
    if (this.stickId === null && inCorner(e.clientX, e.clientY)) {
      this.stickId = e.pointerId;
      this.origin = { x: e.clientX, y: e.clientY };
      this.stick.classList.add('on');
      this.stick.style.left = `${e.clientX}px`;
      this.stick.style.top = `${e.clientY}px`;
      this.moveStick(0, 0);
    } else if (this.lookId === null) {
      this.lookId = e.pointerId;
      this.lookAt = { x: e.clientX, y: e.clientY };
      this.lookFrom = { ...this.lookAt, at: e.timeStamp };
    }
  }

  private drag(e: PointerEvent) {
    if (e.pointerId === this.stickId) this.moveStick(e.clientX - this.origin.x, e.clientY - this.origin.y);
    else if (e.pointerId === this.lookId) {
      this.input.addLook((e.clientX - this.lookAt.x) * LOOK_GAIN, (e.clientY - this.lookAt.y) * LOOK_GAIN);
      this.lookAt = { x: e.clientX, y: e.clientY };
    }
  }

  private end(e: PointerEvent) {
    if (e.pointerId === this.stickId) this.releaseStick();
    else if (e.pointerId === this.lookId) {
      this.lookId = null;
      const { x, y, at } = this.lookFrom;
      if (e.type === 'pointerup' && e.timeStamp - at < TAP && Math.hypot(e.clientX - x, e.clientY - y) < STRAY) this.onStir();
    }
  }

  private moveStick(dx: number, dy: number) {
    const steering = atWheel(this.mode);
    if (steering) dy = 0; // pedals do the rest
    const length = Math.hypot(dx, dy), k = length > RADIUS ? RADIUS / length : 1;
    this.knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
    const push = Math.min(1, length / RADIUS), amount = push < DEAD ? 0 : (push - DEAD) / (1 - DEAD);
    const scale = length ? amount / length : 0;
    this.input.setStick(dx * scale, -dy * scale, !steering && push > RUN);
  }

  private releaseStick() {
    this.stickId = null;
    this.stick.classList.remove('on');
    this.stick.style.left = this.stick.style.top = this.knob.style.transform = '';
    this.input.setStick(0, 0, false);
  }
  private releaseKeys() {
    for (const key of this.heldKeys) this.input.release(key);
    this.heldKeys.clear();
  }
  private releaseAll() {
    this.releaseKeys();
    this.releaseStick();
    this.lookId = null;
    for (const b of this.buttons.children) b.classList.remove('on');
  }
}
