// Peintre de terrain : chaque pixel choisit sa matière via des champs lissés + bruit → rivages et sentiers organiques.
import { T } from '../engine/mapgen.js';
import { vnoise, fbm, hash2 } from '../engine/noise.js';

export const TS = 24;
const C = { G: 0, W: 1, S: 2, R: 3, D: 4 }; // herbe, eau, sable, roche, terre

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 255) => (v < a ? a : v > b ? b : v);

export class Terrain {
  constructor(map) {
    this.map = map; this.W = map.W; this.H = map.H;
    this.cls = Array.from({ length: this.H }, (_, y) => Uint8Array.from(map.tiles[y]));
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.W * TS; this.canvas.height = this.H * TS;
    this.ctx = this.canvas.getContext('2d');
    this.waterCanvas = document.createElement('canvas');
    this.waterCanvas.width = this.W * TS; this.waterCanvas.height = this.H * TS;
    this.wctx = this.waterCanvas.getContext('2d');
    // zone de terre battue au camp
    const { x: cx, y: cy } = map.camp;
    for (let y = cy - 3; y <= cy + 3; y++) for (let x = cx - 3; x <= cx + 3; x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= 5 && this.cls[y]?.[x] === T.GRASS) this.cls[y][x] = T.DIRT;
    this.buildFields();
    this.paintRegion(0, 0, this.W - 1, this.H - 1);
  }
  buildFields() {
    const { W, H } = this;
    const mk = () => new Float32Array(W * H);
    this.f = [mk(), mk(), mk(), mk(), mk()];
    this.depth = mk(); this.shallowF = mk();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) this.setTileFields(x, y);
    // profondeur : flou de « waterness » sur rayon 3
    const w = mk();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const t = this.cls[y][x]; w[y * W + x] = t === T.WATER ? 1 : t === T.SHALLOW ? 0.55 : 0; }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let s = 0, n = 0;
      for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const a = x + i, b = y + j; if (a < 0 || b < 0 || a >= W || b >= H) { s += w[y * W + x]; } else s += w[b * W + a]; n++; }
      this.depth[y * W + x] = s / n;
    }
  }
  setTileFields(x, y) {
    const t = this.cls[y][x], i = y * this.W + x;
    for (let k = 0; k < 5; k++) this.f[k][i] = 0;
    const k = t === T.GRASS ? C.G : t === T.WATER || t === T.SHALLOW ? C.W : t === T.SAND ? C.S : t === T.ROCK ? C.R : C.D;
    this.f[k][i] = 1;
    this.shallowF[i] = t === T.SHALLOW ? 1 : 0;
  }
  sample(arr, u, v) {
    const W = this.W, H = this.H;
    const x = u - 0.5, y = v - 0.5;
    let x0 = Math.floor(x), y0 = Math.floor(y); const fx = x - x0, fy = y - y0;
    const g = (a, b) => arr[(b < 0 ? 0 : b >= H ? H - 1 : b) * W + (a < 0 ? 0 : a >= W ? W - 1 : a)];
    return lerp(lerp(g(x0, y0), g(x0 + 1, y0), fx), lerp(g(x0, y0 + 1), g(x0 + 1, y0 + 1), fx), fy);
  }
  // modifie une tuile (chemin usé, champ…) puis repeint autour
  setTile(x, y, t) { this.cls[y][x] = t; this.setTileFields(x, y); this.paintRegion(x - 1, y - 1, x + 1, y + 1); }

  paintRegion(tx0, ty0, tx1, ty1) {
    tx0 = Math.max(0, tx0); ty0 = Math.max(0, ty0); tx1 = Math.min(this.W - 1, tx1); ty1 = Math.min(this.H - 1, ty1);
    const px0 = tx0 * TS, py0 = ty0 * TS, w = (tx1 - tx0 + 1) * TS, h = (ty1 - ty0 + 1) * TS;
    const img = this.ctx.createImageData(w, h), d = img.data;
    const wimg = this.wctx.createImageData(w, h), wd = wimg.data;
    const seed = this.map.seed;
    for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
      const X = px0 + px, Y = py0 + py, u = X / TS, v = Y / TS;
      const n1 = fbm(u * 1.7, v * 1.7, seed + 31, 3), n2 = vnoise(u * 7, v * 7, seed + 41);
      const warp = (n1 - 0.5) * 0.55 + (n2 - 0.5) * 0.12;
      let best = -9, bc = 0;
      for (let k = 0; k < 5; k++) {
        const s = this.sample(this.f[k], u, v) + (k === C.G ? 0.04 : 0) + (k === C.W ? 0 : 0) + warp * (k === C.G ? 0.9 : -0.5 + k * 0.15);
        if (s > best) { best = s; bc = k; }
      }
      // marge au bord pour liseré
      let r = 0, g = 0, b = 0, wa = 0;
      const grain = hash2(X, Y, seed) - 0.5;
      if (bc === C.G) {
        const m = fbm(u * 3.2, v * 3.2, seed + 51, 2);
        const patch = vnoise(u * 0.9, v * 0.9, seed + 52);
        r = 92 + m * 40 - patch * 8; g = 148 + m * 46 + patch * 6; b = 58 + m * 20;
        const f = this.sample(this.map.fert, u, v);
        if (f > 0.52) { r += 6; g += 10; }
        // herbes hautes (traits)
        const tf = hash2(X >> 1, Y >> 1, seed + 60);
        if (tf > 0.93) { r -= 20; g -= 14; b -= 14; } else if (tf < 0.04) { r += 16; g += 18; b += 6; }
        // fleurs en prairie
        const fl = hash2(X >> 2, Y >> 2, seed + 61);
        if (f > 0.5 && fl > 0.992) { const c = hash2(X >> 2, Y >> 2, 5); if (c < 0.33) { r = 245; g = 235; b = 245; } else if (c < 0.66) { r = 240; g = 200; b = 60; } else { r = 225; g = 100; b = 140; } }
        r += grain * 8; g += grain * 10; b += grain * 6;
      } else if (bc === C.S) {
        const m = fbm(u * 4, v * 4, seed + 53, 2);
        r = 224 + m * 20; g = 200 + m * 20; b = 138 + m * 18;
        if (hash2(X, Y, seed + 9) > 0.965) { r -= 40; g -= 36; b -= 30; }
        const dd = this.sample(this.depth, u, v); if (dd > 0.12) { r -= dd * 55; g -= dd * 40; b -= dd * 20; } // sable mouillé
        r += grain * 9; g += grain * 9; b += grain * 8;
      } else if (bc === C.D) {
        const m = fbm(u * 5, v * 5, seed + 54, 2);
        r = 150 + m * 26; g = 112 + m * 22; b = 72 + m * 14;
        if (hash2(X, Y, seed + 7) > 0.94) { r -= 36; g -= 30; b -= 22; } else if (hash2(X, Y, seed + 8) > 0.97) { r += 24; g += 22; b += 16; }
        r += grain * 8; g += grain * 8; b += grain * 6;
      } else if (bc === C.R) {
        const h0 = fbm(u * 1.1, v * 1.1, seed + 55, 4), hx = fbm((u + 0.22) * 1.1, (v - 0.22) * 1.1, seed + 55, 4);
        const sh = (hx - h0) * 3.2;
        const base = 108 + h0 * 46;
        r = base + sh * 80 + 6; g = base + sh * 76 + 2; b = base + sh * 72 - 2;
        const cr = vnoise(u * 4.5, v * 4.5, seed + 56);
        if (cr < 0.22) { r -= 14; g -= 14; b -= 12; }
        if (h0 > 0.6 && v < 12) { const s = clamp((h0 - 0.6) * 5, 0, 0.85); r = lerp(r, 238, s); g = lerp(g, 242, s); b = lerp(b, 248, s); }
        r += grain * 5; g += grain * 5; b += grain * 5;
      } else {
        const dd = this.sample(this.depth, u, v), sh = this.sample(this.shallowF, u, v);
        const t = clamp(dd * 1.25, 0, 1);
        r = lerp(98, 30, t); g = lerp(188, 96, t); b = lerp(208, 168, t);
        if (sh > 0.4) { r = lerp(r, 118, sh * 0.6); g = lerp(g, 200, sh * 0.6); b = lerp(b, 206, sh * 0.5); }
        const wv = fbm(u * 5 + 3, v * 9, seed + 57, 2);
        r += (wv - 0.5) * 26; g += (wv - 0.5) * 30; b += (wv - 0.5) * 24;
        // reflets pour l'animation
        const streak = vnoise(u * 3.2, v * 11, seed + 58);
        if (streak > 0.78) { wd[(py * w + px) * 4] = 255; wd[(py * w + px) * 4 + 1] = 255; wd[(py * w + px) * 4 + 2] = 255; wd[(py * w + px) * 4 + 3] = clamp((streak - 0.78) * 700, 0, 150); }
        // écume sur les bords
        if (dd < 0.34) { const fo = clamp((0.34 - dd) * 5, 0, 1) * (0.5 + 0.5 * Math.sin(u * 9 + v * 7 + n1 * 12)); r = lerp(r, 245, fo * 0.8); g = lerp(g, 250, fo * 0.8); b = lerp(b, 252, fo * 0.8); }
      }
      // ombre légère au bord de la roche sur l'herbe voisine
      const o = (py * w + px) * 4;
      d[o] = clamp(r); d[o + 1] = clamp(g); d[o + 2] = clamp(b); d[o + 3] = 255;
    }
    this.ctx.putImageData(img, px0, py0);
    this.wctx.clearRect(px0, py0, w, h);
    this.wctx.putImageData(wimg, px0, py0);
  }
}
