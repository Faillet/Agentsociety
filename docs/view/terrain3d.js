// Terrain 3D : relief, couleurs par sommet, eau animée, socle en « diorama ».
import * as THREE from '../vendor/three.module.js?v=5';
import { T } from '../engine/mapgen.js?v=5';
import { fbm, vnoise, hash2 } from '../engine/noise.js?v=5';

export const RES = 2; // sommets par tuile
export const PAD = 40; // le monde se prolonge en montagnes au-delà de la carte
const WATER_Y = -0.12;

export function buildTerrain(map) {
  const { W: MW, H: MH, seed } = map;
  const W = MW + PAD * 2, H = MH + PAD * 2;
  const cls = Array.from({ length: H }, (_, y) => Uint8Array.from({ length: W }, (_, x) => {
    const a = x - PAD, b = y - PAD;
    if (a >= 0 && b >= 0 && a < MW && b < MH) return map.tiles[b][a];
    const e = map.tiles[Math.max(0, Math.min(MH - 1, b))][Math.max(0, Math.min(MW - 1, a))]; // la plaine prolonge la vallée ; rivières et lacs se perdent dans la brume
    return e === T.WATER || e === T.SHALLOW ? T.WATER : e === T.SAND ? T.SAND : T.GRASS;
  }));
  // champs lissés par classe (flou 3x3 répété) pour des transitions douces
  const mk = () => new Float32Array(W * H);
  const F = { rock: mk(), water: mk(), sand: mk(), dirt: mk(), shallow: mk() };
  const idx = (x, y) => Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const t = cls[y][x], i = y * W + x;
    if (t === T.ROCK) F.rock[i] = 1; else if (t === T.WATER) F.water[i] = 1; else if (t === T.SHALLOW) { F.water[i] = 1; F.shallow[i] = 1; } else if (t === T.SAND) F.sand[i] = 1; else if (t === T.DIRT) F.dirt[i] = 1;
  }
  const blur = (a, n) => { for (let k = 0; k < n; k++) { const b = mk(); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) s += a[idx(x + i, y + j)] * (i === 0 && j === 0 ? 2 : 1); b[y * W + x] = s / 10; } a.set(b); } };
  for (const k in F) blur(F[k], k === 'rock' ? 3 : 2);
  const samp = (a, u, v) => { // bilinéaire, centres de tuiles (u,v en coordonnées de la carte)
    const x = u + PAD - 0.5, y = v + PAD - 0.5, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
    const g = (i, j) => a[idx(i, j)];
    return (g(x0, y0) * (1 - fx) + g(x0 + 1, y0) * fx) * (1 - fy) + (g(x0, y0 + 1) * (1 - fx) + g(x0 + 1, y0 + 1) * fx) * fy;
  };
  const dep = map.nodes.filter((n) => n.type !== 'tree' && n.type !== 'bush');
  const ledge = (u, v) => { let k = 0; for (const n of dep) { const d = Math.hypot(u - n.x - 0.5, v - n.y - 0.5); if (d < 2.8) { const t = Math.min(1, Math.max(0, (d - 1) / 1.8)); k = Math.max(k, 1 - t * t * (3 - 2 * t)); } } return k; };
  const height = (u, v) => {
    const rock = samp(F.rock, u, v), water = samp(F.water, u, v), shallow = samp(F.shallow, u, v);
    const rough = fbm(u / 4, v / 4, seed + 70, 3), fine = vnoise(u * 2.4, v * 2.4, seed + 71);
    let h = 0.22 + (rough - 0.5) * 0.3 + (fine - 0.5) * 0.05;
    const r = Math.max(0, (rock - 0.25) / 0.75);
    const ridge = 1 - Math.abs(2 * fbm(u / 3.6, v / 3.6, seed + 72, 4) - 1), crag = fbm(u / 1.3, v / 1.3, seed + 75, 3);
    h += r * (1.2 + 5.2 * ridge * ridge + 1.1 * crag + 1.4 * Math.max(0, 1 - v / 10));
    const w = Math.max(0, (water - 0.3) / 0.7);
    h -= w * (1.0 - shallow * 0.55);
    const lk = ledge(u, v); if (lk > 0) h = h * (1 - lk) + 0.3 * lk;
    return h;
  };
  const gx = W * RES + 1, gz = H * RES + 1;
  const geo = new THREE.PlaneGeometry(W, H, gx - 1, gz - 1); geo.rotateX(-Math.PI / 2); geo.translate(MW / 2, 0, MH / 2);
  const pos = geo.attributes.position, col = new Float32Array(pos.count * 3);
  const C = (h) => new THREE.Color(h);
  const MIST = C('#e3ebee'), gA = C('#5f9a3d'), gB = C('#79b24a'), gC = C('#4d8a38'), sand = C('#e0c98c'), wet = C('#b79f6c'), dirt = C('#8f6b43'), rockA = C('#7a7468'), rockB = C('#4f4c52'), snow = C('#eef2f6'), bed = C('#2f6f86');
  const tmp = new THREE.Color();
  const heights = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i), v = pos.getZ(i);
    const h = height(u, v); pos.setY(i, h); heights[i] = h;
    const rock = samp(F.rock, u, v), water = samp(F.water, u, v), sandF = samp(F.sand, u, v), dirtF = samp(F.dirt, u, v);
    const n = fbm(u * 1.3, v * 1.3, seed + 73, 3), n2 = vnoise(u * 5, v * 5, seed + 74);
    tmp.copy(gA).lerp(gB, n).lerp(gC, Math.max(0, n2 - 0.6) * 1.6);
    const fx = Math.max(0, Math.min(MW - 1, Math.floor(u))), fy = Math.max(0, Math.min(MH - 1, Math.floor(v))), f = map.fert[fy][fx]; if (f > 0.55) tmp.lerp(gB, 0.35);
    if (sandF > 0.15) tmp.lerp(sand, Math.min(1, (sandF - 0.15) * 2.2));
    if (dirtF > 0.2) tmp.lerp(dirt, Math.min(1, (dirtF - 0.2) * 2.4)).offsetHSL(0, 0, (n2 - 0.5) * 0.05);
    if (water > 0.25) tmp.lerp(sandF > 0.2 ? wet : bed, Math.min(1, (water - 0.25) * 2.2));
    if (rock > 0.3) {
      const t = Math.min(1, (rock - 0.3) * 2.6), rc = rockA.clone().lerp(rockB, Math.min(1, n2 * 0.7 + Math.abs(Math.sin(u * 2.2 + v * 0.7 + n * 6)) * 0.45));
      tmp.lerp(rc, t);
      if (h > 6.0) tmp.lerp(snow, Math.min(1, (h - 6.0) * 1.2)); else if (h < 2.2) tmp.lerp(gC, Math.max(0, (2.2 - h) * 0.25));
    }
    const lk = ledge(u, v); if (lk > 0.05) tmp.lerp(rockA, Math.min(0.85, lk * 0.9)).lerp(dirt, lk * 0.25);
    const od = Math.hypot(Math.max(0, -u, u - MW), Math.max(0, -v, v - MH)), mk = Math.min(1, Math.max(0, (od - 1.5) / 13)); if (mk > 0) tmp.lerp(MIST, mk * mk * (3 - 2 * mk));
    col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }));
  mesh.receiveShadow = true;

  // eau
  const wg = new THREE.PlaneGeometry(W, H, W * 2, H * 2); wg.rotateX(-Math.PI / 2); wg.translate(MW / 2, WATER_Y, MH / 2);
  const wcol = new Float32Array(wg.attributes.position.count * 3);
  const wp = wg.attributes.position; const base = new Float32Array(wp.count);
  const deep = C('#1f67ad'), shal = C('#5fc0d6');
  for (let i = 0; i < wp.count; i++) {
    const u = wp.getX(i), v = wp.getZ(i), w = samp(F.water, u, v), sh = samp(F.shallow, u, v);
    const t = Math.min(1, Math.max(0, (w - 0.3) * 1.5));
    tmp.copy(shal).lerp(deep, Math.min(1, t * 1.1) * (1 - sh * 0.7)); { const od = Math.hypot(Math.max(0, -u, u - MW), Math.max(0, -v, v - MH)), mk = Math.min(1, Math.max(0, (od - 1.5) / 13)); tmp.lerp(MIST, mk * mk * (3 - 2 * mk)); }
    wcol[i * 3] = tmp.r; wcol[i * 3 + 1] = tmp.g; wcol[i * 3 + 2] = tmp.b; base[i] = w;
  }
  wg.setAttribute('color', new THREE.BufferAttribute(wcol, 3));
  const water = new THREE.Mesh(wg, new THREE.MeshPhongMaterial({ vertexColors: true, transparent: true, opacity: 0.86, shininess: 90, specular: 0x9fd8ff, flatShading: true }));
  const update = (t) => { for (let i = 0; i < wp.count; i++) wp.setY(i, WATER_Y + Math.sin(wp.getX(i) * 1.7 + t * 1.6) * 0.025 + Math.cos(wp.getZ(i) * 2.1 + t * 1.2) * 0.025); wp.needsUpdate = true; wg.computeVertexNormals(); };

  // nappes de brume légères qui dérivent au-dessus de la plaine
  const mist = new THREE.Group();
  const tex = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.clearRect(0, 0, 256, 256);
    for (let i = 0; i < 46; i++) { const px = ((i * 97) % 256), py = ((i * 61 + 17) % 256), r = 26 + ((i * 13) % 40); for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) { const g = x.createRadialGradient(px + ox, py + oy, 0, px + ox, py + oy, r); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(px + ox - r, py + oy - r, r * 2, r * 2); } }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(5, 4); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const layers = [];
  [[0.7, 0.1, 0.012], [1.5, 0.08, -0.008], [2.6, 0.06, 0.005]].forEach(([y, op, sp], i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: tex.clone(), transparent: true, opacity: op, depthWrite: false, color: 0xf2f7fa, fog: false }));
    m.material.map.needsUpdate = true; m.material.map.repeat.set(4 + i, 3 + i); m.rotation.x = -Math.PI / 2; m.position.set(MW / 2, y, MH / 2); m.renderOrder = 5 + i; mist.add(m); layers.push([m, sp, i]);
  });
  const baseUpdate = update;
  const heightAt = (x, z) => height(x, z);
  const fullUpdate = (t) => { baseUpdate(t); for (const [m, sp, i] of layers) { m.material.map.offset.set(t * sp, t * sp * 0.6 + i * 0.3); } };
  return { mesh, water, mist, update: fullUpdate, heightAt, samp, F };
}
