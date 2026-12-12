// Bâtiments 3D low-poly. Origine = centre de l'emprise au sol, porte au sud (+z). Chantier : mur découpé par un plan qui monte + échafaudage.
import * as THREE from '../vendor/three.module.js?v=5';
import { part, merge } from './props.js?v=5';

const C = { wood: '#8b5e34', plank: '#b98a52', dark: '#5a3b22', stone: '#a3a39c', stoneD: '#7d7d78', white: '#ece6d6', red: '#c24a2c', thatch: '#d6b25a', slate: '#5d6b8a', roofB: '#b5472c', green: '#5f9a3d', soil: '#6b4a2b', black: '#2a2a2e', glass: '#ffe9a8' };
const box = (w, h, d, c, x = 0, y = 0, z = 0, o = {}) => part(new THREE.BoxGeometry(w, h, d), c, { x, y: y + h / 2, z, jitter: 0, ...o });
const cyl = (r0, r1, h, c, x = 0, y = 0, z = 0, s = 8) => part(new THREE.CylinderGeometry(r1, r0, h, s), c, { x, y: y + h / 2, z, jitter: 0 });
const pyr = (w, d, h, c, x = 0, y = 0, z = 0) => { const g = new THREE.ConeGeometry(0.7071, 1, 4); g.rotateY(Math.PI / 4); return part(g, c, { x, y: y + h / 2, z, sx: w, sy: h, sz: d, jitter: 0 }); };
function gableGeo() { // prisme : faîtage le long de x
  const P = [[-.5, 0, -.5], [.5, 0, -.5], [.5, 0, .5], [-.5, 0, .5], [-.5, 1, 0], [.5, 1, 0]], tri = [[0, 3, 4], [1, 5, 2], [0, 4, 5, 1], [3, 2, 5, 4], [0, 1, 2, 3]];
  const pos = []; const q = (a, b, c) => { for (const i of [c, b, a]) pos.push(...P[i]); };
  q(0, 4, 3); q(1, 2, 5); q(0, 1, 5); q(0, 5, 4); q(3, 4, 5); q(3, 5, 2); // pignons + pentes
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); return g;
}
const gable = (w, d, h, c, x = 0, y = 0, z = 0, ry = 0) => part(gableGeo(), c, { x, y, z, sx: w, sy: h, sz: d, ry, jitter: 0 });
const win = (w, h, x, y, z, ry = 0) => part(new THREE.BoxGeometry(w, h, 0.04), C.glass, { x, y: y + h / 2, z, ry, jitter: 0 });

export const glassMat = new THREE.MeshBasicMaterial({ color: '#3b4a63' });
export const fireMat = new THREE.MeshBasicMaterial({ color: '#ff9a2e' });
export function setNight(n) { glassMat.color.set('#3b4a63').lerp(new THREE.Color('#ffd98a'), Math.min(1, n * 1.2)); }

// retourne { body: parts[], glass: parts[], fire: parts[], H }
const DEF = {
  hut(w, d) { const wl = []; wl.push(box(1.5, 0.75, 1.4, C.plank, 0, 0, 0), box(1.5, 0.08, 1.4, C.dark, 0, 0.75, 0)); wl.push(pyr(2.0, 1.9, 0.95, C.thatch, 0, 0.78, 0), box(0.34, 0.55, 0.05, C.dark, 0, 0, 0.72), box(0.22, 0.22, 0.05, C.dark, 0.48, 0.32, 0.72)); wl.push(box(0.22, 0.45, 0.22, C.stoneD, 0.5, 0.9, -0.3)); return { body: wl, glass: [win(0.2, 0.2, 0.48, 0.33, 0.745)], H: 1.8 }; },
  storehouse(w, d) { const b = [box(2.6, 0.95, 1.5, C.wood, 0, 0, 0), gable(2.9, 1.9, 0.85, C.roofB, 0, 0.95, 0), box(0.8, 0.8, 0.05, C.dark, 0, 0, 0.77), box(0.45, 0.4, 0.4, C.plank, 1.0, 0, 1.1), box(0.4, 0.34, 0.4, C.plank, 1.4, 0, 0.9), cyl(0.2, 0.2, 0.5, C.dark, -1.0, 0, 1.1, 8)]; return { body: b, glass: [], H: 1.9 }; },
  farm() { const b = []; for (let r = 0; r < 6; r++) b.push(box(2.7, 0.07, 0.28, C.soil, 0, 0, -1.2 + r * 0.46 - 0.1)); for (let r = 0; r < 6; r++) for (let k = 0; k < 7; k++) b.push(box(0.1, 0.22, 0.1, k % 3 === 0 ? '#e0c34a' : C.green, -1.2 + k * 0.4, 0.07, -1.2 + r * 0.46 - 0.1)); b.push(box(0.06, 0.8, 0.06, C.dark, 1.3, 0, 1.2), box(0.5, 0.06, 0.06, C.dark, 1.3, 0.62, 1.2), box(0.2, 0.25, 0.14, '#d9a05a', 1.3, 0.62, 1.2)); return { body: b, glass: [], H: 0.9 }; },
  fishery() { const b = [box(1.2, 0.6, 1.1, C.plank, 0, 0.35, 0), pyr(1.6, 1.5, 0.7, C.thatch, 0, 0.95, 0), box(0.28, 0.5, 0.05, C.dark, 0, 0.35, 0.56)]; for (const [x, z] of [[-0.55, -0.5], [0.55, -0.5], [-0.55, 0.5], [0.55, 0.5]]) b.push(cyl(0.07, 0.07, 0.45, C.dark, x, 0, z, 6)); b.push(box(0.9, 0.05, 0.05, C.dark, 0.75, 0.9, 0.9), box(0.05, 0.9, 0.05, C.dark, 0.3, 0, 0.9), box(0.05, 0.9, 0.05, C.dark, 1.2, 0, 0.9)); for (let i = 0; i < 4; i++) b.push(box(0.05, 0.3, 0.02, '#9fb8c8', 0.45 + i * 0.2, 0.55, 0.9)); return { body: b, glass: [], H: 1.7 }; },
  sawmill() { const b = [box(2.6, 0.12, 1.4, C.dark, 0, 0, 0)]; for (const [x, z] of [[-1.2, -0.6], [1.2, -0.6], [-1.2, 0.6], [1.2, 0.6]]) b.push(box(0.12, 1.1, 0.12, C.wood, x, 0, z)); b.push(gable(2.9, 1.7, 0.55, C.roofB, 0, 1.1, 0), box(0.9, 0.35, 0.28, C.plank, 0, 0.12, 0.1), cyl(0.28, 0.28, 0.06, '#c4c8d0', 0, 0.5, 0.26, 12)); for (let i = 0; i < 4; i++) b.push(cyl(0.12, 0.12, 0.9, '#9a6a3a', 1.1 - (i % 2) * 0.1, 0.12 + Math.floor(i / 2) * 0.22, 0.9 - (i % 2) * 0.28, 7)); return { body: b, glass: [], H: 1.7 }; },
  mine() { const b = [box(2.1, 0.08, 1.7, C.stoneD, 0, 0, 0), box(0.18, 1.2, 0.18, C.wood, -0.55, 0, 0.45), box(0.18, 1.2, 0.18, C.wood, 0.55, 0, 0.45), box(1.4, 0.2, 0.22, C.wood, 0, 1.12, 0.45), box(1.0, 1.05, 0.1, '#15151a', 0, 0.04, 0.4), gable(1.6, 0.9, 0.3, C.dark, 0, 1.3, 0.45)]; b.push(box(0.5, 0.25, 0.35, C.black, 0.75, 0.15, 0.9), cyl(0.07, 0.07, 0.1, C.dark, 0.6, 0, 1.05, 6), cyl(0.07, 0.07, 0.1, C.dark, 0.9, 0, 1.05, 6), box(0.5, 0.06, 0.8, C.dark, 0, 0.04, 1.0)); return { body: b, glass: [], H: 1.7 }; },
  bakery() { const b = [box(2.5, 1.0, 1.5, C.stone, 0, 0, 0), box(2.5, 0.08, 1.5, C.dark, 0, 1.0, 0), gable(2.8, 1.8, 0.8, C.red, 0, 1.0, 0), box(0.4, 0.55, 0.4, C.stoneD, 0.8, 1.2, -0.3), box(0.8, 0.7, 0.05, '#d9b27a', -0.5, 0, 0.77), box(0.34, 0.6, 0.05, C.dark, 0.3, 0, 0.77)]; return { body: b, glass: [win(0.28, 0.28, 0.85, 0.4, 0.77), win(0.28, 0.28, -1.0, 0.4, 0.77)], fire: [part(new THREE.BoxGeometry(0.2, 0.12, 0.05), '#ff9a2e', { x: 0.8, y: 0.15, z: -0.2, jitter: 0 })], H: 2.0 }; },
  forge() { const b = [box(2.5, 0.95, 1.5, '#6c6a68', 0, 0, 0), box(2.5, 0.08, 1.5, C.dark, 0, 0.95, 0), gable(2.8, 1.8, 0.7, C.slate, 0, 0.95, 0), box(0.5, 1.5, 0.5, C.stoneD, 0.85, 0, -0.35), box(0.62, 0.1, 0.62, C.black, 0.85, 1.5, -0.35), box(0.32, 0.18, 0.28, C.black, -0.7, 0, 1.05), box(0.5, 0.1, 0.22, C.black, -0.7, 0.18, 1.05), box(0.34, 0.6, 0.05, C.dark, 0.2, 0, 0.77)]; return { body: b, glass: [], fire: [part(new THREE.BoxGeometry(0.5, 0.3, 0.05), '#ff7a1e', { x: 0.2, y: 0.4, z: 0.77, jitter: 0 })], H: 2.0 }; },
  tavern() { const b = [box(2.6, 1.0, 2.5, C.plank, 0, 0, 0), box(2.7, 0.1, 2.6, C.dark, 0, 1.0, 0), box(2.5, 0.9, 2.4, C.white, 0, 1.1, 0), box(2.5, 0.07, 0.07, C.dark, 0, 1.55, 1.2), gable(2.9, 2.2, 1.05, C.roofB, 0, 2.0, 0), box(0.4, 0.6, 0.4, C.stoneD, -0.9, 2.2, -0.4), box(0.44, 0.7, 0.05, C.dark, 0, 0, 1.26), box(0.05, 0.05, 0.55, C.dark, 1.3, 1.3, 1.5), box(0.4, 0.28, 0.05, '#d9a05a', 1.3, 1.02, 1.78)]; return { body: b, glass: [win(0.32, 0.34, -0.85, 0.5, 1.26), win(0.32, 0.34, 0.85, 0.5, 1.26), win(0.32, 0.34, -0.7, 1.35, 1.2), win(0.32, 0.34, 0.7, 1.35, 1.2)], H: 3.0 }; },
  chapel() { const b = [box(2.4, 1.5, 2.6, C.white, 0, 0, 0.1), gable(2.7, 2.9, 1.0, C.slate, 0, 1.5, 0.1, Math.PI / 2), box(1.0, 2.6, 1.0, C.white, 0, 0, -1.1), pyr(1.3, 1.3, 1.1, C.slate, 0, 2.6, -1.1), box(0.06, 0.5, 0.06, '#e8c24a', 0, 3.7, -1.1), box(0.3, 0.06, 0.06, '#e8c24a', 0, 3.95, -1.1), box(0.5, 0.9, 0.06, '#3d2a1a', 0, 0, 1.43), box(0.34, 0.5, 0.06, '#28304f', 0, 2.0, -0.57)]; return { body: b, glass: [win(0.3, 0.7, -0.8, 0.5, 1.42), win(0.3, 0.7, 0.8, 0.5, 1.42), win(0.06, 0.7, 1.21, 0.5, 0.1, Math.PI / 2), win(0.06, 0.7, -1.21, 0.5, 0.1, Math.PI / 2)], H: 4.0 }; },
  well() { const b = []; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; b.push(box(0.26, 0.5, 0.26, C.stone, Math.sin(a) * 0.52, 0, Math.cos(a) * 0.52, { ry: a })); } b.push(cyl(0.45, 0.45, 0.04, '#3f7fa8', 0, 0.42, 0, 12), box(0.1, 1.3, 0.1, C.wood, -0.62, 0, 0), box(0.1, 1.3, 0.1, C.wood, 0.62, 0, 0), box(1.5, 0.1, 0.12, C.wood, 0, 1.28, 0), gable(1.5, 0.95, 0.45, C.roofB, 0, 1.34, 0, 0), cyl(0.05, 0.05, 0.9, C.plank, 0, 0.7, 0, 6)); return { body: b, glass: [], H: 1.8 }; },
  windmill() { const b = [cyl(1.0, 0.7, 1.9, C.stone, 0, 0, 0, 8), cyl(0.78, 0.78, 0.1, C.dark, 0, 1.9, 0, 8), pyr(1.6, 1.6, 0.9, C.roofB, 0, 2.0, 0), box(0.4, 0.7, 0.05, C.dark, 0, 0, 0.92), box(0.5, 0.5, 0.3, C.wood, -1.0, 0, 0.9), box(0.4, 0.4, 0.4, C.plank, 1.05, 0, 0.9)];
    const blades = []; for (let k = 0; k < 4; k++) { const ry = k * Math.PI / 2; blades.push(part(new THREE.BoxGeometry(0.12, 1.9, 0.04), C.dark, { y: 0.0, ry: 0, jitter: 0, x: 0, z: 0 })); blades[k].rot = ry; }
    return { body: b, glass: [win(0.22, 0.28, 0.3, 1.0, 0.84)], H: 2.8, blades: true }; },
  watchtower() { const b = []; for (const [x, z] of [[-0.55, -0.55], [0.55, -0.55], [-0.55, 0.55], [0.55, 0.55]]) b.push(box(0.14, 2.2, 0.14, C.wood, x, 0, z)); for (const y of [0.6, 1.3]) b.push(box(1.3, 0.06, 0.06, C.dark, 0, y, 0.55), box(1.3, 0.06, 0.06, C.dark, 0, y, -0.55), box(0.06, 0.06, 1.3, C.dark, 0.55, y, 0), box(0.06, 0.06, 1.3, C.dark, -0.55, y, 0)); b.push(box(1.5, 0.12, 1.5, C.plank, 0, 2.2, 0), box(1.5, 0.35, 0.06, C.plank, 0, 2.32, 0.72), box(1.5, 0.35, 0.06, C.plank, 0, 2.32, -0.72), box(0.06, 0.35, 1.5, C.plank, 0.72, 2.32, 0), box(0.06, 0.35, 1.5, C.plank, -0.72, 2.32, 0), pyr(1.9, 1.9, 0.9, C.roofB, 0, 2.75, 0), box(0.12, 1.0, 0.04, C.dark, 0, 0.05, 0.57)); return { body: b, glass: [], H: 3.6 }; },
  camp() { const b = [box(2.0, 0.04, 2.0, '#8a6a3a', 0, 0, 0.2), ]; const tent = (x, z, c, ry) => { const g = new THREE.ConeGeometry(0.7071, 1, 4); g.rotateY(Math.PI / 4); b.push(part(g, c, { x, y: 0.45, z, sx: 1.2, sy: 0.9, sz: 1.3, ry, jitter: 0 })); b.push(box(0.3, 0.45, 0.03, '#3a2a1a', x + Math.sin(ry) * 0.62, 0, z + Math.cos(ry) * 0.62, { ry })); }; tent(-1.5, -0.7, '#d9c9a0', 0.3); tent(1.5, -0.5, '#c8b890', -0.3); tent(-1.2, 1.2, '#cdb78a', 0.6);
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; b.push(box(0.16, 0.12, 0.16, C.stoneD, Math.sin(a) * 0.38, 0, Math.cos(a) * 0.38 + 0.3)); } b.push(box(0.5, 0.06, 0.1, C.dark, 0, 0.12, 0.3, { ry: 0.6 }), box(0.5, 0.06, 0.1, C.dark, 0, 0.14, 0.3, { ry: -0.6 }));
    b.push(box(1.1, 0.4, 0.6, '#8b5e34', 1.2, 0.3, 1.4), box(1.0, 0.5, 0.5, '#e8dcc0', 1.2, 0.7, 1.4), cyl(0.22, 0.22, 0.08, C.dark, 0.75, 0.1, 1.7, 10), cyl(0.22, 0.22, 0.08, C.dark, 1.65, 0.1, 1.7, 10), cyl(0.22, 0.22, 0.08, C.dark, 0.75, 0.1, 1.1, 10), cyl(0.22, 0.22, 0.08, C.dark, 1.65, 0.1, 1.1, 10));
    return { body: b, glass: [], fire: [], H: 1.2 }; },
};

export const FIRE_POS = { camp: [0, 0.3, 0.3] };
export function makeBuilding(b, ter) {
  const def = DEF[b.type]; if (!def) return null;
  const d = def(b.w, b.h), g = new THREE.Group();
  const cx = b.x + b.w / 2, cz = b.y + b.h / 2;
  let hmax = -9, hmin = 9; for (let j = 0; j <= b.h; j++) for (let i = 0; i <= b.w; i++) { const h = ter.heightAt(b.x + i, b.y + j); hmax = Math.max(hmax, h); hmin = Math.min(hmin, h); }
  const base = Math.max(0.05, hmax) + 0.03;
  g.position.set(cx, base, cz);
  const found = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.25, base - hmin + 0.5, b.h + 0.25), new THREE.MeshStandardMaterial({ color: b.type === 'camp' || b.type === 'farm' ? '#8a6a3a' : '#8d8a82', roughness: 1 }));
  found.position.y = -(base - hmin + 0.5) / 2 + 0.03; found.receiveShadow = true; found.castShadow = false; if (b.type !== 'farm' && b.type !== 'camp') g.add(found);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true });
  const body = new THREE.Mesh(merge(d.body), mat); body.castShadow = true; body.receiveShadow = true; g.add(body);
  let glass = null, fire = null; if (d.glass.length) { glass = new THREE.Mesh(merge(d.glass), glassMat); g.add(glass); } if (d.fire?.length) { fire = new THREE.Mesh(merge(d.fire), fireMat); g.add(fire); }
  // échafaudage
  const sc = new THREE.Group(); const pm = new THREE.MeshStandardMaterial({ color: '#a97c47', roughness: 1 });
  const pw = b.w * 0.5 + 0.15, pd = b.h * 0.5 + 0.15, ph = Math.max(1.4, d.H * 0.8);
  for (const [x, z] of [[-pw, -pd], [pw, -pd], [-pw, pd], [pw, pd]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.07, ph, 0.07), pm); p.position.set(x, ph / 2, z); p.castShadow = true; sc.add(p); }
  for (let k = 1; k <= 2; k++) for (const [sx, sz, w, dd] of [[0, -pd, pw * 2, 0.05], [0, pd, pw * 2, 0.05], [-pw, 0, 0.05, pd * 2], [pw, 0, 0.05, pd * 2]]) { const r = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, dd), pm); r.position.set(sx, ph * k / 3, sz); sc.add(r); }
  const pile = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.25, 0.3), new THREE.MeshStandardMaterial({ color: '#c99a5a' })); pile.position.set(pw + 0.5, 0.13, pd); sc.add(pile); g.add(sc);
  const plane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0); mat.clippingPlanes = [plane];
  const api = {
    group: g, H: d.H, fire, glass, sc, plane, mat, done: null,
    set(pct, done) {
      if (done === api.done && pct === api.pct) return; api.done = done; api.pct = pct;
      const frac = done ? 1 : Math.max(0.04, Math.min(0.98, pct));
      plane.constant = base + d.H * (frac * 1.02) + 0.02; mat.clippingPlanes = done ? [] : [plane]; mat.needsUpdate = true;
      sc.visible = !done; if (api.piv) api.piv.visible = done; if (glass) glass.visible = done; if (fire) fire.visible = done; if (b.type === 'camp') sc.visible = false;
    },
  };
  if (d.blades) { const piv = new THREE.Group(); piv.position.set(0, 1.55, 1.0); const bm = new THREE.MeshStandardMaterial({ color: '#e8dcc0', roughness: 1, side: THREE.DoubleSide }); for (let k = 0; k < 4; k++) { const arm = new THREE.Group(); arm.rotation.z = k * Math.PI / 2; const m = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.6, 0.03), bm); m.position.y = 0.95; m.castShadow = true; arm.add(m); piv.add(arm); } g.add(piv); api.piv = piv; api.anim = (t, wind) => { piv.rotation.z = -t * wind; }; }
  api.set(b.done ? 1 : b.pct || 0, b.done);
  return api;
}
