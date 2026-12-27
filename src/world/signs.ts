import type { BufferAttribute } from 'three';
import { PlaneGeometry } from 'three';
import type { Kit } from './Kit';
import { registerSign, type BuildMaterial } from './materials';
import { paintedSheet } from './textures';

/**
 * Every painted board in the streets, on one sheet, so that a street full of different signs is
 * drawn all at once. Upright ones hang off walls or fly as banners; wide ones go over shop fronts.
 */
type Board = [text: string, bg: string, fg: string, trim?: string];

export const UPRIGHT: Board[] = [
  ['居酒屋さくら', '#2a211d', '#f3e2bd', '#c9a25c'], ['焼鳥大将', '#b8331f', '#fdf3dc'], ['らーめん', '#c23a24', '#fff6dc', '#f2c14a'], ['喫茶モカ', '#5a3526', '#f4e6c6'], ['旅館浜屋', '#f1ebda', '#2b2a28', '#8a2f22'], ['歯科', '#f4f5f1', '#2f6f9a'], ['質', '#1f4f7c', '#fbf8ee'], ['寿司まる', '#f3ecd9', '#1f2f52', '#1f2f52'],
  ['中華龍華', '#c8321f', '#f8d45e', '#f8d45e'], ['カラオケ', '#f2c637', '#7a1f4a'], ['お好み焼', '#8f2a1d', '#fff1cf'], ['酒たなか', '#efe6cf', '#33251d', '#33251d'], ['くすり', '#f4f5ef', '#c4322a', '#3f8f5c'], ['理容ハマ', '#e9eef0', '#28457a', '#c4322a'], ['写真館', '#2d4a3f', '#f1ead3'], ['時計眼鏡', '#f2efe4', '#3b3a38'],
  ['手打そば', '#33402f', '#f2e9cf'], ['天ぷら', '#ece2c8', '#7a2a1c'], ['ホテル汐見', '#1d5b4c', '#f6f3e2'], ['花', '#f6e2e4', '#a83a5b'], ['学習塾', '#f3d64a', '#234a7a'], ['駐車場', '#2a5fa8', '#f7f7f2'], ['スナック灯', '#4a2a55', '#f5d9a2'], ['うなぎ', '#efe3c2', '#26211d', '#a5381f'],
  ['釣具', '#1f5a76', '#f7f4e4'], ['新鮮地魚', '#2b6f9a', '#fbf8ea'], ['大売出し', '#d23c28', '#fff3cf'], ['営業中', '#c9402a', '#fdf7e6'], ['氷', '#f3f7f7', '#c4382c', '#2f7fb0'], ['民宿しおさい', '#e8dfc9', '#28526b'], ['おみやげ', '#e9c446', '#8a2a1f'], ['本', '#f1ede0', '#263a33'],
];
export const WIDE: Board[] = [
  ['旅人茶屋', '#4a3226', '#f2e4c4'], ['田中青果', '#3f6f45', '#f6f1de'], ['山本時計店', '#e9e4d6', '#33383c', '#33383c'], ['呉服ますや', '#26314f', '#ece2c8'], ['丸福食堂', '#a8382a', '#fdf2d4'], ['港湯', '#f0ead9', '#1f4f7c', '#1f4f7c'], ['岡村金物店', '#d9d2bf', '#4a2f22'], ['喫茶かもめ', '#6a3d2b', '#f3e3bf'],
  ['コインランドリー', '#dfeaec', '#2d6585'], ['浜崎書店', '#eae4d2', '#2c4438'], ['電器のオオタ', '#da5a2f', '#fdf6e4'], ['ひかり薬局', '#f2f3ec', '#b93a2d', '#3f8f5c'], ['中村酒店', '#33281f', '#efdcae', '#b98d45'], ['肉のまるやま', '#f4ecd8', '#b5301f', '#b5301f'], ['みなと写真館', '#2f4d57', '#f0ead6'], ['藤野豆腐店', '#f2eee0', '#2f4a6e'],
  ['洋菓子ミモザ', '#f4e3b2', '#7a4a2a'], ['たこ焼', '#c93a26', '#ffe9b0'], ['手打そば処', '#3a4433', '#f0e7cc'], ['和菓子松月', '#efe4cc', '#5b2f38'], ['味噌醤油', '#3a2a20', '#f0dfb8'], ['民芸古道具', '#5a4432', '#f1e6cc'], ['奥山茶寮', '#2f4031', '#eee6cd'], ['造り酒屋', '#2b211b', '#e9d8ae', '#a98447'],
  ['クリーニング', '#e4edef', '#2f6a8c'], ['文具はやし', '#37607a', '#f6f2e2'], ['理髪店', '#eceff0', '#2a477c', '#c4322a'], ['居酒屋灯台', '#241d1a', '#f0c878'], ['お食事処', '#74301f', '#f8ecd0'], ['畳', '#c9c08e', '#3b3a26'], ['浜崎駅前商店会', '#1f6a50', '#f8f3df'], ['一品料理', '#ede3cb', '#30251f', '#8a2f22'],
];
/** Hung over doorways. White on dyed cloth. */
export const CLOTHS: Board[] = [['そば', '#2c3d63', '#f4efe0'], ['ゆ', '#8c2f2a', '#f7f1e2'], ['茶', '#4c5f3c', '#f3ecd8'], ['酒', '#3a2b4a', '#f3ecd8'], ['めし', '#b0462c', '#f9f0dc'], ['すし', '#24364f', '#f6f0e0'], ['甘味', '#7a4a5a', '#f6ecdc'], ['魚', '#1f4c66', '#f6f1e2']];
/** Easels by the door, menus, posters. */
const BILLS = 16;

const SIZE = 2048;
let sheet: BuildMaterial | null = null;
const town = () => (sheet ??= registerSign('town', paintedSheet(SIZE, UPRIGHT, WIDE, CLOTHS, BILLS)));

/** The same sheet lit from behind once it's dark. */
const lit = () => (town(), 'sign:town-lit' as BuildMaterial);

function face(kit: Kit, mat: BuildMaterial, [u, v, uw, vh]: number[], w: number, h: number, x: number, y: number, z: number, ry: number) {
  const g = new PlaneGeometry(w, h), uv = g.attributes.uv as BufferAttribute, e = 2 / SIZE;
  for (let i = 0; i < 4; i++) uv.setXY(i, u / SIZE + e + uv.getX(i) * (uw / SIZE - e * 2), 1 - (v + vh) / SIZE + e + uv.getY(i) * (vh / SIZE - e * 2));
  kit.geo(mat, '#ffffff', g, x, y, z, { ry });
}
interface Hang { ry?: number; lit?: boolean }
export const upright = (kit: Kit, n: number, w: number, h: number, x: number, y: number, z: number, o: Hang = {}) => face(kit, o.lit ? lit() : town(), [(n % 16) * 128, Math.floor((n % 32) / 16) * 512, 128, 512], w, h, x, y, z, o.ry ?? 0);
export const wide = (kit: Kit, n: number, w: number, h: number, x: number, y: number, z: number, o: Hang = {}) => face(kit, o.lit ? lit() : town(), [(n % 4) * 512, 1024 + Math.floor((n % 32) / 4) * 96, 512, 96], w, h, x, y, z, o.ry ?? 0);
export const cloth = (kit: Kit, n: number, w: number, h: number, x: number, y: number, z: number, ry = 0) => face(kit, town(), [(n % 8) * 256, 1792, 256, 96], w, h, x, y, z, ry);
export const bill = (kit: Kit, n: number, w: number, h: number, x: number, y: number, z: number, ry = 0) => face(kit, town(), [(n % 16) * 128, 1888, 128, 160], w, h, x, y, z, ry);
