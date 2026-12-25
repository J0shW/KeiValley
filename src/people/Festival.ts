import {
  BufferGeometry, CylinderGeometry, Group, InstancedMesh, Line, LineBasicMaterial, Matrix4, Mesh, MeshStandardMaterial, SphereGeometry, Vector3, Color,
} from 'three';
import { QUAY } from '../world/layout';

/** Strings of paper lanterns over the quay, hung for the harbour festival. */
export function createFestival() {
  const group = new Group(), wood = new MeshStandardMaterial({ color: '#5a4636', roughness: 0.9 }), rope = new LineBasicMaterial({ color: '#2c2622' });
  const posts: Vector3[] = [];
  for (const z of [135, 145.5]) for (const x of [59, 68, 77, 86]) {
    const post = new Mesh(new CylinderGeometry(0.05, 0.065, 3.7, 10), wood);
    post.position.set(x, QUAY.y + 1.85, z);
    post.castShadow = true;
    group.add(post);
    posts.push(new Vector3(x, QUAY.y + 3.6, z));
  }
  const spots: Vector3[] = [];
  const string = (a: Vector3, b: Vector3) => {
    const pts: Vector3[] = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16, p = a.clone().lerp(b, t);
      p.y -= Math.sin(t * Math.PI) * 0.55;
      pts.push(p);
      if (i % 3 === 2) spots.push(p.clone().setY(p.y - 0.25));
    }
    group.add(new Line(new BufferGeometry().setFromPoints(pts), rope));
  };
  for (const row of [0, 4]) for (let i = 0; i < 3; i++) string(posts[row + i], posts[row + i + 1]);
  for (let i = 0; i < 4; i++) string(posts[i], posts[i + 4]);
  const lanterns = new InstancedMesh(new SphereGeometry(0.17, 16, 12).scale(1, 1.2, 1), new MeshStandardMaterial({ color: '#ffffff', roughness: 0.8, emissive: '#ff6a2a', emissiveIntensity: 0.35 }), spots.length);
  const colours = ['#c9452f', '#efe4cb', '#c9452f', '#d99a3c'].map((c) => new Color(c));
  spots.forEach((p, i) => { lanterns.setMatrixAt(i, new Matrix4().setPosition(p)); lanterns.setColorAt(i, colours[i % 4]); });
  lanterns.castShadow = true;
  group.userData.glow = lanterns.material;
  group.add(lanterns);
  group.visible = false;
  return group;
}
