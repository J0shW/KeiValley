// Bench for checking one sculpt at a time: look.html?real-genzo
import { Vector3 } from 'three';
import { Stage } from './stage';
import { unpack } from './model';
const all = import.meta.glob('./data/*.ts'), st = new Stage(document.querySelector('canvas')!), k = location.search.slice(1);
st.size(innerWidth, innerHeight);
if (k === 'truck') st.park();
else if (k.startsWith('carved')) { const m = await import('./carved'); const a = m.carve(k.split('-')[1] as never); st.scene.add(a.group); (window as any).actor = a; }
else { const p = ((await all[`./data/${k}.ts`]()) as any).default, a = await unpack(p, k.startsWith('cute')); a.blink(0); st.scene.add(a.group); (window as any).actor = a; }
Object.assign(window, { shot: (e: number[], t: number[], fov = 24) => { st.camera.fov = fov; st.camera.updateProjectionMatrix(); st.go(new Vector3(...e), new Vector3(...t), true); st.render(0); }, ready: true });
