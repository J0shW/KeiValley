import { BoxGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial, SphereGeometry, Vector3, type BufferGeometry } from 'three';
import type { Doing } from '../player/CharacterModel';

const mat = (color: string, roughness = 0.8) => new MeshStandardMaterial({ color, roughness });
let made: Partial<Record<Doing, () => Group>> | null = null;

/** A soft ice cream in a cone. The top is separate, since that's the part that goes. */
export function cone(color: string) {
  const group = new Group(), top = new Group(), ice = mat(color, 0.5), wafer = mat('#d9a662', 0.9), put = (to: Group, g: BufferGeometry, m: MeshStandardMaterial) => { const o = new Mesh(g, m); o.castShadow = true; to.add(o); };
  put(group, new CylinderGeometry(0.03, 0.009, 0.1, 14), wafer); put(group, new CylinderGeometry(0.035, 0.032, 0.022, 16).translate(0, 0.055, 0), wafer);
  for (const [r, y] of [[0.037, 0], [0.03, 0.022], [0.021, 0.042], [0.011, 0.06]]) put(top, new SphereGeometry(r, 14, 9).scale(1, 0.52, 1).translate(r * 0.12, y, 0), ice);
  top.position.y = 0.072; group.add(top);
  group.position.set(0.026, -0.1, 0.022); group.userData.level = true; group.userData.tip = 0.3; group.userData.lick = true; group.userData.lip = new Vector3(0, 0.128, -0.022);
  return { group, top };
}

/** What goes in the hand for each bit of business. */
export function propFor(doing: Doing): Group | null {
  made ??= (() => {
    const wood = mat('#a07c4e'), straw = mat('#c9ab63', 1), steel = mat('#8b9296', 0.35), cup = mat('#dfe6e2', 0.3), paper = mat('#f6f1e2', 0.95), dark = mat('#3b3f45', 0.6);
    const make = (parts: [BufferGeometry, MeshStandardMaterial][], tilt = 0) => () => { const g = new Group(); for (const [geo, m] of parts) { const o = new Mesh(geo, m); o.castShadow = true; g.add(o); } g.position.set(0, -0.075, 0.012); g.rotation.x = tilt; return g; };
    const pole = (l: number, y: number, r: number) => new CylinderGeometry(r, r, l, 8).translate(0, y, 0);
    const long = (reach: number, parts: [BufferGeometry, MeshStandardMaterial][]) => () => { const g = make(parts)(); g.position.set(0, 0, 0); g.userData.long = reach; return g; };
    const upright = (make1: () => Group, at: [number, number, number], left = false, lip?: Vector3) => () => { const g = make1(); g.position.set(...at); g.userData.level = true; g.userData.left = left; g.userData.lip = lip; return g; };
    /** A bamboo garden broom: a loose fan of twigs bound to the pole. */
    const twigs = (): [BufferGeometry, MeshStandardMaterial][] => Array.from({ length: 26 }, (_, i) => {
      const a = i * 2.4, r = Math.sqrt((i + 0.5) / 26), l = 0.34 - r * 0.035 + (i % 3) * 0.008;
      return [new CylinderGeometry(0.0055, 0.0025, l, 5).translate(0, -l / 2, 0).rotateZ(Math.cos(a) * r * 0.36).rotateX(-Math.sin(a) * r * 0.16).translate(Math.cos(a) * r * 0.02, -0.9, Math.sin(a) * r * 0.012), straw];
    });
    return {
      // Long tools hang down from the top of the pole, which is where the origin is
      sweep: long(1.24, [[pole(1.0, -0.5, 0.0125), wood], [new CylinderGeometry(0.02, 0.034, 0.16, 12).scale(1, 1, 0.75).translate(0, -0.93, 0), dark], ...twigs()]),
      dig: long(1.2, [[pole(1.2, -0.6, 0.014), wood], [new BoxGeometry(0.16, 0.012, 0.21).rotateX(0.35).translate(0, -1.17, -0.09), steel]]),
      drink: upright(make([[new CylinderGeometry(0.031, 0.026, 0.075, 16), cup]]), [0.039, -0.1, 0.004], false, new Vector3(0, 0.036, -0.031)),
      write: upright(make([[new BoxGeometry(0.16, 0.012, 0.21), paper], [new BoxGeometry(0.166, 0.008, 0.216).translate(0, -0.009, 0), wood], [new CylinderGeometry(0.004, 0.004, 0.13, 6).rotateZ(-0.6).rotateY(0.5).translate(-0.055, 0.055, -0.01), dark]]), [0, -0.085, 0.045], true),
      lookOut: make([[new SphereGeometry(0.001, 3, 2), dark]]),
    };
  })();
  return made[doing]?.() ?? null;
}
