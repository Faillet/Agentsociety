import { Sim } from './engine/sim.js';
import { createBrain } from './engine/brain.js';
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
function drawBuilding(c, b, idx) {
  const px = b.x * TILE, py = b.y * TILE, w = b.w * TILE, h = b.h * TILE;
  const wallH = TILE, roofH = h - wallH;
  R(c, px - 1, py + h, w + 2, 4, 'rgba(0,0,0,.22)');
  let roof = ROOFS[idx % ROOFS.length], wall = '#eadcb8', trim = '#7a5a34';
  if (b.kind === 'tavern') { roof = '#8a4a2a'; wall = '#d9c39a'; }
  if (b.kind === 'bakery') { roof = '#cf8a3e'; wall = '#f0e2c4'; }
  if (b.kind === 'forge') { roof = '#4d4d58'; wall = '#a9a9b3'; trim = '#55555e'; }
  if (b.kind === 'church') { roof = '#5d6f94'; wall = '#cfd2da'; trim = '#6f7585'; }
  if (b.kind === 'market') { wall = '#d8c08a'; }
  // mur
  R(c, px, py + roofH, w, wallH, wall);
  R(c, px, py + roofH, w, 2, 'rgba(0,0,0,.18)');
  for (let i = 0; i <= b.w; i++) R(c, px + i * TILE - (i === b.w ? 2 : 0), py + roofH, 2, wallH, trim);
  R(c, px, py + h - 2, w, 2, trim);
  // toit
  if (b.kind === 'market') {
    for (let i = 0; i < b.w * 2; i++) R(c, px + i * 8, py, 8, roofH, i % 2 ? '#f2eadb' : '#c8483a');
    R(c, px, py + roofH - 3, w, 3, 'rgba(0,0,0,.2)');
    for (let i = 0; i < b.w * 2; i++) R(c, px + i * 8, py + roofH, 8, 3, i % 2 ? '#e0d6c0' : '#a73a2e');
    // étals
    const cols = ['#d8453a', '#e8c13a', '#6ab04c', '#c9803a', '#9a6bd0', '#ece6d0'];
    for (let i = 0; i < b.w; i++) { if (i === b.door.x - b.x) continue; R(c, px + i * TILE + 2, py + roofH + 6, 12, 7, '#8a5a2e'); R(c, px + i * TILE + 3, py + roofH + 4, 10, 3, cols[i % cols.length]); }
  } else {
    for (let r = 0; r < roofH; r += 4) {
      R(c, px, py + r, w, 4, r % 8 ? shade(roof, -14) : roof);
      for (let k = 0; k < w; k += 8) R(c, px + k + (r % 8 ? 4 : 0), py + r, 1, 4, shade(roof, -28));
    }
    R(c, px, py, w, 2, shade(roof, 30));
    R(c, px - 2, py + roofH - 2, w + 4, 3, shade(roof, -40));
  }
  // détails par type
  if (b.kind === 'church') {
    const cx = px + w / 2;
    R(c, cx - 6, py - 2, 12, roofH - 2, '#cfd2da'); R(c, cx - 7, py - 6, 14, 4, '#5d6f94'); R(c, cx - 1, py - 14, 2, 9, '#e8d36a'); R(c, cx - 4, py - 11, 8, 2, '#e8d36a');
    R(c, cx - 3, py + 4, 6, 8, '#2a3a6a');
  }
  if (b.kind === 'bakery' || b.kind === 'forge') {
    const cx = px + w - 12;
    R(c, cx, py - 8, 6, 12, b.kind === 'forge' ? '#3a3a42' : '#a05a3a'); R(c, cx - 1, py - 9, 8, 2, '#222');
    if (b.kind === 'forge') { R(c, cx + 1, py - 14, 4, 4, 'rgba(120,120,130,.6)'); }
  }
  // fenêtres + porte
  const dx = (b.door.x - b.x) * TILE;
  for (let i = 0; i < b.w; i++) {
    if (i * TILE === dx || b.kind === 'market') continue;
    const wx = px + i * TILE + 4, wy = py + roofH + 4;
    R(c, wx, wy, 8, 8, trim); R(c, wx + 1, wy + 1, 6, 6, '#9fd0f0'); R(c, wx + 3, wy + 1, 1, 6, trim); R(c, wx + 1, wy + 3, 6, 1, trim);
    lights.push([wx + 1, wy + 1, 6, 6]);
  }
  R(c, px + dx + 2, py + roofH + 2, 12, 14, '#4a2f18'); R(c, px + dx + 3, py + roofH + 3, 10, 13, '#6b4527'); R(c, px + dx + 11, py + roofH + 9, 2, 2, '#e8c13a');
  // enseignes
  if (b.kind === 'tavern') { R(c, px + dx + 14, py + roofH - 2, 2, 2, '#3a2a1a'); R(c, px + dx + 16, py + roofH - 2, 12, 12, '#5a3a1a'); R(c, px + dx + 19, py + roofH + 1, 6, 6, '#f0c040'); R(c, px + dx + 25, py + roofH + 2, 2, 4, '#f0c040'); R(c, px + dx + 19, py + roofH, 6, 2, '#fff'); }
  if (b.kind === 'bakery') { R(c, px + dx + 14, py + roofH + 2, 10, 8, '#8a5a2e'); R(c, px + dx + 16, py + roofH + 4, 6, 4, '#e8b45a'); }
  if (b.kind === 'forge') { R(c, px + dx + 14, py + roofH + 8, 10, 4, '#2a2a2f'); R(c, px + dx + 16, py + roofH + 6, 6, 3, '#2a2a2f'); R(c, px + dx - 12, py + roofH + 8, 8, 6, '#ff7a22'); R(c, px + dx - 10, py + roofH + 9, 4, 3, '#ffd24a'); }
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
  lights = [];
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
  return lines.slice(0, 5);
}
function bubble(text, cx, topY, italic) {
  const fs = Math.max(11, Math.min(14, scale * 5));
  ctx.font = `${italic ? 'italic ' : ''}${fs}px system-ui, sans-serif`;
  const lines = wrap(text, 190), lh = fs + 2;
  const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 12, h = lines.length * lh + 8;
  let x = cx - w / 2; x = Math.max(4, Math.min(world.W * TILE * scale - w - 4, x));
  let y = topY - h - 6; if (y < 2) y = 2;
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
  if (!zoomPref) zoomPref = fit >= 1.5 ? fit : 2.25;
  scale = Math.max(fit, Math.min(4, zoomPref));
  scale = Math.floor(scale * 8) / 8;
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
  const sel = follow && selected && disp[selected];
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
  // nuit
  if (night > 0) {
    ctx.fillStyle = `rgba(12,18,60,${0.55 * night})`; ctx.fillRect(0, 0, MW, MH);
    ctx.fillStyle = `rgba(255,214,110,${0.95 * night})`;
    for (const [x, y, w, h] of lights) ctx.fillRect(x * scale, y * scale, w * scale, h * scale);
  } else if (m >= 17.5 && m < 19) { ctx.fillStyle = 'rgba(255,140,50,.12)'; ctx.fillRect(0, 0, MW, MH); }
  // étiquettes des lieux
  ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
  const lf = Math.max(10, Math.min(13, scale * 4.6));
  ctx.font = `700 ${lf}px Georgia, serif`;
  for (const b of world.buildings) {
    if (b.kind === 'house') continue;
    const label = b.label, cx = (b.x + b.w / 2) * U, cy = b.y * U - 6 * scale;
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
  for (const { a, d } of list) {
    const cx = d.x * U + U / 2, top = d.y * U - 6 * scale, feet = d.y * U + U;
    const nf = Math.max(9, Math.min(12, scale * 4));
    ctx.font = `600 ${nf}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.8)'; ctx.strokeText(a.name, cx, feet - 1);
    ctx.fillStyle = a.name === selected ? '#ffd966' : '#fff'; ctx.fillText(a.name, cx, feet - 1);
    if (a.name === selected) { ctx.strokeStyle = '#ffd966'; ctx.lineWidth = 2; ctx.strokeRect(d.x * U + 1, d.y * U - 5 * scale, U - 2, U + 5 * scale); }
    ctx.textAlign = 'left';
    if (a.thinking && !a.bubble) {
      const n = Math.floor(tms / 300) % 4;
      ctx.fillStyle = '#fff'; ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 2;
      ctx.fillRect(cx - 14, top - 14, 28, 12); ctx.strokeRect(cx - 14, top - 14, 28, 12);
      ctx.fillStyle = '#3a2a1a'; for (let i = 0; i < n; i++) ctx.fillRect(cx - 10 + i * 8, top - 9, 4, 4);
    }
  }
  for (const { a, d } of list) if (a.bubble) bubble(a.bubble, d.x * U + U / 2, d.y * U - 6 * scale, a.state === 'sleeping');
  ctx.textAlign = 'left';
}

let drag = null;
canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, cx: camX, cy: camY, moved: false }; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (Math.abs(dx) + Math.abs(dy) > 6) { drag.moved = true; follow = false; }
  if (drag.moved) { camX = drag.cx - dx; camY = drag.cy - dy; }
});
canvas.addEventListener('pointerup', (e) => {
  const d = drag; drag = null;
  if (!d || d.moved || !state) return;
  const r = canvas.getBoundingClientRect();
  const x = (e.clientX - r.left + camX) / (TILE * scale), y = (e.clientY - r.top + camY) / (TILE * scale) - 0.3;
  let best = null, bd = 1.6;
  for (const a of state.agents) { const dd0 = disp[a.name]; if (!dd0) continue; const dd = Math.hypot(dd0.x + 0.5 - x, dd0.y + 0.5 - y); if (dd < bd) { bd = dd; best = a.name; } }
  select(best);
});
$('zin').onclick = () => setZoom(1.25); $('zout').onclick = () => setZoom(0.8);

// ---------- interface ----------
const ICON = { fermier: '🌾', fermière: '🌾', boulanger: '🥖', 'pêcheuse': '🐟', 'bûcheron': '🪓', forgeronne: '🔨', aubergiste: '🍺', marchand: '💰', 'prêtre': '✝', 'ménestrelle': '🎵' };
const ITEM = { wheat: 'blé', bread: 'pain', fish: 'poisson', wood: 'bois', tool: 'outil', meal: 'repas' };
const bar = (v, col) => `<span class="bar"><i style="width:${v}%;background:${col}"></i></span>`;
const col = (v) => (v > 55 ? '#7fbf5a' : v > 28 ? '#e0a23a' : '#d4533f');
function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

function select(name) { selected = name; follow = true; renderSide(); renderLog(true); }
let logItems = [];
function renderLog(full) {
  const el = $('log'), only = $('onlySel').checked && selected;
  const near = el.scrollTop + el.clientHeight >= el.scrollHeight - 30;
  const items = logItems.filter((e) => !only || e.text.includes(selected.split(' ').pop()));
  el.innerHTML = items.slice(-150).map((e) => `<div class="ev ${e.kind}"><span class="st">${e.stamp}</span>${esc(e.text)}</div>`).join('');
  if (near || full) el.scrollTop = el.scrollHeight;
}
$('onlySel').addEventListener('change', () => renderLog(true));

function renderSide() {
  if (!state) return;
  $('list').innerHTML = state.agents.map((a) => `
    <div class="row ${a.name === selected ? 'sel' : ''}" data-n="${esc(a.name)}">
      <div><span class="dot" style="background:${a.color}"></span><span class="nm">${esc(a.name)}</span> <span class="jb">${ICON[a.job] || ''} ${esc(a.job)}</span><span class="gold">${a.gold}◉</span></div>
      <div class="bars">${bar(a.sat, col(a.sat))}${bar(a.energy, '#6aa6e8')}${bar(a.health, col(a.health))}</div>
      <div class="ac">${a.thinking ? '💭 réfléchit…' : esc(a.act || (a.state === 'idle' ? 'attend' : a.state))}</div>
    </div>`).join('');
  document.querySelectorAll('.row').forEach((r) => (r.onclick = () => select(r.dataset.n)));
  const a = state.agents.find((x) => x.name === selected);
  const det = $('detail');
  if (!a) { det.innerHTML = `<div class="sub">Clique sur un habitant (carte ou liste) pour voir sa vie intérieure.</div>`; }
  else {
    const keep = document.activeElement && document.activeElement.id === 'whisperIn' ? document.getElementById('whisperIn').value : '';
    det.innerHTML = `
      <h3>${esc(a.name)}</h3>
      <div class="sub">${esc(a.job)}, ${a.age} ans · ${esc(a.place)}</div>
      <div>${a.traits.map((t) => `<span class="chip">${esc(t)}</span>`).join('')}</div>
      <div class="sub" style="margin-top:4px">${esc(a.bio)}</div>
      <div class="sec"><h4>Pensée</h4><div class="thought">${esc(a.thought || '…')}</div></div>
      <div class="sec"><h4>But</h4>${esc(a.goal || 'Pas encore de but précis.')}</div>
      <div class="sec">
        <div class="big"><span>Satiété</span>${bar(a.sat, col(a.sat))}<b>${a.sat}</b></div>
        <div class="big"><span>Énergie</span>${bar(a.energy, '#6aa6e8')}<b>${a.energy}</b></div>
        <div class="big"><span>Santé</span>${bar(a.health, col(a.health))}<b>${a.health}</b></div>
        <div class="big"><span>Humeur</span>${bar(a.mood, '#c7a8ee')}<b>${a.mood}</b></div>
      </div>
      <div class="sec"><h4>Possessions</h4><span class="chip" style="border-color:var(--gold)">${a.gold} or</span>${Object.entries(a.inv).map(([k, q]) => `<span class="chip">${q} ${ITEM[k] || esc(k)}</span>`).join('') || ''}</div>
      <div class="sec"><h4>Relations</h4>${a.rel.map((r) => `<span class="chip ${r.v >= 15 ? 'f' : r.v <= -15 ? 'e' : ''}">${esc(r.n)} · ${r.l} (${r.v > 0 ? '+' : ''}${r.v})</span>`).join('') || '<span class="sub">Aucune pour l\'instant.</span>'}</div>
      <div class="sec"><h4>Souvenirs récents</h4><ul class="mem">${a.memory.slice(-8).reverse().map((m) => `<li>${esc(m)}</li>`).join('') || '<li>—</li>'}</ul></div>
      <div class="whisper"><input id="whisperIn" maxlength="200" placeholder="Souffler une idée à ${esc(a.name)}…"><button id="whisperBtn">Souffler</button></div>`;
    const inp = $('whisperIn'); inp.value = keep; if (keep) inp.focus();
    const send = () => { if (!inp.value.trim()) return; sim.whisper(a.name, inp.value); inp.value = ''; };
    $('whisperBtn').onclick = send; inp.onkeydown = (e) => e.key === 'Enter' && send();
  }
  const p = state.market.prices;
  $('market').innerHTML = `<b>Marché</b> <span style="color:var(--dim)">(caisse : ${state.market.gold} or)</span><table><tr><th></th><th>achat</th><th>vente</th><th>stock</th></tr>${Object.entries(p).map(([k, v]) => `<tr><td>${ITEM[k] || k}</td><td>${v.buy}</td><td>${v.sell}</td><td>${v.stock}</td></tr>`).join('')}</table>${state.offers.length ? `<div style="margin-top:6px"><b>Offres en cours</b>${state.offers.map((o) => `<div>#${o.id} ${esc(o.from)} → ${esc(o.to)} : ${esc(o.give)} contre ${esc(o.want)}</div>`).join('')}</div>` : ''}`;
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
  else if (state.lastError && s.errors) { w.hidden = false; w.textContent = 'Dernière erreur API : ' + state.lastError; }
  else w.hidden = true;
}
// ---------- moteur local ----------
const LS = 'agentsociety.v1', LS_SAVE = 'agentsociety.save.v1';
const cfg = Object.assign({ apiKey: '', model: 'gpt-4.1-nano', maxCalls: 2000, tickMs: 1500, priceIn: 0.1, priceOut: 0.4 }, (() => { try { return JSON.parse(localStorage.getItem(LS)) || {}; } catch { return {}; } })());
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
  s.cost = (sim.stats.tokensIn * cfg.priceIn + sim.stats.tokensOut * cfg.priceOut) / 1e6;
  return s;
}
let tick = 0;
function refresh() {
  const s = pull();
  if (s.events.length) { lastEv = s.events[s.events.length - 1].id; logItems.push(...s.events); if (logItems.length > 600) logItems.splice(0, 200); }
  state = s;
  renderTop();
  if (tick++ % 2 === 0 || s.events.length) renderSide();
  if (s.events.length) renderLog(false);
  setTimeout(refresh, 600);
}

$('btnPause').onclick = () => { sim.paused = !sim.paused; if (!sim.paused && !cfg.apiKey && !cfg.skipKey) openSettings(); };
$('speeds').innerHTML = [0.5, 1, 2, 4, 8].map((s) => `<button data-s="${s}">${s}×</button>`).join('');
$('speeds').onclick = (e) => { const s = Number(e.target.dataset.s); if (s) sim.speed = s; };

// ---------- réglages ----------
function openSettings() {
  $('setKey').value = cfg.apiKey; $('setModel').value = cfg.model; $('setMax').value = cfg.maxCalls; $('setTick').value = cfg.tickMs;
  $('settings').hidden = false;
}
$('btnSettings').onclick = openSettings;
$('setClose').onclick = () => { $('settings').hidden = true; };
$('setSave').onclick = () => {
  cfg.apiKey = $('setKey').value.trim(); cfg.model = $('setModel').value.trim() || 'gpt-4.1-nano';
  cfg.maxCalls = Math.max(10, Number($('setMax').value) || 2000); cfg.tickMs = Math.max(200, Number($('setTick').value) || 1500);
  cfg.skipKey = !cfg.apiKey;
  localStorage.setItem(LS, JSON.stringify(cfg));
  brain.cfg.apiKey = cfg.apiKey; brain.cfg.model = cfg.model; sim.maxCalls = cfg.maxCalls;
  sim.paused = false; sim.stats.errors = 0; sim.lastError = '';
  $('settings').hidden = true;
};
$('setNoKey').onclick = () => { cfg.skipKey = true; localStorage.setItem(LS, JSON.stringify(cfg)); sim.paused = false; $('settings').hidden = true; };
$('btnReset').onclick = () => {
  if (!confirm('Effacer ce village et en recommencer un nouveau ?')) return;
  localStorage.removeItem(LS_SAVE); sim.fresh(); lastEv = 0; logItems = []; for (const k in disp) delete disp[k]; selected = null;
};

renderBase(); resize();
requestAnimationFrame(frame);
refresh(); loop();
if (!cfg.apiKey && !cfg.skipKey) openSettings();
