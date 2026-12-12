// Le monde 3D vivant : terrain, forêts qui s'épuisent, bâtiments en chantier, villageois, jour/nuit, pluie, fumée, caméra tactile.
import * as THREE from '../vendor/three.module.js?v=5';
import { buildTerrain } from './terrain3d.js?v=5';
import * as P from './props.js?v=5';
import { makeBuilding, setNight, fireMat } from './buildings.js?v=5';
import { createPerson } from './people.js?v=5';
import { createFx } from './fx.js?v=5';
import { hash2 } from '../engine/noise.js?v=5';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

export function createWorld({ canvas, stage, overlay, map, onPickAgent, onPickGround, onPickBuilding, onPickNode }) {
  const MOBILE = matchMedia('(max-width: 900px)').matches || /Mobi|iPhone|Android/.test(navigator.userAgent);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, MOBILE ? 2 : 2));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.localClippingEnabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95;
  const scene = new THREE.Scene();
  const DAY_BG = new THREE.Color('#e3ebee'), NIGHT_BG = new THREE.Color('#1d2842'), STORM_BG = new THREE.Color('#9aa4ad');
  scene.background = DAY_BG.clone(); scene.fog = new THREE.FogExp2(DAY_BG.clone(), 0.0035);
  const ter = buildTerrain(map); scene.add(ter.mesh, ter.water, ter.mist);
  const hemi = new THREE.HemisphereLight('#e6f3ff', '#6b5a3a', 0.75); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff0d0', 1.7); sun.castShadow = true; const SM = MOBILE ? 1536 : 2048; sun.shadow.mapSize.set(SM, SM);
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04; sun.shadow.camera.near = 1; sun.shadow.camera.far = 140; scene.add(sun, sun.target);
  const uTime = { value: 0 };

  // ---------- ressources du terrain (instances) ----------
  const treeMat = P.MAT(), mat = P.MAT();
  treeMat.onBeforeCompile = (sh) => { sh.uniforms.uTime = uTime; sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
float k = max(position.y - 0.35, 0.0);
transformed.x += sin(uTime * 1.3 + instanceMatrix[3].x * 0.7 + instanceMatrix[3].z * 0.5) * 0.04 * k;
transformed.z += cos(uTime * 1.1 + instanceMatrix[3].z * 0.6) * 0.03 * k;
#endif`); };
  const pines = [0, 1, 2].map((v) => P.pineGeo(v)), oaks = [0, 1, 2].map((v) => P.oakGeo(v)), ripe = P.bushGeo(true), bare = P.bushGeo(false), stumpG = P.stumpGeo();
  const groups = {}, entries = {}, extra = {}, pickables = [];
  const add = (key, geo, m, n, isTree, store = entries) => { const g = (groups[key] ||= { geo, m, list: [] }); g.list.push({ n, store }); };
  for (const n of map.nodes) {
    if (n.type === 'gone') continue;
    n.sway ??= n.vr * 1.7 + n.x * 0.37 + n.y * 0.11;
    if (n.type === 'tree') { add(n.pine ? 'pine' + (n.vr % 3) : 'oak' + (n.vr % 3), n.pine ? pines[n.vr % 3] : oaks[n.vr % 3], treeMat, n, true); add('stump', stumpG, mat, n, false, extra); }
    else if (n.type === 'bush') { add('bush', ripe, mat, n); add('bare', bare, mat, n, false, extra); }
    else if (n.type === 'rock') add('rock' + (n.vr % 2), P.rockGeo(n.vr), mat, n);
    else add(n.type, P.oreGeo(n.type, 0), mat, n);
  }
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), col = new THREE.Color();
  const place = (e, s) => { const n = e.n, sw = n.sway, jx = (((sw * 13) % 1) - 0.5) * 0.3, jz = (((sw * 31) % 1) - 0.5) * 0.3, h = ter.heightAt(n.x + 0.5, n.y + 0.5);
    const base = n.type === 'tree' ? 0.72 + ((sw * 7) % 1) * 0.4 : n.type === 'bush' ? 1 : 1.6;
    const sy = base * (0.9 + ((sw * 3) % 1) * 0.3) * s, sxz = base * s;
    m4.compose(new THREE.Vector3(n.x + 0.5 + jx, h - 0.02, n.y + 0.5 + jz), q4.setFromEuler(new THREE.Euler(0, sw * 5, 0)), new THREE.Vector3(Math.max(sxz, 1e-4), Math.max(sy, 1e-4), Math.max(sxz, 1e-4)));
    e.mesh.setMatrixAt(e.i, m4); e.mesh.instanceMatrix.needsUpdate = true; };
  for (const k in groups) {
    const { geo, m, list } = groups[k], im = new THREE.InstancedMesh(geo, m, list.length); im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; scene.add(im); im.userData.list = list; pickables.push(im);
    list.forEach(({ n, store }, i) => { const e = { mesh: im, i, n }; store[n.id] = e; const t = 0.88 + ((n.sway * 17) % 1) * 0.24; im.setColorAt(i, col.setRGB(t, t, t)); place(e, k === 'stump' || k === 'bare' ? 1e-4 : 1); });
  }
  let prevAmts = null;
  function applyNodes(amts) {
    for (const n of map.nodes) {
      if (n.type === 'gone') continue; const a = amts[n.id]; if (prevAmts && prevAmts[n.id] === a) continue;
      const e = entries[n.id]; if (!e) continue;
      if (n.type === 'tree') { place(e, a > 0 ? 1 : 1e-4); place(extra[n.id], a > 0 ? 1e-4 : 1); }
      else if (n.type === 'bush') { place(e, a > 0 ? 1 : 1e-4); place(extra[n.id], a > 0 ? 1e-4 : 1); }
      else place(e, a > 0 ? 0.55 + 0.45 * Math.min(1, a / n.max) : 1e-4);
    }
    prevAmts = amts.slice();
  }

  // ---------- bâtiments ----------
  const blds = new Map(), smokers = [];
  const smokeGeo = new THREE.IcosahedronGeometry(0.12, 0), smokeMat = new THREE.MeshBasicMaterial({ color: '#d8d8dc', transparent: true, opacity: 0.5, depthWrite: false, fog: true });
  const smokeMesh = new THREE.InstancedMesh(smokeGeo, smokeMat, 160); smokeMesh.frustumCulled = false; smokeMesh.count = 0; scene.add(smokeMesh);
  const campB = map.camp; const fireGroup = new THREE.Group(), flames = [];
  for (let i = 0; i < 3; i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.12 - i * 0.025, 0.4 + i * 0.1, 6), new THREE.MeshBasicMaterial({ color: ['#ff6a1e', '#ffae2e', '#fff1a0'][i] })); f.position.y = 0.2 + i * 0.05; fireGroup.add(f); flames.push(f); }
  const fireLight = new THREE.PointLight('#ff9a4a', 0, 14, 1.6); fireLight.position.y = 0.9; fireGroup.add(fireLight); scene.add(fireGroup);
  function syncBuildings(list) {
    for (const b of list) {
      let e = blds.get(b.id);
      if (!e) {
        const api = makeBuilding({ ...b, pct: b.pct }, ter); if (!api) continue; api.group.userData.bid = b.id; scene.add(api.group); e = { api, b, born: performance.now(), wasDone: b.done }; blds.set(b.id, e);
        if (b.type === 'camp') { fireGroup.position.set(b.x + b.w / 2, api.group.position.y + 0.02, b.y + b.h / 2 + 0.3 - 0.0); }
        if (['forge', 'bakery', 'tavern', 'hut'].includes(b.type)) smokers.push({ id: b.id, x: b.x + b.w / 2 + (b.type === 'hut' ? 0.5 : b.type === 'tavern' ? -0.9 : 0.85), z: b.y + b.h / 2 - (b.type === 'tavern' ? 0.4 : 0.35), y: api.group.position.y + (b.type === 'hut' ? 1.3 : b.type === 'tavern' ? 2.7 : b.type === 'forge' ? 1.7 : 1.5), type: b.type, done: b.done });
      }
      e.b = b; e.api.set(b.pct, b.done);
      const s = smokers.find((q) => q.id === b.id); if (s) s.done = b.done;
      if (b.done && !e.wasDone) { e.wasDone = true; e.pop = performance.now(); }
    }
  }
  const dummy = new THREE.Object3D();
  function updateSmoke(tms, night, hour) {
    let c = 0;
    const emit = (x, y, z, k, rate) => { for (let i = 0; i < 4; i++) { const ph = ((tms / 2600) * rate + i * 0.25 + k * 0.17) % 1; dummy.position.set(x + Math.sin(ph * 6 + k + i) * 0.12 + ph * 0.5, y + ph * 1.7, z + Math.cos(ph * 5 + k) * 0.1); const s = 0.5 + Math.sin(ph * Math.PI) * 1.4; dummy.scale.setScalar(s); dummy.updateMatrix(); smokeMesh.setMatrixAt(c++, dummy.matrix); } };
    emit(fireGroup.position.x, fireGroup.position.y + 0.55, fireGroup.position.z, 0, 1.2);
    for (const s of smokers) if (s.done && (s.type !== 'hut' || night > 0.2 || hour < 9) && c < 150) emit(s.x, s.y, s.z, s.id, 0.8);
    smokeMesh.count = c; smokeMesh.instanceMatrix.needsUpdate = true;
  }

  // ---------- villageois ----------
  const ppl = new Map(), pickR = new THREE.Raycaster();
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.38, 24), new THREE.MeshBasicMaterial({ color: '#ffd966', side: THREE.DoubleSide, transparent: true, opacity: 0.95, depthTest: false })); ring.rotation.x = -Math.PI / 2; ring.renderOrder = 10; ring.visible = false; scene.add(ring);
  const EMO = (a) => { if (a.anim === 'sleep') return '💤'; const t = a.actType; if (t === 'gather') return { chop: '🪓', mine: '⛏', fish: '🎣', pick: '🫐' }[a.anim] || ''; if (t === 'construct') return '🔨'; if (t === 'work') return { farm: '🌾', fish: '🎣', chop: '🪚', craft: '🔥', pray: '🙏' }[a.anim] || '⚒'; if (t === 'eat') return '🍴'; if (t === 'fight') return '💢'; if (t === 'crime') return '👀'; if (t === 'talk') return '💬'; if (t === 'free') return '✨'; if (a.sat < 20) return '😩'; if (a.mood > 90) return '😊'; return ''; };
  function mkEl(cls, parent = overlay) { const d = document.createElement('div'); d.className = cls; parent.appendChild(d); return d; }
  function syncPeople(list, dt, speed, tms, tick, tickSec) {
    for (const [n, p] of ppl) if (!list.some((a) => a.name === n)) { scene.remove(p.person.root); p.nm.remove(); p.bub.remove(); p.emo.remove(); p.think.remove(); ppl.delete(n); }
    list.forEach((a, i) => {
      let p = ppl.get(a.name);
      if (!p) { const person = createPerson(a, i); scene.add(person.root); p = { person, x: a.x, y: a.y, face: 0, moving: false, q: [], lastTick: tick, tp: a.tp, nm: mkEl('nm'), bub: mkEl('bub'), emo: mkEl('emo'), think: mkEl('think') }; p.nm.textContent = a.name.replace('Frère ', 'Fr. '); ppl.set(a.name, p); }
      if (a.tp !== p.tp) { p.tp = a.tp; p.x = a.x; p.y = a.y; p.q.length = 0; }
      if (tick !== p.lastTick) { p.lastTick = tick; if (a.steps && a.steps.length) for (const s of a.steps) p.q.push(s); }
      // vitesse : finir les cases de ce tick avant le suivant, sans jamais s'arrêter net
      const target = p.q[0] || [a.x, a.y], dx = target[0] - p.x, dy = target[1] - p.y, d = Math.hypot(dx, dy);
      let mv = false;
      if (d > 9) { p.x = a.x; p.y = a.y; p.q.length = 0; }
      else if (d > 0.001) {
        const backlog = p.q.length + (p.q.length ? 0 : d), v = clamp(backlog / Math.max(0.25, tickSec * 0.85), 1.6, 9) * (p.q.length > 3 ? 1.4 : 1);
        const stepLen = Math.min(d, v * dt); p.x += dx / d * stepLen; p.y += dy / d * stepLen; mv = true;
        if (stepLen >= d - 1e-6 && p.q.length) p.q.shift();
        const want = Math.atan2(dx, dy), df = Math.atan2(Math.sin(want - p.face), Math.cos(want - p.face)); p.face += df * Math.min(1, dt * 12);
      } else if (p.q.length) p.q.shift();
      if (!mv && (a.fx || a.fy)) { const want = Math.atan2(a.fx, a.fy), df = Math.atan2(Math.sin(want - p.face), Math.cos(want - p.face)); p.face += df * Math.min(1, dt * 6); }
      p.moving = mv; p.a = a;
      const h = ter.heightAt(p.x + 0.5, p.y + 0.5);
      const hut = a.home && blds.get(a.home), inside = a.anim === 'sleep' && hut && Math.abs(a.x - hut.b.door.x) + Math.abs(a.y - hut.b.door.y) <= 2;
      p.hidden = !!inside; p.person.root.position.set(p.x + 0.5, Math.max(h, 0.02), p.y + 0.5);
      p.person.update(a, tms, mv, p.face, inside);
    });
  }

  // ---------- caméra ----------
  const cam = new THREE.PerspectiveCamera(40, 1, 0.5, 400);
  const view = { tgt: new THREE.Vector3(map.camp.x, 0, map.camp.y + 1), yaw: 0, dist: MOBILE ? 20 : 26, pitch: 0.86, follow: null, mapW: map.W, mapH: map.H };
  const DMIN = 7, DMAX = 62;
  function clampView() { view.dist = clamp(view.dist, DMIN, DMAX); view.tgt.x = clamp(view.tgt.x, 5, map.W - 5); view.tgt.z = clamp(view.tgt.z, 5, map.H - 5); }
  function placeCam() { const ty = ter.heightAt(view.tgt.x, view.tgt.z); view.tgt.y += (Math.max(0, ty) - view.tgt.y) * 0.15; const cp = Math.cos(view.pitch); cam.position.set(view.tgt.x + Math.sin(view.yaw) * cp * view.dist, view.tgt.y + Math.sin(view.pitch) * view.dist, view.tgt.z + Math.cos(view.yaw) * cp * view.dist); cam.lookAt(view.tgt); }
  function pan(dx, dy) { const k = (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * view.dist / Math.max(1, stage.clientHeight)) * 1.05; const rx = Math.cos(view.yaw), rz = -Math.sin(view.yaw), fx = -Math.sin(view.yaw), fz = -Math.cos(view.yaw); view.tgt.x -= rx * dx * k - fx * dy * k * -1 * -1; view.tgt.z -= rz * dx * k - fz * dy * k * -1 * -1; view.follow = null; clampView(); }
  function zoomBy(f) { view.dist = clamp(view.dist / f, DMIN, DMAX); view.follow = null; }
  function fit() { view.dist = 56; view.tgt.set(map.W / 2, 0, map.H / 2); view.yaw = 0; view.follow = null; }
  // pointeur souris
  const ptr = new Map(); let drag = null, tp = null;
  const tapAt = (cx, cy) => {
    const r = canvas.getBoundingClientRect(), x = cx - r.left, y = cy - r.top; let best = null, bd = 44;
    const v = new THREE.Vector3(); for (const [name, p] of ppl) { if (p.hidden) continue; v.copy(p.person.root.position); v.y += 0.45; v.project(cam); if (v.z > 1) continue; const sx = (v.x * 0.5 + 0.5) * r.width, sy = (-v.y * 0.5 + 0.5) * r.height, d = Math.hypot(sx - x, sy - y); if (d < bd) { bd = d; best = name; } }
    if (best && !api.armed) return onPickAgent(best);
    pickR.setFromCamera(new THREE.Vector2(x / r.width * 2 - 1, -(y / r.height) * 2 + 1), cam);
    const hit = pickR.intersectObject(ter.mesh)[0], gpt = hit ? { x: Math.floor(hit.point.x), y: Math.floor(hit.point.z) } : null, gd = hit ? hit.distance : 1e9;
    if (!api.armed) {
      const bh = pickR.intersectObjects([...blds.values()].map((e) => e.api.group), true)[0];
      if (bh && bh.distance <= gd + 2) { let o = bh.object; while (o && o.userData.bid === undefined) o = o.parent; if (o) return onPickBuilding(o.userData.bid); }
      const nh = pickR.intersectObjects(pickables, false).filter((q) => q.instanceId !== undefined && q.distance <= gd + 1.5)[0];
      if (nh) { const e = nh.object.userData.list[nh.instanceId]; if (e && e.n.amt !== undefined) return onPickNode(e.n.id); }
    }
    onPickGround(gpt);
  };
  canvas.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') return; canvas.setPointerCapture(e.pointerId); drag = { x: e.clientX, y: e.clientY, moved: false, rot: e.button === 2 || e.shiftKey, ox: e.clientX, oy: e.clientY }; });
  canvas.addEventListener('pointermove', (e) => { if (e.pointerType === 'touch' || !drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.abs(e.clientX - drag.ox) + Math.abs(e.clientY - drag.oy) > 5) drag.moved = true; drag.x = e.clientX; drag.y = e.clientY; if (!drag.moved) return; if (drag.rot) { view.yaw -= dx * 0.006; view.pitch = clamp(view.pitch + dy * 0.004, 0.45, 1.25); } else pan(dx, dy); });
  canvas.addEventListener('pointerup', (e) => { if (e.pointerType === 'touch') return; const d = drag; drag = null; if (d && !d.moved) tapAt(e.clientX, e.clientY); });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); zoomBy(Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
  // tactile : un doigt = déplacer, deux doigts = pincer pour zoomer + tourner
  const tdist = (e) => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY) || 1;
  const tang = (e) => Math.atan2(e.touches[1].clientY - e.touches[0].clientY, e.touches[1].clientX - e.touches[0].clientX);
  let t1 = null;
  canvas.addEventListener('touchstart', (e) => { e.preventDefault(); if (e.touches.length === 1) t1 = { x: e.touches[0].clientX, y: e.touches[0].clientY, ox: e.touches[0].clientX, oy: e.touches[0].clientY, moved: false, t: performance.now() }; else if (e.touches.length >= 2) { t1 = null; tp = { d: tdist(e), a: tang(e), dist: view.dist, yaw: view.yaw }; } }, { passive: false });
  canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    if (e.touches.length >= 2) { if (!tp) tp = { d: tdist(e), a: tang(e), dist: view.dist, yaw: view.yaw }; view.dist = clamp(tp.dist * tp.d / tdist(e), DMIN, DMAX); let da = tang(e) - tp.a; da = Math.atan2(Math.sin(da), Math.cos(da)); view.yaw = tp.yaw - da; view.follow = null; }
    else if (t1) { const x = e.touches[0].clientX, y = e.touches[0].clientY; if (Math.abs(x - t1.ox) + Math.abs(y - t1.oy) > 8) t1.moved = true; if (t1.moved) pan(x - t1.x, y - t1.y); t1.x = x; t1.y = y; }
  }, { passive: false });
  const tend = (e) => { if (e.touches.length < 2) { setTimeout(() => { tp = null; }, 80); } if (e.touches.length === 0 && t1 && !t1.moved && performance.now() - t1.t < 500 && e.type === 'touchend') { const c = e.changedTouches[0]; tapAt(c.clientX, c.clientY); } if (e.touches.length === 0) t1 = null; };
  canvas.addEventListener('touchend', tend); canvas.addEventListener('touchcancel', tend);
  for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, (e) => e.preventDefault());

  const fxs = createFx({ scene, ter, getCamTarget: () => view.tgt });
  // marqueur de sélection pour bâtiments et ressources
  const selBox = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ color: '#ffd966', depthTest: false, transparent: true })); selBox.renderOrder = 11; selBox.visible = false; scene.add(selBox);
  const selRing = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.52, 28), new THREE.MeshBasicMaterial({ color: '#ffd966', side: THREE.DoubleSide, depthTest: false, transparent: true })); selRing.rotation.x = -Math.PI / 2; selRing.renderOrder = 11; selRing.visible = false; scene.add(selRing);
  // ---------- lumière, météo ----------
  const rainGeo = new THREE.BufferGeometry(), RN = 420, rp = new Float32Array(RN * 6); for (let i = 0; i < RN; i++) { rp[i * 6] = rp[i * 6 + 3] = (hash2(i, 1) - 0.5) * 44; rp[i * 6 + 1] = hash2(i, 2) * 24; rp[i * 6 + 4] = rp[i * 6 + 1] - 0.8; rp[i * 6 + 2] = rp[i * 6 + 5] = (hash2(i, 3) - 0.5) * 44; }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rp, 3)); const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: '#b9cbe8', transparent: true, opacity: 0.5 })); rain.frustumCulled = false; rain.visible = false; scene.add(rain);
  const flyN = 70, flyGeo = new THREE.BufferGeometry(); flyGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(flyN * 3), 3)); const flies = new THREE.Points(flyGeo, new THREE.PointsMaterial({ color: '#ffe98a', size: 0.14, transparent: true, opacity: 0.9, depthWrite: false })); flies.frustumCulled = false; flies.visible = false; scene.add(flies);
  const tmpc = new THREE.Color();
  function lighting(hour, storm, dt) {
    const night = hour >= 22 || hour < 5 ? 1 : hour < 7 ? 1 - (hour - 5) / 2 : hour >= 19 ? (hour - 19) / 3 : 0, day = 1 - night;
    const ang = clamp((hour - 5.5) / 14.5, 0, 1) * Math.PI, warm = Math.max(0, 1 - Math.abs(Math.sin(ang)) * 2.2);
    const az = Math.cos(ang) * 40, el = Math.max(10, Math.sin(ang) * 42);
    sun.position.set(view.tgt.x + az, el, view.tgt.z + 16); sun.target.position.copy(view.tgt);
    const half = clamp(view.dist * 0.95, 14, 44), sc = sun.shadow.camera; if (Math.abs(sc.right - half) > 1) { sc.left = -half; sc.right = half; sc.top = half; sc.bottom = -half; sc.updateProjectionMatrix(); }
    sun.color.set('#fff0d0').lerp(new THREE.Color('#ff9a5a'), warm * 0.75); sun.intensity = (0.75 + 1.0 * day) * (storm ? 0.45 : 1); if (night > 0.5) sun.color.set('#9db4ff');
    hemi.intensity = lerp(1.0, 0.78, day) * (storm ? 0.9 : 1); hemi.color.set('#e6f3ff').lerp(new THREE.Color('#8496d8'), night);
    tmpc.copy(DAY_BG).lerp(STORM_BG, storm ? 0.7 : 0).lerp(NIGHT_BG, night).lerp(new THREE.Color('#f0c9a0'), warm * 0.25 * day); scene.background.copy(tmpc); scene.fog.color.copy(tmpc); scene.fog.density = lerp(0.0035, 0.006, night);
    renderer.toneMappingExposure = lerp(1.15, 0.95, day);
    setNight(night); fireLight.intensity = 2 + night * 22; fireMat.color.set('#ff9a2e').lerp(new THREE.Color('#ffd070'), night);
    for (const m of ter.mist.children) m.material.color.set('#f2f7fa').lerp(new THREE.Color('#252d48'), night);
    return night;
  }

  // ---------- boucle ----------
  const bubRects = [];
  let last = performance.now(), size = { w: 0, h: 0 };
  function resize() { const w = Math.max(200, stage.clientWidth), h = Math.max(200, stage.clientHeight); if (w === size.w && h === size.h) return; size = { w, h }; renderer.setSize(w, h, false); canvas.style.width = w + 'px'; canvas.style.height = h + 'px'; cam.aspect = w / h; cam.updateProjectionMatrix(); }
  function frame(tms, state, selected, pick, fxList) {
    const dt = Math.min(0.25, (tms - last) / 1000); last = tms; resize();
    uTime.value = tms / 1000; ter.update(tms / 1000);
    if (!state) { placeCam(); renderer.render(scene, cam); return; }
    const tickSec = state.tickSec || 1.5;
    if (state.nodes) applyNodes(state.nodes);
    syncBuildings(state.buildings);
    syncPeople(state.agents, dt, state.speed || 1, tms, state.tick, tickSec);
    const hour = state.minutes / 60, storm = state.weather === 'orage', night = lighting(hour, storm, dt);
    if (fxList) for (const e of fxList) fxs.spawn(e);
    const fv = fxs.update(dt, tms, state); if (fv > 0) { hemi.intensity += fv * 2.2; sun.intensity += fv * 3; scene.background.lerp(tmpc.set('#ffffff'), fv * 0.5); }
    if (storm && Math.random() < dt * 0.12) fxs.spawn({ type: 'lightning', x: Math.floor(view.tgt.x + (Math.random() - 0.5) * 22), y: Math.floor(view.tgt.z + (Math.random() - 0.5) * 16) });
    for (const e of blds.values()) if (e.api.anim) e.api.anim(tms / 1000, storm ? 2.6 : 0.9);
    // sélection
    selBox.visible = selRing.visible = false;
    if (pick && pick.type === 'building') { const e = blds.get(pick.id); if (e) { const b = e.b; selBox.visible = true; selBox.scale.set(b.w + 0.3, e.api.H + 0.4, b.h + 0.3); selBox.position.set(b.x + b.w / 2, e.api.group.position.y + (e.api.H + 0.4) / 2, b.y + b.h / 2); selBox.material.opacity = 0.65 + Math.sin(tms / 220) * 0.3; } }
    else if (pick && pick.type === 'node') { const n = map.nodes[pick.id]; if (n) { selRing.visible = true; selRing.position.set(n.x + 0.5, ter.heightAt(n.x + 0.5, n.y + 0.5) + 0.1, n.y + 0.5); selRing.scale.setScalar(1.3 + Math.sin(tms / 220) * 0.12); } }
    for (const [id, e] of blds) if (e.pop) { const t = (tms - e.pop) / 700; if (t < 1) e.api.group.scale.set(1, 1 + Math.sin(t * Math.PI) * 0.06, 1); else { e.api.group.scale.set(1, 1, 1); e.pop = 0; } }
    const fl = Math.sin(tms / 90) * 0.5 + Math.sin(tms / 37) * 0.3; flames.forEach((f, i) => { f.scale.set(1 + fl * 0.12, 1 + fl * 0.25 + i * 0.05, 1 + fl * 0.12); f.rotation.y = tms / 400 + i; }); fireLight.intensity *= 0.9 + 0.1 * (1 + fl);
    updateSmoke(tms, night, hour);
    // météo
    rain.visible = storm; if (storm) { const a = rainGeo.attributes.position; for (let i = 0; i < RN; i++) { let y = rp[i * 6 + 1] - dt * 22; if (y < 0) y += 24; rp[i * 6 + 1] = y; rp[i * 6 + 4] = y - 0.8; } a.needsUpdate = true; rain.position.set(view.tgt.x, 0, view.tgt.z); }
    flies.visible = night > 0.4 && !storm; if (flies.visible) { const a = flyGeo.attributes.position; for (let i = 0; i < flyN; i++) { const bx = view.tgt.x + (hash2(i, 5) - 0.5) * 36, bz = view.tgt.z + (hash2(i, 6) - 0.5) * 30; a.setXYZ(i, bx + Math.sin(tms / 900 + i) * 1.2, ter.heightAt(bx, bz) + 0.5 + Math.sin(tms / 700 + i * 2) * 0.4 + hash2(i, 7), bz + Math.cos(tms / 800 + i) * 1.2); } a.needsUpdate = true; flies.material.opacity = 0.5 + 0.5 * Math.sin(tms / 300); }
    // caméra
    if (view.follow) { const p = ppl.get(view.follow); if (p) { view.tgt.x += (p.person.root.position.x - view.tgt.x) * 0.1; view.tgt.z += (p.person.root.position.z - view.tgt.z) * 0.1; } }
    clampView(); placeCam();
    const sp = selected && ppl.get(selected); ring.visible = !!sp && !sp.hidden; if (sp) { ring.position.set(sp.person.root.position.x, sp.person.root.position.y + 0.04, sp.person.root.position.z); ring.scale.setScalar(1 + Math.sin(tms / 250) * 0.06); }
    renderer.render(scene, cam);
    overlays(state, selected);
  }
  function overlays(state, selected) {
    const r = canvas.getBoundingClientRect(), W = r.width, H = r.height, v = new THREE.Vector3(); bubRects.length = 0;
    const order = [...ppl.values()].sort((a, b) => (b.a.name === selected) - (a.a.name === selected));
    const nameRects = [];
    for (const p of order) {
      const a = p.a, show = !p.hidden || a.bubble;
      v.copy(p.person.root.position); v.y += 1.12; v.project(cam); const vis = v.z < 1 && Math.abs(v.x) < 1.15 && Math.abs(v.y) < 1.15;
      const sx = (v.x * 0.5 + 0.5) * W, sy = (-v.y * 0.5 + 0.5) * H;
      const near = view.dist < 40 || a.name === selected;
      // nom
      let nmOn = vis && !p.hidden && near;
      if (nmOn) { const w = p.nm.offsetWidth || 50, rc = [sx - w / 2, sy + 34, w, 14]; if (a.name !== selected && nameRects.some((q) => rc[0] < q[0] + q[2] && rc[0] + rc[2] > q[0] && rc[1] < q[1] + q[3] && rc[1] + rc[3] > q[1])) nmOn = false; else nameRects.push(rc); p.nm.style.transform = `translate(${rc[0]}px,${rc[1]}px)`; }
      p.nm.style.display = nmOn ? 'block' : 'none'; p.nm.classList.toggle('sel', a.name === selected);
      // emote
      const em = a.bubble || a.thinking ? '' : (a.sick ? '🤒' : a.blessed ? '🌟' : EMO(a)); p.emo.style.display = vis && em && show && !p.hidden ? 'block' : 'none'; if (p.emo.textContent !== em) p.emo.textContent = em; p.emo.style.transform = `translate(${sx - 11}px,${sy - 12}px)`;
      p.think.style.display = vis && a.thinking && !a.bubble ? 'block' : 'none'; if (a.thinking) { p.think.textContent = '·'.repeat(1 + Math.floor(performance.now() / 300) % 3); p.think.style.transform = `translate(${sx - 14}px,${sy - 20}px)`; }
      // bulle
      if (vis && a.bubble) { if (p.bub.textContent !== a.bubble) p.bub.textContent = a.bubble; p.bub.style.display = 'block'; const bw = Math.min(p.bub.offsetWidth, 190), bh = p.bub.offsetHeight; let bx = clamp(sx - bw / 2, 4, W - bw - 4), by = clamp(sy - bh - 18, 4, H - bh - 40);
        for (let k = 0; k < 8; k++) { const hit = bubRects.find((q) => bx < q[0] + q[2] + 4 && bx + bw + 4 > q[0] && by < q[1] + q[3] + 4 && by + bh + 4 > q[1]); if (!hit) break; by = hit[1] - bh - 6; }
        by = Math.max(4, by); bubRects.push([bx, by, bw, bh]); p.bub.style.transform = `translate(${bx}px,${by}px)`; p.bub.style.setProperty('--tail', `${clamp(sx - bx, 12, bw - 12)}px`); p.bub.style.zIndex = a.name === selected ? 5 : 3; }
      else p.bub.style.display = 'none';
    }
  }
  const api = {
    frame, view, zoomBy, fit, ter, resize, entries, armed: false, fx: (e) => fxs.spawn(e),
    follow(name) { view.follow = name || null; },
    focusTile(x, y) { view.tgt.x = x + 0.5; view.tgt.z = y + 0.5; view.follow = null; },
    get info() { return { dist: view.dist, yaw: view.yaw, tgt: view.tgt.toArray(), tp: !!tp }; },
    posOf(name) { const p = ppl.get(name); return p ? [p.x, p.y, p.moving] : null; },
    screenOf(name) { const p = ppl.get(name); if (!p) return null; const v = p.person.root.position.clone(); v.y += 0.5; v.project(cam); return [(v.x * 0.5 + 0.5) * size.w, (-v.y * 0.5 + 0.5) * size.h]; },
    project(x, y) { const v = new THREE.Vector3(x, 0, y).project(cam); return [(v.x * 0.5 + 0.5) * size.w, (-v.y * 0.5 + 0.5) * size.h]; },
  };
  return api;
}
