/** Keyboard, mouse and on-screen control state. Presses are edge-triggered and cleared once per frame. */
export class Input {
  private down = new Set<string>();
  private pressed = new Set<string>();
  private lookX = 0;
  private lookY = 0;
  private wheelDelta = 0;
  private dragging = false;
  private stick = { x: 0, y: 0, run: false };
  /** Being played with fingers; set by TouchControls. */
  touch = false;

  constructor(private element: HTMLElement) {
    addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey) return;
      if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.down.add(e.code);
    });
    addEventListener('keyup', (e) => this.down.delete(e.code));
    addEventListener('blur', () => this.down.clear());

    // Pointer lock when available, click-drag as a fallback.
    element.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') return;
      this.dragging = true;
      this.lockPointer();
    });
    addEventListener('pointerup', () => (this.dragging = false));
    addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch' || (!this.locked && !this.dragging)) return;
      // Some browsers emit a huge bogus delta right after locking.
      if (Math.abs(e.movementX) > 300 || Math.abs(e.movementY) > 300) return;
      this.lookX += e.movementX;
      this.lookY += e.movementY;
    });
    element.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.wheelDelta += Math.sign(e.deltaY);
    }, { passive: false });
  }

  get locked() { return document.pointerLockElement === this.element; }

  lockPointer() {
    if (this.locked || this.touch) return;
    try {
      const p = this.element.requestPointerLock() as unknown as Promise<void> | undefined;
      p?.catch?.(() => {});
    } catch { /* drag-look still works */ }
  }

  held(...codes: string[]) { return codes.some((c) => this.down.has(c)); }
  hit(code: string) { return this.pressed.has(code); }

  // ---- fed by the on-screen controls ----
  press(code: string) { this.pressed.add(code); this.down.add(code); }
  release(code: string) { this.down.delete(code); }
  tap(code: string) { this.pressed.add(code); }
  addLook(x: number, y: number) { this.lookX += x; this.lookY += y; }
  setStick(x: number, y: number, run: boolean) { this.stick = { x, y, run }; }

  get sprint() { return this.stick.run || this.held('ShiftLeft', 'ShiftRight'); }

  /** +x is right, +y is forward. */
  get moveX() { return (this.held('KeyD', 'ArrowRight') ? 1 : 0) - (this.held('KeyA', 'ArrowLeft') ? 1 : 0) + this.stick.x; }
  get moveY() { return (this.held('KeyW', 'ArrowUp') ? 1 : 0) - (this.held('KeyS', 'ArrowDown') ? 1 : 0) + this.stick.y; }

  takeLook() {
    const r = { x: this.lookX, y: this.lookY };
    this.lookX = this.lookY = 0;
    return r;
  }
  takeWheel() {
    const w = this.wheelDelta;
    this.wheelDelta = 0;
    return w;
  }
  endFrame() { this.pressed.clear(); }
}
