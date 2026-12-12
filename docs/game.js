// Agent Society — colonie 3D : interface, boucle de simulation, réglages, mode dieu.
import { Sim } from './engine/sim.js';
import { createBrain, listModels, guessPrice } from './engine/brain.js';
import { ITEM, BUILD, EVENTS } from './engine/defs.js';
import { createWorld } from './view/world3d.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const bar = (v, col) => `<span class="bar"><i style="width:${v}%;background:${col}"></i></span>`;
const col = (v) => (v > 55 ? '#7fbf5a' : v > 28 ? '#e0a23a' : '#d4533f');
const REPC = { 'respecté': '#7fbf5a', suspect: '#e0803a', 'mal famé': '#d4533f' };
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
const save = () => { try { localStorage.setItem(LS_SAVE, JSON.stringify(sim.serialize())); } catch {} };
(function loop() { if (!sim.paused) { sim.step(); if (sim.t % 36 === 0) save(); } setTimeout(loop, cfg.tickMs / sim.speed); })();
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); }); addEventListener('pagehide', save);

let state = null, selected = null, lastEv = 0, logItems = [], armed = null;

// ---------- monde 3D ----------
let world = null;
try {
  world = createWorld({ canvas: $('map'), stage: $('stage'), overlay: $('ov'), map: sim.map, onPickAgent: (n) => select(n),
    onPickGround: (p) => { if (armed === 'tp' && p && selected) { const ok = sim.godTeleport(selected, p.x, p.y); toast(ok ? `✨ ${selected} est téléporté.` : 'Endroit inaccessible.', 'info'); armed = null; renderVillage(); } else if (selected && p) select(null); } });
} catch (e) { $('load').textContent = 'WebGL indisponible sur cet appareil : ' + e.message; throw e; }
$('zin').onclick = () => world.zoomBy(1.3); $('zout').onclick = () => world.zoomBy(1 / 1.3); $('zfit').onclick = () => world.fit();
function pull() {
  const s = sim.snapshot(); s.events = sim.events.filter((e) => e.id > lastEv).slice(-120);
  s.live = brain.live; s.model = brain.live ? brain.model : 'mode secours (sans clé)';
  const [pi, po] = guessPrice(brain.model); s.cost = (sim.stats.tokensIn * pi + sim.stats.tokensOut * po) / 1e6; return s;
}
function frame(t) { try { world.frame(t, state, selected); } catch (e) { if (!frame.err) { frame.err = 1; console.error(e); } } requestAnimationFrame(frame); }

// ---------- interface ----------
function showTab(t) { document.body.dataset.tab = t; document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.t === t)); if (t === 'log') { const l = $('log'); l.scrollTop = l.scrollHeight; } if (t === 'market') renderVillage(true); }
$('tabs').onclick = (e) => { const t = e.target.dataset.t; if (t) showTab(t); };
showTab('list');
function select(name) { selected = name; world.follow(name); if (name && isMobile()) showTab('detail'); renderSide(); renderLog(true); }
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
    $('gHeal').onclick = () => { sim.godHeal(a.name); toast(`💖 ${a.name} est soigné.`, 'info'); };
    $('gTp').onclick = () => { armed = armed === 'tp' ? null : 'tp'; if (armed && isMobile()) toast('Touche un endroit de la carte.', 'info'); renderSide(); };
  }
  renderVillage();
  if (document.body.dataset.tab === 'links' || !isMobile()) renderLinks();
}
const EV_BTN = ['storm', 'festival', 'caravan', 'wolf', 'blight', 'harvest', 'rumor'];
let godBuilt = false;
function renderVillage(force) {
  const s = state, d = s.dayStats, bs = s.buildings.filter((b) => b.type !== 'camp');
  const dyn = `<div class="sec"><h4>Colonie · ${esc(s.level)}</h4><div class="res-row">${Object.entries(s.stock).filter(([, q]) => q > 0).map(([k, q]) => `<span class="chip">${RICON[k] || ''} ${q} ${ITEM[k] || k}</span>`).join('') || '<span class="sub">Entrepôt vide.</span>'}</div><div class="sub">Lits : ${s.beds} · habitants : ${s.agents.length}</div></div>
    <div class="sec"><h4>Bâtiments (${bs.filter((b) => b.done).length}/${bs.length})</h4>${bs.map((b) => `<span class="chip ${b.done ? '' : 'z'}">${esc(BUILD[b.type].label)}${b.done ? '' : ' ' + Math.round(b.pct * 100) + '%'}</span>`).join('') || '<span class="sub">Aucun pour l\'instant.</span>'}</div>
    <div class="sec"><h4>Météo et événements</h4><span class="chip">${s.weather === 'orage' ? '⛈ Orage' : '☀️ Temps clair'}</span>${s.active.map((e) => `<span class="chip ev-on">${e.icon} ${esc(e.label)} <small>→ ${e.until}</small></span>`).join('')}</div>
    <div class="sec"><h4>Aujourd'hui</h4><span class="chip">${d.talks} 💬</span><span class="chip">${d.trades} 🤝</span><span class="chip">${d.gifts} 🎁</span><span class="chip">${d.built} 🏗</span><span class="chip ${d.crimes ? 'e' : ''}">${d.crimes} 🦹</span><span class="chip ${d.fights ? 'e' : ''}">${d.fights} 💢</span></div>
    ${s.board.length ? `<div class="sec"><h4>Panneau d'affichage</h4>${s.board.map((m) => `<div class="sub">${esc(typeof m === 'string' ? m : m.text || JSON.stringify(m))}</div>`).join('')}</div>` : ''}
    ${s.offers.length ? `<div class="sec"><h4>Offres en cours</h4>${s.offers.map((o) => `<div>#${o.id} ${esc(o.from)} → ${esc(o.to)} : ${esc(o.give)} contre ${esc(o.want)}</div>`).join('')}</div>` : ''}`;
  const m = $('market');
  if (!godBuilt || force) {
    godBuilt = true;
    m.innerHTML = `<div id="dyn"></div><div class="sec god"><h4>⚡ Mode dieu</h4>
      <div class="godgrid" style="margin-bottom:6px"><button id="gSun">☀️ Beau temps</button><button id="gStorm">⛈ Orage</button><button id="gSummon">🧑 Faire venir un colon</button><button id="gFinish">🏗 Finir les chantiers</button><button id="gHealAll">💖 Soigner tous</button></div>
      <div class="godgrid" style="margin-bottom:6px"><select id="gItem">${Object.keys(ITEM).map((k) => `<option value="${k}">${RICON[k] || ''} ${ITEM[k]}</option>`).join('')}</select><input id="gQty" type="number" value="10" min="1" max="200" inputmode="numeric"><button id="gGift">🎁 Don du ciel</button></div>
      <div class="godgrid" style="margin-bottom:6px"><select id="gBuild">${Object.keys(BUILD).map((k) => `<option value="${k}">${BUILD[k].label}</option>`).join('')}</select><button id="gMiracle">🪄 Faire surgir (miracle)</button></div>
      <div class="sub">Événements</div><div class="evbtns godgrid">${EV_BTN.map((k) => `<button data-ev="${k}">${EVENTS[k].icon} ${EVENTS[k].label}</button>`).join('')}</div>
      <div class="sub" style="margin-top:6px">Pour parler à un colon ou le téléporter : choisis-le puis ouvre sa fiche.</div></div>`;
    const bind = (id, fn) => ($(id).onclick = fn);
    bind('gSun', () => sim.godWeather('clair')); bind('gStorm', () => sim.godWeather('orage'));
    bind('gSummon', () => toast(sim.godSummon() ? '🧑 Un nouveau colon arrive.' : 'Pas assez de lits ou de vivres.', 'info'));
    bind('gFinish', () => sim.godSpeedBuild()); bind('gHealAll', () => { sim.godHeal(); toast('💖 Tout le monde est soigné.', 'info'); });
    bind('gGift', () => sim.godGift($('gItem').value, Math.max(1, Math.min(200, Number($('gQty').value) || 10))));
    bind('gMiracle', () => { const r = sim.godBuild($('gBuild').value); if (r === false) toast('Impossible de poser ce bâtiment (limite atteinte ou pas de place).', 'info'); });
    m.querySelectorAll('[data-ev]').forEach((b) => (b.onclick = () => { if (!sim.triggerEvent(b.dataset.ev)) toast('Déjà en cours ou impossible.', 'info'); }));
  }
  setHTML($('dyn'), dyn);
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
    state = s; renderTop(); renderHud();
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
$('btnReset').onclick = () => { $('settings').hidden = true; if (!confirm('Effacer cette colonie et en recommencer une nouvelle ?')) return; localStorage.removeItem(LS_SAVE); sim.paused = true; location.reload(); };

// ---------- démarrage ----------
window.__game = { sim, world, get state() { return state; }, select };
refresh(); requestAnimationFrame(frame);
setTimeout(() => $('load').classList.add('off'), 900);
if (!cfg.apiKey && !cfg.skipKey) openSettings();
