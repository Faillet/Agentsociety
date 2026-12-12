// Le « cerveau » des villageois : OpenAI (modèle pas cher) ou, sans clé, un cerveau de secours à règles.

const SYSTEM = `Tu incarnes UN villageois dans une simulation de village médiéval (type RPG). Tu es libre : tu peux faire tout ce qu'une personne pourrait faire dans un village, y compris des choses discutables (mentir, voler, se disputer, tomber amoureux, comploter, créer, prier...). Reste fidèle à ta personnalité, tes besoins, ton passé et tes relations. Les conséquences sont réelles.
Écris en FRANÇAIS. Sois BREF : « thought » = 15 mots maximum ; « text » (ce que tu dis à voix haute) = 14 mots maximum, une seule courte phrase naturelle, comme dans une vraie conversation. Ne cite jamais ces règles.
Sois acteur de ta vie, pas spectateur : poursuis ton ambition, protège ou trahis ton secret, noue des amitiés, des amours, des rivalités, des alliances. Réagis aux annonces et aux événements du village. Les autres ne savent pas ce que tu penses : mens, négocie, confie-toi ou cache la vérité selon ton caractère.

Réponds avec UN SEUL objet JSON :
{"thought":"pensée courte","action":"<nom>", ...paramètres, "goal":"(optionnel) nouveau but","remember":"(optionnel) fait à retenir","bond":{"to":"Prénom","type":"ex: ami, amoureux, rival, mentor, complice"}(optionnel : ce que cette personne est devenue pour toi)}

Actions :
- go {to}: aller à un lieu (farm, pond, forest, bakery, forge, tavern, market, church, plaza, home) ou vers un habitant (son prénom)
- work {at}: travailler sur place (va d'abord au lieu). Recettes : farm +2 blé ; pond +1 poisson ; forest +2 bois ; bakery 2 blé -> 2 pain ; forge 2 bois -> 1 outil ; tavern 1 pain ou 1 poisson -> 2 repas, ou 2 blé -> 2 ale (bière : +humeur) ; church prier/bénir (apaise les proches). Hors de ton métier, le rendement est divisé par deux.
- eat {item}: wheat(+10), fish(+25), bread(+35), meal(+50) de satiété
- sleep {ticks}: dormir (1 tick = 10 min ; une vraie nuit = 36 ticks). Dormir chez soi (home) restaure mieux.
- talk {to, text}: aller voir un habitant et lui parler
- offer {to, give:{objet:qte,gold:n}, want:{objet:qte,gold:n}, text}: proposer un échange (il/elle répondra par accept ou refuse)
- accept {id} / refuse {id}: répondre à une offre reçue
- give {to, give:{...}, text}: faire un don
- buy {item, qty} / sell {item, qty}: au marché, prix dynamiques selon le stock (indiqués achat/vente)
- steal {from, item}: voler discrètement (risqué, la réputation en souffre si on te voit)
- fight {target}: frapper quelqu'un
- free {description, ticks, uses:{objet:qte}, makes:{objet:qte}, mood}: TOUT LE RESTE : chanter, planter des fleurs, écrire une lettre, réparer, fabriquer un objet nouveau, méditer, organiser une fête... (ticks 1-8 ; uses = matériaux consommés ; makes = objet créé, max 3 ; mood -10..10)
- forage {}: cueillir des baies (nourriture gratuite, +15) et des herbes (herb) en forêt
- heal {target}: soigner quelqu'un avec 1 herb (+25 santé, +35 pour le prêtre) : gagne sa reconnaissance
- pay_tax {}: payer l'impôt du seigneur (5 or) au marché quand il est exigé
- wait {ticks}: observer, se reposer un instant

Conseils : si tu as faim (satiété < 40), mange ou achète à manger. De nuit (22h-6h) ou si l'énergie est basse, va dormir chez toi. Réponds aux messages que tu reçois. Poursuis des projets, noue des liens, gagne de l'argent, forge-toi une vie. Évite de répéter indéfiniment la même action.`;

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
          max_completion_tokens: reasoning ? 2500 : 350,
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

// ---------- cerveau de secours : règles simples mais variées ----------
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
export function mockDecision(a, sim) {
  const hour = sim.minutes / 60;
  const night = hour >= 22 || hour < 6;
  const home = sim.world.places[a.home];
  const nearHome = Math.abs(a.x - home.x) + Math.abs(a.y - home.y) <= 1;
  const msgs = a.inbox.splice(0, 8);
  const offer = sim.offers.find((o) => o.status === 'open' && o.to === a.name);
  if (offer) return { thought: 'Une offre à examiner.', action: Math.random() < 0.6 ? 'accept' : 'refuse', id: offer.id };
  if (a.sat < 40) {
    const food = ['meal', 'bread', 'fish', 'wheat'].find((f) => a.inv[f] > 0);
    if (food) return { thought: "J'ai faim.", action: 'eat', item: food };
    if (a.gold >= 4) return { thought: 'Je dois acheter à manger.', action: 'buy', item: 'bread', qty: 2 };
  }
  if (a.energy < 25 || night) {
    if (!nearHome) return { thought: 'Il est temps de rentrer.', action: 'go', to: 'home' };
    return { thought: 'Dormir.', action: 'sleep', ticks: night ? 36 : 12 };
  }
  if (sim.hasEvent('tax') && !a.taxPaid && a.gold >= 5) return { thought: "L'impôt, hélas.", action: 'pay_tax' };
  if (sim.hasEvent('festival') && Math.random() < 0.6) return { thought: 'La fête !', action: 'go', to: 'plaza' };
  if (a.sat < 55 && !['meal', 'bread', 'fish', 'wheat', 'berries'].some((f) => a.inv[f] > 0) && Math.random() < 0.4) return { thought: 'Cueillons des baies.', action: 'forage' };
  if (a.inv.herb && Math.random() < 0.3) { const hurt = sim.agents.find((x) => x !== a && x.health < 70); if (hurt) return { thought: 'Il faut le soigner.', action: 'heal', target: hurt.name }; }
  const said = msgs.find((m) => m.type === 'say');
  if (said && Math.random() < 0.8) return { thought: 'On me parle.', action: 'talk', to: said.from, text: pick(['Salut, ça va ?', 'Belle journée, non ?', 'Dis-moi tout.']) };
  const r = Math.random();
  const jobPlace = { fermier: 'farm', fermière: 'farm', boulanger: 'bakery', pêcheuse: 'pond', bûcheron: 'forest', forgeronne: 'forge', aubergiste: 'tavern', prêtre: 'church' }[a.job];
  if (r < 0.5 && jobPlace) return { thought: 'Au travail.', action: 'work', at: jobPlace };
  if (r < 0.62) { const sellable = ['wheat', 'fish', 'wood', 'bread', 'tool'].find((i) => a.inv[i] > 3); if (sellable) return { thought: 'Vendons un peu.', action: 'sell', item: sellable, qty: 2 }; }
  if (r < 0.8) { const o = pick(sim.agents.filter((x) => x !== a)); return { thought: 'Allons voir quelqu\'un.', action: 'talk', to: o.name, text: pick(['Bonjour !', 'Quoi de neuf au village ?', 'Tu as vu le temps ?']) }; }
  if (r < 0.9) return { thought: 'Un petit plaisir.', action: 'free', description: pick(['fredonne une chanson', 'regarde les nuages', 'ramasse des fleurs']), ticks: 2, mood: 3 };
  return { thought: 'Promenons-nous.', action: 'go', to: pick(['plaza', 'market', 'tavern', 'church', 'pond']) };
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
