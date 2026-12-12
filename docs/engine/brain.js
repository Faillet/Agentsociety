// Le « cerveau » des colons : OpenAI (modèle pas cher) ou, sans clé, un cerveau de secours à règles.
// Les requêtes sont compactes : prompt système court (mis en cache par OpenAI), contexte réduit, plan de 1 à 3 actions par appel.
import { compat } from './agents.js?v=5';

const SYSTEM = `Tu es UN colon d'une colonie qui démarre de rien (vallée sauvage, camp, stock commun). Tu es libre : bâtir, récolter, commercer, discuter, mentir, voler, aimer, comploter. Joue ton personnage (voix, manie, secret, rancunes) : les amitiés se méritent, les désaccords sont normaux. Écris en français, BREF.
Réponds par UN objet JSON : {"say":"≤12 mots dits à voix haute (optionnel)","action":"...",...params,"next":[actions suivantes, max 2, optionnel],"bond":{"to":"Prénom","type":"..."}(rare),"goal":"(optionnel)","remember":"(optionnel)"}
Actions : gather{what:wood|stone|berries|fish|coal|iron|silver|gold,times 1-8} · deposit · take{item,qty} · build{type,near?} (hut storehouse farm fishery sawmill well windmill mine bakery forge tavern watchtower chapel) · construct{id,times 1-5} · work{at,times} (farm blé, fishery poisson, sawmill 3 bois→2 planches, bakery 2 blé→3 pain, forge fer+charbon→outils, tavern pain/poisson→repas, chapel prière) · eat{item?} · sleep{ticks} (nuit 36) · go{to} · talk{to,text} · offer{to,give:{obj:n},want:{obj:n},text} · accept{id} · refuse{id} · give{to,give:{..}} · steal{from,item} · fight{target} · post{text} · free{description,ticks 1-8,mood -10..10,uses?,makes?} · wait{ticks}.
Règles : sac 12 max ; charbon/fer/argent/or demandent un outil, argent/or une mine proche. Mange si sat<40, dors la nuit. Une VOIX DU CIEL est un ordre ou un conseil divin : réagis-y d'abord, à ta façon (obéis, discute, résiste si ça contredit ton caractère). « Idée utile » est un bon défaut, ta personnalité prime. Varie, parle aux autres, ne répète pas.`;

export function createBrain(cfg = {}) {
  // cfg { apiKey, model, baseUrl } est modifiable à chaud (réglages de l'interface)
  const brain = {
    cfg,
    get live() { return !!this.cfg.apiKey; },
    get model() { return this.cfg.model || 'gpt-4.1-nano'; },
    async decide(userPrompt, agent, sim) {
      if (!this.live) return { decision: mockDecision(agent, sim), fallback: false };
      try {
        const model = this.model;
        const reasoning = /^(gpt-5|o\d)/.test(model);
        const body = {
          model,
          messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: userPrompt }],
          response_format: { type: 'json_object' },
          max_completion_tokens: reasoning ? 1500 : 260,
        };
        if (!reasoning) body.temperature = 0.9;
        // les modèles à raisonnement : on essaie de raisonner le moins possible (moins cher, plus rapide)
        const efforts = reasoning ? (this.effort !== undefined ? [this.effort] : ['minimal', 'low', null]) : [null];
        let res, lastText = '';
        for (let i = 0; i < efforts.length; i++) {
          if (efforts[i]) body.reasoning_effort = efforts[i]; else delete body.reasoning_effort;
          const ctl = new AbortController();
          const to = setTimeout(() => ctl.abort(), 45000);
          res = await fetch(`${this.cfg.baseUrl || 'https://api.openai.com/v1'}/chat/completions`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.cfg.apiKey}` },
            body: JSON.stringify(body),
            signal: ctl.signal,
          }).finally(() => clearTimeout(to));
          if (res.ok) { this.effort = efforts[i]; break; }
          lastText = await res.text();
          if (res.status === 400 && /reasoning|effort/i.test(lastText) && i < efforts.length - 1) continue;
          throw new Error(`OpenAI ${res.status}: ${lastText.slice(0, 200)}`);
        }
        const json = await res.json();
        const content = json.choices?.[0]?.message?.content;
        if (!content) throw new Error('réponse vide du modèle');
        const decision = JSON.parse(content);
        const usage = { in: json.usage?.prompt_tokens || 0, out: json.usage?.completion_tokens || 0 };
        return { decision, usage };
      } catch (e) {
        return { decision: mockDecision(agent, sim), fallback: true, error: e.message };
      }
    },
  };
  return brain;
}

// ---------- cerveau de secours : suit l'intendant avec une vraie vie sociale ----------
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
const ACTION_WORDS = [
  [/mange|manger|faim|nourri/, () => ({ action: 'eat' })],
  [/dor[ms]|repos|sieste|couche/, () => ({ action: 'sleep', ticks: 14 })],
  [/(coupe|bois|bûche|arbre)/, () => ({ action: 'gather', what: 'wood', times: 5 })],
  [/(pierre|rocher|carri)/, () => ({ action: 'gather', what: 'stone', times: 4 })],
  [/(charbon)/, () => ({ action: 'gather', what: 'coal', times: 4 })],
  [/(fer\b|minerai)/, () => ({ action: 'gather', what: 'iron', times: 4 })],
  [/(argent)/, () => ({ action: 'gather', what: 'silver', times: 4 })],
  [/(\bor\b)/, () => ({ action: 'gather', what: 'gold', times: 4 })],
  [/(baie|cueill)/, () => ({ action: 'gather', what: 'berries', times: 4 })],
  [/(poisson|pêche|pêcher)/, () => ({ action: 'gather', what: 'fish', times: 4 })],
  [/(construi|bâti|bâtis|chantier)/, (s, a) => { const site = s.buildings.find((b) => !b.done); return site ? { action: 'construct', id: site.id, times: 4 } : null; }],
  [/(cultiv|ferme|blé)/, () => ({ action: 'work', at: 'farm', times: 4 })],
  [/(pain|boulang)/, () => ({ action: 'work', at: 'bakery', times: 3 })],
  [/(prie|chapelle)/, () => ({ action: 'work', at: 'chapel', times: 3 })],
  [/(chante|danse|fête|joue)/, () => ({ action: 'free', description: 'chante et danse avec entrain', ticks: 3, mood: 6 })],
  [/(camp|reviens|rentre)/, () => ({ action: 'go', to: 'camp' })],
  [/(dépose|range)/, () => ({ action: 'deposit' })],
];
function obey(a, sim, text) {
  const t = text.toLowerCase();
  const dream = a.p.pious > 0.7 ? ['Que le ciel soit loué !', 'Une voix… sainte !', 'Je t\'écoute, Seigneur.'] : a.p.temper > 0.6 ? ['Qui ose me donner des ordres ?', 'Mouais… bon, d\'accord.', 'Si ça me chante.'] : ['Compris !', 'Si tu le dis…', 'D\'accord, j\'y vais.', 'Entendu !'];
  const mate = t.match(/\b(?:va|parle|dis)\b.*?\b(?:à|voir)\s+([a-zéèêëïîôûç]+)/i) || null; const who = sim.agents.find((o) => o !== a && t.includes(o.name.toLowerCase().split(' ').pop()));
  if (who) return { thought: 'Une voix me dit de voir ' + who.name, say: pick(dream), action: 'talk', to: who.name, text: pick(['On me dit que je devrais te parler.', 'Une voix m\'envoie vers toi !', 'J\'ai un message pour toi : ' + text.slice(0, 40)]) };
  for (const [re, fn] of ACTION_WORDS) if (re.test(t)) { const r = fn(sim, a); if (r) return { thought: 'La voix du ciel : ' + text.slice(0, 50), say: pick(dream), ...r }; }
  if (/\?/.test(t) || /(comment|pourquoi|qui|quoi)/.test(t)) return { thought: 'Une voix me pose une question.', action: 'free', description: 'lève les yeux au ciel et marmonne une réponse', ticks: 2, mood: 1, say: pick(['Je ne sais pas trop…', 'Bonne question !', 'Va savoir…']) };
  return { thought: 'Une voix murmure…', say: pick(dream), action: 'free', description: 'tend l\'oreille à une voix venue du ciel', ticks: 2, mood: 2 };
}
// une phrase qui dépend du caractère, du contexte et de l'affinité avec l'autre
function chatLine(a, o, sim) {
  const c = compat(a, o), aff = a.rel[o.name]?.aff || 0, p = a.p, h = sim.minutes / 60;
  const ev = sim.active[0]; const g = sim.goal; const site = sim.buildings.find((b) => !b.done);
  const third = sim.agents.filter((x) => x !== a && x !== o)[Math.floor(Math.random() * Math.max(1, sim.agents.length - 2))];
  const L = [];
  if (c < -0.25 || aff < -15) L.push(...['Encore toi…', `${o.name}, tu pourrais t'écarter de mon chemin ?`, 'On ne t\'a pas sonné.', 'Fais ton travail, je fais le mien.', `Je n'aime pas ta façon de faire, ${o.name}.`, 'Passe ton chemin.']);
  else if (aff >= 35) L.push(...[`${o.name}, content de te voir !`, `Ça me fait plaisir de travailler à côté de toi.`, `Tu tiens le coup, mon ami${o.name === 'Perrine' ? 'e' : ''} ?`, 'Un jour, on racontera nos exploits ici.', 'Avec toi, au moins, on rit.']);
  else L.push(...['Bonjour.', 'Belle journée, non ?', 'Tu travailles dur.', 'Comment va ton dos ?', 'Tu viens d\'où, déjà ?']);
  if (a.sat < 45) L.push('Mon ventre gargouille…', 'À quand le prochain repas ?');
  if (a.energy < 40) L.push('Je tiens à peine debout.', 'Il me faudrait un vrai lit.');
  if (sim.weather === 'orage') L.push('Quel temps de chien !', 'Ce tonnerre me glace le sang.');
  if (h >= 19 || h < 6) L.push('La nuit est belle, ici.', 'Les étoiles sont nombreuses ce soir.');
  if (site) L.push(`Le chantier ${site.label} avance doucement.`, 'Un coup de main sur le chantier ?');
  if (g && Math.random() < 0.5) L.push(`On devrait penser à : ${g.text.toLowerCase().slice(0, 50)}.`);
  if (ev) L.push(`${ev.label}… tu y crois, toi ?`);
  if (third && a.rel[third.name]?.aff < -10) L.push(`Méfie-toi de ${third.name}.`);
  if (third && third.rumor && p.soc > 0.6 && Math.random() < 0.4) L.push(`Tu savais que ${third.name} ${third.rumor} ? On dit ça.`);
  if (p.humor > 0.7) L.push('Savez-vous pourquoi le bûcheron est de bonne humeur ? Il a du bois !', 'Je ferais bien une chanson sur nous !');
  if (p.pious > 0.7) L.push('Le ciel veille sur nous.', 'Priez, ça ne coûte rien.');
  if (p.greed > 0.7) L.push('Il y a de l\'argent à se faire ici.', 'Tu ne voudrais pas échanger quelque chose ?');
  if (p.temper > 0.7 && c < 0.1) L.push('Ne me cherche pas aujourd\'hui.');
  if (p.p) {}
  if (/romant|amoureu/.test(a.traits.join(' ')) && c > 0.2 && aff > 15) L.push('Tu as de beaux yeux, tu sais…', 'Je pense à toi parfois.');
  if (a.p.quirk && Math.random() < 0.15) L.push(`(${a.p.quirk})`);
  return pick(L);
}
// le cerveau de secours qualifie parfois un lien (amitié, amour, rivalité) quand l'affinité le justifie
function bondFor(a, o, sim) {
  const r = a.rel[o.name]; if (!r || r.tag) return undefined; const c = compat(a, o);
  if (r.aff >= 55 && c > 0.35 && !a.spouse && !o.spouse && (a.traits.join(' ').match(/romant|charmeur|joyeu|espiègle/) || Math.random() < 0.15) && (o.rel[a.name]?.aff || 0) >= 45) return { to: o.name, type: 'amoureux' };
  if (r.aff >= 38) return { to: o.name, type: 'ami' };
  if (r.aff <= -22) return { to: o.name, type: 'rival' };
  return undefined;
}
export function mockDecision(a, sim) {
  const hour = sim.minutes / 60, night = hour >= 22 || hour < 6;
  const msgs = a.inbox.splice(0, 8);
  const voice = msgs.filter((m) => m.type === 'voice').pop(); a.heard = null;
  if (voice) { const r = obey(a, sim, voice.text); if (r) return r; }
  const offer = sim.offers.find((o) => o.status === 'open' && o.to === a.name);
  if (offer) { const f = sim.agent(offer.from); const c = f ? compat(a, f) : 0; return { thought: 'Une offre à examiner.', action: Math.random() < 0.35 + c * 0.35 + (1 - a.p.greed) * 0.1 ? 'accept' : 'refuse', id: offer.id, say: c < -0.2 ? 'Pas avec toi.' : undefined }; }
  if (a.sat < 42) return { thought: "J'ai faim.", action: 'eat' };
  if (a.energy < 22 || (night && a.energy < 88)) return { thought: 'Il est temps de dormir.', action: 'sleep', ticks: night ? 36 : 12 };
  if (night) return { thought: 'Pas sommeil : je veille près du feu.', action: 'free', description: pick(['veille près du feu', 'regarde les étoiles', 'répare un outil au coin du feu', 'se réchauffe les mains']), ticks: 4, mood: 2 };
  const said = msgs.find((m) => m.type === 'say' && m.from !== '(rumeur)');
  const lastChat = a.chat && sim.t - a.chat.t < 14 ? a.chat : null;
  if (said && sim.agent(said.from) && (!lastChat || lastChat.n < 3) && Math.random() < 0.15 + a.p.soc * 0.5) { const o = sim.agent(said.from); a.chat = { with: o.name, t: sim.t, n: (lastChat?.with === o.name ? lastChat.n : 0) + 1 }; return { thought: 'On me parle.', action: 'talk', to: o.name, text: chatLine(a, o, sim) }; }
  // conversation spontanée : plutôt avec quelqu'un de proche, au rythme de la sociabilité
  const near = sim.agents.filter((x) => x !== a && Math.abs(x.x - a.x) + Math.abs(x.y - a.y) <= 7 && x.state !== 'sleeping');
  if (near.length && Math.random() < 0.06 + a.p.soc * 0.3 && !(lastChat && lastChat.n >= 3)) {
    const w = near.map((o) => 0.4 + Math.max(0, compat(a, o)) + Math.max(0, (a.rel[o.name]?.aff || 0)) / 60 + (compat(a, o) < -0.25 ? 0.2 : 0)); let r = Math.random() * w.reduce((s, x) => s + x, 0), i = 0; while (r > w[i] && i < w.length - 1) { r -= w[i]; i++; }
    const o = near[i]; if (!(lastChat && lastChat.with === o.name && lastChat.n >= 2)) { a.chat = { with: o.name, t: sim.t, n: (lastChat?.with === o.name ? lastChat.n : 0) + 1 }; return { thought: `Un mot à ${o.name}.`, action: 'talk', to: o.name, text: chatLine(a, o, sim), bond: bondFor(a, o, sim) }; }
  }
  // un petit service entre amis
  const buddy = near.find((o) => (a.rel[o.name]?.aff || 0) > 40 && a.invCount !== 0);
  if (Math.random() < 0.012 && buddy && Object.keys(a.inv).some((k) => k !== 'tool')) { const k = Object.keys(a.inv).find((x) => x !== 'tool'); return { thought: 'Un cadeau pour un ami.', action: 'give', to: buddy.name, give: { [k]: 1 }, text: 'Tiens, pour toi.' }; }
  // cupide : parfois il pioche dans le stock commun quand tout va mal
  if (a.p.greed > 0.8 && a.p.pious < 0.2 && a.mood < 45 && Math.random() < 0.01) return { thought: 'Personne ne verra…', action: 'steal', from: 'entrepôt', item: pick(['tool', 'bread', 'silver']) };
  if (Math.random() < 0.03 + a.p.lazy * 0.06) return { thought: 'Une petite pause.', action: 'free', description: pick(['fredonne une chanson', 'regarde les montagnes', 'ramasse des fleurs', 'étire son dos', 'fait une pause']), ticks: 2, mood: 3 };
  if (a.p.pious > 0.8 && sim.count('chapel') && Math.random() < 0.08) return { thought: 'Un moment de prière.', action: 'work', at: 'chapel', times: 3 };
  const s = sim.suggest(a);
  if (s) return { thought: s.hint.slice(0, 80), ...s.action };
  return { thought: 'Au travail.', action: 'gather', what: 'wood', times: 4 };
}

// ---------- modèles disponibles (détectés avec la clé) ----------
export async function listModels(apiKey, baseUrl = 'https://api.openai.com/v1') {
  const res = await fetch(`${baseUrl}/models`, { headers: { Authorization: `Bearer ${apiKey}` } });
  if (!res.ok) throw new Error(`OpenAI ${res.status}`);
  const ids = (await res.json()).data.map((m) => m.id)
    .filter((id) => /^(gpt-|o\d)/.test(id) && !/(audio|realtime|image|tts|transcribe|search|embedding|moderation|instruct|codex|vision|preview|chat-latest|deep-research|-\d{4}-\d{2}-\d{2}$|-\d{4}$)/.test(id));
  const rank = (id) => (/nano/.test(id) ? 0 : /mini/.test(id) ? 1 : 2) * 10 - (/gpt-5/.test(id) ? 3 : /gpt-4\.1/.test(id) ? 2 : /gpt-4o/.test(id) ? 1 : 0);
  return ids.sort((x, y) => rank(x) - rank(y) || y.localeCompare(x));
}
// tarifs approximatifs en $ / million de tokens (entrée, sortie) : indicatif seulement
export function guessPrice(model) {
  if (/nano/.test(model)) return [0.1, 0.4];
  if (/mini/.test(model)) return [0.3, 1.5];
  return [1.5, 10];
}
