import { ACESFilmicToneMapping, Color, DirectionalLight, Group, HemisphereLight, Mesh, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Scene, ShaderMaterial, ShadowMaterial, SphereGeometry, BackSide, Vector3, WebGLRenderer } from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TruckModel } from '../../src/vehicle/TruckModel';

/** A photographer's corner with the truck in it: same light for every direction, so only the people change. */
export class Stage {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(30, 1, 0.05, 60);
  readonly renderer: WebGLRenderer;
  readonly orbit: OrbitControls;
  readonly truck = new Group();
  sharp = 2;
  private goal: { eye: Vector3; at: Vector3 } | null = null;
  private sun = new DirectionalLight('#ffe6c8', 2.55);

  constructor(canvas: HTMLCanvasElement) {
    const r = (this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }));
    r.toneMapping = ACESFilmicToneMapping; r.toneMappingExposure = 0.86; r.shadowMap.enabled = true; r.shadowMap.type = PCFShadowMap;
    const o = (this.orbit = new OrbitControls(this.camera, canvas));
    o.enableDamping = true; o.dampingFactor = 0.09; o.enablePan = false; o.minDistance = 0.55; o.maxDistance = 14; o.minPolarAngle = 0.75; o.maxPolarAngle = 1.56; o.rotateSpeed = 0.7;
    o.addEventListener('start', () => (this.goal = null));
    // A big soft window to the left, a paler wall to the right
    const sky = new Scene();
    sky.add(new Mesh(new SphereGeometry(20, 32, 20), new ShaderMaterial({ side: BackSide, vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 d;void main(){vec3 n=normalize(d);vec3 c=mix(vec3(.20,.16,.12),vec3(.50,.58,.66),smoothstep(-.25,.5,n.y));
      float w=smoothstep(.62,.8,dot(n,normalize(vec3(-.75,.5,.55))));float b=smoothstep(.8,.92,dot(n,normalize(vec3(.95,.3,-.35))));c+=vec3(1.,.93,.82)*w*5.+vec3(.7,.85,1.)*b*3.;gl_FragColor=vec4(c,1.);}` })));
    const pm = new PMREMGenerator(r); this.scene.environment = pm.fromScene(sky, 0.02).texture; this.scene.environmentIntensity = 0.46;
    const s = this.sun; s.position.set(-3.2, 4.6, 4.2); s.target.position.set(0, 0.7, -0.6); s.castShadow = true; s.shadow.mapSize.set(2048, 2048); s.shadow.radius = 4; s.shadow.bias = -0.0002; s.shadow.normalBias = 0.012;
    const c = s.shadow.camera; c.left = -3.4; c.right = 3.4; c.top = 2.6; c.bottom = -2.4; c.near = 1; c.far = 13;
    const rim = new DirectionalLight('#cfe2f2', 1.2); rim.position.set(3.4, 3, -3.2);
    const ground = new Mesh(new PlaneGeometry(30, 30), new ShadowMaterial({ color: '#1c1410', opacity: 0.36 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
    this.scene.add(s, s.target, rim, new HemisphereLight('#eef2f2', '#8a7660', 0.42), ground, this.truck);
    this.camera.position.set(0.4, 1.5, 6);
  }
  park() {
    const t = new TruckModel(); t.update(0);
    for (let i = 0; i < 4; i++) t.setWheel(i, 0.29, i < 2 ? 0.35 : 0, i);
    this.truck.add(t.group); this.truck.position.set(0.1, 0, -1.75); this.truck.rotation.y = -1.13;
    t.group.traverse((o) => { if ((o as { isLight?: boolean }).isLight) o.visible = false; });
  }
  /** Glide to a new view; dragging takes over at once. */
  go(eye: Vector3, at: Vector3, now = false) { if (now) { this.camera.position.copy(eye); this.orbit.target.copy(at); this.goal = null; this.orbit.update(); } else this.goal = { eye, at }; }
  get settled() { return !this.goal; }
  size(w: number, h: number) { this.renderer.setPixelRatio(Math.min(devicePixelRatio, this.sharp)); this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
  render(dt: number) {
    if (this.goal) {
      const k = 1 - Math.exp(-dt * 4.2), { eye, at } = this.goal, t = this.orbit.target, a = new Vector3().subVectors(this.camera.position, t), b = new Vector3().subVectors(eye, at);
      const len = a.length() + (b.length() - a.length()) * k; a.lerp(b, k).setLength(len); t.lerp(at, k); this.camera.position.copy(t).add(a);
      if (this.camera.position.distanceTo(eye) < 0.004) this.goal = null;
    }
    this.orbit.update(); this.renderer.toneMappingExposure = 0.86; this.renderer.render(this.scene, this.camera);
  }
}
export { Color };
