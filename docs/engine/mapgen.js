// Génération du monde : une vallée sauvage à explorer (montagnes au nord, rivière à l'est du camp, forêts, rochers, minerai).
import { mulberry32, hash2, fbm, vnoise } from './noise.js';

export const W = 64, H = 44;
export const T = { GRASS: 0, WATER: 1, SAND: 2, ROCK: 3, DIRT: 4, SHALLOW: 5 };
export const CAMP = { x: 14, y: 26 };
export const SEED = 4242;

export function generate(seed = SEED) {
  const rnd = mulberry32(seed);
  const tiles = Array.from({ length: H }, () => new Uint8Array(W));
  const fert = Array.from({ length: H }, () => new Float32Array(W));
  const riverX = (y) => 34 + 3.4 * Math.sin(y * 0.2 + 0.7) + (fbm(y / 6, 3, seed + 2) - 0.5) * 5;
  const riverHW = (y) => 1.5 + 1.1 * fbm(y / 4, 9, seed + 5);

  // montagnes (nord, coin nord-est) : la limite du monde
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const e = fbm(x / 11, y / 11, seed + 1, 3);
    const m = e * 0.55 + Math.max(0, 1 - y / 9) * 0.85 + Math.max(0, (x - 52) / 12) * 0.5 + Math.max(0, (y - 38) / 8) * 0.4;
    if (m > 0.64) tiles[y][x] = T.ROCK;
  }
  // rivière
  for (let y = 4; y < H; y++) {
    const cx = riverX(y), hw = riverHW(y);
    for (let x = Math.floor(cx - hw - 1); x <= Math.ceil(cx + hw + 1); x++) {
      if (x < 0 || x >= W) continue;
      if (Math.abs(x + 0.5 - cx) < hw) tiles[y][x] = T.WATER;
    }
  }
  // gué : seul endroit où l'on traverse à pied
  for (let y = 26; y <= 28; y++) for (let x = 0; x < W; x++) if (tiles[y][x] === T.WATER) tiles[y][x] = T.SHALLOW;
  // étang près du camp + lac au sud-est
  const blobWater = (cx, cy, rx, ry, s) => {
    for (let y = Math.floor(cy - ry - 2); y <= Math.ceil(cy + ry + 2); y++) for (let x = Math.floor(cx - rx - 2); x <= Math.ceil(cx + rx + 2); x++) {
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
      if (dx * dx + dy * dy + (vnoise(x / 2, y / 2, s) - 0.5) * 0.5 < 1) tiles[y][x] = T.WATER;
    }
  };
  blobWater(7.5, 32, 3.4, 2.6, seed + 8);
  blobWater(49, 37, 8, 4.6, seed + 9);
  // sable autour de l'eau
  const wnear = (x, y, r) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const a = x + i, b = y + j; if (a >= 0 && b >= 0 && a < W && b < H && (tiles[b][a] === T.WATER || tiles[b][a] === T.SHALLOW) && i * i + j * j <= r * r + 1) return true; } return false; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (tiles[y][x] === T.GRASS && wnear(x, y, 1) && hash2(x, y, seed) < 0.85) tiles[y][x] = T.SAND;
  // fertilité (prairies)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const g = Math.exp(-(((x - 19) / 8) ** 2 + ((y - 25) / 6) ** 2));
    fert[y][x] = Math.min(1, fbm(x / 7, y / 7, seed + 3) * 0.9 + g * 0.5 - 0.1);
  }
  // clairière du camp
  const inCamp = (x, y, r) => (x - CAMP.x) ** 2 + (y - CAMP.y) ** 2 <= r * r;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (inCamp(x, y, 5.5) && tiles[y][x] !== T.WATER) tiles[y][x] = T.GRASS;

  const nodes = [], nodeAt = Array.from({ length: H }, () => new Int16Array(W).fill(-1));
  const free = (x, y) => x >= 1 && y >= 1 && x < W - 1 && y < H - 1 && (tiles[y][x] === T.GRASS) && nodeAt[y][x] < 0;
  const add = (type, x, y, extra = {}) => { const n = { id: nodes.length, type, x, y, vr: Math.floor(rnd() * 4), ...extra }; nodes.push(n); nodeAt[y][x] = n.id; return n; };

  // forêts
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    if (!free(x, y) || inCamp(x, y, 6.5)) continue;
    const d = fbm(x / 6, y / 6, seed + 4, 3);
    const east = x > 36 ? 0.1 : 0;
    const forest = d + east > 0.56;
    const p = forest ? 0.62 : (fert[y][x] < 0.4 ? 0.05 : 0.015);
    if (hash2(x, y, seed + 11) < p) add('tree', x, y, { amt: 4, max: 4, pine: y < 17 || x > 46 || hash2(x, y, 3) < 0.25, sway: rnd() * 6.28 });
  }
  // rochers : près des montagnes + quelques-uns à portée du camp
  const nearRock = (x, y, r) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const a = x + i, b = y + j; if (a >= 0 && b >= 0 && a < W && b < H && tiles[b][a] === T.ROCK) return true; } return false; };
  for (let y = 2; y < 20; y++) for (let x = 1; x < W - 1; x++) if (free(x, y) && nearRock(x, y, 2) && hash2(x, y, seed + 13) < 0.2) add('rock', x, y, { amt: 8, max: 8 });
  for (const [dx, dy] of [[6, -5], [-7, -6], [8, 4], [-9, 2], [2, -9]]) { let x = CAMP.x + dx, y = CAMP.y + dy; for (let k = 0; k < 8 && !free(x, y); k++) x++; if (free(x, y)) add('rock', x, y, { amt: 8, max: 8 }); }
  // minerai de fer : de l'autre côté de la rivière
  let ores = 0;
  for (let y = 4; y < 22 && ores < 6; y++) for (let x = 40; x < W - 2 && ores < 6; x++) if (free(x, y) && nearRock(x, y, 2) && hash2(x, y, seed + 17) < 0.16) { add('ore', x, y, { amt: 6, max: 6 }); ores++; }
  // buissons de baies
  for (const [dx, dy] of [[-4, -5], [-6, 3], [5, 6], [8, -4], [-8, -2], [3, 8], [-2, -9], [10, 3]]) { let x = CAMP.x + dx, y = CAMP.y + dy; for (let k = 0; k < 6 && !free(x, y); k++) y++; if (free(x, y)) add('bush', x, y, { amt: 4, max: 4 }); }
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (free(x, y) && !inCamp(x, y, 6) && fert[y][x] > 0.5 && hash2(x, y, seed + 19) < 0.012) add('bush', x, y, { amt: 4, max: 4 });

  return { W, H, tiles, fert, nodes, nodeAt, camp: { ...CAMP }, seed };
}

export const solidTile = (t) => t === T.WATER || t === T.ROCK;
