import { buildWorld, findPath, PLACE_INFO } from './world.js';
import { SEEDS, JOB_PLACE } from './agents.js';

export const TICKS_PER_DAY = 144; // 1 tick = 10 minutes de jeu
export const FOOD = { wheat: 10, bread: 35, fish: 25, meal: 50 };
export const BASE_PRICE = { wheat: 2, bread: 4, fish: 4, wood: 2, tool: 12, meal: 6 };
const MARKET_TARGET = { wheat: 12, bread: 8, fish: 8, wood: 12, tool: 3, meal: 4 };
const RECIPES = {
  farm: [{ needs: {}, makes: { wheat: 2 } }],
  pond: [{ needs: {}, makes: { fish: 1 } }],
  forest: [{ needs: {}, makes: { wood: 2 } }],
  bakery: [{ needs: { wheat: 2 }, makes: { bread: 2 } }],
  forge: [{ needs: { wood: 2 }, makes: { tool: 1 } }],
  tavern: [{ needs: { bread: 1 }, makes: { meal: 2 } }, { needs: { fish: 1 }, makes: { meal: 2 } }],
};
const WORK_TICKS = 4;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const rint = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

export class Sim {
  constructor({ brain, maxConcurrent = 4, maxCalls = 2000, saved = null }) {
    this.world = buildWorld();
    this.brain = brain;
    this.maxConcurrent = maxConcurrent;
    this.maxCalls = maxCalls;
    this.inflight = 0;
    this.paused = false;
    this.speed = 1;
    if (saved) Object.assign(this, saved);
    else this.fresh();
    for (const a of this.agents) { a.thinking = false; if (a.act && a.act.type === 'think') a.act = null; }
  }

  fresh() {
    this.t = 36; // 6h du matin
    this.nextId = 1;
    this.events = [];
    this.offers = [];
    this.stats = { calls: 0, tokensIn: 0, tokensOut: 0, errors: 0, fallbacks: 0 };
    this.itemValue = { ...BASE_PRICE };
    this.market = { gold: 400, stock: { wheat: 10, bread: 6, fish: 6, wood: 10, tool: 2, meal: 0 } };
    this.agents = SEEDS.map((s) => {
      const home = this.world.places[s.home];
      return {
        name: s.name, age: s.age, job: s.job, home: s.home, color: s.color, hair: s.hair,
        traits: s.traits, bio: s.bio,
        x: home.x, y: home.y, sat: rint(60, 90), energy: rint(70, 100), health: 100, mood: 60,
        gold: s.gold, inv: { ...s.inv },
        goal: '', thought: '', bubble: '', bubbleUntil: 0,
        state: 'idle', act: null, path: [], pending: null, nextDecide: this.t, collapsed: 0,
        inbox: [], memory: [], rel: {}, lastResult: '', thinking: false, wake: false,
      };
    });
    this.log(`Le village s'éveille. Dix habitants, une journée qui commence.`, 'world');
  }

  // ---------- utilitaires ----------
  get day() { return Math.floor(this.t / TICKS_PER_DAY) + 1; }
  get minutes() { return (this.t % TICKS_PER_DAY) * 10; }
  clock() {
    const m = this.minutes;
    return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  }
  stamp() { return `J${this.day} ${this.clock()}`; }
  log(text, kind = 'info') {
    this.events.push({ id: this.nextId++, t: this.t, stamp: this.stamp(), text, kind });
    if (this.events.length > 400) this.events.splice(0, this.events.length - 400);
  }
  remember(a, text, imp = 0) {
    a.memory.push({ s: this.stamp(), text, imp });
    if (a.memory.length > 60) {
      // on oublie d'abord les souvenirs peu importants
      const i = a.memory.findIndex((m) => !m.imp);
      a.memory.splice(i >= 0 ? i : 0, 1);
    }
  }
  agent(name) {
    if (!name) return null;
    const n = String(name).toLowerCase().trim();
    return (
      this.agents.find((a) => a.name.toLowerCase() === n) ||
      this.agents.find((a) => a.name.toLowerCase().includes(n) || n.includes(a.name.toLowerCase().split(' ').pop()))
    );
  }
  placeAt(a) {
    for (const p of Object.values(this.world.places)) if (dist(a, p) <= 1 && p.kind !== 'house') return p;
    const h = this.world.places[a.home];
    if (dist(a, h) <= 1) return h;
    return null;
  }
  placeLabel(a) {
    const p = this.placeAt(a);
    if (p) return p.id === a.home ? 'ta maison' : p.label;
    let best = null, bd = 99;
    for (const q of Object.values(this.world.places)) {
      const d = dist(a, q);
      if (d < bd) { bd = d; best = q; }
    }
    return best ? `dehors, près de : ${best.label}` : 'dehors';
  }
  bumpRel(a, b, d) {
    for (const [x, y] of [[a, b], [b, a]]) {
      const r = (x.rel[y.name] ||= { aff: 0 });
      r.aff = clamp(Math.round((r.aff + d) * 10) / 10, -100, 100);
    }
  }
  relLabel(v) {
    return v >= 40 ? 'très proche' : v >= 15 ? 'ami' : v > -15 ? 'connaissance' : v > -40 ? 'méfiant' : 'ennemi';
  }
  say(a, text, ms) {
    a.bubble = String(text).slice(0, 220);
    a.bubbleUntil = this.t + (ms || Math.max(10, Math.ceil(a.bubble.length / 5)));
  }
  price(item) {
    const base = this.itemValue[item] || 5;
    const target = MARKET_TARGET[item] || 4;
    const r = (this.market.stock[item] || 0) / target;
    const mult = clamp(1.6 - 0.6 * r, 0.6, 2);
    const buy = Math.max(1, Math.round(base * mult));
    const sell = Math.max(1, Math.floor(base * mult * 0.7));
    return { buy, sell };
  }
  prices() {
    const out = {};
    for (const k of Object.keys(MARKET_TARGET)) out[k] = { ...this.price(k), stock: this.market.stock[k] || 0 };
    return out;
  }
  add(a, item, q) {
    a.inv[item] = (a.inv[item] || 0) + q;
    if (a.inv[item] <= 0) delete a.inv[item];
  }
  has(a, bundle) {
    if ((bundle.gold || 0) > a.gold) return false;
    return Object.entries(bundle.items || {}).every(([k, q]) => (a.inv[k] || 0) >= q);
  }
  move(from, to, bundle) {
    from.gold -= bundle.gold || 0; to.gold += bundle.gold || 0;
    for (const [k, q] of Object.entries(bundle.items || {})) { this.add(from, k, -q); this.add(to, k, q); }
  }
  bundleText(b) {
    const parts = Object.entries(b.items || {}).map(([k, q]) => `${q} ${k}`);
    if (b.gold) parts.push(`${b.gold} or`);
    return parts.join(', ') || 'rien';
  }
  normBundle(o) {
    const out = { gold: 0, items: {} };
    if (!o || typeof o !== 'object') return out;
    for (const [k, v] of Object.entries(o)) {
      const q = Math.floor(Number(v));
      if (!(q > 0) || q > 99) continue;
      if (k === 'gold' || k === 'or') out.gold += q;
      else out.items[String(k).toLowerCase().slice(0, 24)] = q;
    }
    return out;
  }

  // ---------- boucle ----------
  step() {
    this.t++;
    if (this.t % TICKS_PER_DAY === 0) {
      this.market.gold += 25;
      this.log(`Jour ${this.day} : le soleil se lève sur le village.`, 'world');
    }
    this.offers = this.offers.filter((o) => o.status !== 'open' || this.t - o.t < 30);
    for (const a of this.agents) this.tickAgent(a);
    this.scheduleDecisions();
  }

  tickAgent(a) {
    // besoins
    a.sat = clamp(a.sat - 0.35, 0, 100);
    if (a.state !== 'sleeping') a.energy = clamp(a.energy - 0.45, 0, 100);
    if (a.sat <= 0) a.health -= 0.8;
    else if (a.sat > 30 && a.energy > 15) a.health = Math.min(100, a.health + 0.15);
    const moodTarget = 25 + 0.3 * a.sat + 0.25 * a.energy + 0.15 * a.health;
    a.mood = clamp(a.mood + (moodTarget - a.mood) * 0.03, 0, 100);
    if (a.bubble && this.t >= a.bubbleUntil) a.bubble = '';

    if (a.health <= 0) return this.collapse(a, 'faim et épuisement');
    if (a.collapsed > 0) {
      a.collapsed--;
      a.energy = clamp(a.energy + 2, 0, 100);
      if (a.collapsed === 0) { a.state = 'idle'; a.nextDecide = this.t; }
      return;
    }
    if (a.energy <= 0 && a.state !== 'sleeping') {
      this.log(`${a.name} s'endort d'épuisement.`, 'life');
      this.beginSleep(a, 30);
      return;
    }

    if (a.state === 'walking') {
      const s = a.path.shift();
      if (s) { a.x = s.x; a.y = s.y; }
      if (!a.path.length) {
        a.state = 'idle';
        if (a.pending) { const p = a.pending; a.pending = null; this.start(a, p, true); }
        else a.nextDecide = this.t;
      }
    } else if (a.state === 'acting' || a.state === 'sleeping') {
      if (a.state === 'sleeping') {
        const home = this.placeAt(a)?.id === a.home;
        a.energy = clamp(a.energy + (home ? 3.2 : 1.6), 0, 100);
        if (a.energy >= 100 && a.act.left > 2) a.act.left = 2;
      }
      if (--a.act.left <= 0) this.finish(a);
    }
    if (a.wake && a.state !== 'sleeping') {
      a.wake = false;
      if (a.state === 'acting' && a.act.left > 1) a.act.left = 1;
    }
  }

  collapse(a, why) {
    const home = this.world.places[a.home];
    a.x = home.x; a.y = home.y; a.health = 35; a.sat = Math.max(a.sat, 35);
    a.collapsed = 30; a.state = 'sleeping'; a.act = { type: 'sleep', left: 30, label: 'inconscient' };
    a.path = []; a.pending = null;
    this.log(`${a.name} s'effondre (${why}) et est ramené chez lui.`, 'alert');
    this.remember(a, `Tu t'es effondré (${why}). Quelqu'un t'a ramené chez toi. Il faut mieux prendre soin de toi.`, 2);
  }

  scheduleDecisions() {
    if (this.paused) return;
    for (const a of this.agents) {
      if (this.inflight >= this.maxConcurrent) break;
      if (a.state !== 'idle' || a.thinking || a.collapsed > 0 || this.t < a.nextDecide) continue;
      if (this.stats.calls >= this.maxCalls) {
        this.paused = true;
        this.log(`Limite de ${this.maxCalls} appels atteinte : simulation mise en pause.`, 'alert');
        return;
      }
      this.requestDecision(a);
    }
  }

  async requestDecision(a) {
    a.thinking = true;
    this.inflight++;
    const ctx = this.promptFor(a);
    try {
      const { decision, usage, fallback, error } = await this.brain.decide(ctx, a, this);
      if (usage) { this.stats.calls++; this.stats.tokensIn += usage.in; this.stats.tokensOut += usage.out; }
      if (fallback) this.stats.fallbacks++;
      if (error) { this.stats.errors++; this.lastError = String(error).slice(0, 200); }
      if (error && /OpenAI (400|401|403|404)/.test(error) && !this.paused) {
        this.paused = true;
        this.log('Le modèle OpenAI a refusé la requête (clé ou modèle invalide) : simulation en pause. Ouvre ⚙ pour corriger.', 'alert');
      }
      if (a.state === 'idle' && a.collapsed === 0) {
        a.thought = String(decision.thought || '').slice(0, 220);
        if (decision.goal) a.goal = String(decision.goal).slice(0, 160);
        if (decision.remember) this.remember(a, String(decision.remember).slice(0, 200), 1);
        this.start(a, decision, false);
      }
    } catch (e) {
      this.stats.errors++;
      a.nextDecide = this.t + 2;
    } finally {
      a.thinking = false;
      this.inflight--;
    }
  }

  // ---------- prompt ----------
  promptFor(a) {
    const near = this.agents
      .filter((o) => o !== a && dist(a, o) <= 5)
      .map((o) => `${o.name} (${o.job}, ${dist(a, o)} cases, ${o.act?.label || o.state})`);
    const msgs = a.inbox.splice(0, 8).map((m) => {
      if (m.type === 'offer') return `[offre #${m.id}] ${m.from} te propose : tu reçois ${m.give}, tu donnes ${m.want}.${m.text ? ' « ' + m.text + ' »' : ''}`;
      if (m.type === 'heard') return `(tu entends ${m.from} dire à ${m.to} : « ${m.text} »)`;
      if (m.type === 'voice') return `(une intuition, une voix dans ta tête : « ${m.text} »)`;
      return `${m.from} te dit : « ${m.text} »`;
    });
    for (const o of this.offers) {
      if (o.status === 'open' && o.to === a.name && !msgs.some((x) => x.includes(`#${o.id}]`)))
        msgs.push(`[offre #${o.id} en attente] ${o.from} : tu reçois ${this.bundleText(o.give)}, tu donnes ${this.bundleText(o.want)}.`);
    }
    const rels = Object.entries(a.rel)
      .sort((x, y) => Math.abs(y[1].aff) - Math.abs(x[1].aff)).slice(0, 6)
      .map(([n, r]) => `${n}: ${this.relLabel(r.aff)} (${r.aff > 0 ? '+' : ''}${Math.round(r.aff)})`);
    const imp = a.memory.filter((m) => m.imp).slice(-4);
    const recent = a.memory.slice(-8);
    const mem = [...new Map([...imp, ...recent].map((m) => [m.s + m.text, m])).values()].map((m) => `- ${m.s} ${m.text}`);
    const pr = this.prices();
    const prices = Object.entries(pr).map(([k, v]) => `${k} ${v.buy}/${v.sell} (stock ${v.stock})`).join(', ');
    const inv = Object.entries(a.inv).map(([k, q]) => `${q} ${k}`).join(', ') || 'rien';
    const hour = this.minutes / 60;
    const phase = hour < 6 || hour >= 22 ? 'nuit' : hour < 9 ? 'matin' : hour < 18 ? 'journée' : 'soir';
    return [
      `Jour ${this.day}, ${this.clock()} (${phase}).`,
      `Tu es ${a.name}, ${a.age} ans, ${a.job}. Traits : ${a.traits.join(', ')}. ${a.bio}`,
      `Ton but actuel : ${a.goal || '(aucun, à toi d\'en choisir un)'}`,
      `Satiété ${Math.round(a.sat)}/100, énergie ${Math.round(a.energy)}/100, santé ${Math.round(a.health)}/100, humeur ${Math.round(a.mood)}/100. Or : ${a.gold}. Inventaire : ${inv}.`,
      `Lieu : ${this.placeLabel(a)}. Ta maison : ${a.home}.`,
      `À proximité : ${near.join('; ') || 'personne'}.`,
      msgs.length ? `Messages :\n${msgs.map((m) => '  ' + m).join('\n')}` : 'Aucun message.',
      rels.length ? `Relations : ${rels.join('; ')}.` : 'Tu ne connais encore personne en profondeur.',
      `Marché (achat/vente) : ${prices}.`,
      mem.length ? `Souvenirs :\n${mem.join('\n')}` : 'Aucun souvenir marquant.',
      a.lastResult ? `Résultat de ta dernière action : ${a.lastResult}` : '',
      `Que fais-tu maintenant ?`,
    ].filter(Boolean).join('\n');
  }

  // ---------- actions ----------
  fail(a, msg) {
    a.lastResult = `Échec : ${msg}`;
    a.state = 'idle';
    a.act = null;
    a.nextDecide = this.t + 1;
  }
  setAct(a, type, left, label, extra = {}) {
    a.state = 'acting';
    a.act = { type, left, label, ...extra };
  }
  walkTo(a, tx, ty, pending) {
    const path = findPath(this.world, a.x, a.y, tx, ty);
    if (!path) return false;
    a.path = path; a.pending = pending || null;
    if (!path.length) { a.state = 'idle'; if (pending) { a.pending = null; this.start(a, pending, true); } return true; }
    a.state = 'walking';
    a.act = { type: 'go', label: pending ? `va vers ${pending.label || pending.action}` : 'marche' };
    return true;
  }
  resolvePlace(a, id) {
    if (!id) return null;
    const k = String(id).toLowerCase().trim();
    if (k === 'home' || k === 'maison' || k === 'chez moi') return this.world.places[a.home];
    const p = this.world.places[k] || Object.values(this.world.places).find((q) => q.label.toLowerCase() === k || q.label.toLowerCase().includes(k));
    return p || null;
  }

  start(a, d, resumed) {
    const act = String(d.action || 'wait').toLowerCase();
    try {
      const fn = this['do_' + act];
      if (!fn) return this.fail(a, `action inconnue « ${act} »`);
      fn.call(this, a, d, resumed);
    } catch (e) {
      this.fail(a, 'action impossible');
    }
  }

  do_wait(a, d) {
    const n = clamp(Math.floor(Number(d.ticks) || 2), 1, 8);
    this.setAct(a, 'wait', n, 'observe, attend');
    a.lastResult = '';
  }

  do_go(a, d) {
    let tx, ty, name;
    const p = this.resolvePlace(a, d.to);
    if (p) { tx = p.x; ty = p.y; name = p.label; }
    else {
      const o = this.agent(d.to);
      if (!o) return this.fail(a, `destination inconnue « ${d.to} »`);
      tx = o.x; ty = o.y; name = o.name;
    }
    if (a.x === tx && a.y === ty) { a.lastResult = `Tu es déjà à ${name}.`; return this.setAct(a, 'wait', 1, 'sur place'); }
    if (!this.walkTo(a, tx, ty)) return this.fail(a, 'aucun chemin');
    a.act.label = `va vers ${name}`;
    a.lastResult = `Tu marches vers ${name}.`;
  }

  do_sleep(a, d) { this.beginSleep(a, clamp(Math.floor(Number(d.ticks) || 36), 4, 60)); }
  beginSleep(a, n) {
    a.state = 'sleeping';
    a.act = { type: 'sleep', left: n, label: 'dort' };
    a.path = []; a.pending = null;
    this.say(a, 'Zzz…', n);
    a.lastResult = '';
  }

  do_eat(a, d) {
    const item = String(d.item || '').toLowerCase();
    if (!FOOD[item]) return this.fail(a, `${item || 'cela'} ne se mange pas`);
    if (!(a.inv[item] > 0)) return this.fail(a, `tu n'as pas de ${item}`);
    this.add(a, item, -1);
    a.sat = clamp(a.sat + FOOD[item], 0, 100);
    this.setAct(a, 'eat', 1, `mange (${item})`);
    a.lastResult = `Tu as mangé du ${item}. Satiété ${Math.round(a.sat)}.`;
  }

  do_work(a, d, resumed) {
    const place = this.resolvePlace(a, d.at) || this.placeAt(a);
    if (!place || !PLACE_INFO[place.id] || !PLACE_INFO[place.id].work) return this.fail(a, 'on ne peut pas travailler ici (indique "at": farm, pond, forest, bakery, forge, tavern, market ou church)');
    if (dist(a, place) > 1) {
      if (resumed) return this.fail(a, 'impossible de rejoindre le lieu de travail');
      if (!this.walkTo(a, place.x, place.y, { ...d, action: 'work', at: place.id, label: place.label })) return this.fail(a, 'aucun chemin');
      return;
    }
    if (place.id === 'market') return this.fail(a, 'au marché, utilise buy / sell');
    if (place.id === 'church') {
      this.setAct(a, 'work', WORK_TICKS, 'prie et bénit', { place: 'church' });
      return;
    }
    const recipes = RECIPES[place.id];
    const rec = recipes.find((r) => this.has(a, { items: r.needs }));
    if (!rec) return this.fail(a, `il te manque des ingrédients (${recipes.map((r) => this.bundleText({ items: r.needs })).join(' ou ')})`);
    this.setAct(a, 'work', WORK_TICKS, `travaille (${place.label})`, { place: place.id, rec });
  }

  finish(a) {
    const act = a.act;
    a.state = 'idle'; a.act = null; a.nextDecide = this.t;
    if (act.type === 'work') this.finishWork(a, act);
    else if (act.type === 'sleep') { a.lastResult = `Tu t'es réveillé (énergie ${Math.round(a.energy)}).`; this.say(a, '', 0); a.bubble = ''; }
    else if (act.type === 'free') this.finishFree(a, act);
  }

  finishWork(a, act) {
    if (act.place === 'church') {
      for (const o of this.agents) if (dist(a, o) <= 3) o.mood = clamp(o.mood + 6, 0, 100);
      a.lastResult = 'Tu as prié. Ceux qui étaient proches se sentent apaisés.';
      this.remember(a, `Tu as prié à l'église.`);
      return;
    }
    const placeJobs = JOB_PLACE;
    const skilled = placeJobs[a.job] === act.place;
    const rec = act.rec;
    if (!this.has(a, { items: rec.needs })) return this.fail(a, 'ingrédients épuisés');
    for (const [k, q] of Object.entries(rec.needs)) this.add(a, k, -q);
    const made = [];
    for (const [k, q] of Object.entries(rec.makes)) {
      let n = q;
      if (!skilled) n = Math.max(1, Math.floor(q / 2));
      else if (act.place === 'pond' && Math.random() < 0.5) n += 1;
      this.add(a, k, n);
      made.push(`${n} ${k}`);
    }
    a.energy = clamp(a.energy - 4, 0, 100);
    a.lastResult = `Tu as produit : ${made.join(', ')}.`;
    this.log(`${a.name} produit ${made.join(', ')} (${PLACE_INFO[act.place].label}).`, 'work');
  }

  // --- parler ---
  nearTarget(a, d, resumed, field = 'to') {
    const o = this.agent(d[field]);
    if (!o || o === a) { this.fail(a, `personne ne s'appelle « ${d[field]} »`); return null; }
    if (dist(a, o) > 2) {
      if (resumed) { this.fail(a, `${o.name} s'est éloigné(e)`); return null; }
      if (!this.walkTo(a, o.x, o.y, { ...d, label: o.name })) { this.fail(a, 'aucun chemin'); return null; }
      return null;
    }
    return o;
  }
  hearers(a, o, text) {
    for (const h of this.agents) {
      if (h !== a && h !== o && dist(h, a) <= 3 && h.state !== 'sleeping')
        h.inbox.push({ type: 'heard', from: a.name, to: o.name, text: String(text).slice(0, 120) });
    }
  }
  do_talk(a, d, resumed) {
    const o = this.nearTarget(a, d, resumed);
    if (!o) return;
    const text = String(d.text || '…').slice(0, 220);
    o.inbox.push({ type: 'say', from: a.name, text });
    this.wakeFor(o);
    this.say(a, text);
    this.hearers(a, o, text);
    this.bumpRel(a, o, 1);
    a.mood = clamp(a.mood + 1.5, 0, 100); o.mood = clamp(o.mood + 1.5, 0, 100);
    this.remember(a, `Tu as dit à ${o.name} : « ${text.slice(0, 90)} »`);
    this.remember(o, `${a.name} t'a dit : « ${text.slice(0, 90)} »`);
    this.log(`${a.name} → ${o.name} : « ${text} »`, 'talk');
    this.setAct(a, 'talk', 2, `parle à ${o.name}`);
    a.lastResult = `Tu as parlé à ${o.name}.`;
  }
  wakeFor(o) {
    o.wake = true;
    if (o.state === 'sleeping' && o.energy > 45 && o.collapsed === 0) { o.state = 'idle'; o.act = null; o.nextDecide = this.t; }
    else if (o.state === 'idle') o.nextDecide = this.t;
  }

  // --- échanges ---
  do_offer(a, d, resumed) {
    const o = this.nearTarget(a, d, resumed);
    if (!o) return;
    const give = this.normBundle(d.give), want = this.normBundle(d.want);
    if (!this.has(a, give)) return this.fail(a, `tu n'as pas ce que tu proposes (${this.bundleText(give)})`);
    const offer = { id: this.nextId++, from: a.name, to: o.name, give, want, t: this.t, status: 'open' };
    this.offers.push(offer);
    o.inbox.push({ type: 'offer', id: offer.id, from: a.name, give: this.bundleText(give), want: this.bundleText(want), text: d.text ? String(d.text).slice(0, 120) : '' });
    this.wakeFor(o);
    this.say(a, d.text || `Je te propose : ${this.bundleText(give)} contre ${this.bundleText(want)}.`);
    this.log(`${a.name} propose à ${o.name} : ${this.bundleText(give)} contre ${this.bundleText(want)}.`, 'trade');
    this.setAct(a, 'talk', 2, `propose un marché à ${o.name}`);
    a.lastResult = `Offre #${offer.id} envoyée à ${o.name} (elle expire dans 5 heures de jeu).`;
  }
  findOffer(a, d) {
    const id = Number(d.id);
    return this.offers.find((x) => x.id === id && x.to === a.name && x.status === 'open');
  }
  do_accept(a, d) {
    const of = this.findOffer(a, d);
    if (!of) return this.fail(a, 'offre introuvable ou expirée');
    const from = this.agent(of.from);
    if (!this.has(from, of.give) || !this.has(a, of.want)) { of.status = 'void'; return this.fail(a, "l'un de vous n'a plus de quoi honorer l'offre"); }
    if (dist(a, from) > 6) return this.fail(a, `${from.name} est trop loin pour échanger`);
    this.move(from, a, of.give); this.move(a, from, of.want);
    of.status = 'done';
    this.bumpRel(a, from, 3);
    this.log(`${a.name} accepte l'offre de ${from.name} (${this.bundleText(of.give)} contre ${this.bundleText(of.want)}).`, 'trade');
    this.remember(a, `Tu as conclu un échange avec ${from.name}.`);
    this.remember(from, `${a.name} a accepté ton offre.`);
    from.inbox.push({ type: 'say', from: a.name, text: '(il/elle accepte ton offre)' }); this.wakeFor(from);
    this.setAct(a, 'talk', 1, 'conclut un échange');
    a.lastResult = 'Échange conclu.';
  }
  do_refuse(a, d) {
    const of = this.findOffer(a, d);
    if (!of) return this.fail(a, 'offre introuvable ou expirée');
    of.status = 'refused';
    const from = this.agent(of.from);
    from.inbox.push({ type: 'say', from: a.name, text: '(il/elle refuse ton offre)' }); this.wakeFor(from);
    this.log(`${a.name} refuse l'offre de ${of.from}.`, 'trade');
    this.setAct(a, 'talk', 1, 'refuse une offre');
    a.lastResult = 'Offre refusée.';
  }
  do_give(a, d, resumed) {
    const o = this.nearTarget(a, d, resumed);
    if (!o) return;
    const b = this.normBundle(d.give);
    if (!this.has(a, b) || (!b.gold && !Object.keys(b.items).length)) return this.fail(a, `tu n'as pas ce que tu veux donner`);
    this.move(a, o, b);
    this.bumpRel(a, o, 5 + Math.min(10, (b.gold + Object.values(b.items).reduce((s, v) => s + v, 0)) / 2));
    o.inbox.push({ type: 'say', from: a.name, text: `(te donne ${this.bundleText(b)})${d.text ? ' ' + d.text : ''}` }); this.wakeFor(o);
    this.remember(a, `Tu as donné ${this.bundleText(b)} à ${o.name}.`);
    this.remember(o, `${a.name} t'a donné ${this.bundleText(b)}.`, 1);
    this.log(`${a.name} donne ${this.bundleText(b)} à ${o.name}.`, 'trade');
    if (d.text) this.say(a, d.text);
    this.setAct(a, 'talk', 1, `donne à ${o.name}`);
    a.lastResult = `Tu as donné ${this.bundleText(b)} à ${o.name}.`;
  }

  // --- marché ---
  atMarket(a, d, resumed) {
    const m = this.world.places.market;
    if (dist(a, m) > 1) {
      if (resumed) { this.fail(a, 'impossible de rejoindre le marché'); return false; }
      if (!this.walkTo(a, m.x, m.y, { ...d, label: 'le marché' })) this.fail(a, 'aucun chemin');
      return false;
    }
    return true;
  }
  commission(value) {
    const merchant = this.agents.find((x) => x.job === 'marchand' && dist(x, this.world.places.market) <= 3);
    if (!merchant) return;
    const c = Math.min(Math.ceil(value * 0.1), this.market.gold);
    this.market.gold -= c; merchant.gold += c;
  }
  do_buy(a, d, resumed) {
    if (!this.atMarket(a, d, resumed)) return;
    const item = String(d.item || '').toLowerCase();
    const qty = clamp(Math.floor(Number(d.qty) || 1), 1, 20);
    const have = this.market.stock[item] || 0;
    if (!have) return this.fail(a, `le marché n'a pas de ${item}`);
    const n = Math.min(qty, have);
    let cost = 0;
    for (let i = 0; i < n; i++) { cost += this.price(item).buy; this.market.stock[item]--; }
    if (cost > a.gold) { this.market.stock[item] += n; return this.fail(a, `trop cher : ${cost} or pour ${n} ${item}, tu as ${a.gold}`); }
    a.gold -= cost; this.market.gold += cost; this.add(a, item, n);
    this.commission(cost);
    this.log(`${a.name} achète ${n} ${item} (${cost} or).`, 'trade');
    this.setAct(a, 'market', 1, `achète ${n} ${item}`);
    a.lastResult = `Tu as acheté ${n} ${item} pour ${cost} or.`;
  }
  do_sell(a, d, resumed) {
    if (!this.atMarket(a, d, resumed)) return;
    const item = String(d.item || '').toLowerCase();
    const qty = clamp(Math.floor(Number(d.qty) || 1), 1, 20);
    const n = Math.min(qty, a.inv[item] || 0);
    if (!n) return this.fail(a, `tu n'as pas de ${item}`);
    let gain = 0, sold = 0;
    for (let i = 0; i < n; i++) {
      const p = this.price(item).sell;
      if (gain + p > this.market.gold) break;
      gain += p; sold++; this.market.stock[item] = (this.market.stock[item] || 0) + 1;
    }
    if (!sold) return this.fail(a, 'le marché ne peut plus payer pour le moment');
    this.market.gold -= gain; a.gold += gain; this.add(a, item, -sold);
    this.commission(gain);
    this.log(`${a.name} vend ${sold} ${item} (${gain} or).`, 'trade');
    this.setAct(a, 'market', 1, `vend ${sold} ${item}`);
    a.lastResult = `Tu as vendu ${sold} ${item} pour ${gain} or.`;
  }

  // --- côté obscur ---
  witnesses(a, o) {
    return this.agents.filter((w) => w !== a && w !== o && dist(w, a) <= 5 && w.state !== 'sleeping');
  }
  do_steal(a, d, resumed) {
    const o = this.nearTarget(a, d, resumed, 'from');
    if (!o) return;
    const items = Object.keys(o.inv);
    const item = d.item && o.inv[String(d.item).toLowerCase()] ? String(d.item).toLowerCase() : null;
    const wantGold = !item && (d.gold || !items.length);
    if (!item && !wantGold && !items.length) return this.fail(a, `${o.name} n'a rien à voler`);
    let chance = 0.4 + (o.state === 'sleeping' ? 0.3 : 0);
    const ok = Math.random() < chance;
    const w = this.witnesses(a, o);
    let loot = '';
    if (ok) {
      if (item || (!wantGold && items.length)) {
        const k = item || items[rint(0, items.length - 1)];
        this.move(o, a, { gold: 0, items: { [k]: 1 } });
        loot = `1 ${k}`;
      } else {
        const g = Math.min(o.gold, rint(3, 12));
        this.move(o, a, { gold: g, items: {} });
        loot = `${g} or`;
      }
    }
    const caught = !ok || (o.state !== 'sleeping' && Math.random() < 0.5);
    if (ok) this.log(`${a.name} vole discrètement ${loot} à ${o.name}${caught ? ' mais se fait repérer' : ''} !`, 'crime');
    else this.log(`${a.name} tente de voler ${o.name} mais échoue !`, 'crime');
    this.remember(a, ok ? `Tu as volé ${loot} à ${o.name}.` : `Tu as tenté de voler ${o.name} et tu as échoué.`, 1);
    if (caught) {
      this.bumpRel(a, o, -25);
      this.remember(o, `${a.name} a tenté de te voler ${ok ? '(et y est parvenu : ' + loot + ')' : ''} !`, 2);
      o.inbox.push({ type: 'say', from: a.name, text: '(tu surprends cette personne la main dans ton sac)' }); this.wakeFor(o);
    } else {
      this.remember(o, `Tu constates qu'on t'a volé ${loot}. Tu ne sais pas qui.`, 2);
    }
    for (const x of w) { this.bumpRel(a, x, -12); this.remember(x, `Tu as vu ${a.name} voler ${o.name}.`, 2); this.wakeFor(x); }
    a.lastResult = ok ? `Tu as volé ${loot} à ${o.name}${caught ? ' mais il/elle t\'a vu' : ' sans être vu'}.` : `Vol raté : ${o.name} t'a vu.`;
    this.setAct(a, 'crime', 2, 'a l\'air louche');
  }
  do_fight(a, d, resumed) {
    const o = this.nearTarget(a, d, resumed, 'target');
    if (!o) return;
    const dmgO = rint(6, 16), dmgA = o.state === 'sleeping' ? 0 : rint(3, 10);
    o.health -= dmgO; a.health -= dmgA;
    this.bumpRel(a, o, -25);
    a.mood = clamp(a.mood - 4, 0, 100); o.mood = clamp(o.mood - 10, 0, 100);
    this.log(`${a.name} frappe ${o.name} (-${dmgO} santé)${dmgA ? `, qui riposte (-${dmgA})` : ''} !`, 'crime');
    this.remember(a, `Tu t'es battu avec ${o.name}.`, 2);
    this.remember(o, `${a.name} t'a attaqué !`, 2);
    o.inbox.push({ type: 'say', from: a.name, text: '(te frappe)' }); this.wakeFor(o);
    for (const x of this.witnesses(a, o)) { this.bumpRel(a, x, -10); this.remember(x, `Tu as vu ${a.name} frapper ${o.name}.`, 2); this.wakeFor(x); }
    this.say(a, d.text || '!');
    this.setAct(a, 'fight', 2, `se bat avec ${o.name}`);
    a.lastResult = `Tu as frappé ${o.name} (il/elle perd ${dmgO} santé).`;
  }

  // --- liberté totale ---
  do_free(a, d) {
    const uses = this.normBundle(d.uses).items;
    if (!this.has(a, { items: uses })) return this.fail(a, `tu n'as pas les matériaux (${this.bundleText({ items: uses })})`);
    const n = clamp(Math.floor(Number(d.ticks) || 3), 1, 8);
    const desc = String(d.description || 'fait quelque chose').slice(0, 140);
    this.setAct(a, 'free', n, desc, { desc, uses, makes: this.normBundle(d.makes).items, mood: clamp(Math.round(Number(d.mood) || 0), -10, 10) });
    if (d.text) this.say(a, d.text);
    this.log(`${a.name} : ${desc}`, 'free');
  }
  finishFree(a, act) {
    if (!this.has(a, { items: act.uses })) { a.lastResult = `Tu n'as plus les matériaux pour : ${act.desc}`; return; }
    for (const [k, q] of Object.entries(act.uses)) this.add(a, k, -q);
    const made = [];
    let total = 0;
    for (const [k, q] of Object.entries(act.makes)) {
      const n = Math.min(q, 3 - total);
      if (n <= 0) break;
      total += n;
      this.add(a, k, n);
      if (!this.itemValue[k]) this.itemValue[k] = 5;
      made.push(`${n} ${k}`);
    }
    a.mood = clamp(a.mood + act.mood, 0, 100);
    this.remember(a, `Tu as fait : ${act.desc}.`);
    a.lastResult = `Terminé : ${act.desc}.${made.length ? ' Tu obtiens ' + made.join(', ') + '.' : ''}`;
    if (made.length) this.log(`${a.name} crée ${made.join(', ')}.`, 'free');
  }

  // --- interaction humaine ---
  whisper(name, text) {
    const a = this.agent(name);
    if (!a) return false;
    a.inbox.push({ type: 'voice', text: String(text).slice(0, 200) });
    this.wakeFor(a);
    this.log(`(Une voix murmure à ${a.name} : « ${String(text).slice(0, 120)} »)`, 'voice');
    return true;
  }

  // ---------- export ----------
  snapshot() {
    return {
      t: this.t, day: this.day, clock: this.clock(), minutes: this.minutes,
      paused: this.paused, speed: this.speed,
      stats: this.stats, maxCalls: this.maxCalls, lastError: this.lastError || '',
      market: { gold: this.market.gold, prices: this.prices() },
      offers: this.offers.filter((o) => o.status === 'open').map((o) => ({ id: o.id, from: o.from, to: o.to, give: this.bundleText(o.give), want: this.bundleText(o.want) })),
      agents: this.agents.map((a) => ({
        name: a.name, age: a.age, job: a.job, color: a.color, hair: a.hair, traits: a.traits, bio: a.bio,
        x: a.x, y: a.y, state: a.state, act: a.act?.label || '', thinking: a.thinking,
        sat: Math.round(a.sat), energy: Math.round(a.energy), health: Math.round(a.health), mood: Math.round(a.mood),
        gold: a.gold, inv: a.inv, goal: a.goal, thought: a.thought, bubble: a.bubble, home: a.home,
        place: this.placeLabel(a),
        rel: Object.entries(a.rel).map(([n, r]) => ({ n, v: Math.round(r.aff), l: this.relLabel(r.aff) })).sort((x, y) => Math.abs(y.v) - Math.abs(x.v)),
        memory: a.memory.slice(-14).map((m) => `${m.s} ${m.text}`),
      })),
    };
  }
  serialize() {
    const { t, nextId, events, offers, stats, itemValue, market, agents } = this;
    return { t, nextId, events, offers, stats, itemValue, market, agents };
  }
}
