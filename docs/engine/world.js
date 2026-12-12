// Carte du village : générée de façon déterministe (toujours la même).
export const W = 44;
export const H = 30;
export const T = { GRASS: 0, PATH: 1, WATER: 2, TREE: 3, FIELD: 4, WELL: 5, BUILD: 6 };
const SOLID = new Set([T.WATER, T.TREE, T.WELL, T.BUILD]);

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// id, genre, x, y, largeur, hauteur (en tuiles). La porte est toujours au sud, sous le bâtiment.
const BUILDINGS = [
  ['church', 'church', 19, 2, 6, 4, 'Église'],
  ['tavern', 'tavern', 11, 8, 6, 4, 'Taverne'],
  ['market', 'market', 28, 8, 7, 4, 'Marché'],
  ['bakery', 'bakery', 14, 16, 5, 3, 'Boulangerie'],
  ['forge', 'forge', 30, 16, 5, 3, 'Forge'],
  ['house1', 'house', 2, 16, 4, 3, 'Maison 1'],
  ['house2', 'house', 8, 16, 4, 3, 'Maison 2'],
  ['house3', 'house', 24, 16, 4, 3, 'Maison 3'],
  ['house4', 'house', 38, 16, 4, 3, 'Maison 4'],
  ['house5', 'house', 2, 3, 4, 3, 'Maison 5'],
  ['house6', 'house', 7, 3, 4, 3, 'Maison 6'],
  ['house7', 'house', 14, 3, 4, 3, 'Maison 7'],
  ['house8', 'house', 27, 2, 4, 3, 'Maison 8'],
  ['house9', 'house', 32, 2, 4, 3, 'Maison 9'],
  ['house10', 'house', 4, 9, 4, 3, 'Maison 10'],
];

export const PLACE_INFO = {
  farm: { label: 'Champs', work: 'Cultiver le blé (+2 blé)' },
  pond: { label: 'Étang', work: 'Pêcher (+1 poisson)' },
  forest: { label: 'Forêt', work: 'Couper du bois (+2 bois)' },
  bakery: { label: 'Boulangerie', work: 'Cuire 2 blé -> 2 pain' },
  forge: { label: 'Forge', work: 'Forger 2 bois -> 1 outil' },
  tavern: { label: 'Taverne', work: 'Cuisiner 1 pain ou 1 poisson -> 2 repas' },
  market: { label: 'Marché', work: 'Acheter / vendre (prix dynamiques)' },
  church: { label: 'Église', work: 'Prier / bénir (réconforte ceux qui sont proches)' },
  plaza: { label: 'Place du puits', work: null },
};

export function buildWorld() {
  const r = rng(20240612);
  const tiles = Array.from({ length: H }, () => Array(W).fill(T.GRASS));
  const buildings = [];
  const places = {};

  for (const [id, kind, x, y, w, h, label] of BUILDINGS) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) tiles[j][i] = T.BUILD;
    const door = { x: x + (w >= 6 ? Math.floor(w / 2) - 1 : 1), y: y + h };
    buildings.push({ id, kind, x, y, w, h, door, label });
    places[id] = { id, kind, label, x: door.x, y: door.y };
  }

  // étang
  for (let y = 22; y <= 27; y++)
    for (let x = 34; x <= 41; x++) {
      const dx = (x - 37.5) / 4.2, dy = (y - 24.5) / 3.2;
      if (dx * dx + dy * dy <= 1) tiles[y][x] = T.WATER;
    }
  // champs
  for (let y = 22; y <= 27; y++) for (let x = 2; x <= 13; x++) tiles[y][x] = T.FIELD;
  // puits
  tiles[15][23] = T.WELL;

  places.farm = { id: 'farm', kind: 'farm', label: 'Champs', x: 7, y: 24 };
  places.pond = { id: 'pond', kind: 'pond', label: 'Étang', x: 33, y: 24 };
  places.forest = { id: 'forest', kind: 'forest', label: 'Forêt', x: 38, y: 7 };
  places.plaza = { id: 'plaza', kind: 'plaza', label: 'Place du puits', x: 22, y: 15 };

  const walkable = (x, y) => x >= 0 && y >= 0 && x < W && y < H && !SOLID.has(tiles[y][x]);

  // routes principales
  const road = (x, y) => { if (walkable(x, y) && tiles[y][x] === T.GRASS) tiles[y][x] = T.PATH; };
  for (let x = 1; x < W - 1; x++) road(x, 14);
  for (let x = 2; x < W - 2; x++) road(x, 20);
  for (let y = 6; y <= 20; y++) road(22, y);

  // chemins : de chaque porte / lieu au chemin le plus proche
  const isPath = (x, y) => tiles[y][x] === T.PATH;
  for (const p of Object.values(places)) {
    const path = bfsPath(tiles, p.x, p.y, (x, y) => isPath(x, y) && !(x === p.x && y === p.y), true);
    if (path) for (const s of path) if (tiles[s.y][s.x] === T.GRASS) tiles[s.y][s.x] = T.PATH;
    if (tiles[p.y][p.x] === T.GRASS) tiles[p.y][p.x] = T.PATH;
  }

  // forêt dense à l'est, quelques arbres ailleurs
  const nearPath = (x, y) => {
    for (let j = -1; j <= 1; j++)
      for (let i = -1; i <= 1; i++) {
        const a = x + i, b = y + j;
        if (a >= 0 && b >= 0 && a < W && b < H && tiles[b][a] === T.PATH) return true;
      }
    return false;
  };
  const nearBuild = (x, y) => {
    for (let j = -1; j <= 1; j++)
      for (let i = -1; i <= 1; i++) {
        const a = x + i, b = y + j;
        if (a >= 0 && b >= 0 && a < W && b < H && tiles[b][a] === T.BUILD) return true;
      }
    return false;
  };
  const spots = Object.values(places);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (tiles[y][x] !== T.GRASS || nearPath(x, y) || nearBuild(x, y)) continue;
      if (spots.some((p) => Math.abs(p.x - x) <= 1 && Math.abs(p.y - y) <= 1)) continue;
      const inForest = x >= 36 && y <= 12 && !(x <= 40 && y >= 5 && y <= 9);
      const edge = x <= 0 || y <= 0 || x >= W - 1 || y >= H - 1;
      const p = inForest ? 0.8 : edge ? 0.9 : y >= 28 || x <= 1 ? 0.5 : 0.045;
      if (r() < p) tiles[y][x] = T.TREE;
    }

  return { W, H, tiles, buildings, places, walkable: (x, y) => walkable(x, y) };
}

// Plus court chemin (4 directions). target = {x,y} ou fonction (x,y)=>bool.
function bfsPath(tiles, sx, sy, target, ignoreStartSolid = false) {
  const ok = (x, y) => x >= 0 && y >= 0 && x < W && y < H && !SOLID.has(tiles[y][x]);
  const test = typeof target === 'function' ? target : (x, y) => x === target.x && y === target.y;
  const prev = new Map();
  const key = (x, y) => y * W + x;
  const q = [[sx, sy]];
  prev.set(key(sx, sy), null);
  while (q.length) {
    const [x, y] = q.shift();
    if ((x !== sx || y !== sy) && test(x, y)) {
      const out = [];
      let k = key(x, y);
      while (prev.get(k) !== null) {
        out.push({ x: k % W, y: Math.floor(k / W) });
        k = prev.get(k);
      }
      return out.reverse();
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (!ok(nx, ny) || prev.has(key(nx, ny))) continue;
      prev.set(key(nx, ny), key(x, y));
      q.push([nx, ny]);
    }
  }
  return null;
}

export function findPath(world, sx, sy, tx, ty) {
  if (sx === tx && sy === ty) return [];
  const p = bfsPath(world.tiles, sx, sy, { x: tx, y: ty });
  if (p) return p;
  // cible non marchable : on vise une case voisine
  return bfsPath(
    world.tiles, sx, sy,
    (x, y) => Math.abs(x - tx) + Math.abs(y - ty) === 1,
  );
}
