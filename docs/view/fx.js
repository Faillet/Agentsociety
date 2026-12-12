// Effets visuels : miracles du mode dieu, événements (fête, caravane, loups, ménestrel), vie ambiante (oiseaux, papillons).
import * as THREE from '../vendor/three.module.js?v=5';
import { createPerson } from './people.js?v=5';

const rnd = (a, b) => a + Math.random() * (b - a);
const ITEM_COL = { wood: '#8b5e34', plank: '#c99a5a', stone: '#9a9a94', coal: '#2a2a2e', iron: '#d98a4a', silver: '#d8e0ea', gold: '#ffd24a', berries: '#c0304a', fish: '#7ab0d0', wheat: '#e0c34a', bread: '#d9a25a', meal: '#c07a3a', tool: '#9aa2b0' };

export function createFx({ scene, ter, getCamTarget }) {
  const H = (x, z) => Math.max(0, ter.heightAt(x, z));
  // ---------- particules (additives) ----------
  const PN = 1200, pos = new Float32Array(PN * 3), col = new Float32Array(PN * 3), base = new Float32Array(PN * 3), vel = new Float32Array(PN * 3), life = new Float32Array(PN), maxL = new Float32Array(PN), grav = new Float32Array(PN);
  for (let i = 0; i < PN; i++) pos[i * 3 + 1] = -100;
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.28, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
  pts.frustumCulled = false; scene.add(pts);
  let head = 0; const c3 = new THREE.Color();
  function spark(x, y, z, vx, vy, vz, color, l, g = 0) { const i = head++ % PN; c3.set(color); pos.set([x, y, z], i * 3); vel.set([vx, vy, vz], i * 3); base.set([c3.r, c3.g, c3.b], i * 3); life[i] = maxL[i] = l; grav[i] = g; }
  function burst(x, y, z, n, color, sp = 2, l = 1.2, g = 2, up = 1) { for (let k = 0; k < n; k++) { const a = Math.random() * 6.283, r = Math.random() * sp; spark(x, y, z, Math.cos(a) * r, rnd(0.2, 1) * sp * up, Math.sin(a) * r, Array.isArray(color) ? color[k % color.length] : color, l * rnd(0.6, 1.2), g); } }
  // ---------- sprites emoji ----------
  const tex = {}; function emoji(ch) { if (tex[ch]) return tex[ch]; const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d'); g.font = '72px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, 48, 52); return (tex[ch] = new THREE.CanvasTexture(c)); }
  function sprite(ch, size = 0.8) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: emoji(ch), transparent: true, depthWrite: false, depthTest: false })); s.scale.set(size, size, 1); s.renderOrder = 20; return s; }
  // ---------- effets temporisés ----------
  const live = [];
  const addBeam = (x, z, color, r = 0.9, h = 26, dur = 2.2) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.55, r, h, 20, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    m.position.set(x, H(x, z) + h / 2, z); scene.add(m); live.push({ t: 0, dur, obj: m, upd(t) { const k = t / dur; m.material.opacity = 0.85 * Math.sin(Math.min(1, k) * Math.PI) ** 0.6; m.scale.set(1 - k * 0.5, 1, 1 - k * 0.5); } });
  };
  const addRing = (x, z, color, r0 = 0.3, r1 = 3, dur = 1.2) => {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, H(x, z) + 0.12, z); scene.add(m); live.push({ t: 0, dur, obj: m, upd(t) { const k = t / dur, r = r0 + (r1 - r0) * k; m.scale.set(r, r, r); m.material.opacity = 0.9 * (1 - k); } });
  };
  const addSprite = (x, z, ch, y0 = 1.4, rise = 1.4, dur = 1.8, size = 0.8) => { const s = sprite(ch, size); s.position.set(x, H(x, z) + y0, z); scene.add(s); live.push({ t: 0, dur, obj: s, upd(t) { const k = t / dur; s.position.y = H(x, z) + y0 + rise * k; s.material.opacity = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3; s.scale.setScalar(size * (0.7 + 0.4 * Math.min(1, k * 4))); } }); };
  const crates = (x, z, color) => { for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.4, 0.45), new THREE.MeshStandardMaterial({ color, roughness: 0.8 })); const ox = rnd(-1.4, 1.4), oz = rnd(-1, 1), d0 = i * 0.18; m.castShadow = true; scene.add(m); live.push({ t: -d0, dur: 3.4, obj: m, upd(t) { if (t < 0) { m.visible = false; return; } m.visible = true; const f = Math.min(1, t / 1.1), ease = f * f; m.position.set(x + ox, H(x + ox, z + oz) + 0.2 + (1 - ease) * 18, z + oz); m.rotation.y = t * 2; if (t > 1.1 && t < 1.15) burst(x + ox, H(x + ox, z + oz) + 0.3, z + oz, 10, '#ffe08a', 1.4, 0.7); m.scale.setScalar(t > 2.8 ? Math.max(0.01, 1 - (t - 2.8) / 0.6) : 1); } }); } };
  function bolt(x, z) {
    const g = new THREE.Group(); const pts2 = []; let px = x + rnd(-6, 6), pz = z + rnd(-6, 6), py = 42; const gy = H(x, z);
    for (let i = 0; i <= 9; i++) { const k = i / 9; pts2.push(new THREE.Vector3(px + (x - px) * k + (i > 0 && i < 9 ? rnd(-1.2, 1.2) : 0), py + (gy - py) * k, pz + (z - pz) * k + (i > 0 && i < 9 ? rnd(-1.2, 1.2) : 0))); }
    const m = new THREE.MeshBasicMaterial({ color: '#f4f8ff', fog: false, transparent: true });
    for (let i = 0; i < 9; i++) { const a = pts2[i], b = pts2[i + 1], d = a.distanceTo(b); const c = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, d, 5), m); c.position.copy(a).add(b).multiplyScalar(0.5); c.lookAt(b); c.rotateX(Math.PI / 2); g.add(c); }
    scene.add(g); live.push({ t: 0, dur: 0.55, obj: g, upd(t) { m.opacity = (Math.sin(t * 60) > -0.3 ? 1 : 0.2) * (1 - t / 0.55); } });
  }
  let flashV = 0;
  function spawn(e) {
    const x = e.x + 0.5, z = e.y + 0.5, y = H(x, z);
    switch (e.type) {
      case 'gift': addBeam(x, z, ITEM_COL[e.item] || '#ffd966', 1.3, 30, 2.6); addRing(x, z, '#ffd966', 0.5, 4.5, 1.6); crates(x, z, ITEM_COL[e.item] || '#c99a5a'); burst(x, y + 1, z, 40, ['#ffe08a', '#fff', '#ffd24a'], 3, 1.6, 1); addSprite(x, z, '🎁', 2.2, 1.5, 2.4, 1.1); break;
      case 'miracle': addBeam(x, z, '#fff4c0', 1.6, 34, 2.4); addRing(x, z, '#ffffff', 0.5, 6, 1.5); addRing(x, z, '#ffd966', 0.3, 4, 1.0); burst(x, y + 0.5, z, 70, ['#fff', '#ffe08a', '#bfe4ff'], 4, 1.8, 1.5); flashV = Math.max(flashV, 0.35); addSprite(x, z, '✨', 2.5, 1.5, 2.2, 1.3); break;
      case 'heal': addRing(x, z, '#7fe08a', 0.2, 1.6, 1.1); burst(x, y + 0.3, z, 26, ['#9dffb0', '#fff', '#7fe08a'], 0.9, 1.4, -1.5); addSprite(x, z, '💖', 1.8, 0.9, 1.6, 0.7); break;
      case 'bless': addBeam(x, z, '#ffe27a', 0.6, 22, 2.4); addRing(x, z, '#ffd24a', 0.2, 2.2, 1.4); burst(x, y + 0.3, z, 40, ['#ffe27a', '#fff'], 1.2, 1.8, -1); addSprite(x, z, '🌟', 2.0, 1, 2, 0.9); break;
      case 'tp': addBeam(x, z, '#b58cff', 0.5, 14, 1.3); addRing(x, z, '#c9a8ff', 0.2, 2.2, 0.9); burst(x, y + 0.4, z, 30, ['#c9a8ff', '#fff'], 1.6, 1.1, 0); break;
      case 'arrive': addBeam(x, z, '#bfe4ff', 0.8, 18, 1.8); addRing(x, z, '#bfe4ff', 0.3, 3, 1.2); burst(x, y + 0.4, z, 30, ['#bfe4ff', '#fff'], 1.5, 1.2, 0); addSprite(x, z, '🧳', 2.0, 0.8, 2, 0.8); break;
      case 'voice': addRing(x, z, '#8ec5ff', 0.2, 1.5, 1.0); addSprite(x, z, '🔔', 2.0, 0.8, 1.4, 0.55); break;
      case 'heart': addSprite(x, z, '❤️', 1.6, 1.2, 2.0, 0.6); break;
      case 'anger': addSprite(x, z, '💢', 1.6, 0.8, 1.6, 0.7); break;
      case 'site': burst(x, y + 0.2, z, 20, ['#c8b48a', '#a0906a'], 1.6, 1.2, 1.5); addSprite(x, z, '🔨', 1.8, 0.8, 1.4, 0.7); break;
      case 'done': burst(x, y + 0.6, z, 50, ['#ffe08a', '#fff', '#c8b48a'], 2.8, 1.4, 1.8); addRing(x, z, '#ffd966', 0.5, 3.5, 1.2); addSprite(x, z, '🏠', 2.8, 1, 2, 0.9); break;
      case 'lightning': bolt(x, z); addRing(x, z, '#cfe3ff', 0.3, 3.2, 0.8); burst(x, y + 0.3, z, 40, ['#fff', '#bcd8ff'], 3.5, 0.9, 6); flashV = 1; break;
      case 'grow': addRing(x, z, '#6fd45a', 0.5, (e.r || 7) + 1, 1.8); for (let i = 0; i < 60; i++) { const a = Math.random() * 6.283, r = Math.random() * (e.r || 7); spark(x + Math.cos(a) * r, H(x, z) + 0.1, z + Math.sin(a) * r, 0, rnd(0.8, 2), 0, ['#8aff6a', '#d8ffb0'][i % 2], 1.6, -0.3); } break;
      case 'wedding': for (let i = 0; i < 8; i++) addSprite(x + rnd(-1.5, 1.5), z + rnd(-1, 1), ['💍', '💐', '❤️', '🎊'][i % 4], 1.4 + rnd(0, 1), 1.8, 2.4 + rnd(0, 1), 0.7); burst(x, y + 1, z, 80, ['#ffb0d0', '#fff', '#ffe08a'], 3, 2, 1.5); break;
      case 'feast': burst(x, y + 2, z, 80, ['#ffd24a', '#ff8a5a', '#fff'], 3.5, 2, 2); addSprite(x, z, '🍖', 2.4, 1, 2.4, 1.0); break;
    }
  }
  // ---------- PNJ : caravane, ménestrel, loups ----------
  const mk = (n) => new THREE.MeshStandardMaterial({ color: n, roughness: 0.9, flatShading: true });
  const box = (w, h, d, c, x = 0, y = 0, z = 0, p) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mk(c)); m.position.set(x, y, z); m.castShadow = true; (p || null)?.add(m); return m; };
  let caravan = null, bard = null, wolves = null, bunting = null;
  function makeCaravan(cx, cz) {
    const g = new THREE.Group(); const body = new THREE.Group(); g.add(body); box(2.2, 0.5, 1.2, '#7a4a28', 0, 0.55, 0, body); box(2.0, 0.9, 1.1, '#e8dcc0', 0, 1.2, 0, body); box(2.3, 0.15, 1.3, '#a8442c', 0, 1.7, 0, body);
    for (const [x, z] of [[-0.8, 0.65], [0.8, 0.65], [-0.8, -0.65], [0.8, -0.65]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.1, 10), mk('#3a2a1a')); w.rotation.x = Math.PI / 2; w.position.set(x, 0.32, z); w.castShadow = true; body.add(w); }
    const beast = (x) => { const b = new THREE.Group(); box(1.0, 0.55, 0.45, '#8a6a4a', 0, 0.8, 0, b); box(0.3, 0.5, 0.3, '#8a6a4a', 0.6, 1.1, 0, b); for (const [lx, lz] of [[-0.35, 0.15], [0.35, 0.15], [-0.35, -0.15], [0.35, -0.15]]) box(0.1, 0.55, 0.1, '#6a4a2a', lx, 0.3, lz, b); b.position.set(x, 0, 0); return b; };
    g.add(beast(1.9)); g.add(beast(2.8)); const person = createPerson({ name: 'Marchand', job: 'marchand', color: '#7a3a1a', hair: '#222' }, 3); person.root.position.set(-1.8, 0, 0.9); g.add(person.root);
    g.position.set(cx, H(cx, cz), cz); g.userData.person = person; scene.add(g); return g;
  }
  function makeWolf() { const g = new THREE.Group(); box(0.8, 0.38, 0.3, '#7a7a80', 0, 0.45, 0, g); box(0.3, 0.3, 0.26, '#8a8a90', 0.5, 0.55, 0, g); box(0.12, 0.1, 0.1, '#3a3a3e', 0.7, 0.52, 0, g); box(0.5, 0.1, 0.1, '#6a6a70', -0.6, 0.55, 0, g).rotation.z = 0.5; for (const [x, z] of [[-0.25, 0.1], [0.25, 0.1], [-0.25, -0.1], [0.25, -0.1]]) box(0.08, 0.3, 0.08, '#5a5a60', x, 0.15, z, g); scene.add(g); return g; }
  function makeBunting(cx, cz) {
    const g = new THREE.Group(); const cols = ['#d94a4a', '#e8c34a', '#4a9ad9', '#5ab85a', '#d94ab0'];
    const posts = [[-3, -2.5], [3, -2.5], [3, 3.2], [-3, 3.2]]; posts.forEach(([x, z]) => box(0.1, 2.6, 0.1, '#6b4526', x, 1.3, z, g));
    for (let i = 0; i < 4; i++) { const a = posts[i], b = posts[(i + 1) % 4]; for (let k = 1; k < 12; k++) { const t = k / 12, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, y = 2.5 - Math.sin(t * Math.PI) * 0.45; const f = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.32, 3), new THREE.MeshBasicMaterial({ color: cols[(i * 3 + k) % 5] })); f.position.set(x, y, z); f.rotation.x = Math.PI; g.add(f); } }
    for (const [x, z] of posts) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffd98a' })); l.position.set(x, 2.5, z); g.add(l); }
    g.position.set(cx, H(cx, cz), cz); scene.add(g); return g;
  }
  // ---------- vie ambiante ----------
  const birds = new THREE.Group(); const bmat = new THREE.MeshBasicMaterial({ color: '#2a2a30', side: THREE.DoubleSide });
  for (let i = 0; i < 7; i++) { const b = new THREE.Group(); for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.16), bmat); w.position.x = s * 0.25; w.userData.s = s; b.add(w); } b.userData.ph = Math.random() * 6; b.userData.r = rnd(9, 20); b.userData.sp = rnd(0.18, 0.32) * (i % 2 ? 1 : -1); b.userData.h = rnd(8, 14); birds.add(b); }
  scene.add(birds);
  const flyN = 28, fpos = new Float32Array(flyN * 3); const flyG = new THREE.BufferGeometry(); flyG.setAttribute('position', new THREE.BufferAttribute(fpos, 3));
  const flies = new THREE.Points(flyG, new THREE.PointsMaterial({ color: '#ffd0e8', size: 0.16, transparent: true, depthWrite: false })); flies.frustumCulled = false; scene.add(flies);
  let lastEmit = 0;
  function update(dt, tms, S) {
    // particules
    for (let i = 0; i < PN; i++) { if (life[i] <= 0) continue; life[i] -= dt; const k = life[i] / maxL[i]; if (life[i] <= 0) { pos[i * 3 + 1] = -100; col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = 0; continue; } vel[i * 3 + 1] -= grav[i] * dt; pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt; const f = Math.min(1, k * 2); col[i * 3] = base[i * 3] * f; col[i * 3 + 1] = base[i * 3 + 1] * f; col[i * 3 + 2] = base[i * 3 + 2] * f; }
    geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true;
    for (let i = live.length - 1; i >= 0; i--) { const e = live[i]; e.t += dt; e.upd(e.t); if (e.t >= e.dur) { scene.remove(e.obj); e.obj.traverse?.((o) => { o.geometry?.dispose?.(); }); live.splice(i, 1); } }
    flashV = Math.max(0, flashV - dt * 2.4);
    if (!S) return flashV;
    const camp = S.buildings[0] ? { x: S.buildings[0].x + S.buildings[0].w / 2, z: S.buildings[0].y + S.buildings[0].h / 2 } : { x: 14, z: 26 };
    const act = (t) => S.active.some((e) => e.type === t), t = tms / 1000, tgt = getCamTarget(), night = S.minutes / 60 >= 20 || S.minutes / 60 < 6;
    // fête : guirlandes, lanternes, confettis
    const fest = act('festival'); if (fest && !bunting) bunting = makeBunting(camp.x, camp.z + 0.5); if (bunting) { bunting.visible = fest; if (fest) bunting.children.forEach((c, i) => { if (c.geometry.type === 'ConeGeometry') c.rotation.z = Math.sin(t * 3 + i) * 0.15; }); }
    if (fest && t - lastEmit > 0.09) { lastEmit = t; spark(camp.x + rnd(-3, 3), H(camp.x, camp.z) + 3, camp.z + rnd(-3, 3), rnd(-0.4, 0.4), -0.3, rnd(-0.4, 0.4), ['#ff6a8a', '#ffd24a', '#6ab8ff', '#7ae08a', '#fff'][Math.floor(Math.random() * 5)], 3, 0.2); }
    // caravane
    const car = act('caravan'); if (car && !caravan) caravan = makeCaravan(camp.x + 7, camp.z + 1.5); if (caravan) { const target = car ? 1 : 0; caravan.visible = car; if (car) caravan.userData.person.update({ anim: 'talk', carry: 0 }, tms, false, -1.2, false); }
    // ménestrel
    const bd = act('bard'); if (bd && !bard) { const p = createPerson({ name: 'Ménestrel', job: 'ménestrelle', color: '#4a7ab8', hair: '#3a2a1a' }, 5); p.root.position.set(camp.x - 4, H(camp.x - 4, camp.z + 3), camp.z + 3); scene.add(p.root); bard = p; }
    if (bard) { bard.root.visible = bd; if (bd) { bard.update({ anim: 'talk' }, tms, false, 0.8, false); if (Math.random() < dt * 2.5) addSprite(camp.x - 4 + rnd(-0.5, 0.5), camp.z + 3, ['♪', '♫'][Math.floor(Math.random() * 2)], 2.0, 1.6, 2.2, 0.6); } }
    // loups
    const wf = act('wolf'); if (wf && !wolves) { wolves = [0, 1, 2].map((i) => ({ g: makeWolf(), ph: i * 2.1, r: 11 + i * 2.5, cx: camp.x + (i - 1) * 4, cz: camp.z - 6 })); }
    if (wolves) for (const w of wolves) { w.g.visible = wf; if (!wf) continue; const a = t * 0.35 + w.ph, x = w.cx + Math.cos(a) * w.r, z = w.cz + Math.sin(a) * w.r * 0.6; const dx = -Math.sin(a), dz = Math.cos(a) * 0.6; w.g.position.set(x, H(x, z) + Math.abs(Math.sin(t * 9 + w.ph)) * 0.06, z); w.g.rotation.y = Math.atan2(-dz, dx); }
    // oiseaux et papillons
    const day = !night && S.weather !== 'orage'; birds.visible = day;
    if (day) { birds.children.forEach((b) => { const a = t * b.userData.sp + b.userData.ph, x = tgt.x + Math.cos(a) * b.userData.r, z = tgt.z + Math.sin(a) * b.userData.r * 0.7; b.position.set(x, b.userData.h + Math.sin(t + b.userData.ph) * 0.6, z); b.rotation.y = -a - (b.userData.sp > 0 ? 0 : Math.PI); b.children.forEach((w) => { w.rotation.z = w.userData.s * Math.sin(t * 9 + b.userData.ph) * 0.6; }); }); }
    flies.visible = day; if (day) { for (let i = 0; i < flyN; i++) { const bx = tgt.x + (((i * 37) % 17) - 8.5) * 1.8, bz = tgt.z + (((i * 53) % 13) - 6.5) * 1.8; fpos[i * 3] = bx + Math.sin(t * 1.3 + i) * 1.1; fpos[i * 3 + 2] = bz + Math.cos(t * 1.1 + i * 2) * 1.1; fpos[i * 3 + 1] = H(bx, bz) + 0.7 + Math.sin(t * 2.4 + i) * 0.35; } flyG.attributes.position.needsUpdate = true; }
    return flashV;
  }
  return { spawn, update, burst, spark, addSprite };
}
