// Bench: the three as they are in the game today
import { Vector3 } from 'three';
import { CAST } from '../../src/people/cast';
import { CharacterModel } from '../../src/player/CharacterModel';
import { Stage } from './stage';
const s = new Stage(document.getElementById('view') as HTMLCanvasElement);
const people = (['genzo', 'haru', 'mika'] as const).map((id, i) => { const m = new CharacterModel(CAST.find((c) => c.id === id)!.look); m.sketch(); for (const _ of [...Array(400)]) m.refine(); m.detail(1); m.group.position.x = (i - 1) * 0.88; for (let k = 0; k < 60; k++) m.update(1 / 30, { speed: 0, grounded: true, rising: 0, carrying: false, seated: false, steer: 0 }); s.scene.add(m.group); return m; });
s.size(innerWidth, innerHeight); s.orbit.minDistance = 0.1;
Object.assign(window, { people, shot: (e: number[], a: number[]) => { s.go(new Vector3(...e as [number, number, number]), new Vector3(...a as [number, number, number]), true); s.render(0.016); } });
