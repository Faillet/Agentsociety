// Modèles low-poly (fusionnés, couleurs par sommet) : arbres, buissons, rochers, minerai, souches.
import * as THREE from '../vendor/three.module.js?v=5';
import { mulberry32 } from '../engine/noise.js?v=5';

export function part(geo, color, { x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, ry = 0, jitter = 0.04, seed = 1 } = {}) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(sx, sy, sz)));
  const p = g.attributes.position, r = mulberry32(seed), jm = new Map();
  for (let i = 0; i < p.count; i++) { // même décalage pour les sommets confondus → pas de trous
    const k = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    let j = jm.get(k); if (!j) { j = [(r() - 0.5) * jitter, (r() - 0.5) * jitter, (r() - 0.5) * jitter]; jm.set(k, j); }
    p.setXYZ(i, p.getX(i) + j[0], p.getY(i) + j[1], p.getZ(i) + j[2]);
  }
  const c = new THREE.Color(color), col = new Float32Array(p.count * 3), tri = new THREE.Color();
  for (let i = 0; i < p.count; i++) { // éclaircit le haut, assombrit le bas → volume même sans ombres
    const t = Math.max(0, Math.min(1, (p.getY(i) + 0.1) / 2.2)); tri.copy(c).multiplyScalar(0.78 + t * 0.34);
    col[i * 3] = tri.r; col[i * 3 + 1] = tri.g; col[i * 3 + 2] = tri.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.deleteAttribute('uv');
  return g;
}
export function merge(parts) {
  let n = 0; for (const g of parts) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3); let o = 0;
  for (const g of parts) { pos.set(g.attributes.position.array, o * 3); col.set(g.attributes.color.array, o * 3); o += g.attributes.position.count; }
  const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.BufferAttribute(pos, 3)); m.setAttribute('color', new THREE.BufferAttribute(col, 3)); m.computeVertexNormals(); return m;
}
const cone = (r, h, s = 7) => new THREE.ConeGeometry(r, h, s, 1);
const cyl = (r0, r1, h, s = 6) => new THREE.CylinderGeometry(r1, r0, h, s, 1);
const ico = (r, d = 1) => new THREE.IcosahedronGeometry(r, d);

export function pineGeo(v = 0) {
  const P = [part(cyl(0.12, 0.09, 0.5), '#5a3b22', { y: 0.25, seed: v + 1 })];
  const tiers = 4, greens = ['#1e5a34', '#25693a', '#2c7a40', '#348a46'];
  for (let i = 0; i < tiers; i++) { const t = i / (tiers - 1); P.push(part(cone(0.62 - t * 0.34, 0.78 - t * 0.12), greens[i], { y: 0.62 + i * 0.42, ry: i, seed: v * 7 + i, jitter: 0.07 })); }
  return merge(P);
}
export function oakGeo(v = 0) {
  const P = [part(cyl(0.17, 0.11, 0.8), '#6a4526', { y: 0.4, seed: v + 3 })];
  const b = [[0, 1.2, 0, 0.62, '#3f8f3a'], [-0.42, 1.0, 0.1, 0.46, '#357f34'], [0.4, 1.05, -0.08, 0.5, '#46993f'], [0.05, 1.62, 0.04, 0.46, '#58ab47'], [0.1, 0.95, 0.42, 0.4, '#2f7430']];
  b.forEach(([x, y, z, r, c], i) => P.push(part(ico(r, 1), c, { x, y, z, seed: v * 5 + i, jitter: 0.08, sy: 0.9 })));
  return merge(P);
}
export function bushGeo(ripe, v = 0) {
  const P = [[-0.16, 0.18, 0, 0.2, '#3f8f36'], [0.16, 0.17, 0.05, 0.22, '#4a9c3a'], [0, 0.3, -0.05, 0.22, '#58ab47']].map(([x, y, z, r, c], i) => part(ico(r, 1), c, { x, y, z, seed: v + i, jitter: 0.05 }));
  if (ripe) for (const [x, y, z] of [[-0.2, 0.28, 0.14], [0.15, 0.3, 0.17], [0.02, 0.45, 0.08], [0.28, 0.2, -0.04], [-0.05, 0.22, 0.22]]) P.push(part(ico(0.055, 0), '#c0172e', { x, y, z, jitter: 0 }));
  return merge(P);
}
export function rockGeo(v = 0, big = true) {
  const s = big ? 1 : 0.7;
  return merge([part(new THREE.DodecahedronGeometry(0.34 * s, 0), '#8d8f98', { y: 0.2 * s, sy: 0.75, seed: v + 1, jitter: 0.1 }), part(new THREE.DodecahedronGeometry(0.22 * s, 0), '#a7a9b2', { x: 0.28 * s, y: 0.1 * s, z: 0.1, sy: 0.7, seed: v + 2, jitter: 0.08 }), part(new THREE.DodecahedronGeometry(0.16 * s, 0), '#767884', { x: -0.25 * s, y: 0.08 * s, z: 0.15, seed: v + 3, jitter: 0.06 })]);
}
const ORE = { coal: ['#2a2a2e', '#3c3c44', '#17171a'], iron: ['#b4602a', '#d9803c', '#8a4620'], silver: ['#cfe3f2', '#eef7ff', '#9fb8cc'], gold: ['#f2c230', '#ffe27a', '#c8921a'] };
export function oreGeo(kind = 'iron', v = 0) {
  const BASE = { coal: '#4a4a52', iron: '#7a6658', silver: '#8e98a4', gold: '#8c7d5e' };
  const base = part(new THREE.DodecahedronGeometry(0.36, 0), BASE[kind] || '#7a7c86', { y: 0.2, sy: 0.75, seed: v + 1, jitter: 0.1 }), P = [base];
  const [c0, c1, c2] = ORE[kind] || ORE.iron;
  if (kind === 'coal') [[0.05, 0.3, 0.1, 0.18], [-0.22, 0.2, 0.12, 0.15], [0.25, 0.18, -0.08, 0.14], [0.0, 0.14, 0.26, 0.12]].forEach(([x, y, z, r], i) => P.push(part(new THREE.DodecahedronGeometry(r, 0), i % 2 ? c0 : c1, { x, y, z, seed: i + 9, jitter: 0.05 })));
  else if (kind === 'gold') [[0.05, 0.4, 0.05, 0.1], [-0.2, 0.3, 0.14, 0.09], [0.22, 0.28, -0.1, 0.1], [0.1, 0.22, 0.24, 0.08]].forEach(([x, y, z, r], i) => P.push(part(new THREE.IcosahedronGeometry(r, 0), i % 2 ? c0 : c1, { x, y, z, jitter: 0.02 })));
  else [[0.05, 0.46, 0.05, '#0'], [-0.2, 0.34, 0.14], [0.22, 0.32, -0.1], [0.12, 0.28, 0.24]].forEach(([x, y, z], i) => P.push(part(new THREE.OctahedronGeometry(kind === 'silver' ? 0.11 : 0.12, 0), [c0, c1, c2][i % 3], { x, y, z, sy: kind === 'silver' ? 2.1 : 1.5, ry: i, seed: i, jitter: 0.02 })));
  return merge(P);
}
export function stumpGeo() { return merge([part(cyl(0.16, 0.14, 0.18), '#6b4526', { y: 0.09, seed: 1 }), part(cyl(0.15, 0.15, 0.02), '#c99a5a', { y: 0.19, seed: 2, jitter: 0 })]); }
export function crystalGeo() { return merge([part(new THREE.OctahedronGeometry(0.2, 0), '#f2a85a', { sy: 1.8, y: 0.3, jitter: 0 })]); }

export const MAT = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, flatShading: true });
