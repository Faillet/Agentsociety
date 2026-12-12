// Villageois 3D low-poly animés : marche, coupe, mine, pêche, construit, cuisine, prie, dort, porte...
import * as THREE from '../vendor/three.module.js?v=5';

const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, flatShading: true, ...o });
const SKIN = ['#e9bf9c', '#d9a77f', '#f0cfae', '#c68f65'];
const hatFor = (job, hair) => {
  const g = new THREE.Group(), mk = (geo, c, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, M(c)); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
  if (job === 'fermier' || job === 'fermière') { mk(new THREE.CylinderGeometry(0.19, 0.19, 0.025, 10), '#d9b85a', 0, 0.06); mk(new THREE.CylinderGeometry(0.09, 0.1, 0.07, 10), '#d9b85a', 0, 0.1); }
  else if (job === 'boulanger') mk(new THREE.CylinderGeometry(0.1, 0.11, 0.12, 10), '#f4f1e8', 0, 0.1);
  else if (job === 'pêcheuse') { mk(new THREE.SphereGeometry(0.115, 8, 6, 0, 6.283, 0, 1.5), '#3b6ea5', 0, 0.03); mk(new THREE.BoxGeometry(0.14, 0.015, 0.09), '#3b6ea5', 0, 0.04, 0.1); }
  else if (job === 'bûcheron') mk(new THREE.SphereGeometry(0.115, 8, 6, 0, 6.283, 0, 1.4), '#a33a2a', 0, 0.035);
  else if (job === 'forgeronne') mk(new THREE.BoxGeometry(0.235, 0.04, 0.235), '#2a2a2e', 0, 0.06);
  else if (job === 'prêtre') mk(new THREE.SphereGeometry(0.125, 8, 6, 0, 6.283, 0, 1.7), '#f0eee6', 0, 0.0);
  else if (job === 'marchand') { mk(new THREE.CylinderGeometry(0.14, 0.14, 0.02, 10), '#6a3a8a', 0, 0.06); mk(new THREE.CylinderGeometry(0.09, 0.1, 0.08, 10), '#6a3a8a', 0, 0.1); mk(new THREE.BoxGeometry(0.02, 0.1, 0.02), '#e0c24a', 0.07, 0.15); }
  else if (job === 'ménestrelle') { mk(new THREE.ConeGeometry(0.1, 0.2, 8), '#d86aa0', 0, 0.13); mk(new THREE.BoxGeometry(0.01, 0.13, 0.04), '#f5e6a8', 0.06, 0.18); }
  else mk(new THREE.SphereGeometry(0.115, 8, 6, 0, 6.283, 0, 1.3), hair, 0, 0.035);
  return g;
};
const tools = (g, add) => {
  const axe = new THREE.Group(); { const h = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.34, 0.03), M('#7a5230')); h.position.y = 0.14; const hd = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.08, 0.03), M('#b8bcc4')); hd.position.set(0.07, 0.28, 0); axe.add(h, hd); }
  const pick = new THREE.Group(); { const h = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.34, 0.03), M('#7a5230')); h.position.y = 0.14; const hd = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.035, 0.035), M('#9a9ca6')); hd.position.y = 0.3; pick.add(h, hd); }
  const rod = new THREE.Group(); { const h = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.6, 0.015), M('#8a6a3a')); h.position.set(0, 0.3, 0.12); h.rotation.x = 0.9; rod.add(h); }
  const hammer = new THREE.Group(); { const h = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.26, 0.03), M('#7a5230')); h.position.y = 0.1; const hd = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 0.07), M('#6c6e78')); hd.position.y = 0.24; hammer.add(h, hd); }
  const basket = new THREE.Group(); { const b = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.12), M('#a9824a')); b.position.set(0, 0.06, 0.08); basket.add(b); }
  const hoe = new THREE.Group(); { const h = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.42, 0.025), M('#7a5230')); h.position.y = 0.14; const hd = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.03, 0.05), M('#9a9ca6')); hd.position.set(0, 0.36, 0.04); hoe.add(h, hd); }
  const T = { chop: axe, mine: pick, fish: rod, build: hammer, craft: hammer, pick: basket, farm: hoe };
  for (const k in T) { T[k].visible = false; add.add(T[k]); }
  return T;
};

export function createPerson(a, idx) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const skin = SKIN[idx % SKIN.length], mk = (geo, c, x, y, z, parent = body) => { const m = new THREE.Mesh(geo, M(c)); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };
  const legL = new THREE.Group(), legR = new THREE.Group(); legL.position.set(-0.06, 0.3, 0); legR.position.set(0.06, 0.3, 0); body.add(legL, legR);
  for (const l of [legL, legR]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.3, 0.1), M('#4a3a2e')); m.position.y = -0.15; m.castShadow = true; l.add(m); }
  mk(new THREE.BoxGeometry(0.27, 0.34, 0.18), a.color, 0, 0.47, 0);
  mk(new THREE.BoxGeometry(0.28, 0.05, 0.19), '#3a2a1e', 0, 0.31, 0);
  const head = new THREE.Group(); head.position.set(0, 0.76, 0); body.add(head);
  mk(new THREE.SphereGeometry(0.115, 10, 8), skin, 0, 0, 0, head);
  const hair = mk(new THREE.SphereGeometry(0.12, 10, 8, 0, 6.283, 0, 1.9), a.hair, 0, 0.01, -0.01, head);
  head.add(hatFor(a.job, a.hair));
  const armL = new THREE.Group(), armR = new THREE.Group(); armL.position.set(-0.17, 0.62, 0); armR.position.set(0.17, 0.62, 0); body.add(armL, armR);
  for (const ar of [armL, armR]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.3, 0.075), M(a.color)); m.position.y = -0.14; m.castShadow = true; ar.add(m); const h = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 5), M(skin)); h.position.y = -0.3; ar.add(h); }
  const hand = new THREE.Group(); hand.position.y = -0.3; armR.add(hand); const TL = tools(a, hand);
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.1), M('#a9824a')); pack.position.set(0, 0.5, -0.14); pack.visible = false; pack.castShadow = true; body.add(pack);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.2, 12), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22, depthWrite: false })); shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.02; root.add(shadow);
  const ph = Math.random() * 6.28; let faceY = 0;
  const api = {
    root, name: a.name, head,
    update(s, t, moving, face, hidden) {
      const anim = s.anim, tt = t * 0.001 + ph;
      root.visible = !hidden;
      let ly = 0, la = 0, ra = 0, rl = 0, lr = 0, bob = 0, tilt = 0, lean = 0;
      for (const k in TL) TL[k].visible = k === anim;
      pack.visible = s.carry > 0 || anim === 'carry';
      if (moving) { const w = Math.sin(tt * 11); lr = w * 0.7; rl = -w * 0.7; la = -w * 0.55; ra = w * 0.55; bob = Math.abs(w) * 0.035; if (s.carry > 0) { la = -0.5; ra = -0.5; } }
      else switch (anim) {
        case 'chop': { const sw = (Math.sin(tt * 6) + 1) / 2; ra = -2.4 + sw * 2.2; la = -0.4; lean = 0.12; break; }
        case 'mine': { const sw = (Math.sin(tt * 5.5) + 1) / 2; ra = -2.6 + sw * 2.5; la = -0.8 + sw * 0.5; lean = 0.15; break; }
        case 'build': { const sw = (Math.sin(tt * 7) + 1) / 2; ra = -1.9 + sw * 1.2; la = -0.5; break; }
        case 'craft': { const sw = (Math.sin(tt * 5) + 1) / 2; ra = -1.2 + sw * 0.5; la = -1.0 + (1 - sw) * 0.4; lean = 0.1; break; }
        case 'farm': { const sw = (Math.sin(tt * 3.2) + 1) / 2; ra = -1.3 + sw * 0.6; la = -0.9; lean = 0.4 - sw * 0.2; break; }
        case 'fish': ra = -1.5 + Math.sin(tt * 1.5) * 0.06; la = -0.9; lean = 0.05; break;
        case 'pick': { const sw = (Math.sin(tt * 4) + 1) / 2; ra = -0.6 - sw * 0.9; la = -0.9 + sw * 0.5; lean = 0.3; break; }
        case 'pray': ra = la = -2.7; lean = -0.1; break;
        case 'eat': { const sw = (Math.sin(tt * 4) + 1) / 2; ra = -2.1 + sw * 0.4; break; }
        case 'carry': ra = la = -1.0; break;
        case 'talk': ra = -0.5 + Math.sin(tt * 4.2) * 0.5; la = Math.sin(tt * 3.1) * 0.3; head.rotation.y = Math.sin(tt * 2) * 0.2; break;
        case 'write': ra = -1.3 + Math.sin(tt * 8) * 0.15; la = -0.9; lean = 0.2; break;
        case 'sleep': break;
        default: ra = Math.sin(tt * 1.3) * 0.04; la = -ra; bob = Math.sin(tt * 1.5) * 0.006;
      }
      if (anim !== 'talk') head.rotation.y *= 0.8;
      legL.rotation.x = lr; legR.rotation.x = rl; armL.rotation.x = la; armR.rotation.x = ra;
      body.position.y = bob; body.rotation.x = lean;
      if (anim === 'sleep' && !moving) { body.rotation.x = -Math.PI / 2; body.position.y = 0.16; body.position.z = 0.28; } else { body.position.z = 0; }
      if (face != null) { let d = face - faceY; d = Math.atan2(Math.sin(d), Math.cos(d)); faceY += d * 0.25; root.rotation.y = faceY; }
    },
  };
  return api;
}
