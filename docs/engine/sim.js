// Moteur de la colonie : dix colons arrivent au camp sans rien. Ils récoltent, construisent, produisent, vivent ensemble.
import { generate, T, W, H, CAMP } from './mapgen.js?v=5';
import { SEEDS, EXTRA, JOB_BONUS, PROFILE, compat } from './agents.js?v=5';
import { ITEM, FOOD, NODE_ITEM, NEEDS_TOOL, BUILD, GOALS, EVENTS, WORK_LABEL } from './defs.js?v=5';
export { EVENTS };

export const TICKS_PER_DAY = 144; // 1 tick = 10 minutes de jeu
const CARRY = 12, SPEED = 2;
const SOLID = new Set(['tree', 'rock', 'coal', 'iron', 'silver', 'gold']);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const rint = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const trimText = (t, n) => { t = String(t || '').replace(/\s+/g, ' ').trim(); if (t.length <= n) return t; const c = t.slice(0, n); const i = c.lastIndexOf(' '); return (i > n * 0.6 ? c.slice(0, i) : c).replace(/[,;:.\s-]+$/, '') + '…'; };
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const COMPASS = (dx, dy) => { const a = Math.atan2(dy, dx) * 180 / Math.PI; return ['est', 'sud-est', 'sud', 'sud-ouest', 'ouest', 'nord-ouest', 'nord', 'nord-est'][Math.round(((a + 360) % 360) / 45) % 8]; };
const walkType = (t) => t === T.GRASS || t === T.SAND || t === T.DIRT || t === T.SHALLOW;
const buildType = (t) => t === T.GRASS || t === T.SAND || t === T.DIRT;

const def0 = (t) => BUILD[t].label.toLowerCase() + (/[sx]$/.test(BUILD[t].label) ? '' : 's');
export class Sim {
  constructor({ brain, maxConcurrent = 4, maxCalls = 2000, saved = null }) {
    this.map = generate();
    this.brain = brain; this.maxConcurrent = maxConcurrent; this.maxCalls = maxCalls;
    this.inflight = 0; this.paused = false; this.speed = 1;
    if (saved && saved.v === 3) {
      const { nodeState, ...rest } = saved; Object.assign(this, rest);
      nodeState.forEach(([amt, regrow], i) => { this.map.nodes[i].amt = amt; this.map.nodes[i].regrow = regrow; });
    } else this.fresh();
    this.weddings ||= 0; this.fxq = []; this.pairDay ||= {};
    for (const a of this.agents) { a.p ||= { ...(PROFILE[a.name] || { soc: .5, temper: .4, greed: .3, pious: .3, lazy: .3, glut: .5, brave: .5, humor: .5 }) }; a.steps = []; a.queue ||= []; a.sick ||= 0; a.thinking = false; if (a.act && a.act.type === 'think') a.act = null; a.path ||= []; }
    this.rebuildGrid();
  }

  fresh() {
    this.weddings = 0; this.fxq = []; this.pairDay = {};
    this.t = 36; this.nextId = 1; this.events = []; this.offers = []; this.active = []; this.weather = 'clair';
    this.stats = { calls: 0, tokensIn: 0, tokensOut: 0, errors: 0, fallbacks: 0 };
    this.dayStats = { talks: 0, trades: 0, crimes: 0, fights: 0, gifts: 0, built: 0 };
    this.stock = { wood: 22, stone: 4, berries: 14, bread: 8, tool: 3, plank: 0 };
    this.board = []; this.goalsDone = []; this.extra = EXTRA.map((e) => e.name); this.buildings = []; this.sites = 0;
    for (const n of this.map.nodes) { n.amt = n.type === 'gone' ? 0 : n.max; n.regrow = 0; }
    const c = CAMP;
    this.buildings.push({ id: this.nextId++, type: 'camp', label: 'Camp', x: c.x - 2, y: c.y - 2, w: 5, h: 4, door: { x: c.x, y: c.y + 2 }, done: true, progress: 1, labor: 1 });
    this.rebuildGrid();
    this.agents = SEEDS.map((s, i) => this.makeAgent(s, i));
    this.log("Dix colons débarquent dans une vallée sauvage. Un feu de camp, quelques tentes, un chariot : tout est à construire.", 'world', true);
  }
  makeAgent(s, i) {
    const spots = []; for (let dy = -3; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const x = CAMP.x + dx, y = CAMP.y + dy; if (this.free(x, y) && Math.abs(dx) + Math.abs(dy) > 1) spots.push({ x, y }); }
    const p = spots[(i * 7 + 3) % spots.length] || { x: CAMP.x, y: CAMP.y + 3 };
    return { name: s.name, age: s.age, job: s.job, color: s.color, hair: s.hair, traits: s.traits, bio: s.bio, ambition: s.ambition, secret: s.secret, rumor: s.rumor,
      x: p.x, y: p.y, fx: 0, fy: 1, sat: rint(65, 90), energy: rint(70, 100), health: 100, mood: 60, rep: 0, skill: {}, inv: {}, home: null,
      goal: s.ambition, thought: '', bubble: '', bubbleUntil: 0, state: 'idle', act: null, path: [], pending: null, nextDecide: this.t + i % 4, collapsed: 0,
      inbox: [], memory: [], rel: JSON.parse(JSON.stringify(s.rel || {})), lastResult: '', thinking: false, wake: false,
      p: { ...(PROFILE[s.name] || { soc: .5, temper: .4, greed: .3, pious: .3, lazy: .3, glut: .5, brave: .5, humor: .5 }) }, steps: [], queue: [], sick: 0, chat: null, born: this.t };
  }

  fx(type, x, y, extra = {}) { this.fxq.push({ type, x, y, ...extra }); if (this.fxq.length > 40) this.fxq.shift(); }
  drainFx() { const q = this.fxq; this.fxq = []; return q; }
  avgMood() { return this.agents.reduce((s, a) => s + a.mood, 0) / Math.max(1, this.agents.length); }
  // ---------- utilitaires ----------
  get day() { return Math.floor(this.t / TICKS_PER_DAY) + 1; }
  get minutes() { return (this.t % TICKS_PER_DAY) * 10; }
  clockAt(t) { const m = (t % TICKS_PER_DAY) * 10; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; }
  clock() { return this.clockAt(this.t); }
  stamp() { return `J${this.day} ${this.clock()}`; }
  log(text, kind = 'info', hl = false) { this.events.push({ id: this.nextId++, t: this.t, stamp: this.stamp(), text, kind, hl }); if (this.events.length > 400) this.events.splice(0, this.events.length - 400); }
  remember(a, text, imp = 0) { a.memory.push({ s: this.stamp(), text, imp }); if (a.memory.length > 60) { const i = a.memory.findIndex((m) => !m.imp); a.memory.splice(i >= 0 ? i : 0, 1); } }
  agent(name) { if (!name) return null; const n = String(name).toLowerCase().trim(); return this.agents.find((a) => a.name.toLowerCase() === n) || this.agents.find((a) => a.name.toLowerCase().includes(n) || n.includes(a.name.toLowerCase().split(' ').pop())); }
  repLabel(r) { return r >= 20 ? 'respecté' : r <= -40 ? 'mal famé' : r <= -15 ? 'suspect' : ''; }
  hasEvent(type) { return this.active.some((e) => e.type === type); }
  bumpRel(a, b, d) { for (const [x, y] of [[a, b], [b, a]]) { const r = (x.rel[y.name] ||= { aff: 0 }); r.aff = clamp(Math.round((r.aff + d) * 10) / 10, -100, 100); } }
  relLabel(v) { return v >= 60 ? 'très proche' : v >= 35 ? 'ami' : v >= 15 ? 'sympathie' : v > -15 ? 'connaissance' : v > -40 ? 'méfiant' : 'ennemi'; }
  say(a, text, ms) { a.bubble = trimText(text, 120); a.bubbleUntil = this.t + (ms || Math.max(10, Math.ceil(a.bubble.length / 5))); }
  count(type) { return this.buildings.filter((b) => b.type === type && b.done).length; }
  invCount(a) { return Object.values(a.inv).reduce((s, v) => s + v, 0) - (a.inv.tool || 0); }
  addInv(a, k, q) { a.inv[k] = (a.inv[k] || 0) + q; if (a.inv[k] <= 0) delete a.inv[k]; }
  addStock(k, q) { this.stock[k] = Math.max(0, (this.stock[k] || 0) + q); }
  foodStock() { return Object.keys(FOOD).reduce((s, k) => s + (this.stock[k] || 0), 0); }
  storages() { return this.buildings.filter((b) => b.done && (b.type === 'camp' || b.type === 'storehouse')); }
  bundleText(o) { const e = Object.entries(o || {}).filter(([, q]) => q > 0); return e.length ? e.map(([k, q]) => `${q} ${ITEM[k] || k}`).join(', ') : 'rien'; }
  normBundle(o) { const r = {}; if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { const key = this.itemKey(k), q = Math.floor(Number(v)); if (key && q > 0) r[key] = Math.min(q, 12); } return r; }
  itemKey(k) { k = String(k).toLowerCase(); if (ITEM[k]) return k; return Object.keys(ITEM).find((i) => ITEM[i] === k || ITEM[i].startsWith(k)) || null; }
  has(a, b) { return Object.entries(b).every(([k, q]) => (a.inv[k] || 0) >= q); }

  // ---------- grille et chemins ----------
  free(x, y) { return x >= 0 && y >= 0 && x < W && y < H && !this.blocked[y * W + x]; }
  rebuildGrid() {
    const b = (this.blocked = new Uint8Array(W * H));
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!walkType(this.map.tiles[y][x])) b[y * W + x] = 1;
    for (const n of this.map.nodes) if (SOLID.has(n.type) && n.amt > 0) b[n.y * W + n.x] = 1;
    for (const q of this.buildings) for (let y = q.y; y < q.y + q.h; y++) for (let x = q.x; x < q.x + q.w; x++) b[y * W + x] = 1;
  }
  bfs(from, goal, max = 3500) {
    const idx = (x, y) => y * W + x, prev = new Int32Array(W * H).fill(-2), q = [idx(from.x, from.y)]; prev[q[0]] = -1;
    if (goal(from.x, from.y)) return [];
    for (let h = 0; h < q.length && h < max; h++) {
      const cx = q[h] % W, cy = (q[h] / W) | 0;
      for (const [dx, dy] of DIRS) {
        const nx = cx + dx, ny = cy + dy;
        if (!this.free(nx, ny) || prev[idx(nx, ny)] !== -2) continue;
        if (dx && dy && (!this.free(cx + dx, cy) || !this.free(cx, cy + dy))) continue;
        prev[idx(nx, ny)] = q[h]; q.push(idx(nx, ny));
        if (goal(nx, ny)) { const p = []; for (let k = idx(nx, ny); k !== -1; k = prev[k]) p.push({ x: k % W, y: (k / W) | 0 }); p.pop(); return p.reverse(); }
      }
    }
    return null;
  }
  nodeNear(x, y, kind) { for (const [dx, dy] of DIRS) { const a = x + dx, b = y + dy; if (a < 0 || b < 0 || a >= W || b >= H) continue; const id = this.map.nodeAt[b][a]; if (id >= 0) { const n = this.map.nodes[id]; if (n.type === kind && n.amt > 0 && ((kind !== 'silver' && kind !== 'gold') || this.mineNear(n))) return n; } } return null; }
  waterNear(x, y) { for (const [dx, dy] of DIRS.slice(0, 4)) { const a = x + dx, b = y + dy; if (a >= 0 && b >= 0 && a < W && b < H && this.map.tiles[b][a] === T.WATER) return true; } return false; }
  buildingAt(x, y) { return this.buildings.find((b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h); }
  building(ref) {
    if (ref == null) return null; const id = Number(ref);
    if (!Number.isNaN(id) && id > 0) { const b = this.buildings.find((x) => x.id === id); if (b) return b; }
    const k = String(ref).toLowerCase().replace(/^#/, '');
    const key = Object.keys(BUILD).find((t) => t === k || BUILD[t].label.toLowerCase().startsWith(k)) || (/camp/.test(k) ? 'camp' : /entrep|stock|depot|dépôt/.test(k) ? 'storehouse' : null);
    return key ? this.buildings.filter((b) => b.type === key).sort((p, q) => (q.done - p.done)) [0] : null;
  }
  nearestBuilding(a, pred) { let best = null, bd = 1e9; for (const b of this.buildings) if (pred(b)) { const d = dist(a, b.door || b); if (d < bd) { bd = d; best = b; } } return best; }

  // ---------- étapes ----------
  step() {
    this.t++;
    if (this.t % 6 === 0) this.world();
    this.tickEvents();
    for (const a of this.agents) this.tickAgent(a);
    this.scheduleDecisions();
    this.offers = this.offers.filter((o) => o.status === 'open' ? this.t - o.t < 30 : this.t - o.t < 60);
    if (this.t % TICKS_PER_DAY === 0) this.newDay();
  }
  world() {
    let changed = false;
    for (const n of this.map.nodes) if (n.type !== 'gone' && n.amt <= 0 && n.regrow && this.t >= n.regrow) { n.amt = n.max; n.regrow = 0; changed = true; }
    if (changed) this.rebuildGrid();
    const h = this.minutes / 60;
    const dayLight = h >= 6 && h < 20; this.dayLight = dayLight;
    // objectifs
    for (const g of GOALS) { if (!this.goalsDone.includes(g.id) && g.ok(this)) { this.goalsDone.push(g.id); this.log(`🎯 Objectif atteint : ${g.text}`, 'goal', true); } }
  }
  get goal() { return GOALS.find((g) => !this.goalsDone.includes(g.id)) || null; }
  get level() { const n = this.buildings.filter((b) => b.done && b.type !== 'camp').length; return n >= 24 ? 'Bourg' : n >= 14 ? 'Village' : n >= 6 ? 'Hameau' : 'Campement'; }
  beds() { return this.buildings.filter((b) => b.done && b.type === 'hut').length * 2; }
  assignHomes() {
    const huts = this.buildings.filter((b) => b.done && b.type === 'hut');
    for (const h of huts) h.occ = this.agents.filter((a) => a.home === h.id).length;
    for (const a of this.agents) { if (a.home && huts.some((h) => h.id === a.home)) continue; a.home = null; const h = huts.find((q) => q.occ < 2); if (h) { a.home = h.id; h.occ++; this.remember(a, `Tu as une place dans la hutte #${h.id}.`); } }
  }
  newDay() {
    const d = this.day;
    const mood = Math.round(this.agents.reduce((s, a) => s + a.mood, 0) / this.agents.length);
    this.log(`📜 Jour ${d - 1} : ${this.agents.length} habitants, ${this.buildings.filter((b) => b.done && b.type !== 'camp').length} bâtiments, humeur moyenne ${mood}/100, vivres ${this.foodStock()}.`, 'chronicle', true);
    this.dayStats = { talks: 0, trades: 0, crimes: 0, fights: 0, gifts: 0, built: 0, disputes: 0 }; this.pairDay = {};
    for (const a of this.agents) for (const r of Object.values(a.rel)) if (!r.tag) r.aff = Math.round(r.aff * 0.985 * 10) / 10; // sans entretien, les liens s'effacent
    this.marriages();
    if (d >= 3 && this.extra.length && this.agents.length < 18 && this.beds() > this.agents.length && this.foodStock() >= 14 && Math.random() < 0.7) this.summon();
    if (d >= 2 && Math.random() < 0.6) { const pool = ['storm', 'wolf', 'festival', 'harvest', 'blight', 'rumor', 'rumor', 'bard', 'sickness', ...(this.count('storehouse') ? ['caravan'] : [])]; this.startEvent(pool[rint(0, pool.length - 1)]); }
  }
  marriages() {
    const chapel = this.buildings.find((b) => b.done && b.type === 'chapel'); if (!chapel) return;
    for (const a of this.agents) for (const [n, r] of Object.entries(a.rel)) {
      const o = this.agent(n); if (!o || o.name < a.name || a.spouse || o.spouse || !/amou/i.test(r.tag || '') || r.aff < 50 || !/amou/i.test(o.rel[a.name]?.tag || '') || (o.rel[a.name]?.aff || 0) < 50) continue;
      a.spouse = o.name; o.spouse = a.name; r.tag = 'époux'; o.rel[a.name].tag = 'époux'; this.weddings++; this.startEvent('festival');
      this.log(`💍 ${a.name} et ${o.name} se marient à la chapelle ! Tout le village est invité.`, 'bond', true); this.fx('wedding', chapel.x + 1, chapel.y + chapel.h);
      for (const x of this.agents) { x.mood = clamp(x.mood + 8, 0, 100); this.remember(x, `${a.name} et ${o.name} se sont mariés.`, 2); } return;
    }
  }
  summon(name) {
    const nm = name || this.extra[0]; const i = this.extra.indexOf(nm); if (i < 0 || this.agents.length >= 18) return null;
    this.extra.splice(i, 1); const s = EXTRA.find((e) => e.name === nm);
    const a = this.makeAgent(s, this.agents.length); a.sat = 60; this.agents.push(a); this.assignHomes();
    this.log(`🧳 ${a.name} (${a.job}) arrive au camp et demande à rejoindre la colonie !`, 'world', true); this.fx('arrive', this.buildings[0].door.x, this.buildings[0].door.y);
    for (const o of this.agents) if (o !== a) o.inbox.push({ type: 'say', from: a.name, text: `(un(e) nouveau(elle) arrive : ${a.job})` });
    return a;
  }
  chronicle() {}
  announce(text) { this.log(`📢 ${text}`, 'world', true); for (const a of this.agents) { a.inbox.push({ type: 'announce', text }); this.wakeFor(a); } }
  startEvent(type) {
    const def = EVENTS[type]; if (!def || (type !== 'rumor' && this.hasEvent(type))) return false;
    if (type === 'rumor') return this.startRumor();
    if (type === 'caravan') { this.addStock('bread', 6); this.addStock('tool', 1); const g = this.stock.gold || 0, s = this.stock.silver || 0; if (g > 1) { this.addStock('gold', -(g - 1)); this.addStock('bread', 5 * (g - 1)); this.addStock('tool', 2 * (g - 1)); } if (s > 2) { this.addStock('silver', -(s - 2)); this.addStock('bread', 3 * (s - 2)); this.addStock('tool', s - 2); } }
    if (type === 'storm') { this.weather = 'orage'; this.fx('lightning', this.buildings[0].door.x + 6, this.buildings[0].door.y - 4); }
    if (type === 'sickness') { const pool = this.agents.filter((x) => !x.sick).sort(() => Math.random() - 0.5).slice(0, Math.max(2, Math.floor(this.agents.length / 4))); for (const x of pool) { x.sick = this.t + def.dur; this.remember(x, 'Tu as la fièvre.', 1); } }
    if (type === 'festival') for (const x of this.agents) x.mood = clamp(x.mood + 6, 0, 100);
    this.active.push({ type, ...def, until: this.t + def.dur }); this.announce(`${def.icon} ${def.label} — ${def.text}`); return true;
  }
  startRumor() {
    const a = this.agents[rint(0, this.agents.length - 1)], h = this.agents.filter((x) => x !== a);
    const o = h[rint(0, h.length - 1)]; if (!a || !o || !a.rumor) return false;
    o.inbox.push({ type: 'say', from: '(rumeur)', text: `On raconte que ${a.name} ${a.rumor}.` }); this.remember(o, `Tu as entendu dire que ${a.name} ${a.rumor}.`, 1); this.wakeFor(o);
    this.log(`🗣 Une rumeur court sur ${a.name}.`, 'rumor', true); return true;
  }
  tickEvents() {
    const gone = this.active.filter((e) => this.t >= e.until); if (!gone.length) return;
    for (const e of gone) { this.log(`${e.icon} Fin : ${e.label}.`, 'world'); if (e.type === 'storm') this.weather = 'clair'; }
    this.active = this.active.filter((e) => this.t < e.until);
  }
  triggerEvent(type) { return this.startEvent(type); }

  // ---------- vie des colons ----------
  wakeFor(o) { o.wake = true; if (o.state === 'sleeping' && o.energy > 45 && o.collapsed === 0) { o.state = 'idle'; o.act = null; o.nextDecide = this.t; } else if (o.state === 'idle') o.nextDecide = this.t; }
  sleepRate(a) { const b = a.home && this.buildings.find((x) => x.id === a.home); if (b && dist(a, b.door) <= 2) return 1.6; const c = this.buildings[0]; if (dist(a, c.door) <= 4) return 1.05; return 0.6; }
  tickAgent(a) {
    a.steps = [];
    const well = this.buildings.find((b) => b.done && b.type === 'well'); if (well && dist(a, well.door) <= 4) { a.health = Math.min(100, a.health + 0.25); a.mood = clamp(a.mood + 0.15, 0, 100); if (a.sick && Math.random() < 0.06) { a.sick = 0; this.log(`💧 ${a.name} guérit grâce à l'eau du puits.`, 'life'); } }
    if (this.hasEvent('bard') && dist(a, this.buildings[0].door) <= 9) a.mood = clamp(a.mood + 0.6, 0, 100);
    if (a.sick) { if (this.t > a.sick) a.sick = 0; else { a.health = Math.max(1, a.health - 0.22); a.mood = clamp(a.mood - 0.25, 0, 100); const h = this.agents.find((x) => x.job === 'herboriste' && x !== a && dist(x, a) <= 3); if (h && Math.random() < 0.15) { a.sick = 0; this.log(`🌿 ${h.name} soigne ${a.name}.`, 'life'); this.fx('heal', a.x, a.y); } } }
    const festival = this.hasEvent('festival'); if (festival && dist(a, this.buildings[0].door) <= 5) { a.mood = clamp(a.mood + 1.3, 0, 100); }
    a.sat = clamp(a.sat - 0.3 - a.p.glut * 0.1, 0, 100);
    if (a.state !== 'sleeping') a.energy = clamp(a.energy - (a.blessed > this.t ? 0 : 0.45) - (a.p.lazy > 0.5 ? 0.08 : 0), 0, 100);
    if (a.sat <= 0) a.health -= 0.8; else if (a.sat > 30 && a.energy > 15) a.health = Math.min(100, a.health + 0.15);
    const shelter = a.home ? 8 : 0, moodTarget = 22 + 0.3 * a.sat + 0.25 * a.energy + 0.15 * a.health + shelter + Math.min(10, this.count('tavern') * 4 + this.count('chapel') * 5);
    a.mood = clamp(a.mood + (moodTarget - a.mood) * 0.03, 0, 100);
    if (a.bubble && this.t >= a.bubbleUntil) a.bubble = '';
    if (a.health <= 0) return this.collapse(a, 'faim et épuisement');
    if (a.collapsed > 0) { a.collapsed--; a.energy = clamp(a.energy + 2, 0, 100); if (a.collapsed === 0) { a.state = 'idle'; a.nextDecide = this.t; } return; }
    if (a.energy <= 0 && a.state !== 'sleeping') { this.log(`${a.name} s'endort d'épuisement.`, 'life'); this.beginSleep(a, 30); return; }
    if (a.state === 'walking') {
      for (let k = 0; k < SPEED && a.path.length; k++) { const s = a.path.shift(); a.fx = Math.sign(s.x - a.x); a.fy = Math.sign(s.y - a.y); a.x = s.x; a.y = s.y; a.steps.push([s.x, s.y]); this.wear(s.x, s.y); }
      if (!a.path.length) { a.state = 'idle'; if (a.pending) { const p = a.pending; a.pending = null; this.start(a, p, true); } else a.nextDecide = this.t; }
    } else if (a.state === 'acting' || a.state === 'sleeping') {
      if (a.state === 'sleeping') { a.energy = clamp(a.energy + this.sleepRate(a), 0, 100); if (a.energy >= 100 && a.act.left > 2) a.act.left = 2; if (a.home) a.mood = clamp(a.mood + 0.1, 0, 100); }
      if (--a.act.left <= 0) this.finish(a);
    }
    if (a.wake && a.state !== 'sleeping') { a.wake = false; if (a.state === 'acting' && a.act.left > 1 && ['wait', 'talk'].includes(a.act.type)) a.act.left = 1; }
  }
  wear(x, y) { /* usure des sentiers : géré par la vue */ this.steps = (this.steps || 0) + 1; (this.trail ||= {})[y * W + x] = ((this.trail[y * W + x] || 0) + 1); }
  collapse(a, why) {
    const c = this.buildings[0].door; a.x = c.x; a.y = c.y; a.health = 35; a.sat = Math.max(a.sat, 35); a.collapsed = 30; a.state = 'sleeping'; a.act = { type: 'sleep', left: 30, label: 'inconscient' }; a.path = []; a.pending = null;
    this.log(`😵 ${a.name} s'effondre (${why}) et est ramené au camp.`, 'alert', true); this.remember(a, `Tu t'es effondré (${why}). Mange et dors mieux.`, 2);
  }
  // réflexes : les gestes évidents se règlent sans appeler le modèle (économise des tokens)
  reflex(a) {
    if (a.heard || this.hasPending(a)) return null;
    if (this.invCount(a) >= 9 && this.storages().length) return { thought: 'Mon sac est plein.', action: 'deposit' };
    const night = this.minutes / 60 >= 22 || this.minutes / 60 < 5.5;
    if (a.sat < 28 && (this.foodStock() > 0 || Object.keys(a.inv).some((k) => FOOD[k]))) return { thought: "J'ai trop faim.", action: 'eat' };
    if (a.energy < 18 || (night && a.energy < 60)) return { thought: 'Je tombe de fatigue.', action: 'sleep', ticks: night ? 36 : 14 };
    return null;
  }
  hasPending(a) { return a.inbox.some((m) => m.type === 'voice' || m.type === 'offer'); }
  scheduleDecisions() {
    if (this.paused) return;
    for (const a of this.agents) {
      if (a.state !== 'idle' || a.thinking || a.collapsed > 0 || this.t < a.nextDecide) continue;
      if (a.queue.length && !a.heard) { const q = a.queue.shift(); if (!/^Impossible/.test(a.lastResult || '')) { a.thought = a.thought || ''; this.start(a, q, false); continue; } a.queue = []; }
      const r = this.reflex(a); if (r) { a.thought = r.thought; this.start(a, r, false); continue; }
      if (this.inflight >= this.maxConcurrent && !a.forceCall) continue;
      if (this.stats.calls >= this.maxCalls) { this.paused = true; this.log(`Limite de ${this.maxCalls} appels atteinte : simulation mise en pause.`, 'alert'); return; }
      a.forceCall = false; this.requestDecision(a);
    }
  }
  async requestDecision(a) {
    a.thinking = true; this.inflight++;
    const ctx = this.promptFor(a);
    try {
      const { decision, usage, fallback, error } = await this.brain.decide(ctx, a, this);
      if (usage) { this.stats.calls++; this.stats.tokensIn += usage.in; this.stats.tokensOut += usage.out; }
      if (fallback) this.stats.fallbacks++;
      if (error) { this.stats.errors++; this.lastError = String(error).slice(0, 200); }
      if (error && /OpenAI (400|401|403|404)/.test(error) && !this.paused) { this.paused = true; this.log('Le modèle OpenAI a refusé la requête (clé ou modèle invalide) : simulation en pause. Ouvre ⚙ pour corriger.', 'alert'); }
      if (a.state === 'idle' && a.collapsed === 0) {
        a.thought = String(decision.thought || '').slice(0, 220);
        if (decision.goal) a.goal = String(decision.goal).slice(0, 160);
        if (decision.remember) this.remember(a, String(decision.remember).slice(0, 200), 1);
        const bd = decision.bond;
        if (bd && typeof bd === 'object') { const o = this.agent(bd.to), type = String(bd.type || '').trim().slice(0, 24); if (o && o !== a && type) { const r = (a.rel[o.name] ||= { aff: 0 }); const pos = /ami|amou|mentor|complice|prot|cousin|époux|épouse|fr[èe]re|soeur|sœur/i.test(type), neg = /rival|ennem|méfi|haï|jalou|créancier/i.test(type); const okBond = !pos && !neg ? true : pos ? r.aff >= (/amou/i.test(type) ? 45 : 28) : r.aff <= -8; if (okBond && r.tag !== type) { r.tag = type; this.log(`💞 ${a.name} considère désormais ${o.name} comme : ${type}.`, 'bond', true); this.remember(a, `Tu considères ${o.name} comme : ${type}.`, 1); } } }
        if (decision.say && !decision.text) this.say(a, decision.say);
        a.queue = Array.isArray(decision.next) ? decision.next.filter((q) => q && typeof q === 'object' && q.action).slice(0, 2) : [];
        a.heard = null; this.start(a, decision, false);
      }
    } catch (e) { this.stats.errors++; this.lastError = String(e.message || e).slice(0, 200); a.nextDecide = this.t + 2; }
    finally { a.thinking = false; this.inflight--; }
  }

  // ---------- informations pour le prompt ----------
  nearestNode(a, kind) {
    let best = null, bd = 1e9;
    for (const n of this.map.nodes) if (n.type === kind && n.amt > 0) { if ((kind === 'silver' || kind === 'gold') && !this.mineNear(n)) continue; const d = Math.abs(n.x - a.x) + Math.abs(n.y - a.y); if (d < bd) { bd = d; best = n; } }
    return best && { node: best, d: bd };
  }
  mineNear(n) { return this.buildings.some((b) => b.done && b.type === 'mine' && Math.hypot(b.x - n.x, b.y - n.y) <= 9); }
  nearestWater(a) { let best = null, bd = 1e9; for (let y = Math.max(0, a.y - 14); y < Math.min(H, a.y + 15); y++) for (let x = Math.max(0, a.x - 14); x < Math.min(W, a.x + 15); x++) if (this.map.tiles[y][x] === T.WATER && this.free(...this.shoreOf(x, y)) ) { const d = Math.abs(x - a.x) + Math.abs(y - a.y); if (d < bd) { bd = d; best = { x, y }; } } return best && { node: best, d: bd }; }
  shoreOf(x, y) { for (const [dx, dy] of DIRS.slice(0, 4)) if (this.free(x + dx, y + dy)) return [x + dx, y + dy]; return [-1, -1]; }
  missingFor(type) { const c = BUILD[type].cost, m = []; for (const [k, q] of Object.entries(c)) if ((this.stock[k] || 0) < q) m.push(`${q - (this.stock[k] || 0)} ${ITEM[k]}`); return m; }
  placeLabel(a) {
    const b = this.buildingAt(a.x, a.y) || this.buildings.find((q) => q.door && cheb(a, q.door) <= 1);
    if (b) return b.id === a.home ? 'ta hutte' : `devant ${this.label(b)}`;
    const c = this.buildings[0]; return dist(a, c.door) <= 5 ? 'au camp' : `dehors (${COMPASS(a.x - c.door.x, a.y - c.door.y)} du camp, à ${dist(a, c.door)} cases)`;
  }
  label(b) { return `${b.type === 'camp' ? 'Camp' : BUILD[b.type].label} #${b.id}`; }
  promptFor(a) {
    const o = [], c = this.buildings[0], dir = (t) => `${t.d} ${COMPASS(t.node.x - a.x, t.node.y - a.y)}`;
    o.push(`J${this.day} ${this.clock()} ${this.weather === 'orage' ? 'orage ' : ''}${this.active.map((e) => e.label).join(',')}`.trim());
    o.push(`${a.name}, ${a.job}, ${a.age} ans. ${a.traits.join('/')}. Voix: ${a.p.speech || 'naturelle'}. Manie: ${a.p.quirk || '-'}. Ambition: ${a.ambition} Secret: ${a.secret}`);
    o.push(`Sat ${Math.round(a.sat)} Én ${Math.round(a.energy)} Santé ${Math.round(a.health)}${a.sick ? ' (MALADE)' : ''} Humeur ${Math.round(a.mood)} | ${this.placeLabel(a)} | ${a.home ? 'lit #' + a.home : 'sans lit'} | sac ${this.bundleText(a.inv)} ${this.invCount(a)}/${CARRY}${a.lastResult ? ' | ' + a.lastResult : ''}`);
    o.push(`Stock: ${this.bundleText(this.stock)}`);
    const g = this.goal; if (g) { const need = BUILD[g.want[0]]; o.push(`Objectif: ${g.text}${need ? ` (${need.label} ${this.bundleText(need.cost)}${this.missingFor(g.want[0]).length ? ', manque ' + this.missingFor(g.want[0]).join(', ') : ', prêt'})` : ''}`); }
    const bl = this.buildings.filter((b) => b.type !== 'camp' && (!b.done || dist(a, b.door) < 14)).slice(0, 7).map((b) => `${this.label(b)}${b.done ? '' : ' ' + Math.round(b.progress / b.labor * 100) + '%'}`);
    if (bl.length) o.push(`Bâtiments: ${bl.join(', ')}`);
    const near = []; for (const [k, lab] of [['tree', 'bois'], ['rock', 'pierre'], ['bush', 'baies'], ['coal', 'charbon'], ['iron', 'fer'], ['silver', 'argent'], ['gold', 'or']]) { const t = this.nearestNode(a, k); if (t) near.push(`${lab} ${dir(t)}`); } const w = this.nearestWater(a); if (w) near.push(`eau ${dir(w)}`);
    o.push(`Proche: ${near.join(', ')}`);
    const nb = this.agents.filter((x) => x !== a && dist(a, x) <= 8).map((x) => `${x.name}(${x.act?.label || x.state})`);
    o.push(`Autour: ${nb.join(', ') || 'personne'}${this.agents.length > nb.length + 1 ? ` | ${this.agents.length - nb.length - 1} autres au loin` : ''}`);
    if (this.board.length) o.push(`Panneau: ${this.board.slice(-2).map((n) => `${n.from}: ${n.text}`).join(' | ')}`);
    const inbox = a.inbox.splice(0, 5); const voice = inbox.filter((m) => m.type === 'voice');
    if (voice.length) o.push(`!! VOIX DU CIEL (obéis ou réponds, c'est un ordre ou un conseil divin) : « ${voice.map((m) => m.text).join(' / ')} »`);
    const others = inbox.filter((m) => m.type !== 'voice').map((m) => m.type === 'say' ? `${m.from} te dit « ${m.text} »` : m.type === 'heard' ? `tu entends ${m.from}→${m.to} « ${m.text} »` : m.type === 'offer' ? `OFFRE #${m.id} de ${m.from}: ${m.give} contre ${m.want}` : m.type === 'announce' ? m.text : '');
    if (others.filter(Boolean).length) o.push(`Messages: ${others.filter(Boolean).join(' ; ')}`);
    const rel = Object.entries(a.rel).filter(([, r]) => Math.abs(r.aff) >= 10 || r.tag).slice(0, 5).map(([n, r]) => `${n} ${r.tag || this.relLabel(r.aff)}`); if (rel.length) o.push(`Liens: ${rel.join(', ')}`);
    if (a.memory.length) o.push(`Souvenirs: ${a.memory.slice(-3).map((m) => m.text.slice(0, 70)).join(' / ')}`);
    const sg = this.suggest(a); if (sg) o.push(`Idée utile: ${sg.hint}`);
    return o.join('\n');
  }

  // intendant : propose une action utile à la colonie (sert au cerveau de secours et de conseil au LLM)
  suggest(a) {
    const st = this.stock, eating = this.foodStock();
    const toolOk = (a.inv.tool || 0) > 0;
    const site = this.buildings.find((b) => !b.done && this.agents.filter((x) => x !== a && x.act?.siteId === b.id).length < 3);
    const CAP = { farm: 3, fishery: 2, sawmill: 2 };
    const open = (t) => this.count(t) > 0 && this.agents.filter((x) => x !== a && x.act?.type === 'work' && x.act.btype === t).length < (CAP[t] || 1);
    const pick = (action, hint, extra = {}) => ({ action: { action, ...extra }, hint });
    if (this.invCount(a) >= 8) return pick('deposit', "Ton sac est presque plein : dépose à l'entrepôt.");
    if (eating < this.agents.length * 2.5) {
      if (open('farm')) return pick('work', 'Les vivres baissent : travaille à la ferme.', { at: 'farm', times: 5 });
      if (open('fishery')) return pick('work', 'Les vivres baissent : pêche à la pêcherie.', { at: 'fishery', times: 5 });
      const w = this.nearestNode(a, 'bush'); if (w) return pick('gather', 'Les vivres baissent : cueille des baies.', { what: 'berries', times: 3 });
      return pick('gather', 'Les vivres baissent : pêche.', { what: 'fish', times: 4 });
    }
    if (site) return pick('construct', `Un chantier attend des bras : ${this.label(site)}.`, { id: site.id, times: 4 });
    const g = this.goal, want = g && g.want[0];
    const canBuild = (t) => { const have = this.buildings.filter((b) => b.type === t).length; return t === 'hut' ? have < 14 && (this.beds() < this.agents.length + 2 || this.count('hut') < 3) : have < ({ farm: 2, fishery: 1, mine: 1 }[t] || 1) || (t === 'farm' && have < 3 && this.agents.length >= 11); };
    if (want && this.sites < 2 && canBuild(want) && !this.missingFor(want).length && this.siteFor(want)) return pick('build', `Les matériaux sont là : lance ${BUILD[want].label}.`, { type: want });
    // sinon : récolter ce qui manque, ou produire
    const need = {};
    if (want) for (const [k, q] of Object.entries(BUILD[want].cost)) need[k] = q - (st[k] || 0);
    const next = GOALS.filter((x) => !this.goalsDone.includes(x.id)).slice(0, 3);
    for (const x of next) for (const [k, q] of Object.entries(BUILD[x.want[0]].cost)) if (!(k in need)) need[k] = Math.min(q, 14) - (st[k] || 0);
    if (!this.count('tavern') && this.count('hut') >= 3) need.silver = Math.max(need.silver || 0, 1 - (st.silver || 0));
    if (this.count('forge') && (st.tool || 0) < 3) { need.iron = Math.max(need.iron || 0, 2 - (st.iron || 0)); need.coal = Math.max(need.coal || 0, 1 - (st.coal || 0)); }
    if (need.plank > 0 && open('sawmill') && (st.wood || 0) >= 3) return pick('work', 'Il manque des planches : scie du bois.', { at: 'sawmill', times: 4 });
    if (open('sawmill') && (st.wood || 0) > 18 && (st.plank || 0) < 10) return pick('work', 'Le bois s\'accumule : fais des planches.', { at: 'sawmill', times: 4 });
    if (open('bakery') && (st.wheat || 0) >= 2 && (st.bread || 0) < 14) return pick('work', 'Fais du pain avec le blé.', { at: 'bakery', times: 3 });
    if (open('forge') && (st.tool || 0) < 4 && (((st.iron || 0) >= 2 && (st.coal || 0) >= 1) || ((st.wood || 0) >= 3 && (st.stone || 0) >= 2 && (st.tool || 0) < 2))) return pick('work', 'Forge des outils (ils se brisent vite).', { at: 'forge', times: 3 });
    if (open('farm') && (st.wheat || 0) < 8) return pick('work', 'Les greniers manquent de blé : cultive.', { at: 'farm', times: 5 });
    if (open('tavern') && ((st.bread || 0) + (st.fish || 0)) > 6 && (st.meal || 0) < 6) return pick('work', 'Prépare des repas à la taverne.', { at: 'tavern', times: 3 });
    const order = Object.entries(need).filter(([, v]) => v > 0).sort((p, q) => q[1] - p[1]);
    const bonusKind = { wheat: 'farm', wood: 'wood', fish: 'fish', stone: 'stone' }[JOB_BONUS[a.job]];
    const kinds = { wood: 'wood', stone: 'stone', coal: 'coal', iron: 'iron', silver: 'silver', gold: 'gold' };
    let cands = order.filter(([k]) => kinds[k]);
    if (bonusKind && cands.length > 1 && Math.random() < 0.5) { const m = cands.find(([k]) => k === bonusKind); if (m) cands = [m, ...cands.filter((c) => c !== m)]; }
    for (const [k] of cands) {
      if (NEEDS_TOOL[k] && !toolOk) { if ((st.tool || 0) > 0 && this.invCount(a) < 6) return pick('take', `Il te faut un outil pour le ${ITEM[k]} : prends-en un à l'entrepôt.`, { item: 'tool', qty: 1 }); continue; }
      const kind = k === 'wood' ? 'tree' : k === 'stone' ? 'rock' : k;
      if (this.noway?.[k] > this.t) continue;
      if (!this.nearestNode(a, kind)) {
        if ((k === 'silver' || k === 'gold') && this.sites < 2 && !this.missingFor('mine').length && this.nearestNodeAny(kind)) return pick('build', `Pour ${ITEM[k]} il faut une mine proche du gisement.`, { type: 'mine', near: k });
        continue;
      }
      return pick('gather', `Il manque du ${ITEM[k]} pour la suite : va en récolter.`, { what: k, times: k === 'wood' ? 5 : 4 });
    }
    return pick('gather', 'Fais des réserves de bois.', { what: 'wood', times: 5 });
  }
  nearestNodeAny(kind) { return this.map.nodes.find((n) => n.type === kind && n.amt > 0); }

  // ---------- sites de construction ----------
  anchorFor(type, near) {
    const c = this.buildings[0].door, key = near || BUILD[type]?.anchor || 'camp';
    if (typeof near === 'string' && this.agent(near)) { const o = this.agent(near); return { x: o.x, y: o.y }; }
    if (key === 'camp') return c;
    if (key === 'forest') { const t = this.map.nodes.filter((n) => n.type === 'tree' && n.amt > 0).sort((p, q) => dist(p, c) - dist(q, c)).slice(0, 25); return { x: Math.round(t.reduce((s, n) => s + n.x, 0) / t.length), y: Math.round(t.reduce((s, n) => s + n.y, 0) / t.length) }; }
    if (key === 'water') { let best = c, bd = 1e9; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (this.map.tiles[y][x] === T.WATER && this.free(...this.shoreOf(x, y))) { const d = Math.abs(x - c.x) + Math.abs(y - c.y); if (d < bd) { bd = d; best = { x, y }; } } return best; }
    if (key === 'fields') { let best = c, bs = -1; for (let y = c.y - 10; y <= c.y + 10; y++) for (let x = c.x - 12; x <= c.x + 12; x++) if (x > 1 && y > 1 && x < W - 1 && y < H - 1) { let s = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) s += this.map.fert[y + j][x + i]; s -= Math.hypot(x - c.x, y - c.y) * 0.05; if (s > bs && buildType(this.map.tiles[y][x])) { bs = s; best = { x, y }; } } return best; }
    const kind = key === 'ore' ? 'silver' : key === 'rocks' ? 'rock' : key; const ns = this.map.nodes.filter((n) => n.type === kind && n.amt > 0).sort((p, q) => dist(p, c) - dist(q, c)); return ns[0] ? { x: ns[0].x, y: ns[0].y } : c;
  }
  siteFor(type, near) {
    const d = BUILD[type], an = this.anchorFor(type, near); let best = null, bs = 1e9;
    for (let y = an.y - 14; y <= an.y + 14; y++) for (let x = an.x - 14; x <= an.x + 14; x++) {
      if (x < 2 || y < 2 || x + d.w >= W - 2 || y + d.h + 1 >= H - 2) continue;
      let ok = true;
      for (let j = -1; j <= d.h && ok; j++) for (let i = -1; i <= d.w && ok; i++) {
        const px = x + i, py = y + j, inside = i >= 0 && j >= 0 && i < d.w && j < d.h;
        if (inside) { if (!buildType(this.map.tiles[py][px])) ok = false; const id = this.map.nodeAt[py][px]; if (id >= 0 && this.map.nodes[id].amt > 0 && this.map.nodes[id].type !== 'bush') ok = false; if (id >= 0 && this.map.nodes[id].type === 'bush' && this.map.nodes[id].amt > 0) ok = false; }
        if (this.buildingAt(px, py)) ok = false;
      }
      const door = { x: x + Math.floor(d.w / 2), y: y + d.h };
      if (!ok || !walkType(this.map.tiles[door.y][door.x]) || this.blocked[door.y * W + door.x]) continue;
      if (type === 'fishery') { let w = false; for (let j = -3; j <= d.h + 3; j++) for (let i = -3; i <= d.w + 3; i++) { const a = x + i, b = y + j; if (a >= 0 && b >= 0 && a < W && b < H && this.map.tiles[b][a] === T.WATER) w = true; } if (!w) continue; }
      let s = Math.hypot(x + d.w / 2 - an.x, y + d.h / 2 - an.y);
      if (type === 'farm') s -= this.map.fert[y + 1][x + 1] * 6;
      if (type === 'mine') { const n = this.nearestNodeAny(near === 'gold' ? 'gold' : near === 'silver' ? 'silver' : 'silver'); }
      if (s < bs) { bs = s; best = { x, y, door }; }
    }
    return best;
  }

  // ---------- actions ----------
  soft(a, msg) { a.lastResult = msg; a.state = 'idle'; a.act = null; a.nextDecide = this.t; }
  unstick(a) {
    const door = this.buildings[0].door; let best = null, bd = 1e9;
    for (let r = 1; r <= 8 && !best; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const x = a.x + dx, y = a.y + dy; if (!this.free(x, y)) continue; const p = this.bfs({ x, y }, (u, v) => u === door.x && v === door.y); if (p !== null && Math.abs(dx) + Math.abs(dy) < bd) { bd = Math.abs(dx) + Math.abs(dy); best = { x, y }; } }
    if (best) { a.x = best.x; a.y = best.y; a.steps = []; a.teleported = this.t; this.log(`${a.name} s'extirpe d'un recoin.`, 'life'); }
  }
  fail(a, msg) {
    if (/aucun chemin|impossible de rejoindre/.test(msg)) { a.stuck = (a.stuck || 0) + 1; if (a.stuck >= 3) { a.stuck = 0; this.unstick(a); } } else a.stuck = 0;
 a.lastResult = `Impossible : ${msg}.`; a.state = 'idle'; a.act = null; a.nextDecide = this.t + 1; this.remember(a, `Échec : ${msg}.`); }
  setAct(a, type, left, label, extra = {}) { a.state = 'acting'; a.act = { type, left: Math.max(1, left), total: Math.max(1, left), label, ...extra }; }
  walkTo(a, goal, pending, label) {
    const p = this.bfs(a, goal); if (p === null) return false;
    if (!p.length) { a.pending = null; this.start(a, pending, true); return true; }
    a.path = p; a.state = 'walking'; a.pending = pending; a.walkLabel = label; a.act = { type: 'walk', left: 0, label: `va ${label}` }; return true;
  }
  start(a, d, resumed) {
    const name = String(d.action || d.type || 'wait').toLowerCase(), fn = this['do_' + name];
    if (!fn) { a.lastResult = `Action inconnue « ${name} ».`; return this.setAct(a, 'wait', 1, 'hésite'); }
    try { fn.call(this, a, d, resumed); } catch (e) { this.fail(a, 'action impossible (' + e.message + ')'); }
  }
  finish(a) {
    const act = a.act; a.act = null; a.state = 'idle'; a.nextDecide = this.t;
    const fn = this['end_' + act.type]; if (fn) fn.call(this, a, act);
  }
  do_wait(a, d) { this.setAct(a, 'wait', clamp(Math.floor(Number(d.ticks) || 2), 1, 6), 'attend et observe'); }
  goalFor(a, to) {
    const t = String(to || '').toLowerCase().trim();
    if (!t) return null;
    const b = this.building(t) || (/camp|entrep|stock|d[ée]p[ôo]t|maison|hutte$/.test(t) && !this.building(t) ? this.storages()[0] : null);
    if (/^(camp|entrep|stock)/.test(t) && !this.building(t)) { const s = this.nearestBuilding(a, (q) => this.storages().includes(q)); if (s) return { goal: (x, y) => x === s.door.x && y === s.door.y, label: this.label(s) }; }
    if (b && b.door) return { goal: (x, y) => cheb({ x, y }, b.door) <= (b.type === 'camp' ? 1 : 0), label: this.label(b) };
    const kinds = { bois: 'tree', foret: 'tree', forêt: 'tree', wood: 'tree', arbre: 'tree', pierre: 'rock', rocher: 'rock', stone: 'rock', carriere: 'rock', baies: 'bush', berries: 'bush', charbon: 'coal', coal: 'coal', fer: 'iron', iron: 'iron', argent: 'silver', silver: 'silver', or: 'gold', gold: 'gold' };
    if (kinds[t]) { const k = kinds[t]; return { goal: (x, y) => !!this.nodeNear(x, y, k), label: `vers les ${t}` }; }
    if (/eau|poisson|rivi|etang|étang|lac|water|fish/.test(t)) return { goal: (x, y) => this.waterNear(x, y), label: "au bord de l'eau" };
    const o = this.agent(t); if (o) return { goal: (x, y) => cheb({ x, y }, o) <= 1, label: `vers ${o.name}` };
    const m = t.match(/^(\d+)\s*[,;]\s*(\d+)$/); if (m) return { goal: (x, y) => x === +m[1] && y === +m[2], label: 'là-bas' };
    return null;
  }
  do_go(a, d, resumed) {
    const g = this.goalFor(a, d.to); if (!g) return this.fail(a, `destination inconnue « ${d.to} »`);
    if (resumed) { a.lastResult = `Tu es arrivé (${g.label}).`; return this.setAct(a, 'wait', 1, 'arrive'); }
    if (!this.walkTo(a, g.goal, { action: 'go', to: d.to }, g.label)) return this.fail(a, 'aucun chemin');
  }
  toolBroken(a) { if (!(a.inv.tool > 0)) return; if (Math.random() < 0.22) { this.addInv(a, 'tool', -1); a.lastResult += ' Ton outil se brise !'; } }
  do_gather(a, d, resumed) {
    const w = String(d.what || d.item || '').toLowerCase(), k = { wood: 'wood', bois: 'wood', stone: 'stone', pierre: 'stone', coal: 'coal', charbon: 'coal', iron: 'iron', fer: 'iron', silver: 'silver', argent: 'silver', gold: 'gold', or: 'gold', berries: 'berries', baies: 'berries', fish: 'fish', poisson: 'fish' }[w];
    if (!k) return this.fail(a, `on ne récolte pas « ${w} » (bois, pierre, charbon, fer, argent, or, baies, poisson)`);
    if (this.invCount(a) >= CARRY) return this.fail(a, 'ton sac est plein : dépose à l\'entrepôt');
    if (NEEDS_TOOL[k] && !(a.inv.tool > 0)) return this.fail(a, `il te faut un outil dans le sac pour le ${ITEM[k]} (prends-en un à l'entrepôt)`);
    const times = clamp(Math.floor(Number(d.times) || 4), 1, 8);
    if (k === 'fish') {
      if (resumed && this.waterNear(a.x, a.y)) return this.setAct(a, 'gather', times, 'pêche', { kind: k, anim: 'fish' });
      if (!this.walkTo(a, (x, y) => this.waterNear(x, y), { action: 'gather', what: 'fish', times }, "au bord de l'eau")) return this.fail(a, "aucun point d'eau accessible");
      return;
    }
    const nk = { wood: 'tree', stone: 'rock', berries: 'bush' }[k] || k;
    if (resumed) { const n = this.nodeNear(a.x, a.y, nk); if (n) { a.fx = Math.sign(n.x - a.x); a.fy = Math.sign(n.y - a.y); return this.setAct(a, 'gather', times, { wood: 'coupe du bois', stone: 'taille la pierre', berries: 'cueille des baies' }[k] || `extrait du ${ITEM[k]}`, { kind: k, node: n.id, anim: k === 'wood' ? 'chop' : k === 'berries' ? 'pick' : 'mine' }); } return this.fail(a, `plus de ${ITEM[k]} ici`); }
    if (!this.nearestNode(a, nk)) return this.fail(a, k === 'silver' || k === 'gold' ? `pas de gisement exploitable de ${ITEM[k]} (il faut une mine à proximité)` : `plus de ${ITEM[k]} accessible`);
    if (!this.walkTo(a, (x, y) => !!this.nodeNear(x, y, nk), { action: 'gather', what: k, times }, `vers ${ITEM[k]}`)) { (this.noway ||= {})[k] = this.t + 40; return this.fail(a, `aucun chemin praticable vers le ${ITEM[k]}`); }
  }
  end_gather(a, act) {
    const k = act.kind, node = act.node != null ? this.map.nodes[act.node] : null;
    let per = { wood: 1, stone: 1, berries: 2, fish: 1, coal: 1, iron: 1, silver: 1, gold: 1 }[k];
    if (a.inv.tool > 0 && ['wood', 'stone'].includes(k)) per += 1;
    if (JOB_BONUS[a.job] === k) per += 1;
    const lvl = Math.floor((a.skill[k] || 0) / 6); if (lvl >= 2) per += 1;
    if (this.weather === 'orage') per = Math.max(1, Math.floor(per / 2));
    let n = 0;
    const ticks = act.total || 1; for (let i = 0; i < ticks; i++) n += k === 'fish' ? (Math.random() < 0.65 + (JOB_BONUS[a.job] === 'fish' ? 0.3 : 0) ? 1 + (JOB_BONUS[a.job] === 'fish' ? 1 : 0) : 0) : per;
    const space = CARRY - this.invCount(a); n = Math.min(n, space); if (node) n = Math.min(n, node.amt);
    if (this.hasEvent('wolf') && ['wood', 'berries'].includes(k) && Math.random() < (this.count('watchtower') ? 0.05 : 0.18)) { a.health -= 14; this.log(`🐺 Un loup attaque ${a.name} !`, 'alert', true); this.remember(a, 'Un loup t\'a mordu en forêt.', 2); }
    if (n > 0) { this.addInv(a, k, n); a.skill[k] = (a.skill[k] || 0) + 1; }
    if (node) { node.amt -= n; if (node.amt <= 0) { node.regrow = node.type === 'tree' ? this.t + 288 : node.type === 'bush' ? this.t + 72 : 0; this.rebuildGrid(); } }
    a.lastResult = n > 0 ? `Tu as récolté ${n} ${ITEM[k]} (sac ${this.invCount(a)}/${CARRY}).` : `Tu n'as rien récolté.`;
    if (NEEDS_TOOL[k]) this.toolBroken(a);
  }
  do_deposit(a, d, resumed) {
    const s = this.nearestBuilding(a, (q) => this.storages().includes(q));
    if (!s) return this.fail(a, "aucun entrepôt");
    if (!resumed && cheb(a, s.door) > 1) { if (!this.walkTo(a, (x, y) => x === s.door.x && y === s.door.y, { action: 'deposit' }, "à l'entrepôt")) this.fail(a, 'aucun chemin'); return; }
    const moved = {}; for (const [k, q] of Object.entries(a.inv)) { if (k === 'tool') continue; const keep = FOOD[k] ? Math.min(q, 2) : 0; const m = q - keep; if (m > 0) { moved[k] = m; this.addStock(k, m); this.addInv(a, k, -m); } }
    a.lastResult = Object.keys(moved).length ? `Tu as déposé ${this.bundleText(moved)}.` : 'Tu n\'avais rien à déposer.';
    if (Object.keys(moved).length) this.log(`${a.name} dépose ${this.bundleText(moved)}.`, 'work');
    this.setAct(a, 'drop', 1, 'dépose', { anim: 'carry' });
  }
  do_take(a, d, resumed) {
    const k = this.itemKey(d.item), q = clamp(Math.floor(Number(d.qty) || 1), 1, 12);
    if (!k) return this.fail(a, `objet inconnu « ${d.item} »`);
    const s = this.nearestBuilding(a, (x) => this.storages().includes(x));
    if (!resumed && cheb(a, s.door) > 1) { if (!this.walkTo(a, (x, y) => x === s.door.x && y === s.door.y, { action: 'take', item: k, qty: q }, "à l'entrepôt")) this.fail(a, 'aucun chemin'); return; }
    const n = Math.min(q, this.stock[k] || 0, k === 'tool' ? 3 : CARRY - this.invCount(a));
    if (n <= 0) return this.fail(a, `plus de ${ITEM[k]} en stock ou sac plein`);
    this.addStock(k, -n); this.addInv(a, k, n); a.lastResult = `Tu prends ${n} ${ITEM[k]} à l'entrepôt.`; this.setAct(a, 'drop', 1, 'se sert', { anim: 'carry' });
  }
  do_build(a, d) {
    const type = Object.keys(BUILD).find((t) => t === String(d.type).toLowerCase() || BUILD[t].label.toLowerCase() === String(d.type).toLowerCase());
    if (!type) return this.fail(a, `bâtiment inconnu (${Object.keys(BUILD).join(', ')})`);
    if (this.buildings.filter((b) => !b.done).length >= 2) return this.fail(a, 'trop de chantiers en cours : aidez à finir les chantiers existants (construct)');
    const cap = { hut: 16, farm: 3, fishery: 2, mine: 2, storehouse: 2 }[type] || 1, have = this.buildings.filter((b) => b.type === type).length;
    if (have >= cap) return this.fail(a, `il y a déjà assez de ${def0(type)} (${have})`);
    const miss = this.missingFor(type); if (miss.length) return this.fail(a, `il manque ${miss.join(', ')} à l'entrepôt pour ${BUILD[type].label}`);
    const site = this.siteFor(type, d.near); if (!site) return this.fail(a, `aucun emplacement valable pour ${BUILD[type].label}`);
    const def = BUILD[type]; for (const [k, q] of Object.entries(def.cost)) this.addStock(k, -q);
    const b = { id: this.nextId++, type, label: def.label, x: site.x, y: site.y, w: def.w, h: def.h, door: site.door, done: false, progress: 0, labor: def.labor, by: a.name };
    this.buildings.push(b); this.rebuildGrid(); this.sites++;
    this.log(`🔨 ${a.name} trace le chantier : ${def.label} #${b.id} (${this.bundleText(def.cost)}).`, 'build', true); this.fx('site', b.x + b.w / 2, b.y + b.h / 2);
    this.remember(a, `Tu as lancé ${def.label} #${b.id}.`, 1);
    this.do_construct(a, { id: b.id, times: 4 });
  }
  do_construct(a, d, resumed) {
    const b = this.building(d.id); if (!b || b.done) return this.soft(a, 'Ce chantier est déjà terminé (ou n\'existe pas).');
    const times = clamp(Math.floor(Number(d.times) || 4), 1, 5);
    if (cheb(a, b.door) > 1) { if (resumed) return this.fail(a, 'impossible de rejoindre le chantier'); if (!this.walkTo(a, (x, y) => cheb({ x, y }, b.door) <= 1 && !this.blocked[y * W + x], { action: 'construct', id: b.id, times }, `au chantier ${this.label(b)}`)) this.fail(a, 'aucun chemin vers le chantier'); return; }
    a.fx = Math.sign(b.x + b.w / 2 - a.x); a.fy = -1;
    this.setAct(a, 'construct', times, `construit ${this.label(b)}`, { siteId: b.id, anim: 'build' });
  }
  end_construct(a, act) {
    const b = this.buildings.find((x) => x.id === act.siteId); if (!b || b.done) return;
    const bonus = ['stone', 'wood'].includes(JOB_BONUS[a.job]) ? 1.3 : 1; b.progress += act.total * bonus;
    for (const w of this.agents) if (w !== a && w.act && w.act.siteId === b.id && Math.random() < 0.5) { const k = [a.name, w.name].sort().join('|'), g = this.pairDay[k] || 0; if (g < 5) { const dd = 0.3 + Math.max(0, compat(a, w)) * 0.5; this.pairDay[k] = g + dd; this.bumpRel(a, w, dd); } } a.skill.build = (a.skill.build || 0) + 1;
    a.lastResult = `Tu as avancé ${this.label(b)} (${Math.min(100, Math.round(b.progress / b.labor * 100))}%).`;
    if (b.progress >= b.labor) { b.done = true; b.progress = b.labor; this.sites = Math.max(0, this.sites - 1); this.dayStats.built++; this.assignHomes(); this.fx('done', b.x + b.w / 2, b.y + b.h / 2); this.log(`🏠 ${this.label(b)} est terminé !`, 'build', true); for (const o of this.agents) this.remember(o, `${this.label(b)} est terminé.`, 1); if (b.type === 'tavern') this.log('🍺 La taverne ouvre ses portes : on y vient se détendre.', 'world', true); }
  }
  do_work(a, d, resumed) {
    const b = this.building(d.at || d.place || d.building); if (!b || !b.done) return this.fail(a, `aucun bâtiment terminé « ${d.at} » pour y travailler`);
    if (!['farm', 'fishery', 'sawmill', 'bakery', 'forge', 'tavern', 'chapel'].includes(b.type)) return this.fail(a, `on ne travaille pas dans ${BUILD[b.type]?.label || 'ce lieu'}`);
    const times = clamp(Math.floor(Number(d.times) || 3), 1, 8);
    if (cheb(a, b.door) > 1) { if (resumed) return this.fail(a, 'impossible de rejoindre ce lieu'); if (!this.walkTo(a, (x, y) => cheb({ x, y }, b.door) <= 1, { action: 'work', at: b.id, times }, `à ${this.label(b)}`)) this.fail(a, 'aucun chemin'); return; }
    const anim = { farm: 'farm', fishery: 'fish', sawmill: 'chop', forge: 'craft', bakery: 'craft', tavern: 'craft', chapel: 'pray' }[b.type];
    this.setAct(a, 'work', times, { farm: 'cultive', fishery: 'pêche', sawmill: 'scie du bois', bakery: 'cuit du pain', forge: 'forge', tavern: 'prépare des repas', chapel: 'prie' }[b.type], { bid: b.id, btype: b.type, anim });
  }
  end_work(a, act) {
    const type = act.btype, st = this.stock, out = {}; const jb = JOB_BONUS[a.job];
    const storm = this.weather === 'orage' && ['farm', 'fishery'].includes(type) ? 0.5 : 1, mult = type === 'farm' ? (this.hasEvent('blight') ? 0.5 : this.hasEvent('harvest') ? 2 : 1) : 1;
    for (let i = 0; i < act.total; i++) {
      if (type === 'farm') { const n = Math.max(1, Math.round((3 + (jb === 'wheat' ? 1 : 0) + (this.count('windmill') ? 1 : 0)) * storm * mult)); this.addStock('wheat', n); out.wheat = (out.wheat || 0) + n; }
      else if (type === 'fishery') { const n = Math.max(1, Math.round((2 + (jb === 'fish' ? 1 : 0)) * storm)); this.addStock('fish', n); out.fish = (out.fish || 0) + n; }
      else if (type === 'sawmill') { if (st.wood >= 3) { this.addStock('wood', -3); this.addStock('plank', 2 + (jb === 'wood' ? 1 : 0)); out.plank = (out.plank || 0) + 2 + (jb === 'wood' ? 1 : 0); } else break; }
      else if (type === 'bakery') { if (st.wheat >= 2) { this.addStock('wheat', -2); const n = 3 + (jb === 'bakery' ? 1 : 0); this.addStock('bread', n); out.bread = (out.bread || 0) + n; } else break; }
      else if (type === 'forge') { if (!(st.iron >= 2 && st.coal >= 1) && st.wood >= 3 && st.stone >= 2) { this.addStock('wood', -3); this.addStock('stone', -2); this.addStock('tool', 1); out.tool = (out.tool || 0) + 1; } else if (st.iron >= 2 && st.coal >= 1) { this.addStock('iron', -2); this.addStock('coal', -1); const n = 2 + (jb === 'forge' ? 1 : 0); this.addStock('tool', n); out.tool = (out.tool || 0) + n; } else break; }
      else if (type === 'tavern') { const src = st.bread >= 1 ? 'bread' : st.fish >= 1 ? 'fish' : null; if (src) { this.addStock(src, -1); this.addStock('meal', 2); out.meal = (out.meal || 0) + 2; } else break; }
      else if (type === 'chapel') { for (const o of this.agents) o.mood = clamp(o.mood + 1.2, 0, 100); a.mood = clamp(a.mood + 2, 0, 100); }
    }
    const key = { farm: 'wheat', fishery: 'fish', sawmill: 'sawmill', bakery: 'bakery', forge: 'forge', tavern: 'tavern', chapel: 'church' }[type]; a.skill[key] = (a.skill[key] || 0) + 1;
    a.lastResult = Object.keys(out).length ? `Production livrée à l'entrepôt : ${this.bundleText(out)}.` : type === 'chapel' ? 'Tu as prié : le village se sent apaisé.' : `Tu n'as rien pu produire (il manque des matières à l'entrepôt).`;
    if (Object.keys(out).length) this.log(`${a.name} produit ${this.bundleText(out)}.`, 'work');
  }
  do_eat(a, d, resumed) {
    const pref = ['meal', 'bread', 'fish', 'wheat', 'berries'], want = d.item ? this.itemKey(d.item) : null;
    let src = null, it = null;
    for (const k of want && FOOD[want] ? [want, ...pref] : pref) if (a.inv[k] > 0) { src = 'inv'; it = k; break; }
    if (!it) {
      const s = this.nearestBuilding(a, (x) => this.storages().includes(x));
      if (s && cheb(a, s.door) > 3) { if (resumed) return this.fail(a, 'rien à manger sur toi'); if (!this.walkTo(a, (x, y) => cheb({ x, y }, s.door) <= 1, { action: 'eat', item: d.item }, "à l'entrepôt")) this.fail(a, 'aucun chemin'); return; }
      for (const k of pref) if (this.stock[k] > 0) { src = 'stock'; it = k; break; }
    }
    if (!it) return this.fail(a, "il n'y a plus rien à manger !");
    if (src === 'inv') this.addInv(a, it, -1); else this.addStock(it, -1);
    a.sat = clamp(a.sat + FOOD[it], 0, 100); a.mood = clamp(a.mood + (it === 'meal' ? 4 : 1), 0, 100);
    a.lastResult = `Tu manges ${ITEM[it]} (satiété ${Math.round(a.sat)}).`; this.setAct(a, 'eat', 1, `mange (${ITEM[it]})`, { anim: 'eat' });
  }
  do_sleep(a, d, resumed) {
    if (a.energy >= 90 && !resumed) return this.soft(a, "Tu n'es pas fatigué : impossible de te rendormir tout de suite.");
    const n = clamp(Math.floor(Number(d.ticks) || 36), 4, 60), hut = a.home && this.buildings.find((b) => b.id === a.home);
    const target = hut ? hut.door : this.buildings[0].door;
    if (!resumed && cheb(a, target) > 2) { if (!this.walkTo(a, (x, y) => cheb({ x, y }, target) <= 1, { action: 'sleep', ticks: n }, hut ? 'à sa hutte' : 'au camp')) return this.beginSleep(a, n); return; }
    this.beginSleep(a, n);
  }
  beginSleep(a, n) { a.state = 'sleeping'; a.act = { type: 'sleep', left: n, label: 'dort' }; a.path = []; if (this.t - (a.lastSleepLog || -99) > 40) this.log(`💤 ${a.name} s'endort${a.home ? ' dans sa hutte' : ' à la belle étoile'}.`, 'life'); a.lastSleepLog = this.t; }
  end_sleep(a) { a.lastResult = `Tu t'es réveillé (énergie ${Math.round(a.energy)}).`; }
  end_wait() {}
  end_drop() {}
  end_eat() {}
  end_talk() {}
  end_crime() {}
  end_fight() {}
  end_free(a, act) {
    if (act.uses && !this.has(a, act.uses)) { a.lastResult = `Tu n'as plus les matériaux pour : ${act.desc}`; return; }
    for (const [k, q] of Object.entries(act.uses || {})) this.addInv(a, k, -q);
    const made = []; let total = 0; for (const [k, q] of Object.entries(act.makes || {})) { const n = Math.min(q, 3 - total); if (n <= 0) break; total += n; this.addInv(a, k, n); made.push(`${n} ${ITEM[k]}`); }
    a.mood = clamp(a.mood + (act.mood || 0), 0, 100); this.remember(a, `Tu as fait : ${act.desc}.`); a.lastResult = `Terminé : ${act.desc}.${made.length ? ' Tu obtiens ' + made.join(', ') + '.' : ''}`;
    if (made.length) this.log(`${a.name} crée ${made.join(', ')}.`, 'free');
  }
  do_free(a, d) {
    const uses = this.normBundle(d.uses), makes = this.normBundle(d.makes);
    if (!this.has(a, uses)) return this.fail(a, `tu n'as pas les matériaux (${this.bundleText(uses)})`);
    const n = clamp(Math.floor(Number(d.ticks) || 3), 1, 8), desc = String(d.description || 'fait quelque chose').slice(0, 140);
    this.setAct(a, 'free', n, desc, { desc, uses, makes, mood: clamp(Math.round(Number(d.mood) || 0), -10, 10), anim: 'idle' });
    if (d.text) this.say(a, d.text); this.log(`${a.name} : ${desc}`, 'free');
  }
  do_post(a, d) {
    const text = trimText(d.text, 90); if (!text) return this.fail(a, 'message vide');
    this.board.push({ from: a.name, text, t: this.t }); this.board = this.board.filter((n) => this.t - n.t < TICKS_PER_DAY).slice(-5);
    this.log(`📌 ${a.name} affiche : « ${text} »`, 'board', true); this.say(a, text); this.setAct(a, 'talk', 2, 'écrit un message', { anim: 'write' }); a.lastResult = 'Message affiché au camp.';
  }
  // --- social ---
  nearTarget(a, d, resumed, field = 'to') {
    const o = this.agent(d[field] || d.to || d.target || d.from);
    if (!o || o === a) { this.fail(a, `personne ne s'appelle « ${d[field] || d.to} »`); return null; }
    if (cheb(a, o) > 2) { const tries = (d._tries || 0) + 1; if (tries > 3) { this.soft(a, `${o.name} bouge trop, tu ne l'as pas rattrapé.`); return null; } if (!this.walkTo(a, (x, y) => cheb({ x, y }, o) <= 1, { ...d, _tries: tries }, `vers ${o.name}`)) this.fail(a, 'aucun chemin'); return null; }
    return o;
  }
  hearers(a, o, text) { for (const h of this.agents) if (h !== a && h !== o && dist(h, a) <= 3 && h.state !== 'sleeping') h.inbox.push({ type: 'heard', from: a.name, to: o.name, text: String(text).slice(0, 120) }); }
  do_talk(a, d, resumed) {
    const o = this.nearTarget(a, d, resumed); if (!o) return;
    const text = String(d.text || '…').slice(0, 220);
    o.inbox.push({ type: 'say', from: a.name, text }); this.wakeFor(o); this.say(a, text); this.hearers(a, o, text);
    this.dayStats.talks++; this.chatEffect(a, o);
    this.remember(a, `Tu as dit à ${o.name} : « ${text.slice(0, 90)} »`); this.remember(o, `${a.name} t'a dit : « ${text.slice(0, 90)} »`);
    this.log(`${a.name} → ${o.name} : « ${trimText(text, 160)} »`, 'talk'); a.fx = Math.sign(o.x - a.x); this.setAct(a, 'talk', 2, `parle à ${o.name}`, { anim: 'talk' }); a.lastResult = `Tu as parlé à ${o.name}.`;
  }
  // une conversation : l'effet dépend de l'affinité naturelle des deux colons, du hasard, et plafonne par jour (l'amitié se mérite)
  chatEffect(a, o) {
    const c = compat(a, o), key = [a.name, o.name].sort().join('|'), gained = this.pairDay[key] || 0, aff = (a.rel[o.name]?.aff || 0);
    const hot = (a.p.temper + o.p.temper) / 2, r = Math.random();
    if (c < -0.25 && r < 0.25 + hot * 0.45) {
      this.bumpRel(a, o, -(2 + Math.round(hot * 3))); a.mood = clamp(a.mood - 3, 0, 100); o.mood = clamp(o.mood - 3, 0, 100); this.dayStats.disputes = (this.dayStats.disputes || 0) + 1;
      this.log(`😠 ${a.name} et ${o.name} s'accrochent.`, 'dispute', true); this.remember(a, `Dispute avec ${o.name}.`, 1); this.remember(o, `Dispute avec ${a.name}.`, 1); this.fx('anger', o.x, o.y); return;
    }
    let d = 0.7 + c * 1.5 + (r - 0.5) * 0.6;
    if (d > 0) { d = Math.min(d, Math.max(0, 5 - gained)) * (1 - Math.max(0, aff) / 120); this.pairDay[key] = gained + Math.max(0, d); }
    this.bumpRel(a, o, Math.round(d * 10) / 10);
    const m = d > 0.3 ? 1.5 : d < 0 ? -1 : 0.4; a.mood = clamp(a.mood + m, 0, 100); o.mood = clamp(o.mood + m, 0, 100);
    if (d > 0.9 && Math.random() < 0.3) this.fx('heart', o.x, o.y);
  }
  do_offer(a, d, resumed) {
    const o = this.nearTarget(a, d, resumed); if (!o) return;
    const give = this.normBundle(d.give), want = this.normBundle(d.want);
    if (!this.has(a, give) || !Object.keys(give).length) return this.fail(a, `tu n'as pas ce que tu proposes (${this.bundleText(give)})`);
    const of = { id: this.nextId++, from: a.name, to: o.name, give, want, t: this.t, status: 'open' }; this.offers.push(of);
    o.inbox.push({ type: 'offer', id: of.id, from: a.name, give: this.bundleText(give), want: this.bundleText(want), text: d.text ? String(d.text).slice(0, 120) : '' }); this.wakeFor(o);
    this.say(a, d.text || `Je te propose ${this.bundleText(give)} contre ${this.bundleText(want)}.`); this.log(`${a.name} propose à ${o.name} : ${this.bundleText(give)} contre ${this.bundleText(want)}.`, 'trade');
    this.setAct(a, 'talk', 2, `propose un marché à ${o.name}`, { anim: 'talk' }); a.lastResult = `Offre #${of.id} envoyée à ${o.name}.`;
  }
  findOffer(a, d) { return this.offers.find((x) => x.id === Number(d.id) && x.to === a.name && x.status === 'open'); }
  swap(from, to, b) { for (const [k, q] of Object.entries(b)) { this.addInv(from, k, -q); this.addInv(to, k, q); } }
  do_accept(a, d) {
    const of = this.findOffer(a, d); if (!of) return this.fail(a, 'offre introuvable ou expirée');
    const from = this.agent(of.from); if (!this.has(from, of.give) || !this.has(a, of.want)) { of.status = 'void'; return this.fail(a, "l'un de vous n'a plus de quoi honorer l'offre"); }
    if (dist(a, from) > 6) return this.fail(a, `${from.name} est trop loin`);
    this.swap(from, a, of.give); this.swap(a, from, of.want); of.status = 'done'; this.dayStats.trades++; this.bumpRel(a, from, 1 + Math.max(0, compat(a, from)) * 2);
    this.log(`🤝 ${a.name} accepte l'offre de ${from.name}.`, 'trade', true); this.setAct(a, 'talk', 1, 'conclut un échange'); a.lastResult = 'Échange conclu.';
    from.inbox.push({ type: 'say', from: a.name, text: '(accepte ton offre)' }); this.wakeFor(from);
  }
  do_refuse(a, d) { const of = this.findOffer(a, d); if (!of) return this.fail(a, 'offre introuvable'); of.status = 'refused'; const f = this.agent(of.from); f.inbox.push({ type: 'say', from: a.name, text: '(refuse ton offre)' }); this.wakeFor(f); this.setAct(a, 'talk', 1, 'refuse une offre'); a.lastResult = 'Offre refusée.'; }
  do_give(a, d, resumed) {
    const o = this.nearTarget(a, d, resumed); if (!o) return;
    const b = this.normBundle(d.give); if (!Object.keys(b).length || !this.has(a, b)) return this.fail(a, `tu n'as pas ce que tu veux donner`);
    this.swap(a, o, b); this.dayStats.gifts++; a.rep = clamp(a.rep + 2, -100, 100); this.bumpRel(a, o, 1.5 + Math.min(4, Object.values(b).reduce((s, v) => s + v, 0) / 4) * (0.5 + Math.max(0, compat(a, o))));
    o.inbox.push({ type: 'say', from: a.name, text: `(te donne ${this.bundleText(b)})${d.text ? ' ' + d.text : ''}` }); this.wakeFor(o);
    this.log(`🎁 ${a.name} donne ${this.bundleText(b)} à ${o.name}.`, 'trade', true); if (d.text) this.say(a, d.text); this.setAct(a, 'talk', 1, `donne à ${o.name}`); a.lastResult = `Tu as donné ${this.bundleText(b)} à ${o.name}.`;
  }
  witnesses(a, o) { return this.agents.filter((w) => w !== a && w !== o && dist(w, a) <= 6 && w.state !== 'sleeping'); }
  do_steal(a, d, resumed) {
    const fromStock = /entrep|stock|camp/.test(String(d.from || '').toLowerCase());
    if (fromStock) {
      const s = this.storages()[0]; if (cheb(a, s.door) > 3) { if (resumed || !this.walkTo(a, (x, y) => cheb({ x, y }, s.door) <= 1, { ...d }, "à l'entrepôt")) return this.fail(a, 'impossible'); return; }
      const k = this.itemKey(d.item) || Object.keys(this.stock).filter((q) => this.stock[q] > 0)[0]; if (!k || !this.stock[k]) return this.fail(a, 'rien à prendre');
      const n = Math.min(this.stock[k], 3, CARRY - this.invCount(a)); this.addStock(k, -n); this.addInv(a, k, n); const w = this.witnesses(a, null);
      this.dayStats.crimes++; this.log(`🦹 ${a.name} détourne ${n} ${ITEM[k]} de l'entrepôt commun${w.length ? ' sous les yeux de ' + w[0].name : ''} !`, 'crime', true);
      for (const x of w) { a.rep = clamp(a.rep - 8, -100, 100); this.bumpRel(a, x, -15); this.remember(x, `Tu as vu ${a.name} piocher dans le stock commun.`, 2); this.wakeFor(x); }
      this.remember(a, `Tu as pris ${n} ${ITEM[k]} dans le stock commun.`, 1); a.lastResult = `Tu as pris ${n} ${ITEM[k]}.`; return this.setAct(a, 'crime', 2, "a l'air louche");
    }
    const o = this.nearTarget(a, d, resumed, 'from'); if (!o) return;
    const items = Object.keys(o.inv).filter((k) => k !== 'tool' || true); if (!items.length) return this.fail(a, `${o.name} n'a rien à voler`);
    const k = d.item && o.inv[this.itemKey(d.item)] ? this.itemKey(d.item) : items[rint(0, items.length - 1)];
    const ok = Math.random() < 0.4 + (o.state === 'sleeping' ? 0.3 : 0), w = this.witnesses(a, o); if (ok) this.swap(o, a, { [k]: 1 });
    const caught = !ok || (o.state !== 'sleeping' && Math.random() < 0.5); this.dayStats.crimes++;
    this.log(ok ? `🦹 ${a.name} vole 1 ${ITEM[k]} à ${o.name}${caught ? ' et se fait repérer' : ''} !` : `🦹 ${a.name} tente de voler ${o.name} mais échoue !`, 'crime', true);
    if (caught) { this.bumpRel(a, o, -25); a.rep = clamp(a.rep - 10, -100, 100); this.remember(o, `${a.name} a tenté de te voler !`, 2); o.inbox.push({ type: 'say', from: a.name, text: '(tu le surprends la main dans ton sac)' }); this.wakeFor(o); } else this.remember(o, `On t'a volé 1 ${ITEM[k]}.`, 2);
    for (const x of w) { a.rep = clamp(a.rep - 6, -100, 100); this.bumpRel(a, x, -12); this.remember(x, `Tu as vu ${a.name} voler ${o.name}.`, 2); this.wakeFor(x); }
    this.remember(a, ok ? `Tu as volé 1 ${ITEM[k]} à ${o.name}.` : `Vol raté sur ${o.name}.`, 1); a.lastResult = ok ? 'Vol réussi.' : 'Vol raté.'; this.setAct(a, 'crime', 2, "a l'air louche");
  }
  do_fight(a, d, resumed) {
    const o = this.nearTarget(a, d, resumed, 'target'); if (!o) return;
    const dmgO = rint(6, 16), dmgA = o.state === 'sleeping' ? 0 : rint(3, 10); o.health -= dmgO; a.health -= dmgA; this.bumpRel(a, o, -25); a.mood = clamp(a.mood - 4, 0, 100); o.mood = clamp(o.mood - 10, 0, 100); this.dayStats.fights++; a.rep = clamp(a.rep - 6, -100, 100);
    this.log(`💢 ${a.name} frappe ${o.name} (-${dmgO} santé)${dmgA ? `, qui riposte (-${dmgA})` : ''} !`, 'crime', true); this.remember(a, `Tu t'es battu avec ${o.name}.`, 2); this.remember(o, `${a.name} t'a attaqué !`, 2);
    o.inbox.push({ type: 'say', from: a.name, text: '(te frappe)' }); this.wakeFor(o); for (const x of this.witnesses(a, o)) { this.bumpRel(a, x, -10); this.remember(x, `Tu as vu ${a.name} frapper ${o.name}.`, 2); this.wakeFor(x); }
    this.say(a, d.text || '!'); this.setAct(a, 'fight', 2, `se bat avec ${o.name}`); a.lastResult = `Tu as frappé ${o.name}.`;
  }

  // ---------- mode dieu ----------
  // un souffle divin : le colon l'entend tout de suite, s'interrompt (sauf s'il dort profondément) et y répond
  whisper(name, text) {
    const a = this.agent(name); if (!a) return false; text = String(text).trim().slice(0, 200); if (!text) return false;
    a.inbox.push({ type: 'voice', text }); a.queue = []; this.log(`(Une voix murmure à ${a.name} : « ${text.slice(0, 120)} »)`, 'voice'); this.fx('voice', a.x, a.y);
    if (a.collapsed > 0 || (a.state === 'sleeping' && a.energy < 30)) { this.say(a, '…mmh ?', 8); return true; }
    if (a.state === 'sleeping') { a.state = 'idle'; a.act = null; }
    if (a.state === 'acting' || a.state === 'walking') { if (!a.act || a.act.type !== 'sleep') { a.state = 'idle'; a.act = null; a.path = []; a.pending = null; } }
    a.heard = text; a.nextDecide = this.t; a.wake = true; a.forceCall = true; this.say(a, a.p.soc > 0.6 ? 'Oh ? Une voix… !' : 'Hein ? Qui parle ?', 10); return true;
  }
  godGift(item, qty = 10) { const k = this.itemKey(item); if (!k) return false; this.addStock(k, qty); const c = (this.storages()[0] || this.buildings[0]); this.fx('gift', c.x + c.w / 2, c.y + c.h / 2, { item: k }); this.log(`✨ Un don du ciel : +${qty} ${ITEM[k]} à l'entrepôt.`, 'god', true); for (const a of this.agents) { a.mood = clamp(a.mood + 4, 0, 100); a.inbox.push({ type: 'announce', text: `Un don du ciel : ${qty} ${ITEM[k]} sont tombés à l'entrepôt !` }); } return true; }
  godHeal(name) { const list = name ? [this.agent(name)].filter(Boolean) : this.agents; for (const a of list) { a.health = 100; a.sick = 0; a.energy = Math.max(a.energy, 80); a.sat = Math.max(a.sat, 70); a.mood = Math.min(100, a.mood + 25); this.fx('heal', a.x, a.y); this.say(a, a.p.pious > 0.5 ? 'Un miracle !' : 'Je me sens mieux !', 10); if (a.collapsed) { a.collapsed = 0; a.state = 'idle'; a.act = null; } } this.log(`✨ ${name ? list[0]?.name : 'Tous les colons'} ${name ? 'est' : 'sont'} soigné(s) par une lumière du ciel.`, 'god', true); return list.length > 0; }
  godBless(name) { const a = this.agent(name); if (!a) return false; a.mood = 100; a.health = 100; a.energy = 100; a.sat = Math.max(a.sat, 80); a.blessed = this.t + 72; for (const k of Object.keys(a.skill)) a.skill[k] += 2; this.fx('bless', a.x, a.y); this.say(a, 'Je me sens… invincible !', 14); this.log(`🌟 ${a.name} est béni : il travaille mieux et ne se fatigue plus pendant un jour.`, 'god', true); this.remember(a, 'Une bénédiction t\'a touché : tu te sens plein de force.', 2); return true; }
  godTeleport(name, x, y) { const a = this.agent(name); if (!a || !this.free(x, y)) return false; this.fx('tp', a.x, a.y); a.x = x; a.y = y; a.path = []; a.steps = []; a.teleported = this.t; a.state = 'idle'; a.act = null; a.pending = null; a.queue = []; a.nextDecide = this.t; this.fx('tp', x, y); this.say(a, 'Hein ?! Où suis-je ?', 12); this.log(`✨ ${a.name} est transporté ailleurs.`, 'god', true); return true; }
  godLightning(x, y) {
    this.fx('lightning', x, y); let msg = 'La foudre frappe le sol.';
    const id = this.map.nodeAt[y]?.[x]; const n = id >= 0 ? this.map.nodes[id] : null;
    if (n && n.type === 'tree' && n.amt > 0) { n.amt = 0; n.regrow = this.t + 288; this.addStock('wood', 6); this.rebuildGrid(); msg = 'La foudre fend un arbre : +6 bois.'; }
    else if (n && n.type === 'rock' && n.amt > 0) { n.amt = Math.max(0, n.amt - 4); this.addStock('stone', 4); msg = 'La foudre éclate un rocher : +4 pierre.'; }
    for (const a of this.agents) if (Math.abs(a.x - x) + Math.abs(a.y - y) <= 2) { a.health = Math.max(5, a.health - 25); this.say(a, 'AAAH !', 10); a.mood = clamp(a.mood - 12, 0, 100); }
    for (const a of this.agents) if (dist(a, { x, y }) <= 9) a.mood = clamp(a.mood - 2, 0, 100);
    this.log(`⚡ ${msg}`, 'god', true); return true;
  }
  godGrow(x, y, r = 7) { let k = 0; for (const n of this.map.nodes) if (n.type !== 'gone' && n.amt < n.max && ['tree', 'bush'].includes(n.type) && Math.hypot(n.x - x, n.y - y) <= r) { n.amt = n.max; n.regrow = 0; k++; } if (k) this.rebuildGrid(); this.fx('grow', x, y, { r }); this.log(k ? `🌱 La forêt repousse d'un coup (${k} arbres et buissons).` : '🌱 Rien à faire pousser ici.', 'god', true); return k > 0; }
  godBuild(type, near) {
    if (!BUILD[type]) return false; const s = this.siteFor(type, near); if (!s) return false; const def = BUILD[type];
    const b = { id: this.nextId++, type, label: def.label, x: s.x, y: s.y, w: def.w, h: def.h, door: s.door, done: true, progress: def.labor, labor: def.labor, by: 'miracle' };
    this.buildings.push(b); this.rebuildGrid(); this.assignHomes(); this.fx('miracle', b.x + b.w / 2, b.y + b.h / 2); this.log(`✨ ${def.label} #${b.id} surgit de terre par miracle !`, 'god', true); for (const a of this.agents) { a.mood = clamp(a.mood + 3, 0, 100); } return b;
  }
  godSpeedBuild() { let n = 0; for (const b of this.buildings) if (!b.done) { b.progress = b.labor; b.done = true; this.sites = Math.max(0, this.sites - 1); this.fx('miracle', b.x + b.w / 2, b.y + b.h / 2); n++; } this.assignHomes(); if (n) this.log(`✨ ${n} chantier(s) s'achèvent d'un coup !`, 'god', true); return n > 0; }
  // ordre direct (sans passer par le modèle) : le colon s'interrompt et obéit tout de suite
  order(name, d, text) {
    const a = this.agent(name); if (!a) return false;
    if (a.collapsed > 0 || (a.state === 'sleeping' && a.energy < 25)) { this.say(a, 'Zzz… trop épuisé…', 10); return false; }
    a.queue = []; a.state = 'idle'; a.act = null; a.path = []; a.pending = null; a.heard = null;
    this.say(a, text || (a.p.temper > 0.6 ? 'Bon, bon… j\'y vais.' : 'À vos ordres !'), 10); this.fx('voice', a.x, a.y);
    this.log(`(Un ordre venu d'en haut : ${a.name} s'exécute.)`, 'voice'); this.start(a, d, false); return true;
  }
  godDemolish(id) {
    const i = this.buildings.findIndex((b) => b.id === id); const b = this.buildings[i]; if (!b || b.type === 'camp') return false;
    for (const [k, q] of Object.entries(BUILD[b.type].cost)) this.addStock(k, Math.floor(q / 2));
    if (!b.done) this.sites = Math.max(0, this.sites - 1); this.buildings.splice(i, 1);
    for (const a of this.agents) { if (a.act && (a.act.siteId === id || a.act.bid === id)) { a.state = 'idle'; a.act = null; a.path = []; } if (a.home === id) a.home = null; if (a.pending && a.pending.id === id) a.pending = null; }
    this.rebuildGrid(); this.assignHomes(); this.fx('site', b.x + b.w / 2, b.y + b.h / 2); this.fx('lightning', b.x + b.w / 2, b.y + b.h / 2); this.log(`🧹 ${this.label(b)} est rasé (la moitié des matériaux est récupérée).`, 'god', true); return b;
  }
  godKill(name) {
    const i = this.agents.findIndex((x) => x.name === name); const a = this.agents[i]; if (!a) return false;
    this.fx('lightning', a.x, a.y); this.fx('anger', a.x, a.y);
    this.agents.splice(i, 1); this.offers = this.offers.filter((o) => o.from !== name && o.to !== name); this.assignHomes();
    for (const o of this.agents) { delete o.rel[name]; o.mood = clamp(o.mood - 12, 0, 100); this.remember(o, `${name} est mort.`, 2); o.inbox.push({ type: 'announce', text: `${name} vient de mourir.` }); this.wakeFor(o); }
    this.log(`☠ ${name} (${a.job}) n'est plus. Le village est en deuil.`, 'alert', true); return true;
  }
  godSummon() { const a = this.summon(); return a || null; }
  godFeast() { for (const a of this.agents) { a.sat = Math.min(100, a.sat + 40); a.mood = clamp(a.mood + 12, 0, 100); } this.startEvent('festival'); this.fx('feast', this.buildings[0].door.x, this.buildings[0].door.y); this.log('🍖 Un banquet tombé du ciel ! Tout le monde mange à sa faim.', 'god', true); return true; }
  godWeather(w) { this.weather = w === 'orage' ? 'orage' : 'clair'; if (w !== 'orage') this.active = this.active.filter((e) => e.type !== 'storm'); else this.fx('lightning', this.buildings[0].door.x + 5, this.buildings[0].door.y - 3); this.log(`✨ Le temps change : ${this.weather === 'orage' ? 'orage' : 'ciel dégagé'}.`, 'god', true); return true; }

  // ---------- export ----------
  snapshot() {
    return {
      t: this.t, day: this.day, clock: this.clock(), minutes: this.minutes, paused: this.paused, speed: this.speed, weather: this.weather,
      active: this.active.map((e) => ({ type: e.type, label: e.label, icon: e.icon, until: this.clockAt(e.until) })), dayStats: this.dayStats, stats: this.stats, maxCalls: this.maxCalls, lastError: this.lastError || '',
      stock: this.stock, level: this.level, beds: this.beds(), goal: this.goal && { text: this.goal.text, want: this.goal.want[0], missing: this.goal.want[0] && BUILD[this.goal.want[0]] ? this.missingFor(this.goal.want[0]) : [] }, goalsDone: this.goalsDone.length, goalsTotal: GOALS.length,
      board: this.board.slice(-5), offers: this.offers.filter((o) => o.status === 'open').map((o) => ({ id: o.id, from: o.from, to: o.to, give: this.bundleText(o.give), want: this.bundleText(o.want) })),
      buildings: this.buildings.map((b) => ({ id: b.id, type: b.type, label: b.label, x: b.x, y: b.y, w: b.w, h: b.h, door: b.door, done: b.done, pct: Math.min(1, b.progress / b.labor), by: b.by || '', workers: this.agents.filter((x) => x.act && (x.act.siteId === b.id || x.act.bid === b.id)).map((x) => x.name), occupants: b.type === 'hut' ? this.agents.filter((x) => x.home === b.id).map((x) => x.name) : undefined })),
      goals: GOALS.map((g) => ({ id: g.id, text: g.text, tip: g.tip || '', done: this.goalsDone.includes(g.id), want: g.want[0] || '' })), weddings: this.weddings, avgMood: Math.round(this.avgMood()), tick: this.t,
      nodes: this.map.nodes.map((n) => n.amt),
      agents: this.agents.map((a) => ({
        name: a.name, age: a.age, job: a.job, steps: a.steps, sick: a.sick > 0, blessed: a.blessed > this.t, tp: a.teleported || 0, speech: a.p.speech, quirk: a.p.quirk, spouse: a.spouse || '', p: a.p, born: a.born, color: a.color, hair: a.hair, traits: a.traits, bio: a.bio, x: a.x, y: a.y, fx: a.fx, fy: a.fy, state: a.state, act: a.act?.label || '', anim: a.act?.anim || (a.state === 'walking' ? 'walk' : a.state === 'sleeping' ? 'sleep' : 'idle'), thinking: a.thinking,
        sat: Math.round(a.sat), energy: Math.round(a.energy), health: Math.round(a.health), mood: Math.round(a.mood), inv: a.inv, carry: this.invCount(a), goal: a.goal, thought: a.thought, bubble: a.bubble, home: a.home,
        ambition: a.ambition, secret: a.secret, rep: Math.round(a.rep), repLabel: this.repLabel(a.rep), actType: a.act?.type || '', place: this.placeLabel(a),
        skills: Object.entries(a.skill).filter(([k]) => WORK_LABEL[k]).map(([k, v]) => ({ k, label: WORK_LABEL[k], level: Math.min(5, Math.floor(v / 6)), pct: Math.round((v % 6) / 6 * 100) })),
        rel: Object.entries(a.rel).map(([n, r]) => ({ n, v: Math.round(r.aff), l: this.relLabel(r.aff), tag: r.tag || '' })).sort((x, y) => Math.abs(y.v) - Math.abs(x.v)),
        memory: a.memory.slice(-14).map((m) => `${m.s} ${m.text}`),
      })),
    };
  }
  // version légère pour l'affichage 3D (appelée à chaque tick) : seulement ce qu'il faut pour animer les colons
  viewAgents() { return this.agents.map((a) => ({ name: a.name, job: a.job, color: a.color, hair: a.hair, age: a.age, x: a.x, y: a.y, fx: a.fx, fy: a.fy, steps: a.steps, anim: a.act?.anim || (a.state === 'walking' ? 'walk' : a.state === 'sleeping' ? 'sleep' : 'idle'), state: a.state, carry: this.invCount(a), bubble: a.bubble, thinking: a.thinking, actType: a.act?.type || '', sat: Math.round(a.sat), mood: Math.round(a.mood), sick: a.sick > 0, blessed: a.blessed > this.t, tp: a.teleported || 0, home: a.home })); }
  serialize() {
    const { t, nextId, events, offers, stats, stock, board, goalsDone, extra, buildings, sites, agents, active, weather, dayStats } = this;
    return { v: 3, t, nextId, events, offers, stats, stock, board, goalsDone, extra, buildings, sites, agents, active, weather, dayStats, nodeState: this.map.nodes.map((n) => [n.amt, n.regrow]) };
  }
}
