import { CanvasTexture, MeshStandardMaterial, SRGBColorSpace } from 'three';

const plates = new Map<number, MeshStandardMaterial>();
/** A number, painted on a board by somebody with a steady hand and not much time. */
export function numberPlate(n: number) {
  let m = plates.get(n); if (m) return m;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!;
  g.fillStyle = '#f4efdf'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#2b2f33'; g.lineWidth = 5; g.strokeRect(6, 6, 116, 116); g.fillStyle = '#b8402f'; g.beginPath(); g.arc(64, 64, 47, 0, 7); g.fill();
  g.fillStyle = '#fbf6e8'; g.font = '900 74px "Zen Maru", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), 64, 69);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; plates.set(n, (m = new MeshStandardMaterial({ map: t, roughness: 0.75 }))); return m;
}
