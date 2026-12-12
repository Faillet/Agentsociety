// Génération du monde : une vallée sauvage à explorer (montagnes au nord, rivière à l'est du camp, forêts, rochers, minerai).
import { mulberry32, hash2, fbm, vnoise } from './noise.js?v=5';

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
  // gisements : des zones propices au pied des montagnes (pierre, charbon, fer, argent, or)
  const nearRock = (x, y, r) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const a = x + i, b = y + j; if (a >= 0 && b >= 0 && a < W && b < H && tiles[b][a] === T.ROCK) return true; } return false; };
  const cluster = (type, x0, y0, x1, y1, count, amt, tag) => {
    const cand = [];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (free(x, y) && nearRock(x, y, 2)) cand.push([x, y, hash2(x, y, seed + type.length * 31)]);
    cand.sort((a, b) => a[2] - b[2]);
    const chosen = [];
    for (const [x, y] of cand) { if (chosen.length >= count) break; if (chosen.some(([a, b]) => Math.abs(a - x) + Math.abs(b - y) < 2)) continue; chosen.push([x, y]); add(type, x, y, { amt, max: amt, zone: tag }); }
  };
  // quelques rochers à portée du camp
  for (const [dx, dy] of [[6, -5], [-7, -6], [8, 4], [-9, 2], [2, -9]]) { let x = CAMP.x + dx, y = CAMP.y + dy; for (let k = 0; k < 8 && !free(x, y); k++) x++; if (free(x, y)) add('rock', x, y, { amt: 8, max: 8 }); }
  cluster('rock', 3, 4, 30, 16, 9, 10, 'Carrière');
  cluster('coal', 17, 3, 33, 16, 5, 8, 'Veine de charbon');
  cluster('iron', 3, 3, 14, 18, 5, 7, 'Gisement de fer');
  cluster('silver', 38, 3, 54, 16, 4, 6, "Filon d'argent");
  cluster('gold', 46, 3, 60, 24, 3, 5, "Filon d'or");
  // buissons de baies
  for (const [dx, dy] of [[-4, -5], [-6, 3], [5, 6], [8, -4], [-8, -2], [3, 8], [-2, -9], [10, 3]]) { let x = CAMP.x + dx, y = CAMP.y + dy; for (let k = 0; k < 6 && !free(x, y); k++) y++; if (free(x, y)) add('bush', x, y, { amt: 4, max: 4 }); }
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (free(x, y) && !inCamp(x, y, 6) && fert[y][x] > 0.5 && hash2(x, y, seed + 19) < 0.012) add('bush', x, y, { amt: 4, max: 4 });

  // sentiers : on dégage la forêt sur le chemin le plus court du camp vers chaque gisement, la rive est incluse (par le gué)
  {
    const start = CAMP.y * W + CAMP.x + 3 * W, INF = 1e9, dist = new Float32Array(W * H).fill(INF), prev = new Int32Array(W * H).fill(-1), done = new Uint8Array(W * H);
    const cost = (x, y) => { const t = tiles[y][x]; if (t === T.WATER || t === T.ROCK) return INF; const id = nodeAt[y][x]; if (id >= 0) { const n = nodes[id]; if (n.type === 'tree') return 5; if (n.type === 'bush') return 2; return INF; } return t === T.SHALLOW ? 2 : 1; };
    dist[start] = 0;
    for (;;) {
      let u = -1, bu = INF; for (let i = 0; i < W * H; i++) if (!done[i] && dist[i] < bu) { bu = dist[i]; u = i; } if (u < 0) break; done[u] = 1;
      const ux = u % W, uy = (u / W) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = ux + dx, y = uy + dy; if (x < 0 || y < 0 || x >= W || y >= H) continue; const c = cost(x, y); if (c >= INF) continue; const nd = bu + c; if (nd < dist[y * W + x]) { dist[y * W + x] = nd; prev[y * W + x] = u; } }
    }
    for (const n of nodes) {
      if (!['rock', 'coal', 'iron', 'silver', 'gold'].includes(n.type)) continue;
      let best = -1, bd = INF; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) { const x = n.x + dx, y = n.y + dy; if (x < 0 || y < 0 || x >= W || y >= H) continue; if (dist[y * W + x] < bd) { bd = dist[y * W + x]; best = y * W + x; } }
      for (let k = best; k >= 0; k = prev[k]) { const id = nodeAt[(k / W) | 0][k % W]; if (id >= 0 && nodes[id].type === 'tree') { nodes[id].type = 'gone'; nodes[id].amt = 0; nodeAt[(k / W) | 0][k % W] = -1; } }
    }
  }
  return { W, H, tiles, fert, nodes, nodeAt, camp: { ...CAMP }, seed };
}

export const solidTile = (t) => t === T.WATER || t === T.ROCK;
