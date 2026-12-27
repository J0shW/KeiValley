import { BoxGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial, PlaneGeometry, SphereGeometry, TorusGeometry, type BufferGeometry, type Material } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeByMaterial } from '../core/merge';
import { canvasTexture, JP_FONT } from '../world/textures';

/** How much of the front of the bed it takes, measured from its own middle: half width, height, half length. */
export const OVEN = { half: [0.6, 0.36, 0.33] as const, chimney: [0.42, 1.52, 0.2] as const, lantern: [-0.5, 1.02, -0.42] as const };

const banner = (w: number, h: number, bg: string, fg: string) => canvasTexture(w, h, (g) => {
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.strokeStyle = fg; g.lineWidth = h * 0.035; g.strokeRect(h * 0.06, h * 0.06, w - h * 0.12, h - h * 0.12);
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${h * 0.62}px ${JP_FONT}`;
  g.fillText('石焼き芋', w / 2, h * 0.54, w * 0.88);
});
let mats: Record<'iron' | 'brick' | 'wood' | 'red' | 'sign' | 'ember' | 'paper' | 'tin' | 'stone' | 'skin' | 'black', Material> | null = null;
function materials() {
  return (mats ??= {
    iron: new MeshStandardMaterial({ color: '#3b3937', roughness: 0.62, metalness: 0.45 }), brick: new MeshStandardMaterial({ color: '#8a5a45', roughness: 0.95 }), wood: new MeshStandardMaterial({ color: '#8f6b47', roughness: 0.85 }),
    red: new MeshStandardMaterial({ color: '#b5382b', roughness: 0.75, side: 2 }), sign: new MeshStandardMaterial({ map: banner(640, 160, '#b5382b', '#fbf1d8'), roughness: 0.8 }),
    ember: new MeshStandardMaterial({ color: '#5a1c0c', emissive: '#ff6a22', emissiveIntensity: 1.5 }), paper: new MeshStandardMaterial({ color: '#d9482f', emissive: '#ff5a2c', emissiveIntensity: 0.75, roughness: 0.8 }),
    tin: new MeshStandardMaterial({ color: '#a3a7a6', roughness: 0.45, metalness: 0.6 }), stone: new MeshStandardMaterial({ color: '#4c4a48', roughness: 1 }), skin: new MeshStandardMaterial({ color: '#7c3550', roughness: 0.85 }), black: new MeshStandardMaterial({ color: '#201d1b', roughness: 0.7 }),
  });
}

/** Hot stones over a wood fire, with a roof, a chimney and a red lantern. Stands on its own feet, origin at the bottom. */
export function buildOven() {
  const g = new Group(), m = materials(), [hw, , hl] = OVEN.half, w = hw * 2, l = hl * 2;
  const add = (geo: BufferGeometry, mat: Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => { const o = new Mesh(geo, mat); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  add(new RoundedBoxGeometry(w, 0.09, l, 2, 0.01), m.wood, 0, 0.045, 0);
  add(new RoundedBoxGeometry(w - 0.06, 0.34, l - 0.06, 2, 0.015), m.brick, 0, 0.26, 0);
  add(new RoundedBoxGeometry(w - 0.02, 0.2, l - 0.02, 2, 0.02), m.iron, 0, 0.53, 0);
  // The bed of stones, and what's on it
  add(new BoxGeometry(w - 0.12, 0.02, l - 0.12), m.stone, 0, 0.635, 0);
  for (let i = 0; i < 44; i++) add(new SphereGeometry(0.03 + (i % 4) * 0.006, 6, 4).scale(1, 0.6, 1), m.stone, (((i * 37) % 100) / 100 - 0.5) * (w - 0.18), 0.645, (((i * 61) % 100) / 100 - 0.5) * (l - 0.16));
  for (let i = 0; i < 9; i++) add(new SphereGeometry(0.042, 9, 7).scale(2.3, 0.9, 1), m.skin, -0.4 + (i % 5) * 0.155, 0.685, -0.17 + Math.floor(i / 5) * 0.17 + (i % 2) * 0.03, 0, 0.5 + ((i * 7) % 5) * 0.32);
  // Fire doors on both sides and at the back, so it glows whichever way you come at it
  for (const s of [-1, 1]) { add(new RoundedBoxGeometry(0.03, 0.17, 0.27, 1, 0.006), m.iron, s * (hw - 0.02), 0.25, 0); add(new BoxGeometry(0.012, 0.075, 0.19), m.ember, s * (hw - 0.004), 0.24, 0); }
  add(new RoundedBoxGeometry(0.36, 0.18, 0.03, 1, 0.006), m.iron, 0.16, 0.25, -hl + 0.02); add(new BoxGeometry(0.27, 0.085, 0.012), m.ember, 0.16, 0.24, -hl + 0.003);
  // Posts, roof, and the name on every side people might be standing
  for (const x of [-1, 1]) for (const z of [-1, 1]) add(new BoxGeometry(0.03, 0.66, 0.03), m.wood, x * (hw - 0.03), 0.93, z * (hl - 0.03));
  for (const s of [-1, 1]) add(new RoundedBoxGeometry(0.72, 0.025, l + 0.2, 1, 0.006), m.red, s * 0.33, 1.34, 0, 0, 0, -s * 0.3);
  add(new BoxGeometry(0.06, 0.03, l + 0.22), m.wood, 0, 1.45, 0);
  add(new PlaneGeometry(w + 0.06, 0.28), m.sign, 0, 1.1, -hl - 0.03, 0, Math.PI); add(new BoxGeometry(w + 0.08, 0.3, 0.014), m.wood, 0, 1.1, -hl - 0.021);
  for (const s of [-1, 1]) { add(new PlaneGeometry(l + 0.08, 0.2), m.sign, s * (hw + 0.03), 1.13, 0, 0, s * Math.PI / 2); add(new BoxGeometry(0.014, 0.22, l + 0.1), m.wood, s * (hw + 0.021), 1.13, 0); }
  // Chimney with a hat
  const [cx, top, cz] = OVEN.chimney;
  add(new CylinderGeometry(0.05, 0.05, top - 0.62, 14), m.tin, cx, (top + 0.62) / 2, cz); add(new CylinderGeometry(0.008, 0.095, 0.06, 14), m.tin, cx, top + 0.06, cz); add(new TorusGeometry(0.052, 0.006, 6, 16).rotateX(Math.PI / 2), m.iron, cx, 1.0, cz);
  const [lx, ly, lz] = OVEN.lantern;
  add(new SphereGeometry(0.085, 14, 10).scale(1, 1.4, 1), m.paper, lx, ly - 0.14, lz); for (const s of [-1, 1]) add(new CylinderGeometry(0.048, 0.048, 0.022, 12), m.black, lx, ly - 0.14 + s * 0.118, lz);
  mergeByMaterial(g);
  return g;
}

/** One of them, split and steaming, in a twist of newspaper. */
export function hotPotato() {
  const g = new Group(), m = materials(), yellow = new MeshStandardMaterial({ color: '#f0b93f', roughness: 0.7 }), news = new MeshStandardMaterial({ color: '#dcd8ca', roughness: 0.95, side: 2 });
  g.add(new Mesh(new SphereGeometry(0.03, 10, 8).scale(1, 2.1, 1).translate(0, 0.03, 0), m.skin), new Mesh(new SphereGeometry(0.027, 9, 6).scale(1, 0.55, 1).translate(0, 0.083, 0), yellow), new Mesh(new CylinderGeometry(0.044, 0.024, 0.095, 9, 1, true).translate(0, -0.005, 0), news));
  g.position.set(0, -0.075, 0.03); g.userData.level = true;
  return g;
}
