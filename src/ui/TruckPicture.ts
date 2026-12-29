import { Color, DirectionalLight, HemisphereLight, Mesh, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Scene, type Group, type WebGLRenderer } from 'three';


/** Your truck as she stands, for looking at while you decide. Drag to walk round her. */
export class TruckPicture {
  readonly root = document.createElement('canvas');
  private scene = new Scene(); private camera = new PerspectiveCamera(20, 2, 0.1, 40); private turn = 2.55; private from: { x: number; turn: number } | null = null;
  constructor(private renderer: WebGLRenderer, private truck: Group) {
    const { root } = this, sun = new DirectionalLight('#fff0d8', 2.7), rim = new DirectionalLight('#bcd4e8', 1), floor = new Mesh(new PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new MeshStandardMaterial({ color: '#b9ab90', roughness: 1 }));
    sun.position.set(3, 6, -4); rim.position.set(-5, 3, 5); this.scene.background = new Color('#cdc0a6'); this.scene.add(new HemisphereLight('#f4f3ec', '#a08a70', 2), sun, rim, floor);
    root.className = 'truck-picture'; root.setAttribute('role', 'img'); root.setAttribute('aria-label', 'Your truck');
    root.onpointerdown = (e) => { this.from = { x: e.clientX, turn: this.turn }; root.setPointerCapture(e.pointerId); };
    root.onpointermove = (e) => { if (!this.from) return; this.turn = this.from.turn - (e.clientX - this.from.x) * 0.012; this.draw(); };
    root.onpointerup = root.onpointercancel = () => { this.from = null; };
  }
  /** Borrows the main canvas for a moment; the next frame paints over it. */
  draw() {
    // As big as it's shown, once it is being shown
    const { truck, renderer: r, camera, root } = this, W = Math.round((root.clientWidth || 360) * 2), H = Math.round((root.clientHeight || 160) * 2); if (root.width !== W || root.height !== H) { root.width = W; root.height = H; camera.aspect = W / H; camera.updateProjectionMatrix(); }
    const home = truck.parent, was = { p: truck.position.clone(), q: truck.quaternion.clone() };
    this.scene.add(truck); truck.position.set(0, 0, 0); truck.rotation.set(0, 0, 0);
    camera.position.set(Math.sin(this.turn) * 8.6, 3.1, Math.cos(this.turn) * 8.6); camera.lookAt(0, 0.82, 0);
    const k = r.getPixelRatio(), cw = r.domElement.width, ch = r.domElement.height, z = Math.min(1, cw / W, ch / H), w = Math.floor(W * z), h = Math.floor(H * z);
    r.setScissorTest(true); r.setViewport(0, 0, w / k, h / k); r.setScissor(0, 0, w / k, h / k);
    r.render(this.scene, camera); root.getContext('2d')!.drawImage(r.domElement, 0, ch - h, w, h, 0, 0, W, H);
    r.setScissorTest(false); r.setViewport(0, 0, cw / k, ch / k);
    truck.position.copy(was.p); truck.quaternion.copy(was.q); home?.add(truck); return root;
  }
}
