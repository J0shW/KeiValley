import { ACESFilmicToneMapping, Box3, Color, DirectionalLight, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Scene, ShadowMaterial, Vector3, WebGLRenderer, type Object3D } from 'three';
import { THINGS } from './list';
import { lighten } from './light';
import { rough, blend, hue, sheet, skin, step } from './shapes';

const quick = location.search.includes('quick'), SIZE = quick ? 256 : 512, TIMES = quick ? 12 : 30;
const r = new WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true, premultipliedAlpha: true });
r.setSize(SIZE, SIZE); r.shadowMap.enabled = true; r.toneMapping = ACESFilmicToneMapping; r.toneMappingExposure = 0.92; document.body.append(r.domElement);
/** A dim, warm room with a paper screen to one side, and a little light back off the wall on the other. */
function room() {
  const s = new Scene(); s.background = new Color(0.16, 0.13, 0.11);
  const pane = (c: [number, number, number], w: number, h: number, x: number, y: number, z: number) => { const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(...c), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  for (const i of [0, 1, 2]) for (const j of [0, 1]) pane([7.5, 6.4, 5], 2.3, 2.9, -7 + i * 1.7, 3.1 + j * 3.1, 3.2 + i * 1.75);
  pane([0.9, 0.95, 1.1], 9, 7, 8, 3, 1); pane([0.5, 0.42, 0.34], 14, 14, 0, 9, -2); pane([0.22, 0.15, 0.1], 20, 20, 0, -6, 0);
  return s;
}
const env = new PMREMGenerator(r).fromScene(room(), 0.015).texture;

const M = new Matrix4(), taken = new Map<string, HTMLCanvasElement>();
/** A picture already taken, to print on something else. */
export const photo = (name: string) => { if (!taken.has(name)) shoot(name, false); return taken.get(name)!; };

/** Old boards, for standing things on. */
function boards() {
  return sheet(420, 420, (u, v, o) => { const x = (u - 0.5) * 14, z = (v - 0.5) * 14, k = ((z / 2.3) % 1 + 1) % 1; o.set(x, -0.05 * (1 - step(0, 0.014, Math.min(k, 1 - k))) + rough(x * 0.5, z * 7) * 0.012, z); },
    (_u, _v, p) => { const plank = Math.floor(p.z / 2.3), k = ((p.z / 2.3) % 1 + 1) % 1, grain = rough(p.x * 0.32 + plank * 7, p.z * 6), fine = rough(p.x * 1.2 + plank, p.z * 24); return blend(blend(blend(hue('#8a6242'), '#5a3a25', 0.45 + grain * 1.1), '#b08a62', Math.max(0, fine) * 0.8), '#1c110b', 1 - step(0, 0.016, Math.min(k, 1 - k))); }, skin({ roughness: 0.78 }));
}
/** One picture. Lit forty times over from a slightly different place each time and averaged, which is what makes the shadows soft. */
function shoot(name: string, wood: boolean) {
  const { make, tip = 0.48, zoom = 1 } = THINGS[name], scene = new Scene(), thing = make(), box = new Box3(), at = new Vector3(), size = new Vector3();
  thing.updateMatrixWorld(true); box.setFromObject(thing, true); box.getSize(size); const k = 2.4 / Math.max(size.x, size.y, size.z); thing.scale.multiplyScalar(k); thing.updateMatrixWorld(true); box.setFromObject(thing, true);
  thing.position.y -= box.min.y; thing.position.x -= (box.min.x + box.max.x) / 2; thing.position.z -= (box.min.z + box.max.z) / 2; thing.updateMatrixWorld(true); box.setFromObject(thing, true); box.getCenter(at);
  scene.add(thing); scene.environment = env; scene.environmentIntensity = 0.8;
  const floor: Object3D = wood ? boards() : new Mesh(new PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new ShadowMaterial({ opacity: 0.55, color: new Color('#120a05') })); floor.receiveShadow = true; if (wood) { floor.rotation.y = 0.28; floor.position.y = -0.005; } scene.add(floor);
  if (wood) scene.background = new Color('#2a1a10');
  const lamp = (c: string, n: number) => { const l = new DirectionalLight(c, n); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); Object.assign(l.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: 0.5, far: 20 }); l.shadow.normalBias = 0.02; l.shadow.bias = -0.0004; l.target.position.copy(at); scene.add(l, l.target); return l; };
  const sun = lamp('#ffd9a6', 2.3), sky = lamp('#d3dcec', 0.75);
  const cam = new PerspectiveCamera(22, 1, 0.1, 60), d = new Vector3(0, Math.sin(tip), Math.cos(tip)), up = new Vector3(0, 1, 0), p = new Vector3();
  // As big as will fit, with a little room round it
  const fit = () => { let most = 0; const lo = new Vector3(9, 9), hi = new Vector3(-9, -9); cam.updateMatrixWorld(true); thing.traverse((o) => { const g = (o as Mesh).geometry?.attributes.position; if (g) for (let i = 0, n = Math.max(1, Math.floor(g.count / 900)); i < g.count; i += n) { p.fromBufferAttribute(g as never, i).applyMatrix4(o.matrixWorld).project(cam); lo.min(p); hi.max(p); } const many = o as InstancedMesh; if (many.isInstancedMesh) for (let i = 0; i < many.count; i += 3) { many.getMatrixAt(i, M); p.set(0, 0.5, 0).applyMatrix4(M).applyMatrix4(o.matrixWorld).project(cam); lo.min(p); hi.max(p); } }); most = Math.max(hi.x - lo.x, hi.y - lo.y) / 2; return { most, cx: (lo.x + hi.x) / 2, cy: (lo.y + hi.y) / 2 }; };
  let far = 9; const look = at.clone();
  for (let i = 0; i < 6; i++) { cam.position.copy(look).addScaledVector(d, far); cam.up.copy(up); cam.lookAt(look); const f = fit(), h = Math.tan((11 * Math.PI) / 180) * far; look.x += f.cx * h; look.addScaledVector(new Vector3(0, Math.cos(tip), -Math.sin(tip)), f.cy * h); far *= f.most / ((wood ? 0.72 : 0.86) * zoom); }
  cam.position.copy(look).addScaledVector(d, far); cam.lookAt(look);
  const gl = r.getContext(), only = new Uint8Array(SIZE * SIZE * 4), px = new Uint8Array(SIZE * SIZE * 4), sum = new Float32Array(SIZE * SIZE * 4);
  for (let i = 0; i < TIMES; i++) {
    const a = i * 2.39996, q = Math.sqrt((i + 0.5) / TIMES), y = 1 - ((i + 0.5) / TIMES) * 0.93, s = Math.sqrt(1 - y * y);
    sun.position.copy(at).add(p.set(-4.6 + Math.cos(a) * q * 1.5, 6 + Math.sin(a) * q * 1.3, 3.4 + Math.sin(a * 1.7) * q * 1.3)); sky.position.copy(at).add(p.set(Math.cos(a) * s * 8, y * 8, Math.sin(a) * s * 8));
    cam.setViewOffset(SIZE, SIZE, Math.cos(a) * 0.4, Math.sin(a) * 0.4, SIZE, SIZE); r.render(scene, cam);
    gl.readPixels(0, 0, SIZE, SIZE, gl.RGBA, gl.UNSIGNED_BYTE, px); for (let j = 0; j < px.length; j++) sum[j] += px[j];
  }
  // Where it's only shadow, it dies away before the edge of the picture
  floor.visible = false; cam.clearViewOffset(); r.render(scene, cam); gl.readPixels(0, 0, SIZE, SIZE, gl.RGBA, gl.UNSIGNED_BYTE, only);
  const c = document.createElement('canvas'); c.width = c.height = SIZE; const x = c.getContext('2d')!, im = x.createImageData(SIZE, SIZE);
  for (let j = 0; j < SIZE; j++) for (let i = 0; i < SIZE; i++) { const f = ((SIZE - 1 - j) * SIZE + i) * 4, t = (j * SIZE + i) * 4, whole = sum[f + 3] / TIMES / 255, body = only[f + 3] / 255, al = wood || whole <= body ? whole : body + (whole - body) * step(0, 0.16, Math.min(i, j, SIZE - 1 - i, SIZE - 1 - j) / SIZE); for (let n = 0; n < 3; n++) im.data[t + n] = whole > 0 ? Math.min(255, sum[f + n] / TIMES / whole) : 0; im.data[t + 3] = al * 255; }
  x.putImageData(im, 0, 0); taken.set(name, c); return c.toDataURL('image/png');
}
/** As small as the game needs it. */
function small(name: string) { const c = document.createElement('canvas'), from = photo(name); let w = SIZE; c.width = c.height = 192; const g = c.getContext('2d')!; g.imageSmoothingQuality = 'high'; let s = from; while (w > 384) { const h = document.createElement('canvas'); h.width = h.height = w /= 2; const q = h.getContext('2d')!; q.imageSmoothingQuality = 'high'; q.drawImage(s, 0, 0, w, w); s = h; } g.drawImage(s, 0, 0, 192, 192); return c.toDataURL('image/webp', 0.86); }
Object.assign(window, { lighten, photo, small, shoot, names: Object.keys(THINGS) });
