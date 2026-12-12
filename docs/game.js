import { Sim } from './engine/sim.js';
import { createBrain, listModels, guessPrice } from './engine/brain.js';
import { buildWorld } from './engine/world.js';

const TILE = 16;
const T = { GRASS: 0, PATH: 1, WATER: 2, TREE: 3, FIELD: 4, WELL: 5, BUILD: 6 };
const $ = (id) => document.getElementById(id);
let world = buildWorld(), base = null, lights = [], state = null, selected = null, lastEv = 0;
let camX = 0, camY = 0, zoomPref = 0, follow = true;
const disp = {}; // positions affichées (interpolées)
const canvas = $('map'), ctx = canvas.getContext('2d');
let scale = 2;

// ---------- utilitaires de dessin ----------
function hash(x, y, s = 0) { let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
const R = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), w, h); };

// ---------- tuiles ----------
function drawGrass(c, x, y) {
  const px = x * TILE, py = y * TILE;
  R(c, px, py, TILE, TILE, (x + y) % 2 ? '#62a84f' : '#5ea04b');
  for (let i = 0; i < 4; i++) {
    const hx = hash(x, y, i), hy = hash(x, y, i + 9);
    R(c, px + Math.floor(hx * 14), py + Math.floor(hy * 14), 1, 2, '#4f8f3f');
  }
  if (hash(x, y, 77) < 0.07) {
    const col = ['#f4e04d', '#f08aa8', '#ffffff', '#9ec4ff'][Math.floor(hash(x, y, 5) * 4)];
    const fx = px + 3 + Math.floor(hash(x, y, 6) * 9), fy = py + 3 + Math.floor(hash(x, y, 7) * 9);
    R(c, fx, fy, 2, 2, col); R(c, fx, fy + 2, 1, 1, '#3f7f35');
  }
}
function drawPath(c, x, y, t) {
  const px = x * TILE, py = y * TILE;
  R(c, px, py, TILE, TILE, '#d4b47c');
  for (let i = 0; i < 6; i++) R(c, px + Math.floor(hash(x, y, i) * 15), py + Math.floor(hash(x, y, i + 20) * 15), 2, 1, i % 2 ? '#c29f64' : '#e2c791');
  const g = (dx, dy) => { const a = x + dx, b = y + dy; return a < 0 || b < 0 || a >= world.W || b >= world.H || [T.GRASS, T.TREE].includes(t[b][a]); };
  if (g(0, -1)) R(c, px, py, TILE, 2, '#b58f55');
  if (g(0, 1)) R(c, px, py + 14, TILE, 2, '#b58f55');
  if (g(-1, 0)) R(c, px, py, 2, TILE, '#b58f55');
  if (g(1, 0)) R(c, px + 14, py, 2, TILE, '#b58f55');
}
function drawWater(c, x, y, t) {
  const px = x * TILE, py = y * TILE;
  R(c, px, py, TILE, TILE, '#3b7fd4');
  for (let i = 0; i < 3; i++) R(c, px + Math.floor(hash(x, y, i) * 10), py + 2 + i * 5, 5, 1, '#5b9be6');
  const nw = (dx, dy) => { const a = x + dx, b = y + dy; return a >= 0 && b >= 0 && a < world.W && b < world.H && t[b][a] !== T.WATER; };
  if (nw(0, -1)) R(c, px, py, TILE, 2, '#e8d9a2');
  if (nw(0, 1)) R(c, px, py + 14, TILE, 2, '#e8d9a2');
  if (nw(-1, 0)) R(c, px, py, 2, TILE, '#e8d9a2');
  if (nw(1, 0)) R(c, px + 14, py, 2, TILE, '#e8d9a2');
}
function drawField(c, x, y) {
  const px = x * TILE, py = y * TILE;
  R(c, px, py, TILE, TILE, '#8c5c35');
  for (let r = 0; r < 4; r++) {
    R(c, px, py + r * 4 + 3, TILE, 1, '#6e4426');
    for (let k = 0; k < 4; k++) { R(c, px + k * 4 + 1, py + r * 4, 2, 3, '#7fc241'); R(c, px + k * 4 + 1, py + r * 4, 2, 1, '#d8d04a'); }
  }
}
function drawTree(c, x, y) {
  drawGrass(c, x, y);
  const px = x * TILE, py = y * TILE;
  R(c, px + 3, py + 13, 10, 3, 'rgba(0,0,0,.18)');
  R(c, px + 7, py + 10, 3, 6, '#6b4527');
  R(c, px + 3, py + 1, 10, 3, '#2f7036'); R(c, px + 1, py + 3, 14, 8, '#2f7036'); R(c, px + 3, py + 11, 10, 1, '#26602d');
  R(c, px + 3, py + 2, 5, 3, '#4aa14d'); R(c, px + 2, py + 5, 4, 3, '#3f8d43'); R(c, px + 9, py + 6, 4, 3, '#26602d');
}
function drawWell(c, x, y) {
  drawGrass(c, x, y);
  const px = x * TILE, py = y * TILE;
  R(c, px + 1, py + 4, 14, 11, '#8e8e98'); R(c, px + 1, py + 4, 14, 2, '#b5b5c0'); R(c, px + 3, py + 6, 10, 6, '#2a5ca8'); R(c, px + 4, py + 7, 4, 1, '#5b9be6');
  R(c, px + 1, py - 4, 2, 9, '#6b4527'); R(c, px + 13, py - 4, 2, 9, '#6b4527'); R(c, px - 1, py - 7, 18, 4, '#a2542f'); R(c, px - 1, py - 4, 18, 1, '#7c3b1f');
}

// ---------- bâtiments ----------
const ROOFS = ['#b8483a', '#4a6a9a', '#c7773a', '#5a7a4a', '#8a5a9a'];
let chimneys = [];
function shingles(c, x, y, w, h, col) {
  for (let r = 0; r < h; r += 4) {
    R(c, x, y + r, w, 4, r % 8 ? shade(col, -14) : col);
    for (let k = 0; k < w; k += 8) R(c, x + k + (r % 8 ? 4 : 0), y + r, 1, 4, shade(col, -30));
  }
  R(c, x, y, w, 2, shade(col, 30));
}
function windowAt(c, wx, wy, glass, trim, lit) {
  R(c, wx, wy, 8, 8, trim); R(c, wx + 1, wy + 1, 6, 6, glass); R(c, wx + 3, wy + 1, 1, 6, trim); R(c, wx + 1, wy + 3, 6, 1, trim);
  if (lit !== false) lights.push([wx + 1, wy + 1, 6, 6]);
}
function door(c, x, y, wide) {
  const w = wide ? 14 : 12;
  R(c, x, y, w, 14, '#3f2814'); R(c, x + 1, y + 1, w - 2, 13, '#6b4527'); R(c, x + w / 2, y + 1, 1, 13, '#3f2814'); R(c, x + w - 3, y + 8, 2, 2, '#e8c13a');
}
function chimney(c, x, y, col) { R(c, x, y, 7, 14, col); R(c, x - 1, y - 2, 9, 3, shade(col, -40)); chimneys.push([x + 3, y - 3]); }

function drawBuilding(c, b, idx) {
  const px = b.x * TILE, py = b.y * TILE, w = b.w * TILE, h = b.h * TILE;
  const wallH = TILE, roofH = h - wallH, wy0 = py + roofH;
  const dx = (b.door.x - b.x) * TILE, cx = px + w / 2;
  R(c, px - 1, py + h, w + 2, 4, 'rgba(0,0,0,.22)');
  const brick = (col, line) => { R(c, px, wy0, w, wallH, col); for (let r = 0; r < 4; r++) { R(c, px, wy0 + r * 4 + 3, w, 1, line); for (let k = (r % 2) * 4; k < w; k += 8) R(c, px + k, wy0 + r * 4, 1, 4, line); } };

  if (b.kind === 'church') {
    brick('#cfd2da', '#aeb2c0');
    shingles(c, px, py, w, roofH, '#55638a'); R(c, px - 2, wy0 - 2, w + 4, 3, '#33405f');
    // croix sur la nef
    R(c, px + w - 22, py - 4, 2, 11, '#e8d36a'); R(c, px + w - 25, py - 1, 8, 2, '#e8d36a');
    // clocher
    const tx = cx - 13, tw = 26, ty = py - 16;
    R(c, tx, ty, tw, roofH + 16, '#d6d9e2'); R(c, tx, ty, 2, roofH + 16, '#b9bdcb'); R(c, tx + tw - 2, ty, 2, roofH + 16, '#9ea3b4');
    for (let r = 0; r < roofH + 16; r += 4) R(c, tx, ty + r + 3, tw, 1, '#b9bdcb');
    R(c, cx - 5, ty + 5, 10, 14, '#25304f'); R(c, cx - 4, ty + 3, 8, 3, '#25304f'); R(c, cx - 2, ty + 10, 4, 5, '#e8c13a');
    R(c, cx - 4, ty + 24, 8, 8, '#8a93b0'); R(c, cx - 1, ty + 25, 2, 6, '#2a3a6a'); // oculus
    for (let i = 0; i < 6; i++) R(c, tx - 2 + i * 1.5, ty - 3 * (i + 1) + 3, tw + 4 - i * 3, 3, i % 2 ? '#47557c' : '#55638a');
    R(c, cx - 1, ty - 24, 2, 5, '#e8d36a'); R(c, cx - 3, ty - 22, 6, 2, '#e8d36a');
    // vitraux et grande porte
    const cols = ['#4a7fd0', '#d04a4a', '#e8c13a', '#4a7fd0'];
    for (let i = 0, k = 0; i < b.w; i++) {
      if (i * TILE === dx || (px + i * TILE + 8 > tx && px + i * TILE + 8 < tx + tw && false)) continue;
      const wx = px + i * TILE + 5; R(c, wx, wy0 + 2, 6, 11, '#4a4f66'); R(c, wx + 1, wy0 + 3, 4, 9, cols[k++ % 4]); R(c, wx + 2, wy0 + 1, 2, 2, '#4a4f66'); lights.push([wx + 1, wy0 + 3, 4, 9]);
    }
    R(c, px + dx, wy0 - 2, 16, 18, '#33405f'); R(c, px + dx + 1, wy0 - 1, 14, 17, '#5a3a1e'); R(c, px + dx + 2, wy0 - 3, 12, 2, '#33405f'); R(c, px + dx + 7, wy0, 2, 16, '#3a2410'); R(c, px + dx + 5, wy0 + 8, 2, 2, '#e8c13a'); R(c, px + dx + 9, wy0 + 8, 2, 2, '#e8c13a');
    R(c, px + dx - 4, py + h - 2, 24, 3, '#9ea3b4');
    return;
  }

  if (b.kind === 'market') {
    brick('#d8c08a', '#bfa56e');
    for (let i = 0; i < b.w * 2; i++) R(c, px + i * 8, py, 8, roofH, i % 2 ? '#f2eadb' : '#c8483a');
    for (let i = 0; i < b.w * 2; i++) { R(c, px + i * 8, wy0, 8, 4, i % 2 ? '#e0d6c0' : '#a73a2e'); R(c, px + i * 8 + 2, wy0 + 4, 4, 2, i % 2 ? '#e0d6c0' : '#a73a2e'); }
    R(c, px, py, w, 2, '#8a2a20');
    const prod = ['#d8453a', '#e8c13a', '#6ab04c', '#c9803a', '#9a6bd0', '#ece6d0', '#d8453a'];
    for (let i = 0; i < b.w; i++) {
      if (i * TILE === dx) continue;
      R(c, px + i * TILE + 1, wy0 + 8, 14, 8, '#8a5a2e'); R(c, px + i * TILE + 1, wy0 + 8, 14, 1, '#6b4527');
      for (let k = 0; k < 4; k++) R(c, px + i * TILE + 2 + k * 3, wy0 + 6, 3, 3, prod[(i + k) % 7]);
    }
    door(c, px + dx + 2, wy0 + 2, false);
    // fanions
    for (let i = 0; i < b.w; i += 2) { R(c, px + i * TILE + 6, py - 8, 1, 8, '#6b4527'); R(c, px + i * TILE + 7, py - 8, 6, 4, i % 4 ? '#e8c13a' : '#c8483a'); }
    // caisses devant
    for (const k of [-2, 2]) { R(c, px + dx + k * 16 + 2, py + h + 4, 12, 10, '#9a6a35'); R(c, px + dx + k * 16 + 2, py + h + 4, 12, 2, '#7a5224'); R(c, px + dx + k * 16 + 4, py + h + 2, 8, 3, '#6ab04c'); }
    return;
  }

  if (b.kind === 'tavern') {
    R(c, px, wy0, w, wallH, '#e0cba0');
    shingles(c, px, py, w, roofH, '#6b3a22'); R(c, px - 2, wy0 - 2, w + 4, 3, '#3f2010');
    for (let i = 0; i <= b.w; i++) R(c, px + i * TILE - (i === b.w ? 2 : 0), wy0, 2, wallH, '#4a2c14');
    R(c, px, wy0, w, 2, '#4a2c14'); R(c, px, py + h - 2, w, 2, '#4a2c14');
    for (let i = 0; i < b.w; i++) { if (i * TILE === dx) continue; for (let k = 0; k < 8; k++) R(c, px + i * TILE + 2 + k, wy0 + 2 + k, 2, 1, '#4a2c14'); }
    chimney(c, px + 14, py - 8, '#8a4a3a');
    for (let i = 0; i < b.w; i++) { if (i * TILE === dx || i * TILE === dx - TILE) continue; windowAt(c, px + i * TILE + 4, wy0 + 4, '#ffd36a', '#4a2c14'); R(c, px + i * TILE + 2, wy0 + 4, 2, 8, '#2f6b4a'); R(c, px + i * TILE + 12, wy0 + 4, 2, 8, '#2f6b4a'); }
    door(c, px + dx + 1, wy0 + 2, true); R(c, px + dx - 1, wy0, 18, 2, '#4a2c14');
    // grande enseigne suspendue
    const sx = px + dx + 22; R(c, sx - 6, wy0 - 6, 8, 2, '#3a2a1a'); R(c, sx, wy0 - 4, 1, 3, '#3a2a1a'); R(c, sx + 10, wy0 - 4, 1, 3, '#3a2a1a');
    R(c, sx - 3, wy0 - 2, 18, 14, '#5a3a1a'); R(c, sx - 2, wy0 - 1, 16, 12, '#c9803a');
    R(c, sx + 2, wy0 + 3, 7, 7, '#f6d35a'); R(c, sx + 9, wy0 + 4, 3, 4, '#f6d35a'); R(c, sx + 2, wy0 + 1, 7, 3, '#fff');
    // tonneaux + banc
    for (const k of [1, 2]) { const bx = px + dx + k * 14 + 4; R(c, bx, py + h + 3, 11, 12, '#8a5a2e'); R(c, bx, py + h + 6, 11, 1, '#4a2c14'); R(c, bx, py + h + 11, 11, 1, '#4a2c14'); R(c, bx + 1, py + h + 3, 9, 2, '#a8723a'); }
    R(c, px + dx - 22, py + h + 8, 18, 3, '#6b4527'); R(c, px + dx - 20, py + h + 11, 2, 4, '#4a2c14'); R(c, px + dx - 8, py + h + 11, 2, 4, '#4a2c14');
    return;
  }

  if (b.kind === 'bakery') {
    R(c, px, wy0, w, wallH, '#f0e2c4');
    shingles(c, px, py, w, roofH, '#d08a3e'); R(c, px - 2, wy0 - 2, w + 4, 3, '#8a5a20');
    for (let i = 0; i <= b.w; i++) R(c, px + i * TILE - (i === b.w ? 2 : 0), wy0, 2, wallH, '#b89a68');
    R(c, px, py + h - 2, w, 2, '#b89a68');
    chimney(c, px + w - 16, py - 8, '#a05a3a');
    for (let i = 0; i < b.w; i++) { if (i * TILE === dx) continue; windowAt(c, px + i * TILE + 4, wy0 + 5, '#ffe9a8', '#8a5a20'); R(c, px + i * TILE + 5, wy0 + 9, 2, 3, '#c9803a'); R(c, px + i * TILE + 8, wy0 + 9, 2, 3, '#d99a4a'); }
    door(c, px + dx + 2, wy0 + 2, false);
    // auvent rayé
    for (let i = 0; i < b.w * 2; i++) { R(c, px + i * 8, wy0, 8, 4, i % 2 ? '#fff' : '#d85a3a'); R(c, px + i * 8 + 2, wy0 + 4, 4, 2, i % 2 ? '#fff' : '#d85a3a'); }
    // enseigne : miche de pain + sacs de farine
    const sx = px + dx + 18; R(c, sx, wy0 + 2, 14, 10, '#8a5a2e'); R(c, sx + 2, wy0 + 4, 10, 6, '#e8b45a'); R(c, sx + 4, wy0 + 5, 1, 4, '#b8802e'); R(c, sx + 7, wy0 + 5, 1, 4, '#b8802e'); R(c, sx + 10, wy0 + 5, 1, 4, '#b8802e');
    for (const k of [1, 2]) { const bx = px + dx + k * 11 + 6; R(c, bx, py + h + 4, 9, 11, '#f4efe0'); R(c, bx, py + h + 4, 9, 2, '#d8d0b8'); R(c, bx + 3, py + h + 8, 3, 2, '#a89a78'); }
    return;
  }

  if (b.kind === 'forge') {
    brick('#8e8e9a', '#6e6e7a');
    shingles(c, px, py, w, roofH, '#464652'); R(c, px - 2, wy0 - 2, w + 4, 3, '#26262e');
    chimney(c, px + w - 18, py - 12, '#34343c'); R(c, px + w - 17, py - 10, 5, 3, '#ff7a22');
    // foyer ouvert
    R(c, px + 4, wy0 + 2, 14, 13, '#26262e'); R(c, px + 5, wy0 + 4, 12, 11, '#ff7a22'); R(c, px + 7, wy0 + 7, 8, 8, '#ffd24a'); R(c, px + 9, wy0 + 10, 4, 5, '#fff3b0'); lights.push([px + 5, wy0 + 4, 12, 11]);
    R(c, px + 2, wy0, 18, 3, '#34343c');
    door(c, px + dx + 2, wy0 + 2, false);
    for (let i = 0; i < b.w; i++) { if (i * TILE === dx || i === 0) continue; R(c, px + i * TILE + 6, wy0 + 3, 2, 6, '#55555f'); R(c, px + i * TILE + 4, wy0 + 3, 6, 2, '#55555f'); }
    // enclume + bois empilé
    const ax = px + dx + 18; R(c, ax, py + h + 5, 14, 4, '#2a2a30'); R(c, ax + 3, py + h + 9, 8, 4, '#2a2a30'); R(c, ax - 3, py + h + 5, 4, 2, '#2a2a30'); R(c, ax + 1, py + h + 5, 12, 1, '#6a6a76');
    for (let r = 0; r < 3; r++) for (let k = 0; k < 3 - r; k++) { R(c, px + dx - 30 + k * 7 + r * 3, py + h + 12 - r * 4, 6, 4, '#8a5a2e'); R(c, px + dx - 29 + k * 7 + r * 3, py + h + 13 - r * 4, 2, 2, '#c9a066'); }
    return;
  }

  // maison
  let roof = ROOFS[idx % ROOFS.length];
  R(c, px, wy0, w, wallH, '#eadcb8'); R(c, px, wy0, w, 2, 'rgba(0,0,0,.18)');
  for (let i = 0; i <= b.w; i++) R(c, px + i * TILE - (i === b.w ? 2 : 0), wy0, 2, wallH, '#7a5a34');
  R(c, px, py + h - 2, w, 2, '#7a5a34');
  shingles(c, px, py, w, roofH, roof); R(c, px - 2, wy0 - 2, w + 4, 3, shade(roof, -40));
  if (idx % 2 === 0) chimney(c, px + w - 12, py - 6, '#a06a4a');
  for (let i = 0; i < b.w; i++) { if (i * TILE === dx) continue; windowAt(c, px + i * TILE + 4, wy0 + 4, '#9fd0f0', '#7a5a34'); }
  door(c, px + dx + 2, wy0 + 2, false);
}
function shade(hex, d) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, v + d));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

function renderBase() {
  base = document.createElement('canvas');
  base.width = world.W * TILE; base.height = world.H * TILE;
  const c = base.getContext('2d');
  const t = world.tiles;
  lights = []; chimneys = [];
  for (let y = 0; y < world.H; y++)
    for (let x = 0; x < world.W; x++) {
      const k = t[y][x];
      if (k === T.PATH) drawPath(c, x, y, t);
      else if (k === T.WATER) drawWater(c, x, y, t);
      else if (k === T.FIELD) drawField(c, x, y);
      else drawGrass(c, x, y);
    }
  for (let y = 0; y < world.H; y++) for (let x = 0; x < world.W; x++) if (t[y][x] === T.WELL) drawWell(c, x, y);
  world.buildings.forEach((b, i) => drawBuilding(c, b, i));
  for (let y = 0; y < world.H; y++) for (let x = 0; x < world.W; x++) if (t[y][x] === T.TREE) drawTree(c, x, y);
}

// ---------- personnages ----------
function drawPerson(a, px, py, tms, sleeping, facing, walking) {
  const bob = walking ? (Math.floor(tms / 150) % 2) : 0;
  const x = Math.round(px), y = Math.round(py - 5 - (walking ? bob : 0));
  const S = (v) => v * scale;
  const rect = (rx, ry, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(x + S(rx), y + S(ry), S(w), S(h)); };
  ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fillRect(x + S(3), y + S(15), S(10), S(2));
  const skin = '#f2c9a0';
  if (sleeping) {
    rect(1, 10, 14, 5, a.color); rect(1, 8, 6, 6, skin); rect(1, 8, 6, 2, a.hair); rect(9, 12, 6, 3, shade(a.color, -30));
    return;
  }
  const leg = '#3a2c20';
  rect(4, 11, 3, 5, leg); rect(9, 11, 3, 5, leg);
  if (walking) { if (bob) rect(4, 15, 3, 1, '#00000055'); else rect(9, 15, 3, 1, '#00000055'); }
  rect(3, 6, 10, 6, a.color); rect(3, 6, 10, 1, shade(a.color, 25)); rect(3, 11, 10, 1, shade(a.color, -30));
  rect(2, 7, 2, 4, shade(a.color, -15)); rect(12, 7, 2, 4, shade(a.color, -15));
  rect(4, 1, 8, 6, skin);
  const ex = facing < 0 ? 0 : facing > 0 ? 2 : 1;
  rect(5 + ex, 4, 1, 2, '#2a1a10'); rect(8 + ex, 4, 1, 2, '#2a1a10');
  rect(4, 0, 8, 2, a.hair); rect(3, 1, 1, 4, a.hair); rect(12, 1, 1, 4, a.hair);
  const j = a.job;
  if (j.startsWith('fermi')) { rect(2, -1, 12, 2, '#e8cf6a'); rect(4, -3, 8, 3, '#e8cf6a'); rect(4, -1, 8, 1, '#b8923a'); }
  else if (j === 'boulanger') { rect(4, -3, 8, 4, '#fff'); rect(3, -1, 10, 2, '#fff'); rect(3, 8, 10, 4, '#fff'); }
  else if (j === 'pêcheuse') { rect(3, -1, 10, 3, '#3e7fa8'); rect(11, 1, 4, 1, '#3e7fa8'); }
  else if (j === 'bûcheron') { rect(3, -1, 10, 3, '#c0392b'); rect(13, 4, 2, 10, '#6b4527'); rect(13, 3, 3, 3, '#9a9aa4'); }
  else if (j === 'forgeronne') { rect(4, 7, 8, 6, '#2e2e36'); rect(3, 0, 10, 2, '#2a2a2a'); rect(13, 6, 3, 2, '#7a7a85'); }
  else if (j === 'aubergiste') { rect(4, 8, 8, 4, '#fff'); rect(3, 8, 10, 1, '#d8c9a2'); }
  else if (j === 'marchand') { rect(3, -1, 10, 3, '#6a3a8a'); rect(11, -4, 2, 4, '#f4d35e'); rect(3, 7, 10, 1, '#f4d35e'); }
  else if (j === 'prêtre') { rect(3, 6, 10, 9, '#eee'); rect(3, 13, 10, 2, '#cfcfcf'); rect(7, 7, 2, 5, '#e8c13a'); rect(6, 8, 4, 1, '#e8c13a'); rect(3, -1, 10, 3, '#cfcfcf'); }
  else if (j === 'ménestrelle') { rect(3, -2, 10, 3, '#c0446a'); rect(11, -6, 2, 5, '#f4d35e'); rect(11, 7, 5, 5, '#a8682e'); rect(13, 4, 1, 4, '#6b4527'); }
}

function wrap(text, maxW) {
  const words = String(text).split(/\s+/), lines = []; let cur = '';
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w;
    if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t;
  }
  if (cur) lines.push(cur);
  if (lines.length > 4) { lines.length = 4; lines[3] = lines[3].replace(/\s*\S*$/, '') + '…'; }
  return lines;
}
function bubble(text, cx, topY, italic, placed) {
  const fs = Math.max(11, Math.min(14, scale * 5));
  ctx.font = `${italic ? 'italic ' : ''}${fs}px system-ui, sans-serif`;
  const lines = wrap(text, Math.min(190, canvas.width - 60)), lh = fs + 3;
  const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 12, h = lines.length * lh + 8;
  let x = cx - w / 2; x = Math.max(camX + 4, Math.min(camX + canvas.width - w - 4, x));
  let y = topY - h - 6;
  for (let guard = 0; guard < 8; guard++) { // empile les bulles qui se chevauchent
    const hit = placed.find((r) => x < r[0] + r[2] && x + w > r[0] && y < r[1] + r[3] && y + h > r[1]);
    if (!hit) break; y = hit[1] - h - 4;
  }
  if (y < camY + 2) y = camY + 2;
  placed.push([x, y, w, h]);
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(x + 2, y + 2, w, h);
  ctx.fillStyle = '#fffaf0'; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  ctx.fillStyle = '#fffaf0'; ctx.fillRect(cx - 4, y + h - 1, 8, 5); ctx.fillStyle = '#3a2a1a'; ctx.fillRect(cx - 5, y + h, 2, 2); ctx.fillRect(cx + 3, y + h, 2, 2);
  ctx.fillStyle = '#2a1a10'; ctx.textBaseline = 'top';
  lines.forEach((l, i) => ctx.fillText(l, x + 6, y + 5 + i * lh));
}

// ---------- boucle de rendu ----------
function fitScale() { const st = $('stage'); return Math.min(st.clientWidth / (world.W * TILE), st.clientHeight / (world.H * TILE)); }
function resize() {
  if (!world) return;
  const st = $('stage');
  canvas.width = Math.max(200, st.clientWidth); canvas.height = Math.max(200, st.clientHeight);
  canvas.style.width = canvas.width + 'px'; canvas.style.height = canvas.height + 'px';
  const fit = fitScale();
  if (!zoomPref) zoomPref = st.clientWidth >= 700 ? fit : 2.25;
  scale = Math.max(fit, Math.min(4, zoomPref));
}
function setZoom(f) { zoomPref = Math.max(fitScale(), Math.min(4, (zoomPref || scale) * f)); resize(); }
window.addEventListener('resize', resize);

function frame(tms) {
  requestAnimationFrame(frame);
  if (!world || !base || !state) return;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0f0b08'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  const U = TILE * scale, MW = world.W * U, MH = world.H * U;
  if (!frame.init) { frame.init = true; camX = 22.5 * U - canvas.width / 2; camY = 15 * U - canvas.height / 2; }
  const cur = state.agents.find((x) => x.name === frame.auto);
  if (!cur || !cur.bubble) { const t = state.agents.find((x) => x.bubble && x.state !== 'sleeping'); if (t) frame.auto = t.name; }
  const sel = follow && disp[selected || frame.auto];
  if (sel) { camX += (sel.x * U + U / 2 - canvas.width / 2 - camX) * 0.12; camY += (sel.y * U + U / 2 - canvas.height / 2 - camY) * 0.12; }
  camX = MW <= canvas.width ? (MW - canvas.width) / 2 : Math.max(0, Math.min(MW - canvas.width, camX));
  camY = MH <= canvas.height ? (MH - canvas.height) / 2 : Math.max(0, Math.min(MH - canvas.height, camY));
  ctx.setTransform(1, 0, 0, 1, -Math.round(camX), -Math.round(camY));
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(base, 0, 0, MW, MH);
  // reflets sur l'eau
  for (let y = 0; y < world.H; y++) for (let x = 0; x < world.W; x++) {
    if (world.tiles[y][x] !== T.WATER) continue;
    const ph = Math.floor(tms / 400 + hash(x, y) * 4) % 4;
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(x * U + (2 + ph * 3) * scale, y * U + (6 + (ph % 2) * 5) * scale, 3 * scale, scale);
  }
  const m = state.minutes / 60;
  const night = m >= 22 || m < 5 ? 1 : m < 7 ? 1 - (m - 5) / 2 : m >= 19 ? (m - 19) / 3 : 0;
  // personnages triés par y
  const list = state.agents.map((a) => {
    const d = (disp[a.name] ||= { x: a.x, y: a.y, f: 0 });
    const dx = a.x - d.x, dy = a.y - d.y;
    if (Math.abs(dx) > 0.01) d.f = Math.sign(dx);
    const k = Math.min(1, 0.08 * Math.max(1, state.speed || 1));
    d.x += dx * k; d.y += dy * k;
    d.moving = Math.abs(dx) + Math.abs(dy) > 0.15;
    return { a, d };
  }).sort((p, q) => p.d.y - q.d.y);
  for (const { a, d } of list) {
    const px = d.x * U, py = d.y * U;
    drawPerson(a, px, py, tms, a.state === 'sleeping', d.f, d.moving);
  }
  // fumée des cheminées
  for (const [sx, sy] of chimneys) for (let k = 0; k < 4; k++) {
    const ph = ((tms / 1800) + k * 0.25 + hash(sx, sy) ) % 1;
    const r = (2 + ph * 5) * scale / 2, x = (sx + Math.sin(ph * 6 + k) * 3 + ph * 6) * scale, y = (sy - ph * 22) * scale;
    ctx.fillStyle = `rgba(235,235,240,${0.55 * (1 - ph)})`; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // nuit
  if (night > 0) {
    ctx.fillStyle = `rgba(12,18,60,${0.55 * night})`; ctx.fillRect(0, 0, MW, MH);
    ctx.fillStyle = `rgba(255,214,110,${0.95 * night})`;
    for (const [x, y, w, h] of lights) ctx.fillRect(x * scale, y * scale, w * scale, h * scale);
  } else if (m >= 17.5 && m < 19) { ctx.fillStyle = 'rgba(255,140,50,.12)'; ctx.fillRect(0, 0, MW, MH); }
  // pluie d'orage
  if (state.weather === 'orage') {
    ctx.fillStyle = 'rgba(25,35,70,.28)'; ctx.fillRect(0, 0, MW, MH);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.strokeStyle = 'rgba(190,210,255,.55)'; ctx.lineWidth = 1.5; ctx.beginPath();
    for (let k = 0; k < 90; k++) { const x = (hash(k, 9) * (canvas.width + 80) + tms * 0.12) % (canvas.width + 80) - 40, y = (hash(k, 4) * canvas.height + tms * 0.9) % canvas.height; ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 13); }
    ctx.stroke(); ctx.restore();
  }
  // étiquettes des lieux
  ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
  const lf = Math.max(10, Math.min(13, scale * 4.6));
  ctx.font = `700 ${lf}px Georgia, serif`;
  for (const b of world.buildings) {
    if (b.kind === 'house') continue;
    const label = b.label, cx = (b.x + b.w / 2 + (b.kind === 'church' ? -2.4 : 0)) * U, cy = b.y * U - 6 * scale;
    const w = ctx.measureText(label).width + 10;
    ctx.fillStyle = 'rgba(30,20,10,.65)'; ctx.fillRect(cx - w / 2, cy - lf / 2 - 2, w, lf + 4);
    ctx.fillStyle = '#f6e7c0'; ctx.fillText(label, cx, cy);
  }
  for (const [id, text, tx, ty] of [['farm', 'Champs', 7, 21], ['pond', 'Étang', 37.5, 21.3], ['forest', 'Forêt', 38.5, 4]]) {
    const w = ctx.measureText(text).width + 10, cx = tx * U, cy = ty * U;
    ctx.fillStyle = 'rgba(30,20,10,.65)'; ctx.fillRect(cx - w / 2, cy - lf / 2 - 2, w, lf + 4);
    ctx.fillStyle = '#f6e7c0'; ctx.fillText(text, cx, cy);
  }
  // noms, indicateurs, bulles
  const placed = [];
  const order = [...list].sort((p, q) => (q.a.name === selected) - (p.a.name === selected));
  const labelOK = new Set();
  for (const { a, d } of order) {
    const nf0 = Math.max(9, Math.min(12, scale * 4)); ctx.font = `600 ${nf0}px system-ui, sans-serif`;
    const wdt = ctx.measureText(a.name).width + 4, lx = d.x * U + U / 2 - wdt / 2, ly = d.y * U + U - 1;
    if (a.name === selected || !placed.some((r) => lx < r[0] + r[2] && lx + wdt > r[0] && ly < r[1] + r[3] && ly + nf0 + 2 > r[1])) { placed.push([lx, ly, wdt, nf0 + 2]); labelOK.add(a.name); }
  }
  for (const { a, d } of list) {
    const cx = d.x * U + U / 2, top = d.y * U - 6 * scale, feet = d.y * U + U;
    const nf = Math.max(9, Math.min(12, scale * 4));
    ctx.font = `600 ${nf}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    if (labelOK.has(a.name)) { ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.8)'; ctx.strokeText(a.name, cx, feet - 1);
    ctx.fillStyle = a.name === selected ? '#ffd966' : '#fff'; ctx.fillText(a.name, cx, feet - 1); }
    if (a.name === selected) { ctx.strokeStyle = '#ffd966'; ctx.lineWidth = 2; ctx.strokeRect(d.x * U + 1, d.y * U - 5 * scale, U - 2, U + 5 * scale); }
    ctx.textAlign = 'left';
    if (a.thinking && !a.bubble) {
      const n = Math.floor(tms / 300) % 4;
      ctx.fillStyle = '#fff'; ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 2;
      ctx.fillRect(cx - 14, top - 14, 28, 12); ctx.strokeRect(cx - 14, top - 14, 28, 12);
      ctx.fillStyle = '#3a2a1a'; for (let i = 0; i < n; i++) ctx.fillRect(cx - 10 + i * 8, top - 9, 4, 4);
    }
  }
  // émotes au-dessus des têtes (quand il n'y a pas de bulle)
  const EM = (a) => {
    if (a.state === 'sleeping') return '💤';
    const t = a.actType, l = a.act || '';
    if (t === 'work') return { farm: '🌾', pond: '🎣', forest: '🪓', bakery: '🥖', forge: '🔨', tavern: '🍺', church: '🙏' }[a.actPlace] || '⚒';
    if (t === 'eat') return /boit/.test(l) ? '🍺' : '🍴';
    if (t === 'market') return '💰'; if (t === 'fight') return '💢'; if (t === 'crime') return '👀';
    if (/cueille/.test(l)) return '🍄'; if (/soigne/.test(l)) return '💊';
    if (t === 'talk') return '💬'; if (t === 'free') return '✨';
    if (a.sat < 20) return '😩'; if (a.mood > 88) return '😊'; return '';
  };
  ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
  ctx.font = `${Math.max(13, Math.min(24, scale * 7))}px system-ui, "Apple Color Emoji", sans-serif`;
  for (const { a, d } of list) if (!a.bubble && !a.thinking) { const e = EM(a); if (e) ctx.fillText(e, d.x * U + U / 2, d.y * U - 3 * scale - Math.sin(tms / 400 + d.x) * 1.5); }
  ctx.textAlign = 'left';
  // fête : confettis autour du puits
  if (state.active.some((e) => e.type === 'festival')) {
    const pl = world.places.plaza;
    for (let k = 0; k < 46; k++) {
      const ph = ((tms / 2200) + hash(k, 3)) % 1;
      ctx.fillStyle = ['#ff6b6b', '#ffd93d', '#6bcB77', '#4d96ff', '#ff9ff3'][k % 5];
      ctx.fillRect((pl.x + (hash(k, 1) - 0.5) * 8) * U, (pl.y - 5 + ph * 7) * U, Math.max(2, scale * 1.6), Math.max(2, scale * 1.6));
    }
  }
  const bp = [];
  for (const { a, d } of [...list].sort((p, q) => (q.a.name === selected) - (p.a.name === selected))) if (a.bubble) bubble(a.bubble, d.x * U + U / 2, d.y * U - 6 * scale, a.state === 'sleeping', bp);
  ctx.textAlign = 'left';
}

let drag = null, tp = null;
Object.defineProperty(window, '__zoom', { get: () => ({ scale, zoomPref, follow, tp: !!tp }) });
const ptrs = new Map();
function zoomAt(newScale, mx, my) {
  const ns = Math.max(fitScale(), Math.min(4, newScale));
  const wx = (camX + mx) / scale, wy = (camY + my) / scale;
  scale = zoomPref = ns; follow = false;
  camX = wx * ns - mx; camY = wy * ns - my;
}
canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ptrs.size === 1) drag = { x: e.clientX, y: e.clientY, cx: camX, cy: camY, moved: false }; else drag = null;
});
canvas.addEventListener('pointermove', (e) => {
  if (!ptrs.has(e.pointerId)) return;
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (tp || !drag) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (Math.abs(dx) + Math.abs(dy) > 6) { drag.moved = true; follow = false; }
  if (drag.moved) { camX = drag.cx - dx; camY = drag.cy - dy; }
});
function endPtr(e) {
  const d = drag; ptrs.delete(e.pointerId);
  if (ptrs.size === 1) { const p = [...ptrs.values()][0]; drag = { x: p.x, y: p.y, cx: camX, cy: camY, moved: true }; return; }
  drag = null;
  if (e.type !== 'pointerup' || !d || d.moved || !state || tp) return;
  const r = canvas.getBoundingClientRect();
  const x = (e.clientX - r.left + camX) / (TILE * scale), y = (e.clientY - r.top + camY) / (TILE * scale) - 0.3;
  let best = null, bd = 1.6;
  for (const a of state.agents) { const dd0 = disp[a.name]; if (!dd0) continue; const dd = Math.hypot(dd0.x + 0.5 - x, dd0.y + 0.5 - y); if (dd < bd) { bd = dd; best = a.name; } }
  select(best);
}
canvas.addEventListener('pointerup', endPtr);
canvas.addEventListener('pointercancel', endPtr);
// pincement à deux doigts (touch events, preventDefault pour empêcher le zoom natif de la page)
const tdist = (e) => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY) || 1;
canvas.addEventListener('touchstart', (e) => { if (e.touches.length === 2) { e.preventDefault(); drag = null; tp = { d: tdist(e), z: scale }; } }, { passive: false });
canvas.addEventListener('touchmove', (e) => {
  if (e.touches.length >= 2) {
    e.preventDefault();
    if (!tp) tp = { d: tdist(e), z: scale };
    const r = canvas.getBoundingClientRect();
    zoomAt(tp.z * tdist(e) / tp.d, (e.touches[0].clientX + e.touches[1].clientX) / 2 - r.left, (e.touches[0].clientY + e.touches[1].clientY) / 2 - r.top);
  } else e.preventDefault();
}, { passive: false });
const touchDone = (e) => { if (e.touches.length < 2) setTimeout(() => { if (!e.touches || e.touches.length < 2) tp = null; }, 80); };
canvas.addEventListener('touchend', touchDone); canvas.addEventListener('touchcancel', touchDone);
for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, (e) => e.preventDefault());
canvas.addEventListener('wheel', (e) => { e.preventDefault(); const r = canvas.getBoundingClientRect(); zoomAt(scale * Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
$('zfit').onclick = () => { zoomPref = fitScale(); resize(); follow = false; };
$('zin').onclick = () => zoomAt(scale * 1.25, canvas.width / 2, canvas.height / 2);
$('zout').onclick = () => zoomAt(scale * 0.8, canvas.width / 2, canvas.height / 2);

// ---------- interface ----------
const ICON = { fermier: '🌾', fermière: '🌾', boulanger: '🥖', 'pêcheuse': '🐟', 'bûcheron': '🪓', forgeronne: '🔨', aubergiste: '🍺', marchand: '💰', 'prêtre': '✝', 'ménestrelle': '🎵' };
const ITEM = { wheat: 'blé', bread: 'pain', fish: 'poisson', wood: 'bois', tool: 'outil', meal: 'repas' };
const bar = (v, col) => `<span class="bar"><i style="width:${v}%;background:${col}"></i></span>`;
const col = (v) => (v > 55 ? '#7fbf5a' : v > 28 ? '#e0a23a' : '#d4533f');
function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

const isMobile = () => window.matchMedia('(max-width: 900px)').matches;
function showTab(t) { document.body.dataset.tab = t; document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.t === t)); if (t === 'log') { const l = $('log'); l.scrollTop = l.scrollHeight; } }
$('tabs').onclick = (e) => { const t = e.target.dataset.t; if (t) showTab(t); };
showTab('list');
function select(name) { selected = name; follow = true; if (name && isMobile()) showTab('detail'); renderSide(); renderLog(true); }
let logItems = [];
function renderLog(full) {
  const el = $('log'), only = $('onlySel').checked && selected;
  const near = el.scrollTop + el.clientHeight >= el.scrollHeight - 30;
  const items = logItems.filter((e) => !only || e.text.includes(selected.split(' ').pop()));
  el.innerHTML = items.slice(-150).map((e) => `<div class="ev ${e.kind}"><span class="st">${e.stamp}</span>${esc(e.text)}</div>`).join('');
  if (near || full) el.scrollTop = el.scrollHeight;
}
$('onlySel').addEventListener('change', () => renderLog(true));

const SHOWN = new WeakMap();
function setHTML(el, html) { if (SHOWN.get(el) === html) return; const st = el.scrollTop; el.innerHTML = html; SHOWN.set(el, html); el.scrollTop = st; }
const REPC = { 'respecté': '#7fbf5a', suspect: '#e0803a', 'mal famé': '#d4533f' };
const EV_BTN = [['storm', '⛈', 'Tempête'], ['festival', '🎉', 'Fête'], ['caravan', '🐪', 'Caravane'], ['wolf', '🐺', 'Loup'], ['blight', '🥀', 'Mauvaise récolte'], ['harvest', '🌾', 'Récolte miracle'], ['tax', '👑', 'Impôt'], ['rumor', '🗣', 'Rumeur']];

function renderSide() {
  if (!state) return;
  setHTML($('list'), state.agents.map((a) => `
    <div class="row ${a.name === selected ? 'sel' : ''}" data-n="${esc(a.name)}">
      <div><span class="dot" style="background:${a.color}"></span><span class="nm">${esc(a.name)}</span> <span class="jb">${ICON[a.job] || ''} ${esc(a.job)}</span>${a.repLabel ? `<span class="rep" style="color:${REPC[a.repLabel]}">${a.repLabel}</span>` : ''}<span class="gold">${a.gold}◉</span></div>
      <div class="bars">${bar(a.sat, col(a.sat))}${bar(a.energy, '#6aa6e8')}${bar(a.health, col(a.health))}</div>
      <div class="ac">${a.thinking ? '💭 réfléchit…' : esc(a.act || (a.state === 'idle' ? 'attend' : a.state))}</div>
    </div>`).join(''));
  document.querySelectorAll('.row').forEach((r) => (r.onclick = () => select(r.dataset.n)));
  const a = state.agents.find((x) => x.name === selected);
  const det = $('detail');
  const typing = document.activeElement && document.activeElement.id === 'whisperIn';
  if (!a) setHTML(det, `<div class="sub">Touche un habitant (sur la carte ou dans la liste) pour voir sa vie intérieure : pensées, secret, relations, souvenirs.</div>`);
  else if (!typing) {
    setHTML(det, `
      <h3>${esc(a.name)} <span class="rep" style="color:${REPC[a.repLabel] || 'var(--dim)'}">${a.repLabel || ''}</span></h3>
      <div class="sub">${esc(a.job)}, ${a.age} ans · ${esc(a.place)}</div>
      <div>${a.traits.map((t) => `<span class="chip">${esc(t)}</span>`).join('')}</div>
      <div class="sub" style="margin-top:4px">${esc(a.bio)}</div>
      <div class="sec"><h4>Pensée</h4><div class="thought">${esc(a.thought || '…')}</div></div>
      <div class="sec"><h4>But en cours</h4>${esc(a.goal || '—')}</div>
      <div class="sec"><h4>Ambition</h4>${esc(a.ambition)}</div>
      <div class="sec"><h4>🔒 Secret</h4><span class="secret">${esc(a.secret)}</span></div>
      <div class="sec">
        <div class="big"><span>Satiété</span>${bar(a.sat, col(a.sat))}<b>${a.sat}</b></div>
        <div class="big"><span>Énergie</span>${bar(a.energy, '#6aa6e8')}<b>${a.energy}</b></div>
        <div class="big"><span>Santé</span>${bar(a.health, col(a.health))}<b>${a.health}</b></div>
        <div class="big"><span>Humeur</span>${bar(a.mood, '#c7a8ee')}<b>${a.mood}</b></div>
        <div class="big"><span>Réputation</span>${bar(Math.max(0, Math.min(100, 50 + a.rep / 2)), a.rep >= 0 ? '#e8b84a' : '#d4533f')}<b>${a.rep > 0 ? '+' : ''}${a.rep}</b></div>
      </div>
      ${a.skills.length ? `<div class="sec"><h4>Compétences</h4>${a.skills.map((s) => `<span class="chip">${esc(s.label)} · niv. ${s.level}</span>`).join('')}</div>` : ''}
      <div class="sec"><h4>Possessions</h4><span class="chip" style="border-color:var(--gold)">${a.gold} or</span>${Object.entries(a.inv).map(([k, q]) => `<span class="chip">${q} ${ITEM[k] || esc(k)}</span>`).join('')}</div>
      <div class="sec"><h4>Relations</h4>${a.rel.map((r) => `<span class="chip ${r.v >= 15 ? 'f' : r.v <= -15 ? 'e' : ''}">${/amou|amour/.test(r.tag) ? '♥ ' : ''}${esc(r.n)} · ${r.tag ? esc(r.tag) : r.l} (${r.v > 0 ? '+' : ''}${r.v})</span>`).join('') || '<span class="sub">Aucune pour l\'instant.</span>'}</div>
      <div class="sec"><h4>Souvenirs récents</h4><ul class="mem">${a.memory.slice(-8).reverse().map((m) => `<li>${esc(m)}</li>`).join('') || '<li>—</li>'}</ul></div>
      <div class="whisper"><input id="whisperIn" maxlength="200" placeholder="Souffler une idée à ${esc(a.name)}…"><button id="whisperBtn">Souffler</button></div>`);
    const inp = $('whisperIn');
    const send = () => { if (!inp.value.trim()) return; sim.whisper(a.name, inp.value); inp.value = ''; inp.blur(); };
    $('whisperBtn').onclick = send; inp.onkeydown = (e) => e.key === 'Enter' && send();
  }
  renderVillage();
  if (document.body.dataset.tab === 'links' || !isMobile()) renderLinks();
}

function renderVillage() {
  const s = state, rank = [...s.agents].sort((x, y) => y.gold - x.gold);
  const p = s.market.prices, d = s.dayStats;
  setHTML($('market'), `
    <div class="sec"><h4>Météo et événements</h4>
      <span class="chip">${s.weather === 'orage' ? '⛈ Orage' : '☀️ Temps clair'}</span>
      ${s.active.map((e) => `<span class="chip ev-on">${e.icon} ${esc(e.label)} <small>→ ${e.until}</small></span>`).join('') || '<span class="sub"> Rien de spécial en cours.</span>'}</div>
    <div class="sec"><h4>Provoquer un événement</h4><div class="evbtns">${EV_BTN.map(([k, i, l]) => `<button data-ev="${k}">${i} ${l}</button>`).join('')}</div></div>
    <div class="sec"><h4>Aujourd'hui</h4><span class="chip">${d.talks} 💬</span><span class="chip">${d.trades} 🤝</span><span class="chip">${d.gifts} 🎁</span><span class="chip ${d.crimes ? 'e' : ''}">${d.crimes} 🦹</span><span class="chip ${d.fights ? 'e' : ''}">${d.fights} 💢</span></div>
    <div class="sec"><h4>Fortunes</h4>${rank.slice(0, 4).map((a) => `<span class="chip">${esc(a.name)} ${a.gold}◉</span>`).join('')}</div>
    <div class="sec"><h4>Marché <small>(caisse ${s.market.gold} or)</small></h4><table><tr><th></th><th>achat</th><th>vente</th><th>stock</th></tr>${Object.entries(p).map(([k, v]) => `<tr class="${v.stock ? '' : 'z'}"><td>${ITEM[k] || k}</td><td>${v.buy}</td><td>${v.sell}</td><td>${v.stock}</td></tr>`).join('')}</table></div>
    ${s.offers.length ? `<div class="sec"><h4>Offres en cours</h4>${s.offers.map((o) => `<div>#${o.id} ${esc(o.from)} → ${esc(o.to)} : ${esc(o.give)} contre ${esc(o.want)}</div>`).join('')}</div>` : ''}`);
  document.querySelectorAll('[data-ev]').forEach((b) => (b.onclick = () => { if (!sim.triggerEvent(b.dataset.ev)) toast('Déjà en cours ou impossible.', 'info'); }));
}

function renderLinks() {
  const ag = state.agents, n = ag.length, R0 = 118, C = 160;
  const pos = ag.map((_, i) => [C + R0 * Math.cos((i / n) * 2 * Math.PI - Math.PI / 2), C + R0 * Math.sin((i / n) * 2 * Math.PI - Math.PI / 2)]);
  let edges = '', labels = '';
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const ri = ag[i].rel.find((r) => r.n === ag[j].name), rj = ag[j].rel.find((r) => r.n === ag[i].name);
    const v = ((ri ? ri.v : 0) + (rj ? rj.v : 0)) / 2, tag = (ri && ri.tag) || (rj && rj.tag) || '';
    if (Math.abs(v) < 6 && !tag) continue;
    const hot = ag[i].name === selected || ag[j].name === selected;
    const love = /amou|amour/.test(tag);
    const colr = love ? '#ff7aa8' : v >= 0 ? '#7fbf5a' : '#d4533f';
    edges += `<line x1="${pos[i][0]}" y1="${pos[i][1]}" x2="${pos[j][0]}" y2="${pos[j][1]}" stroke="${colr}" stroke-width="${(1 + Math.min(5, Math.abs(v) / 14)).toFixed(1)}" opacity="${hot ? 1 : 0.55}" ${v < 0 ? 'stroke-dasharray="5 3"' : ''}/>`;
    if (tag && (hot || !selected)) labels += `<text x="${(pos[i][0] + pos[j][0]) / 2}" y="${(pos[i][1] + pos[j][1]) / 2}" class="el">${love ? '♥ ' : ''}${esc(tag)}</text>`;
  }
  const nodes = ag.map((a, i) => `<g class="nd" data-n="${esc(a.name)}"><circle cx="${pos[i][0]}" cy="${pos[i][1]}" r="${a.name === selected ? 13 : 10}" fill="${a.color}" stroke="${a.name === selected ? '#ffd966' : '#1b1510'}" stroke-width="2.5"/><text x="${pos[i][0]}" y="${pos[i][1] + (pos[i][1] > C ? 25 : -17)}" class="nl">${esc(a.name.replace('Frère ', 'Fr. '))}</text></g>`).join('');
  setHTML($('links'), `<h4 style="margin:0 0 4px">Réseau de relations</h4><svg viewBox="0 0 320 320" class="graph">${edges}${labels}${nodes}</svg><div class="sub">Vert : affinité · rouge pointillé : tension · rose : amour. Touche un habitant pour isoler ses liens.</div>`);
  document.querySelectorAll('.nd').forEach((g) => (g.onclick = () => select(g.dataset.n)));
}

// ---------- bandeaux d'actualité ----------
function toast(text, kind) {
  const box = $('toasts'), el = document.createElement('div');
  el.className = 'toast ' + (kind || 'info'); el.textContent = text.length > 130 ? text.slice(0, 128).replace(/\s\S*$/, '') + '…' : text;
  box.appendChild(el);
  while (box.children.length > 2) box.firstChild.remove();
  setTimeout(() => el.remove(), 6000);
}

function renderTop() {
  $('clock').textContent = `Jour ${state.day} · ${state.clock}`;
  $('btnPause').textContent = state.paused ? '▶' : '⏸';
  document.querySelectorAll('#speeds button').forEach((b) => b.classList.toggle('on', Number(b.dataset.s) === state.speed));
  const s = state.stats;
  $('stats').innerHTML = `<span>Cerveau : <b>${esc(state.model)}</b></span><span>Appels : <b>${s.calls}</b>/${state.maxCalls}</span><span>Tokens : <b>${(s.tokensIn + s.tokensOut).toLocaleString('fr')}</b></span><span>Coût estimé : <b>$${state.cost.toFixed(4)}</b></span>${s.errors ? `<span style="color:var(--warn)">erreurs : ${s.errors}</span>` : ''}`;
  const w = $('warn');
  if (!state.live) { w.hidden = false; w.textContent = "Pas de clé OpenAI : les habitants utilisent un cerveau de secours (règles simples). Touche ⚙ pour saisir ta clé OpenAI."; }
  else if (state.paused && s.calls >= state.maxCalls) { w.hidden = false; w.innerHTML = `Limite d'appels atteinte (${state.maxCalls}). <button id="more">+500 appels et reprendre</button>`; $('more').onclick = () => { sim.maxCalls += 500; sim.paused = false; }; }
  else if (state.lastError && s.errors) { w.hidden = false; w.innerHTML = `Erreur OpenAI : ${esc(state.lastError.slice(0, 140))} <button id="fixset">⚙ Réglages</button>`; $('fixset').onclick = openSettings; }
  else w.hidden = true;
}
// ---------- moteur local ----------
const LS = 'agentsociety.v1', LS_SAVE = 'agentsociety.save.v2';
const cfg = Object.assign({ apiKey: '', model: 'gpt-5-nano', maxCalls: 2000, tickMs: 1500 }, (() => { try { return JSON.parse(localStorage.getItem(LS)) || {}; } catch { return {}; } })());
if (cfg.model === 'gpt-4.1-nano') cfg.model = 'gpt-5-nano'; // l'ancien défaut a été retiré par OpenAI
const brain = createBrain({ apiKey: cfg.apiKey, model: cfg.model });
let saved = null;
try { saved = JSON.parse(localStorage.getItem(LS_SAVE)); } catch {}
let sim;
try { sim = new Sim({ brain, maxCalls: cfg.maxCalls, maxConcurrent: 4, saved }); } catch { sim = new Sim({ brain, maxCalls: cfg.maxCalls, maxConcurrent: 4 }); }
sim.world = world; sim.paused = !cfg.apiKey && !cfg.skipKey;
function save() { try { localStorage.setItem(LS_SAVE, JSON.stringify(sim.serialize())); } catch {} }
function loop() {
  if (!sim.paused) { sim.step(); if (sim.t % 36 === 0) save(); }
  setTimeout(loop, cfg.tickMs / sim.speed);
}
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
window.addEventListener('pagehide', save);

function pull() {
  const s = sim.snapshot();
  s.events = sim.events.filter((e) => e.id > lastEv).slice(-120);
  s.live = brain.live; s.model = brain.live ? brain.model : 'mode secours (sans clé)';
  const [pi, po] = guessPrice(brain.model);
  s.cost = (sim.stats.tokensIn * pi + sim.stats.tokensOut * po) / 1e6;
  return s;
}
let tick = 0;
function refresh() {
  const s = pull();
  if (s.events.length) {
    const first = lastEv === 0 && !refresh.started; refresh.started = true;
    const hl = s.events.filter((e) => e.hl);
    for (const e of (first ? hl.slice(-1) : hl.slice(-3))) toast(e.text.replace(/^[^\s]+ Chronique/, '📜 Chronique'), e.kind);
    lastEv = s.events[s.events.length - 1].id; logItems.push(...s.events); if (logItems.length > 600) logItems.splice(0, 200);
  }
  state = s;
  renderTop();
  if (tick++ % 2 === 0 || s.events.length) renderSide();
  if (s.events.length) renderLog(false);
  if (document.body.dataset.tab === 'links') renderLinks();
  setTimeout(refresh, 600);
}

$('btnPause').onclick = () => { sim.paused = !sim.paused; if (!sim.paused && !cfg.apiKey && !cfg.skipKey) openSettings(); };
$('speeds').innerHTML = [0.5, 1, 2, 4, 8].map((s) => `<button data-s="${s}">${s}×</button>`).join('');
$('speeds').onclick = (e) => { const s = Number(e.target.dataset.s); if (s) sim.speed = s; };

// ---------- réglages ----------
function openSettings() {
  $('setStatus').textContent = '';
  $('setKey').value = cfg.apiKey; $('setModel').value = cfg.model; $('setMax').value = cfg.maxCalls; $('setTick').value = cfg.tickMs;
  $('settings').hidden = false;
}
$('btnSettings').onclick = openSettings;
$('setClose').onclick = () => { $('settings').hidden = true; };
async function detect(key) {
  const st = $('setStatus'); st.textContent = 'Détection des modèles disponibles…';
  try {
    const ids = await listModels(key);
    $('modelList').innerHTML = ids.map((i) => `<option value="${i}">`).join('');
    st.textContent = ids.length ? `${ids.length} modèles trouvés. Les moins chers sont proposés en premier.` : 'Aucun modèle de chat trouvé.';
    return ids;
  } catch (e) { st.textContent = 'Clé refusée ou réseau indisponible (' + e.message + ').'; return null; }
}
$('setDetect').onclick = async () => {
  const ids = await detect($('setKey').value.trim());
  if (ids && ids.length && !ids.includes($('setModel').value.trim())) $('setModel').value = ids[0];
};
$('setSave').onclick = async () => {
  const key = $('setKey').value.trim();
  let model = $('setModel').value.trim() || 'gpt-5-nano';
  if (key) {
    const ids = await detect(key);
    if (ids === null) return; // clé invalide : on reste dans les réglages
    if (ids.length && !ids.includes(model)) { model = ids[0]; $('setStatus').textContent = `« ${$('setModel').value || '?'} » indisponible : ${model} choisi à la place.`; }
  }
  cfg.apiKey = key; cfg.model = model;
  cfg.maxCalls = Math.max(10, Number($('setMax').value) || 2000); cfg.tickMs = Math.max(200, Number($('setTick').value) || 1500);
  cfg.skipKey = !cfg.apiKey;
  localStorage.setItem(LS, JSON.stringify(cfg));
  brain.cfg.apiKey = cfg.apiKey; brain.cfg.model = cfg.model; brain.effort = undefined; sim.maxCalls = cfg.maxCalls;
  sim.paused = false; sim.stats.errors = 0; sim.lastError = '';
  $('settings').hidden = true;
};
$('setNoKey').onclick = () => { cfg.skipKey = true; localStorage.setItem(LS, JSON.stringify(cfg)); sim.paused = false; $('settings').hidden = true; };
$('btnReset').onclick = () => {
  $('settings').hidden = true;
  if (!confirm('Effacer ce village et en recommencer un nouveau ?')) return;
  localStorage.removeItem(LS_SAVE); sim.fresh(); lastEv = 0; logItems = []; for (const k in disp) delete disp[k]; selected = null;
};

renderBase(); resize();
requestAnimationFrame(frame);
refresh(); loop();
if (!cfg.apiKey && !cfg.skipKey) openSettings();
