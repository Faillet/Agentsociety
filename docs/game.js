// Agent Society — colonie 3D : interface, boucle de simulation, réglages, mode dieu.
import { Sim } from './engine/sim.js?v=5';
import { createBrain, listModels, guessPrice } from './engine/brain.js?v=5';
import { ITEM, BUILD, EVENTS, GOALS } from './engine/defs.js?v=5';
import { createWorld } from './view/world3d.js?v=5';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const PERS = [['soc', 'Sociable', '#e8b84a'], ['temper', 'Colérique', '#d4533f'], ['greed', 'Cupide', '#c7a8ee'], ['pious', 'Pieux', '#6aa6e8'], ['lazy', 'Paresseux', '#8a8a8a'], ['humor', 'Joyeux', '#7fbf5a'], ['brave', 'Courageux', '#e0803a']];
const bar = (v, col) => `<span class="bar"><i style="width:${v}%;background:${col}"></i></span>`;
const col = (v) => (v > 55 ? '#7fbf5a' : v > 28 ? '#e0a23a' : '#d4533f');
const REPC = { 'respecté': '#7fbf5a', suspect: '#e0803a', 'mal famé': '#d4533f' };
const WORKABLE = ['farm', 'fishery', 'sawmill', 'bakery', 'forge', 'tavern', 'chapel'];
const RICON = { wood: '🪵', plank: '🪚', stone: '🪨', coal: '⚫', iron: '🔩', silver: '🥈', gold: '🥇', berries: '🫐', fish: '🐟', wheat: '🌾', bread: '🥖', meal: '🍲', tool: '🛠' };
const isMobile = () => matchMedia('(max-width: 900px)').matches;

// ---------- moteur ----------
const LS = 'agentsociety.v1', LS_SAVE = 'agentsociety.save.v3';
const cfg = Object.assign({ apiKey: '', model: 'gpt-5-nano', maxCalls: 2000, tickMs: 1500 }, (() => { try { return JSON.parse(localStorage.getItem(LS)) || {}; } catch { return {}; } })());
if (cfg.model === 'gpt-4.1-nano') cfg.model = 'gpt-5-nano';
const brain = createBrain({ apiKey: cfg.apiKey, model: cfg.model });
let saved = null; try { saved = JSON.parse(localStorage.getItem(LS_SAVE)); } catch {}
let sim; try { sim = new Sim({ brain, maxCalls: cfg.maxCalls, maxConcurrent: 4, saved }); } catch (e) { console.warn('sauvegarde illisible', e); sim = new Sim({ brain, maxCalls: cfg.maxCalls, maxConcurrent: 4 }); }
sim.paused = !cfg.apiKey && !cfg.skipKey;
let noSave = false;
const save = () => { if (noSave) return; try { localStorage.setItem(LS_SAVE, JSON.stringify(sim.serialize())); } catch {} };
let lite = sim.viewAgents();
(function loop() { if (!sim.paused) { sim.step(); lite = sim.viewAgents(); if (sim.t % 36 === 0) save(); } setTimeout(loop, cfg.tickMs / sim.speed); })();
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); }); addEventListener('pagehide', save);

let state = null, selected = null, sel = null, lastEv = 0, logItems = [], armed = null, fxQueue = [];
const flushFx = () => { fxQueue.push(...sim.drainFx()); };

// ---------- monde 3D ----------
let world = null;
try {
  world = createWorld({ canvas: $('map'), stage: $('stage'), overlay: $('ov'), map: sim.map,
    onPickAgent: (n) => select(n), onPickBuilding: (id) => selectThing('building', id), onPickNode: (id) => selectThing('node', id),
    onPickGround: (p) => {
      if (!p) return;
      if (armed === 'tp' && selected) { const ok = sim.godTeleport(selected, p.x, p.y); toast(ok ? `✨ ${selected} est téléporté.` : 'Endroit inaccessible.', 'info'); flushFx(); setArmed(null); }
      else if (armed === 'lightning') { sim.godLightning(p.x, p.y); flushFx(); }
      else if (armed === 'grow') { sim.godGrow(p.x, p.y); flushFx(); }
      else clearSel();
    } });
} catch (e) { $('load').textContent = 'WebGL indisponible sur cet appareil : ' + e.message; throw e; }
$('zin').onclick = () => world.zoomBy(1.3); $('zout').onclick = () => world.zoomBy(1 / 1.3); $('zfit').onclick = () => world.fit();
function pull() {
  const s = sim.snapshot(); s.tickSec = cfg.tickMs / sim.speed / 1000; flushFx(); s.events = sim.events.filter((e) => e.id > lastEv).slice(-120);
  s.live = brain.live; s.model = brain.live ? brain.model : 'mode secours (sans clé)';
  const [pi, po] = guessPrice(brain.model); s.cost = (sim.stats.tokensIn * pi + sim.stats.tokensOut * po) / 1e6; return s;
}
function frame(t) { try { const fx = fxQueue; fxQueue = []; world.frame(t, state && { ...state, agents: lite, tick: sim.t, minutes: sim.minutes, weather: sim.weather, active: state.active, speed: sim.speed, tickSec: cfg.tickMs / sim.speed / 1000 }, selected, sel && sel.type !== 'agent' ? sel : null, fx); } catch (e) { if (!frame.err) { frame.err = 1; console.error(e); } } requestAnimationFrame(frame); }

// ---------- interface ----------
function showTab(t) { document.body.dataset.tab = t; document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.t === t)); if (t === 'log') { const l = $('log'); l.scrollTop = l.scrollHeight; } if (t === 'market') renderVillage(true); }
$('tabs').onclick = (e) => { const t = e.target.dataset.t; if (t) showTab(t); };
showTab('list');
function select(name) { if (!name) return clearSel(); selected = name; sel = { type: 'agent', id: name }; world.follow(name); renderSel(true); renderSide(); renderLog(true); }
function selectThing(type, id) { selected = null; sel = { type, id }; world.follow(null); renderSel(true); renderSide(); }
function clearSel() { selected = null; sel = null; world.follow(null); renderSel(true); renderSide(); }
function renderLog(full) {
  const el = $('log'), only = $('onlySel').checked && selected; const near = el.scrollTop + el.clientHeight >= el.scrollHeight - 30;
  el.innerHTML = logItems.filter((e) => !only || e.text.includes(selected.split(' ').pop())).slice(-150).map((e) => `<div class="ev ${e.kind}"><span class="st">${e.stamp}</span>${esc(e.text)}</div>`).join('');
  if (near || full) el.scrollTop = el.scrollHeight;
}
$('onlySel').addEventListener('change', () => renderLog(true));
const SHOWN = new WeakMap();
function setHTML(el, html) { if (SHOWN.get(el) === html) return; const st = el.scrollTop; el.innerHTML = html; SHOWN.set(el, html); el.scrollTop = st; }
function toast(text, kind) { const box = $('toasts'), el = document.createElement('div'); el.className = 'toast ' + (kind || 'info'); el.textContent = text.length > 130 ? text.slice(0, 128).replace(/\s\S*$/, '') + '…' : text; box.appendChild(el); while (box.children.length > 2) box.firstChild.remove(); setTimeout(() => el.remove(), 6000); }

function renderHud() {
  const s = state, st = s.stock;
  const items = ['wood', 'plank', 'stone', 'coal', 'iron', 'silver', 'gold', 'food', 'tool'];
  const food = ['berries', 'fish', 'wheat', 'bread', 'meal'].reduce((n, k) => n + (st[k] || 0), 0);
  setHTML($('res'), `<span class="lv">${esc(s.level)} · ${s.agents.length}👤</span>` + items.map((k) => { const q = k === 'food' ? food : st[k] || 0; return `<span class="${q ? '' : 'z'}">${k === 'food' ? '🍞' : RICON[k]} ${q}</span>`; }).join(''));
  const g = s.goal; setHTML($('goal'), g ? `🎯 ${esc(g.text)} <small>${s.goalsDone}/${s.goalsTotal} objectifs${g.missing && g.missing.length ? ' · manque ' + esc(g.missing.join(', ')) : ''}</small>` : `🏆 Tous les objectifs atteints <small>${s.goalsDone}/${s.goalsTotal}</small>`);
}
function renderTop() {
  $('clock').textContent = `Jour ${state.day} · ${state.clock}` + (state.weather === 'orage' ? ' ⛈' : '');
  $('btnPause').textContent = state.paused ? '▶' : '⏸';
  document.querySelectorAll('#speeds button').forEach((b) => b.classList.toggle('on', Number(b.dataset.s) === state.speed));
  const s = state.stats;
  $('stats').innerHTML = `<span>Cerveau : <b>${esc(state.model)}</b></span><span>Appels : <b>${s.calls}</b>/${state.maxCalls}</span><span>Tokens : <b>${(s.tokensIn + s.tokensOut).toLocaleString('fr')}</b></span><span>Coût estimé : <b>$${state.cost.toFixed(4)}</b></span>${s.errors ? `<span style="color:var(--warn)">erreurs : ${s.errors}</span>` : ''}`;
  const w = $('warn');
  if (!state.live) { w.hidden = false; w.textContent = 'Pas de clé OpenAI : les habitants utilisent un cerveau de secours (règles simples). Touche ⚙ pour saisir ta clé.'; }
  else if (state.paused && s.calls >= state.maxCalls) { w.hidden = false; w.innerHTML = `Limite d'appels atteinte (${state.maxCalls}). <button id="more">+500 appels et reprendre</button>`; $('more').onclick = () => { sim.maxCalls += 500; sim.paused = false; }; }
  else if (state.lastError && s.errors) { w.hidden = false; w.innerHTML = `Erreur OpenAI : ${esc(state.lastError.slice(0, 140))} <button id="fixset">⚙ Réglages</button>`; $('fixset').onclick = openSettings; }
  else w.hidden = true;
}
function renderSide() {
  if (!state) return;
  setHTML($('list'), state.agents.map((a) => `<div class="row ${a.name === selected ? 'sel' : ''}" data-n="${esc(a.name)}"><div><span class="dot" style="background:${a.color}"></span><span class="nm">${esc(a.name)}</span> <span class="jb">${esc(a.job)}</span>${a.repLabel ? `<span class="rep" style="color:${REPC[a.repLabel]}">${a.repLabel}</span>` : ''}<span class="gold">${a.carry ? '🎒' + a.carry : ''}</span></div><div class="bars">${bar(a.sat, col(a.sat))}${bar(a.energy, '#6aa6e8')}${bar(a.health, col(a.health))}</div><div class="ac">${a.thinking ? '💭 réfléchit…' : esc(a.act || (a.state === 'idle' ? 'attend' : a.state))}</div></div>`).join(''));
  document.querySelectorAll('.row').forEach((r) => (r.onclick = () => select(r.dataset.n)));
  const a = state.agents.find((x) => x.name === selected), det = $('detail'), typing = document.activeElement && document.activeElement.id === 'whisperIn';
  if (!a) setHTML(det, `<div class="sub">Touche un habitant (sur la carte ou dans la liste) pour voir sa vie intérieure : pensées, secret, relations, souvenirs.</div>`);
  else if (!typing) {
    setHTML(det, `<h3>${esc(a.name)} <span class="rep" style="color:${REPC[a.repLabel] || 'var(--dim)'}">${a.repLabel || ''}</span></h3>
      <div class="sub">${esc(a.job)}, ${a.age} ans · ${esc(a.place)}</div>
      <div>${a.traits.map((t) => `<span class="chip">${esc(t)}</span>`).join('')}</div><div class="sub" style="margin-top:4px">${esc(a.bio)}</div>
      <div class="sec"><h4>Personnalité</h4><div class="sub">Voix : ${esc(a.speech || '')} · Manie : ${esc(a.quirk || '')}${a.spouse ? ' · ♥ marié(e) à ' + esc(a.spouse) : ''}</div>${PERS.map(([k, l, c]) => `<div class="pbar"><span>${l}</span>${bar(Math.round((a.p[k] || 0) * 100), c)}</div>`).join('')}</div>
      <div class="sec"><h4>Pensée</h4><div class="thought">${esc(a.thought || '…')}</div></div>
      <div class="sec"><h4>But en cours</h4>${esc(a.goal || '—')}</div><div class="sec"><h4>Ambition</h4>${esc(a.ambition)}</div>
      <div class="sec"><h4>🔒 Secret</h4><span class="secret">${esc(a.secret)}</span></div>
      <div class="sec"><div class="big"><span>Satiété</span>${bar(a.sat, col(a.sat))}<b>${a.sat}</b></div><div class="big"><span>Énergie</span>${bar(a.energy, '#6aa6e8')}<b>${a.energy}</b></div><div class="big"><span>Santé</span>${bar(a.health, col(a.health))}<b>${a.health}</b></div><div class="big"><span>Humeur</span>${bar(a.mood, '#c7a8ee')}<b>${a.mood}</b></div><div class="big"><span>Réputation</span>${bar(Math.max(0, Math.min(100, 50 + a.rep / 2)), a.rep >= 0 ? '#e8b84a' : '#d4533f')}<b>${a.rep > 0 ? '+' : ''}${a.rep}</b></div></div>
      ${a.skills.length ? `<div class="sec"><h4>Compétences</h4>${a.skills.map((s) => `<span class="chip">${esc(s.label)} · niv. ${s.level}</span>`).join('')}</div>` : ''}
      <div class="sec"><h4>Sur lui</h4>${Object.entries(a.inv).map(([k, q]) => `<span class="chip">${RICON[k] || ''} ${q} ${ITEM[k] || esc(k)}</span>`).join('') || '<span class="sub">Rien.</span>'}</div>
      <div class="sec"><h4>Relations</h4>${a.rel.map((r) => `<span class="chip ${r.v >= 15 ? 'f' : r.v <= -15 ? 'e' : ''}">${/amou|amour/.test(r.tag) ? '♥ ' : ''}${esc(r.n)} · ${r.tag ? esc(r.tag) : r.l} (${r.v > 0 ? '+' : ''}${r.v})</span>`).join('') || '<span class="sub">Aucune pour l\'instant.</span>'}</div>
      <div class="sec"><h4>Souvenirs récents</h4><ul class="mem">${a.memory.slice(-8).reverse().map((m) => `<li>${esc(m)}</li>`).join('') || '<li>—</li>'}</ul></div>
      <div class="whisper"><input id="whisperIn" maxlength="200" placeholder="Souffler une idée à ${esc(a.name)}…"><button id="whisperBtn">Souffler</button></div>
      <div class="sec god"><h4>Pouvoirs divins</h4><div class="godgrid"><button id="gHeal">💖 Soigner</button><button id="gTp" class="${armed === 'tp' ? 'armed' : ''}">✨ Téléporter (touche la carte)</button></div></div>`);
    const inp = $('whisperIn'), send = () => { if (!inp.value.trim()) return; sim.whisper(a.name, inp.value); inp.value = ''; inp.blur(); };
    $('whisperBtn').onclick = send; inp.onkeydown = (e) => e.key === 'Enter' && send();
    $('gHeal').onclick = () => { sim.godHeal(a.name); flushFx(); toast(`💖 ${a.name} est soigné.`, 'info'); };
    $('gTp').onclick = () => { setArmed(armed === 'tp' ? null : 'tp'); renderSide(); };
  }
  renderVillage();
  if (document.body.dataset.tab === 'links' || !isMobile()) renderLinks();
}
const EV_BTN = ['storm', 'festival', 'caravan', 'wolf', 'blight', 'harvest', 'sickness', 'bard', 'rumor'];
let godBuilt = false;
function goalsHTML(full) {
  const g = state.goals, cur = g.find((x) => !x.done), list = full ? g : g.filter((x) => !x.done).slice(0, 3);
  return list.map((x) => `<div class="goalrow ${x.done ? 'done' : x === cur ? 'cur' : ''}"><span class="ck">${x.done ? '✅' : x === cur ? '🎯' : '▫️'}</span><div>${esc(x.text)}${x === cur && state.goal && state.goal.missing.length ? `<div class="tip">Il manque : ${esc(state.goal.missing.join(', '))}</div>` : ''}${!x.done && x.tip ? `<div class="tip">${esc(x.tip)}</div>` : ''}</div></div>`).join('');
}
function renderVillage(force) {
  const s = state, d = s.dayStats, bs = s.buildings.filter((b) => b.type !== 'camp');
  const dyn = `<div class="sec"><h4>🎯 Objectifs (${s.goalsDone}/${s.goalsTotal})</h4>${goalsHTML(false)}<button id="allGoals" style="margin-top:4px">Voir tous les objectifs</button></div>
    <div class="sec"><h4>Colonie · ${esc(s.level)}</h4><div class="res-row">${Object.entries(s.stock).filter(([, q]) => q > 0).map(([k, q]) => `<span class="chip">${RICON[k] || ''} ${q} ${ITEM[k] || k}</span>`).join('') || '<span class="sub">Entrepôt vide.</span>'}</div><div class="sub">Lits : ${s.beds} · habitants : ${s.agents.length} · humeur moyenne : ${s.avgMood}/100 · mariages : ${s.weddings}</div></div>
    <div class="sec"><h4>Bâtiments (${bs.filter((b) => b.done).length}/${bs.length})</h4>${bs.map((b) => `<span class="chip ${b.done ? '' : 'z'}" data-b="${b.id}" style="cursor:pointer">${esc(BUILD[b.type].label)}${b.done ? '' : ' ' + Math.round(b.pct * 100) + '%'}</span>`).join('') || '<span class="sub">Aucun pour l\'instant.</span>'}</div>
    <div class="sec"><h4>Météo et événements</h4><span class="chip">${s.weather === 'orage' ? '⛈ Orage' : '☀️ Temps clair'}</span>${s.active.map((e) => `<span class="chip ev-on">${e.icon} ${esc(e.label)} <small>→ ${e.until}</small></span>`).join('')}</div>
    <div class="sec"><h4>Aujourd'hui</h4><span class="chip">${d.talks} 💬</span><span class="chip">${d.trades} 🤝</span><span class="chip">${d.gifts} 🎁</span><span class="chip">${d.built} 🏗</span><span class="chip ${d.disputes ? 'e' : ''}">${d.disputes || 0} 😠</span><span class="chip ${d.crimes ? 'e' : ''}">${d.crimes} 🦹</span><span class="chip ${d.fights ? 'e' : ''}">${d.fights} 💢</span></div>
    ${s.board.length ? `<div class="sec"><h4>Panneau d'affichage</h4>${s.board.map((m) => `<div class="sub">${esc(m.from ? m.from + ' : ' + m.text : String(m))}</div>`).join('')}</div>` : ''}
    ${s.offers.length ? `<div class="sec"><h4>Offres en cours</h4>${s.offers.map((o) => `<div>#${o.id} ${esc(o.from)} → ${esc(o.to)} : ${esc(o.give)} contre ${esc(o.want)}</div>`).join('')}</div>` : ''}`;
  const m = $('market');
  if (!godBuilt || force) {
    godBuilt = true;
    m.innerHTML = `<div id="dyn"></div><div class="sec god"><h4>⚡ Mode dieu</h4>
      <div class="sub">Actions sur la carte (touche ensuite l'endroit voulu) :</div>
      <div class="toolgrid" style="margin:4px 0 8px"><button id="gLight">⚡ Foudre</button><button id="gGrow">🌱 Faire repousser la forêt</button></div>
      <div class="sub">Actions immédiates :</div>
      <div class="toolgrid" style="margin:4px 0 8px"><button id="gSun">☀️ Beau temps</button><button id="gStorm">⛈ Orage</button><button id="gFeast">🍖 Banquet du ciel</button><button id="gSummon">🧑 Faire venir un colon</button><button id="gFinish">🏗 Finir les chantiers</button><button id="gHealAll">💖 Soigner tous</button></div>
      <div class="godgrid" style="margin-bottom:6px"><select id="gItem">${Object.keys(ITEM).map((k) => `<option value="${k}">${RICON[k] || ''} ${ITEM[k]}</option>`).join('')}</select><input id="gQty" type="number" value="10" min="1" max="200" inputmode="numeric"><button id="gGift">🎁 Don du ciel</button></div>
      <div class="godgrid" style="margin-bottom:6px"><select id="gBuild">${Object.keys(BUILD).map((k) => `<option value="${k}">${BUILD[k].label}</option>`).join('')}</select><button id="gMiracle">🪄 Faire surgir (miracle)</button></div>
      <div class="sub">Événements</div><div class="evbtns godgrid">${EV_BTN.map((k) => `<button data-ev="${k}">${EVENTS[k].icon} ${EVENTS[k].label}</button>`).join('')}</div>
      <div class="sub" style="margin-top:6px">Pour parler à un colon, le bénir ou le téléporter : touche-le sur la carte.</div></div>`;
    const bind = (id, fn) => ($(id).onclick = () => { fn(); flushFx(); });
    bind('gLight', () => setArmed(armed === 'lightning' ? null : 'lightning')); bind('gGrow', () => setArmed(armed === 'grow' ? null : 'grow'));
    bind('gSun', () => sim.godWeather('clair')); bind('gStorm', () => sim.godWeather('orage')); bind('gFeast', () => sim.godFeast());
    bind('gSummon', () => toast(sim.godSummon() ? '🧑 Un nouveau colon arrive.' : 'Plus personne ne peut arriver (limite atteinte).', 'info'));
    bind('gFinish', () => { if (!sim.godSpeedBuild()) toast('Aucun chantier en cours.', 'info'); }); bind('gHealAll', () => { sim.godHeal(); toast('💖 Tout le monde est soigné.', 'info'); });
    bind('gGift', () => sim.godGift($('gItem').value, Math.max(1, Math.min(200, Number($('gQty').value) || 10))));
    bind('gMiracle', () => { const r = sim.godBuild($('gBuild').value); if (r === false) toast('Pas de place pour ce bâtiment.', 'info'); });
    m.querySelectorAll('[data-ev]').forEach((b) => (b.onclick = () => { if (!sim.triggerEvent(b.dataset.ev)) toast('Déjà en cours ou impossible.', 'info'); flushFx(); }));
  }
  setHTML($('dyn'), dyn);
  const ag = $('allGoals'); if (ag) ag.onclick = openGoals;
  document.querySelectorAll('[data-b]').forEach((c) => (c.onclick = () => { selectThing('building', Number(c.dataset.b)); const b = state.buildings.find((x) => x.id === Number(c.dataset.b)); if (b) world.focusTile(b.x + b.w / 2, b.y + b.h / 2); }));
}
function renderLinks() {
  const ag = state.agents, n = ag.length, R0 = 118, C = 160;
  const pos = ag.map((_, i) => [C + R0 * Math.cos((i / n) * 2 * Math.PI - Math.PI / 2), C + R0 * Math.sin((i / n) * 2 * Math.PI - Math.PI / 2)]);
  let edges = '', labels = '';
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const ri = ag[i].rel.find((r) => r.n === ag[j].name), rj = ag[j].rel.find((r) => r.n === ag[i].name);
    const v = ((ri ? ri.v : 0) + (rj ? rj.v : 0)) / 2, tag = (ri && ri.tag) || (rj && rj.tag) || '';
    if (Math.abs(v) < 6 && !tag) continue;
    const hot = ag[i].name === selected || ag[j].name === selected, love = /amou|amour/.test(tag), colr = love ? '#ff7aa8' : v >= 0 ? '#7fbf5a' : '#d4533f';
    edges += `<line x1="${pos[i][0]}" y1="${pos[i][1]}" x2="${pos[j][0]}" y2="${pos[j][1]}" stroke="${colr}" stroke-width="${(1 + Math.min(5, Math.abs(v) / 14)).toFixed(1)}" opacity="${hot ? 1 : 0.55}" ${v < 0 ? 'stroke-dasharray="5 3"' : ''}/>`;
    if (tag && (hot || !selected)) labels += `<text x="${(pos[i][0] + pos[j][0]) / 2}" y="${(pos[i][1] + pos[j][1]) / 2}" class="el">${love ? '♥ ' : ''}${esc(tag)}</text>`;
  }
  const nodes = ag.map((a, i) => `<g class="nd" data-n="${esc(a.name)}"><circle cx="${pos[i][0]}" cy="${pos[i][1]}" r="${a.name === selected ? 13 : 10}" fill="${a.color}" stroke="${a.name === selected ? '#ffd966' : '#1b1510'}" stroke-width="2.5"/><text x="${pos[i][0]}" y="${pos[i][1] + (pos[i][1] > C ? 25 : -17)}" class="nl">${esc(a.name.replace('Frère ', 'Fr. '))}</text></g>`).join('');
  setHTML($('links'), `<h4 style="margin:0 0 4px">Réseau de relations</h4><svg viewBox="0 0 320 320" class="graph">${edges}${labels}${nodes}</svg><div class="sub">Vert : affinité · rouge pointillé : tension · rose : amour.</div>`);
  document.querySelectorAll('.nd').forEach((g) => (g.onclick = () => select(g.dataset.n)));
}

let tick = 0;
function refresh() {
  try {
    const s = pull();
    if (s.events.length) {
      const first = lastEv === 0 && !refresh.started; refresh.started = true;
      const hl = s.events.filter((e) => e.hl);
      for (const e of (first ? hl.slice(-1) : hl.slice(-3))) toast(e.text.replace(/^[^\s]+ Chronique/, '📜 Chronique'), e.kind);
      lastEv = s.events[s.events.length - 1].id; logItems.push(...s.events); if (logItems.length > 600) logItems.splice(0, 200);
    }
    state = s; renderTop(); renderHud(); renderSel(false); drawMini(); dayBanner();
    if (tick++ % 2 === 0 || s.events.length) renderSide();
    if (s.events.length) renderLog(false);
    if (document.body.dataset.tab === 'links') renderLinks();
  } catch (e) { console.error(e); }
  setTimeout(refresh, 600);
}
$('btnPause').onclick = () => { sim.paused = !sim.paused; if (!sim.paused && !cfg.apiKey && !cfg.skipKey) openSettings(); };
$('speeds').innerHTML = [0.5, 1, 2, 4, 8].map((s) => `<button data-s="${s}">${s}×</button>`).join('');
$('speeds').onclick = (e) => { const s = Number(e.target.dataset.s); if (s) sim.speed = s; };

// ---------- réglages ----------
function openSettings() { $('setStatus').textContent = ''; $('setKey').value = cfg.apiKey; $('setModel').value = cfg.model; $('setMax').value = cfg.maxCalls; $('setTick').value = cfg.tickMs; $('settings').hidden = false; }
$('btnSettings').onclick = openSettings; $('setClose').onclick = () => { $('settings').hidden = true; };
async function detect(key) {
  const st = $('setStatus'); st.textContent = 'Détection des modèles disponibles…';
  try { const ids = await listModels(key); $('modelList').innerHTML = ids.map((i) => `<option value="${i}">`).join(''); st.textContent = ids.length ? `${ids.length} modèles trouvés. Les moins chers sont proposés en premier.` : 'Aucun modèle de chat trouvé.'; return ids; }
  catch (e) { st.textContent = 'Clé refusée ou réseau indisponible (' + e.message + ').'; return null; }
}
$('setDetect').onclick = async () => { const ids = await detect($('setKey').value.trim()); if (ids && ids.length && !ids.includes($('setModel').value.trim())) $('setModel').value = ids[0]; };
$('setSave').onclick = async () => {
  const key = $('setKey').value.trim(); let model = $('setModel').value.trim() || 'gpt-5-nano';
  if (key) { const ids = await detect(key); if (ids === null) return; if (ids.length && !ids.includes(model)) { model = ids[0]; $('setStatus').textContent = `« ${$('setModel').value || '?'} » indisponible : ${model} choisi à la place.`; } }
  cfg.apiKey = key; cfg.model = model; cfg.maxCalls = Math.max(10, Number($('setMax').value) || 2000); cfg.tickMs = Math.max(200, Number($('setTick').value) || 1500); cfg.skipKey = !cfg.apiKey;
  localStorage.setItem(LS, JSON.stringify(cfg));
  brain.cfg.apiKey = cfg.apiKey; brain.cfg.model = cfg.model; brain.effort = undefined; sim.maxCalls = cfg.maxCalls; sim.paused = false; sim.stats.errors = 0; sim.lastError = '';
  $('settings').hidden = true;
};
$('setNoKey').onclick = () => { cfg.skipKey = true; localStorage.setItem(LS, JSON.stringify(cfg)); sim.paused = false; $('settings').hidden = true; };
const reset = () => { if (!confirm('Effacer cette colonie et en recommencer une nouvelle ?')) return; noSave = true; localStorage.removeItem(LS_SAVE); sim.paused = true; location.reload(); };


// ---------- outils de la carte (foudre, pousse, téléportation) ----------
function setArmed(k) {
  armed = k; world.armed = !!k && k !== null; const box = $('armed');
  if (!k) { box.hidden = true; return; }
  box.hidden = false; box.innerHTML = `<span>${{ tp: '✨ Touche l\'endroit où téléporter ' + esc(selected || ''), lightning: '⚡ Touche la carte pour frapper (plusieurs fois possible)', grow: '🌱 Touche la zone à faire reverdir' }[k]}</span><button id="armOff">Terminer</button>`;
  $('armOff').onclick = () => setArmed(null);
}
// ---------- panneau de sélection (colon, bâtiment, ressource) ----------
const ORDERS = [
  ['🪓 Couper du bois', { action: 'gather', what: 'wood', times: 5 }], ['⛏ Tailler la pierre', { action: 'gather', what: 'stone', times: 4 }], ['⚫ Extraire du charbon', { action: 'gather', what: 'coal', times: 4 }], ['🔩 Extraire du fer', { action: 'gather', what: 'iron', times: 4 }],
  ['🥈 Extraire de l\'argent', { action: 'gather', what: 'silver', times: 4 }], ['🥇 Extraire de l\'or', { action: 'gather', what: 'gold', times: 4 }], ['🫐 Cueillir des baies', { action: 'gather', what: 'berries', times: 4 }], ['🎣 Pêcher', { action: 'gather', what: 'fish', times: 4 }],
  ['🔨 Aider au chantier', 'site'], ['🌾 Cultiver', { action: 'work', at: 'farm', times: 4 }], ['🥖 Faire du pain', { action: 'work', at: 'bakery', times: 3 }], ['🔥 Forger', { action: 'work', at: 'forge', times: 3 }], ['🪚 Scier', { action: 'work', at: 'sawmill', times: 4 }],
  ['🙏 Prier', { action: 'work', at: 'chapel', times: 3 }], ['🍞 Manger', { action: 'eat' }], ['😴 Dormir', { action: 'sleep', ticks: 14 }], ['📦 Déposer son sac', { action: 'deposit' }], ['🏕 Retourner au camp', { action: 'go', to: 'camp' }], ['💃 Chanter et danser', { action: 'free', description: 'chante et danse', ticks: 3, mood: 6 }],
];
const NODE_LABEL = { tree: ['🌲 Arbre', 'wood'], rock: ['🪨 Rocher', 'stone'], bush: ['🫐 Buisson de baies', 'berries'], coal: ['⚫ Filon de charbon', 'coal'], iron: ['🔩 Filon de fer', 'iron'], silver: ['🥈 Filon d\'argent', 'silver'], gold: ['🥇 Filon d\'or', 'gold'] };
let lastWho = '';
const whoOptions = (pref) => state.agents.map((a) => `<option value="${esc(a.name)}" ${a.name === pref ? 'selected' : ''}>${esc(a.name)} (${esc(a.job)})</option>`).join('');
function orderFor(name, o) { const a = sim.agent(name); if (!a) return false; let d = o; if (o === 'site') { const site = sim.buildings.find((b) => !b.done); if (!site) { toast('Aucun chantier en cours.', 'info'); return false; } d = { action: 'construct', id: site.id, times: 4 }; } const ok = sim.order(name, d); flushFx(); if (!ok) toast(`${name} ne peut pas obéir maintenant.`, 'info'); return ok; }
let selBuilt = '';
function renderSel(force) {
  const box = $('sel');
  if (!sel || !state) { box.hidden = true; selBuilt = ''; document.body.classList.remove('has-sel'); return; }
  document.body.classList.add('has-sel'); box.hidden = false;
  const key = sel.type + ':' + sel.id;
  if (force || key !== selBuilt) { selBuilt = key; buildSel(); }
  updateSel();
}
function buildSel() {
  const box = $('sel'), X = '<button class="x" id="selX">✕</button>';
  if (sel.type === 'agent') {
    const a = state.agents.find((x) => x.name === sel.id); if (!a) return clearSel();
    box.innerHTML = `<h3><span class="dot" style="background:${a.color}"></span>${esc(a.name)} <span class="sub">${esc(a.job)}, ${a.age} ans</span>${X}</h3><div class="sub" id="sA"></div><div class="mini-bars" id="sB"></div><div class="said" id="sS"></div>
      <div class="row2"><input type="text" id="chatIn" maxlength="160" placeholder="Parler à ${esc(a.name)}…" enterkeyhint="send" autocomplete="off"><button id="chatGo" class="on">💬 Parler</button></div>
      <details ${isMobile() ? '' : 'open'}><summary class="sub" style="cursor:pointer;margin-top:4px">Ordres et pouvoirs</summary>
      <div class="row2"><select id="ordSel">${ORDERS.map((o, i) => `<option value="${i}">${o[0]}</option>`).join('')}</select><button id="ordGo">Ordonner</button></div>
      <div class="row2"><button id="pHeal">💖 Soigner</button><button id="pBless">🌟 Bénir</button><button id="pTp">✨ Téléporter</button><button id="pFiche">📋 Fiche</button><button id="pKill">☠ Tuer</button></div></details>`;
    const send = () => { const i = $('chatIn'); if (!i.value.trim()) return; if (sim.whisper(a.name, i.value)) toast(`🗣 Tu murmures à ${a.name} : « ${i.value.slice(0, 60)} »`, 'voice'); i.value = ''; flushFx(); };
    $('chatGo').onclick = send; $('chatIn').onkeydown = (e) => { if (e.key === 'Enter') send(); };
    $('ordGo').onclick = () => orderFor(a.name, ORDERS[Number($('ordSel').value)][1]);
    $('pHeal').onclick = () => { sim.godHeal(a.name); flushFx(); }; $('pBless').onclick = () => { sim.godBless(a.name); flushFx(); };
    $('pKill').onclick = () => { if (confirm(`Tuer ${a.name} ? C'est définitif.`)) { sim.godKill(a.name); lite = sim.viewAgents(); flushFx(); clearSel(); } };
    $('pTp').onclick = () => { setArmed(armed === 'tp' ? null : 'tp'); }; $('pFiche').onclick = () => showTab('detail');
  } else if (sel.type === 'building') {
    const b = state.buildings.find((x) => x.id === sel.id); if (!b) return clearSel();
    const def = b.type === 'camp' ? { label: 'Camp', desc: 'point de départ de la colonie : stock commun et feu de camp' } : BUILD[b.type];
    const can = b.type !== 'camp';
    box.innerHTML = `<h3>🏠 ${esc(def.label)} #${b.id}${X}</h3><div class="sub">${esc(def.desc)}</div><div id="sA" style="margin-top:4px"></div>
      <div class="row2"><select id="whoSel">${whoOptions(lastWho)}</select><button id="sendGo" class="on"></button></div>
      <div class="row2">${!b.done ? '<button id="bFinish">🏗 Terminer d\'un coup</button>' : ''}${can ? '<button id="bRaze">🧹 Raser</button>' : ''}</div>`;
    $('whoSel').onchange = () => { lastWho = $('whoSel').value; };
    $('sendGo').onclick = () => { const who = $('whoSel').value; lastWho = who; const cur = state.buildings.find((x) => x.id === sel.id); if (!cur) return; orderFor(who, !cur.done ? { action: 'construct', id: cur.id, times: 5 } : WORKABLE.includes(cur.type) ? { action: 'work', at: cur.id, times: 4 } : { action: 'go', to: String(cur.id) }); };
    if ($('bFinish')) $('bFinish').onclick = () => { const cur = state.buildings.find((x) => x.id === sel.id); if (cur) { cur.progress; sim.godSpeedBuild(); flushFx(); } };
    if ($('bRaze')) $('bRaze').onclick = () => { if (confirm('Raser ce bâtiment ? (la moitié des matériaux est récupérée)')) { sim.godDemolish(sel.id); flushFx(); clearSel(); } };
  } else {
    const n = sim.map.nodes[sel.id]; const nl = NODE_LABEL[n.type] || [n.type, '']; 
    box.innerHTML = `<h3>${nl[0]}${X}</h3><div id="sA"></div><div class="sub">${['coal', 'iron', 'silver', 'gold'].includes(n.type) ? 'Il faut un outil dans le sac' + (n.type === 'silver' || n.type === 'gold' ? ' et une mine proche' : '') + '.' : ''}</div>
      <div class="row2"><select id="whoSel">${whoOptions(lastWho)}</select><button id="sendGo" class="on">Envoyer récolter</button></div>
      <div class="row2"><button id="nLight">⚡ Foudroyer</button><button id="nGrow">🌱 Faire repousser</button></div>`;
    $('whoSel').onchange = () => { lastWho = $('whoSel').value; };
    $('sendGo').onclick = () => { lastWho = $('whoSel').value; orderFor(lastWho, { action: 'gather', what: nl[1], times: 5 }); };
    $('nLight').onclick = () => { sim.godLightning(n.x, n.y); flushFx(); }; $('nGrow').onclick = () => { sim.godGrow(n.x, n.y, 1.5); flushFx(); };
  }
  $('selX').onclick = clearSel;
}
function updateSel() {
  if (!sel || !$('sA')) return;
  if (sel.type === 'agent') {
    const a = state.agents.find((x) => x.name === sel.id); if (!a) return clearSel();
    $('sA').textContent = `${a.thinking ? '💭 réfléchit…' : a.act || (a.state === 'idle' ? 'attend' : a.state)} · ${a.place}${a.sick ? ' · 🤒 malade' : ''}${a.blessed ? ' · 🌟 béni' : ''}`;
    $('sB').innerHTML = `<span>🍞 ${bar(a.sat, col(a.sat))}</span><span>⚡ ${bar(a.energy, '#6aa6e8')}</span><span>❤ ${bar(a.health, col(a.health))}</span><span>☺ ${bar(a.mood, '#c7a8ee')}</span>`;
    $('sS').textContent = a.bubble ? `💬 « ${a.bubble} »` : a.thought ? `💭 ${a.thought}` : '';
  } else if (sel.type === 'building') {
    const b = state.buildings.find((x) => x.id === sel.id); if (!b) return clearSel();
    $('sA').innerHTML = `${b.done ? '✅ Terminé' : `🚧 Chantier : <b>${Math.round(b.pct * 100)}%</b> ${bar(Math.round(b.pct * 100), '#e8b84a')}`}${b.by ? ` · lancé par ${esc(b.by)}` : ''}${b.workers.length ? `<div class="sub">Au travail : ${b.workers.map(esc).join(', ')}</div>` : ''}${b.occupants ? `<div class="sub">Habitants : ${b.occupants.map(esc).join(', ') || 'personne'}</div>` : ''}${b.type === 'camp' || b.type === 'storehouse' ? `<div class="sub">Stock : ${Object.entries(state.stock).filter(([, q]) => q > 0).map(([k, q]) => `${q} ${ITEM[k] || k}`).join(', ') || 'vide'}</div>` : ''}`;
    $('sendGo').textContent = !b.done ? '🔨 Envoyer construire' : WORKABLE.includes(b.type) ? '⚒ Envoyer travailler' : '🚶 Envoyer sur place';
  } else {
    const n = sim.map.nodes[sel.id]; $('sA').innerHTML = n.amt > 0 ? `Réserve : <b>${n.amt}/${n.max}</b> ${bar(Math.round(n.amt / n.max * 100), '#7fbf5a')}` : `Épuisé${n.regrow ? ' — repousse dans ' + Math.max(0, Math.round((n.regrow - sim.t) / 6)) + ' h' : ''}`;
  }
}
// ---------- objectifs, aide, minimap, bandeau de jour ----------
function openGoals() { if (!state) return; $('goalsList').innerHTML = goalsHTML(true); $('goalsM').hidden = false; }
$('btnGoals').onclick = openGoals; $('goal').onclick = openGoals; $('goalsClose').onclick = () => { $('goalsM').hidden = true; };
const closeHelp = () => { $('helpM').hidden = true; localStorage.setItem('agentsociety.help', '1'); };
$('btnHelp').onclick = () => { $('helpM').hidden = false; }; $('helpClose').onclick = closeHelp;
const MM = $('mini'), mctx = MM.getContext('2d'), MW = MM.width, MH = MM.height, sc = Math.min(MW / sim.map.W, MH / sim.map.H);
const TCOL = ['#6fa04a', '#3f7fa8', '#d8c88a', '#7a7a7a', '#9a7a50', '#7fb8c8'];
const base = document.createElement('canvas'); base.width = MW; base.height = MH; { const g = base.getContext('2d'); g.fillStyle = '#0f0b08'; g.fillRect(0, 0, MW, MH); for (let y = 0; y < sim.map.H; y++) for (let x = 0; x < sim.map.W; x++) { g.fillStyle = TCOL[sim.map.tiles[y][x]] || '#6fa04a'; g.fillRect(x * sc, y * sc, Math.ceil(sc), Math.ceil(sc)); } }
function drawMini() {
  mctx.drawImage(base, 0, 0);
  for (const n of sim.map.nodes) { if (n.amt <= 0 || n.type === 'gone') continue; mctx.fillStyle = { tree: '#2f6a2a', bush: '#8a3050', rock: '#555', coal: '#111', iron: '#d98a4a', silver: '#e8f0f8', gold: '#ffd24a' }[n.type]; mctx.fillRect(n.x * sc, n.y * sc, Math.max(1, sc * (n.type === 'tree' ? 0.8 : 1)), Math.max(1, sc * (n.type === 'tree' ? 0.8 : 1))); }
  for (const b of state.buildings) { mctx.fillStyle = b.done ? '#c8793a' : '#e8d8a0'; mctx.fillRect(b.x * sc, b.y * sc, b.w * sc, b.h * sc); }
  for (const a of state.agents) { mctx.fillStyle = a.name === selected ? '#ffd966' : '#fff'; mctx.fillRect(a.x * sc - 1, a.y * sc - 1, a.name === selected ? 4 : 3, a.name === selected ? 4 : 3); }
  const v = world.view, hw = v.dist * 0.9 * sc * 0.8, hh = v.dist * 0.55 * sc * 0.8; mctx.strokeStyle = '#ffd966'; mctx.lineWidth = 1.2; mctx.strokeRect(v.tgt.x * sc - hw, v.tgt.z * sc - hh, hw * 2, hh * 2);
}
MM.addEventListener('pointerdown', (e) => { const r = MM.getBoundingClientRect(); world.focusTile((e.clientX - r.left) / r.width * MW / sc, (e.clientY - r.top) / r.height * MH / sc); e.stopPropagation(); });
let lastDay = 0;
function dayBanner() { if (!state.agents.length && !dayBanner.over) { dayBanner.over = 1; toast('☠ Plus aucun colon. Touche 🔄 pour recommencer une colonie.', 'alert'); const b = $('banner'); b.textContent = '☠ Colonie éteinte'; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); } if (state.day !== lastDay) { if (lastDay) { const b = $('banner'); b.textContent = `Jour ${state.day}`; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); } lastDay = state.day; } if (state.goalsDone === state.goalsTotal && !localStorage.getItem('agentsociety.won')) { localStorage.setItem('agentsociety.won', '1'); const b = $('banner'); b.textContent = '🏆 Cité prospère !'; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); toast('🏆 Tous les objectifs sont atteints : ta colonie est une cité prospère. Continue à jouer !', 'goal'); } }

// ---------- démarrage ----------
$('btnReset').onclick = () => { $('settings').hidden = true; reset(); }; $('btnRestart').onclick = reset;
window.__game = { sim, world, get state() { return state; }, select };
refresh(); requestAnimationFrame(frame);
setTimeout(() => $('load').classList.add('off'), 900);
if (!cfg.apiKey && !cfg.skipKey) openSettings(); else if (!localStorage.getItem('agentsociety.help')) setTimeout(() => { $('helpM').hidden = false; }, 1200);
