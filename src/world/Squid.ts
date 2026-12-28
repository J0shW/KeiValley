import { AdditiveBlending, ConeGeometry, DynamicDrawUsage, InstancedMesh, Matrix4, MeshBasicMaterial, Quaternion, SphereGeometry, Vector3, type Scene } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { QUAY } from './layout';

const N = 26, UP = new Vector3(0, 1, 0);
/** Along the edge of the quay, under the lamps. */
export const LIT = { x0: 42, x1: 88 };

/** Pale shapes just under the water, come to see what the light is. They drift, and then all at once they're somewhere else. */
export class Squid {
  private mesh: InstancedMesh;
  private at = new Vector3(); private turn = new Quaternion(); private size = new Vector3(); private m = new Matrix4();

  constructor(scene: Scene) {
    const body = new SphereGeometry(0.09, 10, 6).scale(1, 0.12, 2.3), fins = new ConeGeometry(0.15, 0.17, 4).rotateX(Math.PI / 2).scale(1, 0.1, 1).translate(0, 0, 0.17), arms = new ConeGeometry(0.07, 0.26, 6).rotateX(Math.PI / 2).scale(1, 0.12, 1).translate(0, 0, -0.27);
    this.mesh = new InstancedMesh(mergeGeometries([body, fins, arms])!, new MeshBasicMaterial({ color: '#cfe9e2', transparent: true, opacity: 0.3, depthWrite: false, blending: AdditiveBlending }), N);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 3;
    scene.add(this.mesh);
  }

  update(time: number, here: number, eye: Vector3) {
    this.mesh.visible = here > 0.05 && Math.hypot(eye.x - 65, eye.z - QUAY.z1) < 90;
    if (!this.mesh.visible) return;
    (this.mesh.material as MeshBasicMaterial).opacity = 0.34 * here;
    for (let i = 0; i < N; i++) {
      const lamp = i % 5, own = i * 2.399, t = time * (0.16 + (i % 4) * 0.03) + own, hop = Math.floor(t), k = Math.min(1, (t - hop) * 5), ease = k * k * (3 - 2 * k);
      const spot = (n: number): [number, number] => [46 + lamp * 9 + Math.sin(n * 7.1 + own) * 3.4, QUAY.z1 + 2.6 + (0.5 + 0.5 * Math.sin(n * 4.3 + own * 3)) * 5.4];
      const [ax, az] = spot(hop), [bx, bz] = spot(hop + 1);
      this.at.set(ax + (bx - ax) * ease + Math.sin(time * 0.7 + own) * 0.12, 0.03, az + (bz - az) * ease + Math.cos(time * 0.6 + own) * 0.12);
      this.turn.setFromAxisAngle(UP, Math.atan2(bx - ax, bz - az) + Math.sin(time * 0.9 + own) * 0.15);
      const s = 0.85 + (i % 5) * 0.12; this.size.set(s, 1, s * (1 + Math.sin(k * Math.PI) * 0.35));
      this.mesh.setMatrixAt(i, this.m.compose(this.at, this.turn, this.size));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
