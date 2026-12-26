import { BoxGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial, SphereGeometry, type BufferGeometry } from 'three';
import type { Doing } from '../player/CharacterModel';

const mat = (color: string, roughness = 0.8) => new MeshStandardMaterial({ color, roughness });
let made: Partial<Record<Doing, () => Group>> | null = null;

/** What goes in the hand for each bit of business. */
export function propFor(doing: Doing): Group | null {
  made ??= (() => {
    const wood = mat('#a07c4e'), straw = mat('#c9ab63', 1), steel = mat('#8b9296', 0.35), cup = mat('#dfe6e2', 0.3), paper = mat('#f6f1e2', 0.95), dark = mat('#3b3f45', 0.6);
    const make = (parts: [BufferGeometry, MeshStandardMaterial][], tilt = 0) => () => { const g = new Group(); for (const [geo, m] of parts) { const o = new Mesh(geo, m); o.castShadow = true; g.add(o); } g.position.set(0, -0.075, 0.012); g.rotation.x = tilt; return g; };
    const pole = (l: number, y: number) => new CylinderGeometry(0.012, 0.012, l, 8).translate(0, y, 0);
    return {
      sweep: make([[pole(1.02, -0.31), wood], [new CylinderGeometry(0.03, 0.13, 0.34, 12).scale(1, 1, 0.4).translate(0, -0.9, 0), straw]], 0.62),
      dig: make([[pole(1.02, -0.315), wood], [new BoxGeometry(0.15, 0.03, 0.2).translate(0, -0.82, 0.09), steel]], 0.62),
      drink: make([[new CylinderGeometry(0.031, 0.026, 0.075, 16).translate(0, 0, 0.03), cup]], 1.5),
      write: make([[new BoxGeometry(0.16, 0.012, 0.21).translate(0.09, 0.01, 0.08), paper], [new CylinderGeometry(0.004, 0.004, 0.13, 6).rotateZ(0.5).translate(0, 0.05, 0.05), dark]], 1.45),
      lookOut: make([[new SphereGeometry(0.001, 3, 2), dark]]),
    };
  })();
  return made[doing]?.() ?? null;
}
