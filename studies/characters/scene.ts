// Bench: one still of the island. scene.html?s=carved&l=day&p=yard&m=1
import { ACESFilmicToneMapping, Group, PCFShadowMap, Vector3, WebGLRenderer } from 'three';
import { carve } from './carved';
import { unpack, type Packed, type Who } from './model';
import { PLACES, World, type Light, type Spot } from './world';

const q = new URLSearchParams(location.search), style = q.get('s') ?? 'carved', spot = (q.get('p') ?? 'yard') as Spot, t0 = performance.now();
const r = new WebGLRenderer({ canvas: document.getElementById('c') as HTMLCanvasElement, antialias: true, alpha: true });
r.toneMapping = ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = PCFShadowMap; r.setSize(innerWidth, innerHeight);
const w = new World(r, false), t1 = performance.now();
w.light((q.get('l') ?? 'day') as Light); w.visit(spot);
const load = import.meta.glob('./data/*.ts') as Record<string, () => Promise<{ default: Packed }>>, P = PLACES[spot];
for (const [i, who] of (['genzo', 'haru', 'mika'] as Who[]).entries()) {
  const s = style === 'all' ? ['real', 'cute', 'carved'][i] : style, name = style === 'all' ? 'haru' : who;
  const a = s === 'carved' ? carve(name) : await unpack((await load[`./data/${s}-${name}.ts`]()).default, s === 'cute'), g = new Group(), [x, z, yaw] = P.stand[i];
  g.add(a.group); g.position.set(x, w.ground(x, z), z); g.rotation.y = yaw; if (s === 'cute') g.scale.setScalar(1.12); w.scene.add(g); a.blink(0);
}
const v = (s: number[]) => new Vector3(s[0], w.ground(s[0], s[2]) + s[1], s[2]), k = JSON.parse(q.get('k') ?? 'null');
w.camera.aspect = innerWidth / innerHeight; w.camera.updateProjectionMatrix();
w.go(v(k?.[0] ?? P.eye), v(k?.[1] ?? [P.stand[1][0], 1.05, P.stand[1][1]]), true);
if (q.get('m') === '1') w.match(style === 'cute' ? 'soft' : 'carve');
w.render(0.016); w.render(0.016);
Object.assign(window, { w, done: { build: Math.round(t1 - t0), total: Math.round(performance.now() - t0), tris: r.info.render.triangles, calls: r.info.render.calls } });
