import { BoxGeometry, type BufferGeometry, CircleGeometry, ConeGeometry, CylinderGeometry, Group, type Material, Mesh, MeshStandardMaterial, SphereGeometry } from 'three';

const mat = (color: string, roughness = 0.45) => new MeshStandardMaterial({ color, roughness });
const eyes = (put: Put, x: number, y: number, z: number, r = 0.0035) => { const dark = mat('#1c1b1a', 0.3); for (const k of [-1, 1]) put(new SphereGeometry(r, 8, 6), dark, k * x, y, z); };
type Put = (g: BufferGeometry, m: Material, x: number, y: number, z: number, rx?: number, rz?: number) => void;

/** Each stands on nothing in particular, a few centimetres high, looking back into the cab at whoever is driving. */
const MAKE: Record<string, (put: Put) => void> = {
  'toy-daruma': (p) => {
    p(new SphereGeometry(0.028, 18, 14).scale(1, 1.06, 0.95), mat('#c5322a'), 0, 0.028, 0); p(new SphereGeometry(0.0185, 14, 10).scale(1, 0.85, 0.5), mat('#f1e4cc'), 0, 0.036, 0.02);
    p(new CircleGeometry(0.0055, 12), mat('#fffdf6'), -0.0075, 0.039, 0.0298); p(new CircleGeometry(0.0055, 12), mat('#fffdf6'), 0.0075, 0.039, 0.0298); p(new CircleGeometry(0.0028, 10), mat('#1c1b1a'), -0.0075, 0.039, 0.0302);
    for (const k of [-1, 1]) p(new BoxGeometry(0.011, 0.0028, 0.002), mat('#1c1b1a'), k * 0.008, 0.047, 0.028, 0, k * 0.35); p(new BoxGeometry(0.02, 0.003, 0.002), mat('#d9a93c'), 0, 0.012, 0.0235, 0.4);
  },
  'toy-frog': (p) => { const green = mat('#6aa84a'); p(new SphereGeometry(0.026, 16, 12).scale(1, 0.72, 0.95), green, 0, 0.018, 0); p(new SphereGeometry(0.021, 14, 10).scale(1, 0.72, 0.9), green, 0, 0.036, 0.006); for (const k of [-1, 1]) { p(new SphereGeometry(0.0085, 10, 8), green, k * 0.012, 0.051, 0.008); p(new SphereGeometry(0.009, 10, 8).scale(1, 0.6, 1.4), green, k * 0.023, 0.007, 0.016); } eyes(p, 0.012, 0.052, 0.0155, 0.0038); p(new SphereGeometry(0.019, 14, 10).scale(0.85, 0.7, 0.5), mat('#e9efc9'), 0, 0.02, 0.018); },
  'toy-truck': (p) => {
    const white = mat('#efeee6'), green = mat('#3f7a56'), dark = mat('#26282a', 0.8);
    p(new BoxGeometry(0.036, 0.034, 0.028), white, 0, 0.031, 0.022); p(new BoxGeometry(0.032, 0.014, 0.002), mat('#35505c', 0.1), 0, 0.037, 0.0365); p(new BoxGeometry(0.037, 0.005, 0.029), green, 0, 0.022, 0.022);
    p(new BoxGeometry(0.037, 0.004, 0.046), white, 0, 0.018, -0.016); for (const k of [-1, 1]) p(new BoxGeometry(0.002, 0.011, 0.046), white, k * 0.0175, 0.024, -0.016); p(new BoxGeometry(0.037, 0.011, 0.002), white, 0, 0.024, -0.038);
    for (const k of [-1, 1]) for (const z of [0.021, -0.021]) p(new CylinderGeometry(0.0075, 0.0075, 0.007, 14), dark, k * 0.0155, 0.0075, z, 0, Math.PI / 2); for (const k of [-1, 1]) p(new CircleGeometry(0.0032, 10), mat('#f7e7b0', 0.2), k * 0.012, 0.024, 0.0368);
  },
  'toy-onigiri': (p) => { p(new CylinderGeometry(0.031, 0.031, 0.021, 3, 1).rotateX(Math.PI / 2).rotateZ(Math.PI), mat('#f7f4ea', 0.85), 0, 0.0185, 0); p(new BoxGeometry(0.021, 0.02, 0.0225), mat('#27332a', 0.7), 0, 0.011, 0); eyes(p, 0.007, 0.027, 0.0112, 0.0024); for (const k of [-1, 1]) p(new CircleGeometry(0.0026, 10), mat('#e79a8c'), k * 0.0115, 0.0235, 0.0114); },
  'toy-squid': (p) => { const pink = mat('#e8b7ad'); p(new ConeGeometry(0.0185, 0.05, 16), pink, 0, 0.054, 0); p(new SphereGeometry(0.0185, 14, 10), pink, 0, 0.029, 0); p(new ConeGeometry(0.026, 0.018, 4).scale(1, 1, 0.3), pink, 0, 0.07, 0); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.4; p(new CylinderGeometry(0.0035, 0.0028, 0.024, 7), pink, Math.sin(a) * 0.013, 0.0115, Math.cos(a) * 0.013, Math.cos(a) * -0.3, Math.sin(a) * 0.3); } eyes(p, 0.0075, 0.031, 0.0165, 0.0038); },
  'star-stone': (p) => {
    p(new CylinderGeometry(0.03, 0.033, 0.009, 24), mat('#7a5236', 0.6), 0, 0.0045, 0);
    const g = new SphereGeometry(0.023, 11, 8).toNonIndexed(), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const [x, y, z] = [q.getX(i), q.getY(i), q.getZ(i)], k = 1 + 0.16 * Math.sin(x * 190 + 1) * Math.cos(y * 160) + 0.1 * Math.sin(z * 260); q.setXYZ(i, x * k * 1.2, y * k * 0.86, z * k); }
    g.computeVertexNormals(); p(g, new MeshStandardMaterial({ color: '#2b2826', roughness: 0.38, metalness: 0.45, flatShading: true }), 0, 0.027, 0);
  },
  'tea-tin': (p) => {
    p(new CylinderGeometry(0.021, 0.021, 0.046, 26), mat('#3f6b46', 0.4), 0, 0.023, 0); p(new CylinderGeometry(0.0222, 0.0222, 0.013, 26), mat('#2f5236', 0.35), 0, 0.048, 0); p(new CylinderGeometry(0.0215, 0.0215, 0.02, 14, 1, true, -0.55, 1.1), mat('#f3ecd8', 0.8), 0, 0.021, 0);
    p(new SphereGeometry(0.0055, 10, 6).scale(0.55, 1.15, 0.2), mat('#6f9c45', 0.7), 0, 0.021, 0.0215);
  },
  'race-cup': (p) => {
    const brass = new MeshStandardMaterial({ color: '#d2a03a', roughness: 0.28, metalness: 0.6 }); p(new CylinderGeometry(0.017, 0.02, 0.012, 20), mat('#4a3426', 0.5), 0, 0.006, 0); p(new CylinderGeometry(0.0045, 0.009, 0.016, 14), brass, 0, 0.02, 0);
    p(new CylinderGeometry(0.0205, 0.0085, 0.028, 22), brass, 0, 0.042, 0); p(new CylinderGeometry(0.022, 0.022, 0.003, 22), brass, 0, 0.0565, 0); for (const k of [-1, 1]) p(new SphereGeometry(0.0085, 10, 8).scale(0.9, 1.25, 0.3), brass, k * 0.0215, 0.045, 0);
  },
  'snow-light': (p) => {
    p(new CylinderGeometry(0.018, 0.0235, 0.046, 22), new MeshStandardMaterial({ color: '#e6eef6', roughness: 0.25, emissive: '#ff9a4a', emissiveIntensity: 0.22 }), 0, 0.026, 0); p(new CylinderGeometry(0.027, 0.029, 0.006, 24), mat('#5b4433', 0.6), 0, 0.003, 0);
    const hot = new MeshStandardMaterial({ color: '#ffd9a0', emissive: '#ff9d3f', emissiveIntensity: 1.5 }); p(new BoxGeometry(0.014, 0.014, 0.004), hot, 0, 0.014, 0.0215); p(new CylinderGeometry(0.007, 0.007, 0.004, 14).rotateX(Math.PI / 2), hot, 0, 0.021, 0.021);
  },
  'toy-duck': (p) => { const yellow = mat('#f2c230', 0.35); p(new SphereGeometry(0.025, 16, 12).scale(0.9, 0.72, 1.15), yellow, 0, 0.018, -0.004); p(new SphereGeometry(0.0165, 14, 12), yellow, 0, 0.044, 0.01); p(new ConeGeometry(0.0095, 0.016, 8), yellow, 0, 0.028, -0.031, -0.9); p(new SphereGeometry(0.0075, 10, 8).scale(1.25, 0.45, 1.2), mat('#e2762a'), 0, 0.041, 0.0265); eyes(p, 0.0085, 0.049, 0.0228, 0.0026); },
};
/** Where each has settled along the dashboard, on the passenger's side of the dials. */
const PLACE: Record<string, [number, number]> = { 'toy-duck': [0.01, 1.35], 'toy-squid': [0.1, 1.42], 'toy-daruma': [0.29, 1.36], 'toy-frog': [0.37, 1.35], 'toy-truck': [0.455, 1.355], 'toy-onigiri': [0.54, 1.35], 'star-stone': [0.195, 1.33], 'snow-light': [0.105, 1.335], 'tea-tin': [0.245, 1.345], 'race-cup': [0.42, 1.425] };

export function buildToys(worn: string[]) {
  const all = new Group();
  for (const [id, [x, z]] of Object.entries(PLACE)) {
    if (!worn.includes(id)) continue;
    const g = new Group(); g.position.set(x, 1.1, z); g.rotation.y = Math.PI + 0.25 + x * 0.5; g.scale.setScalar(1.25);
    MAKE[id]((geo, m, px, y, pz, rx = 0, rz = 0) => { const q = new Mesh(geo, m); q.position.set(px, y, pz); q.rotation.set(rx, 0, rz); g.add(q); });
    all.add(g);
  }
  return all;
}

/** The Plough, the W, Orion and some loose change, stuck on the roof lining. x across, z forward, and how big. */
const STARS: [number, number, number][] = [
  [-0.5, 0.92, 1.4], [-0.42, 0.88, 1.3], [-0.36, 0.83, 1.2], [-0.29, 0.79, 1.1], [-0.27, 0.71, 1.3], [-0.17, 0.72, 1.2], [-0.16, 0.81, 1.4],
  [0.16, 0.95, 1.2], [0.22, 0.88, 1.3], [0.28, 0.94, 1.2], [0.35, 0.89, 1.2], [0.4, 0.97, 1.1],
  [0.28, 0.72, 1.6], [0.44, 0.7, 1.2], [0.34, 0.63, 1], [0.365, 0.625, 1], [0.39, 0.62, 1], [0.31, 0.53, 1.2], [0.47, 0.52, 1.6],
  [-0.48, 0.6, 0.8], [-0.36, 0.55, 1], [-0.1, 0.56, 0.9], [0.05, 0.63, 0.8], [0.02, 0.9, 1], [-0.02, 0.76, 0.7], [0.12, 0.5, 0.8], [-0.24, 0.95, 0.8],
];
export function buildStars(y: number) {
  const m = new MeshStandardMaterial({ color: '#d8e8b8', emissive: '#b9ef9a', emissiveIntensity: 0.55, roughness: 0.6 }), g = new Group();
  for (const [x, z, s] of STARS) {
    const five = new CircleGeometry(0.0095 * s, 10), p = five.attributes.position;
    for (let i = 2; i < p.count; i += 2) p.setXY(i, p.getX(i) * 0.45, p.getY(i) * 0.45);
    const q = new Mesh(five, m); q.rotation.set(Math.PI / 2, 0, x * 7 + z * 11); q.position.set(x, y, z); g.add(q);
  }
  return g;
}
