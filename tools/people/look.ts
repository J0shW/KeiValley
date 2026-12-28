/** Bench for looking at bodies: /tools/people/look.html?genzo,haru&do=wave&far=1 under `npm run dev`. */
import { ACESFilmicToneMapping, CircleGeometry, Color, DirectionalLight, HemisphereLight, Mesh, MeshStandardMaterial, PCFShadowMap, PerspectiveCamera, PMREMGenerator, Scene, Vector3, WebGLRenderer } from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { BATHER, CAST, YOU } from '../../src/people/cast';
import { CROWD } from '../../src/people/crowd';
import { bodyFor, WEARS } from '../../src/people/wardrobe';
import { propFor } from '../../src/people/props';
import { CharacterModel, type Doing, type Pose } from '../../src/player/CharacterModel';

const [names, ...more] = location.search.slice(1).split('&'), q = new URLSearchParams(more.join('&')), ids = names === 'all' || !names ? ['you', ...CAST.map((c) => c.id)] : names.split(',');
const r = new WebGLRenderer({ canvas: document.getElementById('c') as HTMLCanvasElement, antialias: true }), scene = new Scene(), camera = new PerspectiveCamera(30, 1, 0.05, 60), orbit = new OrbitControls(camera, r.domElement);
r.toneMapping = ACESFilmicToneMapping; r.toneMappingExposure = 0.82; r.shadowMap.enabled = true; r.shadowMap.type = PCFShadowMap;
scene.background = new Color('#a9b8b4'); scene.environment = new PMREMGenerator(r).fromScene(new RoomEnvironment()).texture; scene.environmentIntensity = 0.55;
const sun = new DirectionalLight('#fff0d8', 2.6); sun.position.set(-3, 5, 4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.012; Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 5, bottom: -5 });
const floor = new Mesh(new CircleGeometry(20, 40).rotateX(-Math.PI / 2), new MeshStandardMaterial({ color: '#8d9a92' })); floor.receiveShadow = true;
scene.add(sun, new HemisphereLight('#dfe8ee', '#9a866c', 0.8), floor);
const doing = (q.get('do') ?? 'idle') as Doing, gap = +(q.get('gap') ?? 0.85), row = +(q.get('row') ?? 10);
const pose: Pose = { speed: +(q.get('speed') ?? 0), grounded: true, rising: 0, carrying: q.has('carry'), seated: q.has('seated'), steer: 0, doing, talking: q.has('talk') ? 1 : 0, umbrella: q.has('umbrella') };
const people = ids.map((id, i) => { const m = new CharacterModel(id, id === 'you' ? YOU : id === 'bather' ? BATHER : WEARS.find((w) => bodyFor(w.id) === id)?.look ?? (CROWD[id as keyof typeof CROWD] ?? CAST.find((c) => c.id === id)!).look), n = Math.min(row, ids.length); m.group.position.set(((i % row) - (n - 1) / 2) * gap, 0, -Math.floor(i / row) * 1.6); m.group.rotation.y = +(q.get('turn') ?? 0); scene.add(m.group); if (doing !== 'idle') m.hold(propFor(doing)); return m; });
const run = (s: number) => { for (let t = 0; t < s; t += 1 / 30) for (const m of people) m.update(1 / 30, pose); };
const size = () => { r.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
addEventListener('resize', size); size(); camera.position.set(0.3, 1.3, 2 + ids.length); orbit.target.set(0, 0.85, 0);
await Promise.all(people.flatMap((m) => [m.sketch(), m.refine()]));
for (const m of people) m.detail(q.has('far') ? 99 : 0);
run(1.2);
/** One still, for tests. */
const shot = (eye: number[], at: number[], fov = 30) => { camera.fov = fov; size(); camera.position.set(...(eye as [number, number, number])); orbit.target.set(...(at as [number, number, number])); orbit.update(); r.render(scene, camera); };
/** The wardrobe's pictures: open with `?<bodies>&still&gap=4` and save what this gives for each, as src/people/outfits/<wear>.webp. */
const picture = (i: number) => { r.setPixelRatio(1); r.setSize(216, 288, false); camera.fov = 13.6; camera.aspect = 0.75; camera.updateProjectionMatrix(); const x = people[i].group.position.x; camera.position.set(x + 1.3, 1.35, 4.4); camera.lookAt(x, 1.26, 0); r.render(scene, camera); return r.domElement.toDataURL('image/webp', 0.86); };
Object.assign(window, { picture, propFor, people, shot, run, Vector3 });
if (!q.has('still')) r.setAnimationLoop(() => { run(1 / 60); orbit.update(); r.render(scene, camera); });
