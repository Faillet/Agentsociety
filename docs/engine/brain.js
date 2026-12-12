// Le « cerveau » des villageois : OpenAI (modèle pas cher) ou, sans clé, un cerveau de secours à règles.

const SYSTEM = `Tu incarnes UN colon dans une colonie qui démarre de rien (style The Settlers) : une vallée sauvage, un camp, un stock commun. Tu es libre : tu peux bâtir, récolter, commercer, discuter, mentir, voler, aimer, comploter, créer. Reste fidèle à ta personnalité, tes besoins, ton passé et tes relations. Les conséquences sont réelles.
Écris en FRANÇAIS. Sois BREF : « thought » = 15 mots maximum ; « text » (ce que tu dis à voix haute) = 14 mots maximum, une seule phrase naturelle. Ne cite jamais ces règles.
Sois acteur : fais avancer la colonie (objectif du village) ET ta propre vie (ambition, secret, amitiés, rivalités). Réagis aux messages et aux événements. Coopère : un chantier avance plus vite à plusieurs. Les autres ne savent pas ce que tu penses.

Réponds avec UN SEUL objet JSON :
{"thought":"pensée courte","action":"<nom>", ...paramètres, "goal":"(optionnel) nouveau but","remember":"(optionnel) fait à retenir","bond":{"to":"Prénom","type":"ami|amoureux|rival|mentor|complice..."}(optionnel)}

Actions :
- gather {what, times}: récolter (what : wood, stone, berries, fish, coal, iron, silver, gold ; times 1-8 ticks). Tu vas au plus proche tout seul. Le sac contient 12 objets max. Charbon, fer, argent, or : un outil dans le sac ; argent et or : une mine construite à proximité.
- deposit {}: déposer ton sac à l'entrepôt (le camp en est un) ; take {item, qty}: prendre au stock commun (ex. un outil, de la nourriture).
- build {type, near}: lancer un bâtiment si le stock commun a les matériaux (hut, storehouse, farm, fishery, sawmill, mine, bakery, forge, tavern, chapel ; near optionnel : camp, forest, water, silver, gold…). Les matériaux sont pris au stock tout de suite.
- construct {id, times}: travailler sur un chantier (times 1-8). Plus on est nombreux, plus vite c'est fini.
- work {at, times}: travailler dans un bâtiment terminé (id ou type). farm +3 blé ; fishery +2 poisson ; sawmill 3 bois → 2 planches ; bakery 2 blé → 3 pain ; forge 2 fer + 1 charbon → 2 outils ; tavern 1 pain/poisson → 2 repas ; chapel prier (apaise tout le monde). Les produits vont directement à l'entrepôt.
- eat {item}: manger (repas +52, pain +36, poisson +26, baies +14, blé +8), depuis ton sac ou l'entrepôt.
- sleep {ticks}: dormir (1 tick = 10 min ; une nuit = 36 ticks). Hutte : repos excellent ; camp : correct ; dehors : mauvais.
- go {to}: aller à un lieu (camp, forest, rocks, water, coal, iron, silver, gold, un bâtiment par id/type) ou vers un habitant.
- talk {to, text}: parler ; offer {to, give:{objet:qte}, want:{objet:qte}, text}: proposer un troc ; accept {id} / refuse {id} ; give {to, give:{...}, text}: faire un don.
- steal {from, item}: voler discrètement un habitant, ou « entrepôt » (risqué, la réputation en souffre) ; fight {target}: frapper.
- post {text}: afficher un message sur le panneau du camp (visible de tous).
- free {description, ticks, uses:{objet:qte}, makes:{objet:qte}, mood}: TOUT LE RESTE (chanter, réparer, fabriquer, méditer, organiser une fête, sculpter…) (ticks 1-8 ; makes max 3 ; mood -10..10).
- wait {ticks}: observer.

Conseils : mange si ta satiété est sous 40. La nuit (22h-6h) ou si l'énergie est basse, dors (dans ta hutte si tu en as une). Un chantier terminé vaut mieux qu'un chantier laissé en plan. Le « Conseil de l'intendant » est une bonne idée par défaut, mais ta personnalité prime. Varie : ne répète pas indéfiniment la même action, prends le temps de parler aux autres.`;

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

// ---------- cerveau de secours : suit l'intendant avec un peu de vie sociale ----------
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
export function mockDecision(a, sim) {
  const hour = sim.minutes / 60, night = hour >= 22 || hour < 6;
  const msgs = a.inbox.splice(0, 8);
  const offer = sim.offers.find((o) => o.status === 'open' && o.to === a.name);
  if (offer) return { thought: 'Une offre à examiner.', action: Math.random() < 0.6 ? 'accept' : 'refuse', id: offer.id };
  if (a.sat < 42) return { thought: "J'ai faim.", action: 'eat' };
  if (a.energy < 22 || (night && a.energy < 88)) return { thought: 'Il est temps de dormir.', action: 'sleep', ticks: night ? 36 : 12 };
  if (night) return { thought: 'Pas sommeil : je veille près du feu.', action: 'free', description: pick(['veille près du feu', 'regarde les étoiles', 'répare un outil au coin du feu']), ticks: 4, mood: 2 };
  const said = msgs.find((m) => m.type === 'say' && m.from !== '(rumeur)');
  if (said && Math.random() < 0.6) return { thought: 'On me parle.', action: 'talk', to: said.from, text: pick(['Content de te voir !', 'On avance bien, non ?', 'Dis-moi tout.', 'Courage, le camp se construit.']) };
  const r = Math.random();
  if (r < 0.1) { const o = pick(sim.agents.filter((x) => x !== a)); return { thought: "Un mot aux autres.", action: 'talk', to: o.name, text: pick(['Quoi de neuf ?', 'Belle vallée, hein ?', 'On manque de bras !', 'Tu as faim ?']) }; }
  if (r < 0.14) return { thought: 'Un petit plaisir.', action: 'free', description: pick(['fredonne une chanson', 'regarde les montagnes', 'ramasse des fleurs']), ticks: 2, mood: 3 };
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
