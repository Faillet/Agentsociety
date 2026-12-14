import { SEEDS, EXTRA } from '../engine/agents.js'
export const cast = [...SEEDS, ...EXTRA]
export const names = {
  wood: 'Bois',
  stone: 'Pierre',
  food: 'Vivres',
  gold: 'Or',
  plank: 'Planches',
  ore: 'Minerai',
  tool: 'Outils',
  glass: 'Cristal',
  people: 'Habitants',
}
export const season = ['Printemps', 'Été', 'Automne', 'Hiver']
export const day = (s) => 1 + Math.floor(s.t / 120)
export const seasonId = (s) => Math.floor((day(s) - 1) / 4) % 4
export const river = (y) => 390 + 92 * Math.sin(y / 126 + 0.72) - 0.46 * y
export const width = (y) => 154 + 26 * Math.sin(y / 88)
export const plots = [
  [0, 0],
  [-208, -48],
  [-129, 161],
  [236, -89],
  [194, 142],
  [-345, 97],
  [-35, -210],
  [-215, -243],
  [54, 287],
  [-362, -129],
  [-324, 282],
  [329, -266],
  [-546, 6],
  [-534, -227],
  [-528, 207],
  [-680, 99],
  [-716, -135],
  [-790, 312],
  [-591, 393],
  [-870, 0],
  [729, 75],
  [600, 251],
  [420, 418],
  [785, 320],
  [892, 156],
  [921, -59],
  [625, 465],
  [788, -171],
  [-311, -425],
  [-61, -423],
  [169, -470],
  [-483, -529],
  [-699, -381],
  [-877, -510],
  [398, -528],
  [596, -637],
  [-192, 421],
  [-416, 532],
  [-119, 635],
  [-703, 592],
  [-912, 499],
  [906, 538],
  [332, 706],
  [533, 585],
]
export const region = (i) => (i < 12 ? 0 : i < 20 ? 1 : i < 28 ? 2 : i < 36 ? 3 : 4)
export const regions = ['Valbrume', 'Bois des cerfs', 'Rive d’ambre', 'Hauts de givre', 'Terres franches']
const def = (name, ch, cost, time, staff, out, need = {}, cycle = 12, desc = '') => ({
  name,
  ch,
  cost,
  time,
  staff,
  out,
  need,
  cycle,
  desc,
})
export const defs = {
  hall: def(
    'Maison du conseil',
    0,
    {},
    0,
    0,
    {},
    {},
    12,
    'Les familles récoltent du bois, de la pierre et des vivres autour du village.',
  ),
  wood: def(
    'Cabane de bûcheron',
    0,
    { wood: 12, stone: 4 },
    10,
    1,
    { wood: 5 },
    {},
    10,
    'Le bois sert à presque toutes les constructions.',
  ),
  stone: def('Carrière', 0, { wood: 18 }, 16, 2, { stone: 5 }, {}, 13, 'La pierre renforce les fondations.'),
  house: def('Chaumière', 0, { wood: 22, stone: 8 }, 18, 0, {}, {}, 12, 'Loge quatre habitants par niveau.'),
  farm: def(
    'Ferme',
    0,
    { wood: 20, stone: 12 },
    22,
    1,
    { food: 7 },
    {},
    14,
    'Moitié moins de récoltes en hiver.',
  ),
  mill: def(
    'Moulin',
    0,
    { wood: 22, stone: 10 },
    22,
    1,
    { food: 4 },
    {},
    12,
    'Transforme les céréales des champs voisins en vivres.',
  ),
  saw: def(
    'Scierie',
    1,
    { wood: 32, stone: 18 },
    28,
    2,
    { plank: 3 },
    { wood: 4 },
    14,
    'Débite les troncs pour bâtir des ateliers.',
  ),
  market: def(
    'Halle marchande',
    2,
    { plank: 12, stone: 30 },
    34,
    2,
    { gold: 6 },
    { food: 4 },
    18,
    'Débloque de meilleurs prix et les contrats.',
  ),
  mine: def(
    'Mine de fer',
    3,
    { plank: 20, stone: 36, wood: 26 },
    42,
    2,
    { ore: 4 },
    {},
    18,
    'Fournit la forge en minerai.',
  ),
  forge: def(
    'Forge',
    4,
    { plank: 25, stone: 50, gold: 24 },
    50,
    2,
    { tool: 2 },
    { ore: 3, wood: 3 },
    20,
    'Les outils sont indispensables aux longues expéditions.',
  ),
  inn: def(
    'Auberge',
    4,
    { wood: 60, plank: 24, stone: 28 },
    40,
    1,
    { gold: 10 },
    { food: 6 },
    20,
    'Les voyageurs paient leur nuitée en or.',
  ),
  observatory: def(
    'Observatoire',
    6,
    { tool: 15, plank: 45, stone: 65, gold: 45 },
    65,
    3,
    { glass: 2 },
    { ore: 3, gold: 3 },
    26,
    'Taille les lentilles de la grande lanterne.',
  ),
  beacon: def(
    'Phare des exilés',
    9,
    { glass: 32, tool: 36, plank: 90, stone: 140, gold: 110 },
    105,
    0,
    {},
    {},
    12,
    'Une seule flamme pour guider la flotte perdue.',
  ),
}
export const trips = [
  [
    'Bois des cerfs',
    1,
    2,
    45,
    { food: 24, plank: 6 },
    { wood: 65, stone: 35 },
    'Bran a retrouvé une piste de charbonniers. Ouvrez huit terrains à l’ouest.',
  ],
  [
    'Rive d’ambre',
    3,
    3,
    80,
    { food: 55, plank: 25, gold: 32 },
    { gold: 70, ore: 28 },
    'Suivez les traces de la caravane au-delà du pont. Huit terrains sur la rive est.',
  ],
  [
    'Hauts de givre',
    5,
    4,
    125,
    { food: 90, tool: 14, gold: 60 },
    { glass: 10, ore: 60 },
    'Cherchez l’ancienne verrerie dans les cols. Huit terrains au nord.',
  ],
  [
    'Terres franches',
    7,
    5,
    170,
    { food: 160, tool: 30, glass: 10, gold: 100 },
    { gold: 210, plank: 80 },
    'Trouvez le chenal où les familles pourront aborder. Huit terrains au sud.',
  ],
  [
    'Mer des brumes',
    10,
    7,
    225,
    { food: 240, tool: 65, glass: 45, gold: 200 },
    { gold: 400 },
    'Ralliez les navires dispersés dans le brouillard et ramenez-les au port.',
  ],
  [
    'Îles lointaines',
    11,
    5,
    150,
    { food: 150, tool: 30 },
    { gold: 200, glass: 25 },
    'Partez à la rencontre des nouveaux comptoirs. Mission renouvelable.',
  ],
]
// Conditions of victory are checked again at the moment of choosing a reward.
export const book = [
  [
    'Un nouveau foyer',
    'Maëlle',
    'Dix rescapés. Deux chaumières. Et cette cloche du conseil, qui sonne toute seule à marée haute. Les autres navires nous cherchent encore. Commençons par rebâtir le village.',
    [
      ['wood', 1, 'Construire une cabane de bûcheron'],
      ['stone', 1, 'Ouvrir une carrière'],
    ],
    { wood: 32 },
    { stone: 25 },
  ],
  [
    'La carte de Bran',
    'Bran',
    'J’ai reconnu l’entaille de mon père sur un pin. Il traçait ce signe vers les refuges. Si vous me donnez des planches, je vous y conduirai.',
    [
      ['saw', 1, 'Construire une scierie'],
      ['trip', 1, 'Explorer le Bois des cerfs'],
    ],
    { plank: 15 },
    { food: 55 },
  ],
  [
    'Les hôtes du bois',
    'Aldric',
    'Il y avait des enfants dans le refuge. Ils ont partagé leurs dernières pommes sans demander nos noms. Gardons une place à notre table.',
    [
      ['pop', 14, 'Accueillir 14 habitants'],
      ['market', 1, 'Bâtir la halle marchande'],
      ['stock.food', 70, 'Réunir 70 vivres'],
    ],
    { gold: 55 },
    { plank: 30 },
  ],
  [
    'Le péage oublié',
    'Thibaut',
    'Un reçu de péage daté d’hier, dans un poste désert depuis vingt ans. Une caravane passe donc encore sur la rive opposée. De quoi vit-elle ?',
    [
      ['mine', 1, 'Creuser une mine de fer'],
      ['deals', 1, 'Honorer un contrat'],
      ['trip', 2, 'Atteindre la Rive d’ambre'],
    ],
    { ore: 45 },
    { gold: 80 },
  ],
  [
    'Le battant de fer',
    'Hildegarde',
    'La caravane transportait un battant de cloche. Le nôtre. Quelqu’un a donc fait sonner le bronze sans le toucher. Je veux construire une forge et en avoir le cœur net.',
    [
      ['forge', 1, 'Allumer la forge'],
      ['levels', 3, 'Cumuler 3 améliorations'],
      ['made.tool', 12, 'Forger 12 outils'],
    ],
    { tool: 12 },
    { stone: 100 },
  ],
  [
    'Une réponse dans la glace',
    'Isaure',
    'Trois coups hier soir. Trois éclats sur la montagne, juste après. J’ai navigué vingt ans avec les veilleurs du phare. Je connais leur alphabet.',
    [
      ['pop', 21, 'Accueillir 21 habitants'],
      ['trip', 3, 'Traverser les Hauts de givre'],
      ['inn', 1, 'Ouvrir une auberge'],
    ],
    { glass: 12 },
    { gold: 140 },
  ],
  [
    'La verrière',
    'Perrine',
    'La dernière veilleuse se nomme Alba. Ses miroirs renvoient le soleil vers la cloche. Elle me montre une lettre gravée dans une lentille. C’est mon écriture.',
    [
      ['observatory', 1, 'Bâtir l’observatoire'],
      ['made.glass', 16, 'Tailler 16 cristaux'],
      ['research', 2, 'Adopter deux inventions'],
    ],
    { tool: 32 },
    { plank: 85 },
  ],
  [
    'La lettre de demain',
    'Perrine',
    '« Ne laissez pas la flotte entrer par le nord. » Je me souviens maintenant de la tempête, de ma bouteille jetée par-dessus bord. Le courant nous a ramenés chez nous.',
    [
      ['trip', 4, 'Explorer les Terres franches'],
      ['pop', 27, 'Réunir 27 habitants'],
      ['deals', 4, 'Honorer 4 contrats'],
    ],
    { gold: 200 },
    { glass: 22 },
  ],
  [
    'Le pacte des rives',
    'Maëlle',
    'La rive est revendique le port. Le bois réclame ses arbres. J’ai posé sur la table une carte sans frontières. Il nous reste à prouver que nos greniers suffiront.',
    [
      ['stock.food', 260, 'Stocker 260 vivres'],
      ['levels', 10, 'Cumuler 10 améliorations'],
      ['research', 4, 'Adopter quatre inventions'],
    ],
    { tool: 48 },
    { gold: 300 },
  ],
  [
    'Une tour dans la brume',
    'Hildegarde',
    'J’ai fondu le battant. Son bronze tiendra la lentille en place. Demain, quand le brouillard tombera, notre village entier sera une étoile.',
    [
      ['beacon', 1, 'Construire le phare des exilés'],
      ['stock.glass', 40, 'Garder 40 cristaux en réserve'],
    ],
    { food: 180 },
    { tool: 45 },
  ],
  [
    'Les feux du large',
    'Isaure',
    'Je compte neuf voiles derrière le récif. Il en manque une. Je refuse de rentrer sans la dernière. Préparez les vivres, même si nous devons doubler le cap.',
    [
      ['pop', 35, 'Réunir 35 habitants'],
      ['trip', 5, 'Ramener la flotte perdue'],
      ['deals', 7, 'Honorer 7 contrats'],
    ],
    { glass: 55 },
    { gold: 400 },
  ],
  [
    'Le dixième navire',
    'Alba',
    'Le dernier bateau n’avait personne à bord. Juste des graines, des livres et les plans de cent maisons. Les absents aussi ont bâti cette ville. À qui en confierez-vous les clés ?',
    [
      ['levels', 18, 'Cumuler 18 améliorations'],
      ['stock.gold', 650, 'Constituer un trésor de 650 pièces'],
      ['stock.food', 440, 'Réunir 440 vivres'],
    ],
    { food: 500 },
    { gold: 500 },
  ],
]
export const tech = [
  ['Scie à ruban', 2, { plank: 25, gold: 30 }, 'Bois et planches +50 %'],
  ['Irrigation', 3, { stone: 70, gold: 55 }, 'Vivres +50 %, même en hiver'],
  ['Treuil', 4, { tool: 12, gold: 80 }, 'Pierre et minerai +50 %'],
  ['Cartographie', 5, { plank: 70, tool: 25 }, 'Durée des expéditions −30 %'],
  ['Soufflets', 6, { ore: 95, gold: 180 }, 'Outils et cristaux +50 %'],
  ['Foires', 7, { glass: 25, food: 160 }, 'Or des ateliers +50 %'],
]
export const prices = { wood: 2, stone: 2, food: 2, plank: 4, ore: 4, tool: 9, glass: 15 }
export const types = ['wood', 'stone', 'food', 'plank', 'ore', 'tool', 'glass']
export function fresh(hard = false) {
  const s = {
    v: 1,
    projects: [0, 0, 0, 0],
    leader: -1,
    election: 0,
    t: 0,
    ch: 0,
    hard,
    pop: 10,
    stock: { wood: 55, stone: 34, food: 52, gold: 75, plank: 0, ore: 0, tool: 0, glass: 0 },
    made: {},
    b: {},
    trip: 0,
    voyage: null,
    decisions: [],
    deals: 0,
    tech: [],
    log: [],
    events: 0,
  }
  ;['hall', 'house', 'house', 'mill', 'farm'].forEach(
    (id, i) => (s.b[i] = { id, level: 1, work: 0, left: 0 }),
  )
  note(s, 'Dix rescapés fondent Valbrume. La cloche sonne au loin.')
  return s
}
export function note(s, msg) {
  s.log.unshift([day(s), msg])
  s.log.length = Math.min(60, s.log.length)
}
export const buildings = (s) => Object.values(s.b).filter((b) => b.level)
export const count = (s, id) => buildings(s).filter((b) => b.id === id).length
export const capacity = (s) =>
  4 +
  buildings(s)
    .filter((b) => b.id === 'house')
    .reduce((n, b) => n + b.level * 4, 0)
export const can = (s, c) => Object.entries(c).every(([k, n]) => s.stock[k] >= n)
export function transfer(s, c, sign = 1) {
  for (const [k, n] of Object.entries(c)) s.stock[k] += n * sign
}
export const goalVal = (s, k) =>
  k.includes('.')
    ? s[k.split('.')[0]][k.split('.')[1]] || 0
    : k === 'levels'
      ? buildings(s).reduce((a, b) => a + b.level - 1, 0)
      : k === 'research'
        ? s.tech.length
        : k in s
          ? s[k]
          : count(s, k)
export const objectives = (s) => book[s.ch]?.[3] || [['deals', s.deals + 1, 'Honorer un nouveau contrat']]
export const done = (s) => s.ch < book.length && objectives(s).every(([k, n]) => goalVal(s, k) >= n)
export function claim(s, i) {
  if (!done(s) || ![0, 1].includes(i)) return false
  transfer(s, book[s.ch][4 + i])
  s.decisions.push(i)
  note(s, 'Chapitre achevé • ' + book[s.ch++][0])
  return true
}
export const valid = (s, id, i) =>
  plots[i] &&
  !s.b[i] &&
  region(i) <= s.trip &&
  id !== 'hall' &&
  defs[id]?.ch <= s.ch &&
  (id !== 'beacon' || !Object.values(s.b).some((b) => b.id === id))
export function build(s, id, i) {
  if (!valid(s, id, i) || !can(s, defs[id].cost)) return false
  const d = defs[id]
  transfer(s, d.cost, -1)
  s.b[i] = { id, level: 0, work: 0, left: d.time, total: d.time }
  return true
}
export function upgradeCost(b) {
  return {
    wood: 30 * b.level,
    stone: 22 * b.level,
    plank: 8 * b.level,
    ...(b.level === 2 ? { tool: 10 } : {}),
  }
}
export function upgrade(s, i) {
  const b = s.b[i]
  if (!b || b.left || b.level >= 3 || ['hall', 'beacon'].includes(b.id) || !can(s, upgradeCost(b)))
    return false
  transfer(s, upgradeCost(b), -1)
  b.left = b.total = 24 * b.level
  return true
}
export function remove(s, i) {
  const b = s.b[i]
  if (i < 5 || !b || b.id === 'beacon' || (b.id === 'house' && capacity(s) - 4 * b.level < s.pop))
    return false
  const c = defs[b.id].cost
  for (const k in c) s.stock[k] += Math.floor(c[k] * (b.level ? 0.6 : 1))
  delete s.b[i]
  return true
}
export function travel(s, i) {
  const a = trips[i]
  if (!a || s.voyage || s.ch < a[1] || i !== Math.min(s.trip, 5) || !can(s, a[4]) || s.pop < a[2])
    return false
  transfer(s, a[4], -1)
  const total = Math.ceil(a[3] * (s.tech.includes(3) ? 0.7 : 1))
  s.voyage = { i, left: total, total }
  return true
}
export function invent(s, i) {
  const a = tech[i]
  if (!a || s.tech.includes(i) || s.ch < a[1] || !can(s, a[2])) return false
  transfer(s, a[2], -1)
  s.tech.push(i)
  note(s, 'Invention • ' + a[0])
  return true
}
export function deal(s) {
  const i = s.deals % 6,
    n = 1 + Math.floor(s.deals / 6)
  return [{ wood: 40 }, { stone: 45 }, { food: 55 }, { plank: 30 }, { ore: 42 }, { tool: 20 }].map((c, j) => [
    Object.fromEntries(Object.entries(c).map(([k, v]) => [k, v * Math.min(n, 6)])),
    [65, 75, 90, 100, 148, 165][j] * Math.min(n, 6),
  ])[i]
}
export function trade(s, k, buy) {
  if (!k) {
    const [c, g] = deal(s)
    if (!count(s, 'market') || !can(s, c)) return false
    transfer(s, c, -1)
    s.stock.gold += g
    s.deals++
    note(s, 'Contrat livré • ' + g + ' pièces')
    return true
  }
  if (!types.includes(k)) return false
  const price = rate(s, k, buy)
  if (buy ? s.stock.gold < price : s.stock[k] < 10) return false
  s.stock.gold += buy ? -price : price
  s.stock[k] += buy ? 10 : -10
  return true
}
export const rate = (s, k, buy) =>
  Math.floor(prices[k] * 10 * (buy ? (count(s, 'market') ? 1 : 1.3) : count(s, 'market') ? 0.6 : 0.4))
export function run(s) {
  let free = s.pop - (s.voyage ? trips[s.voyage.i][2] : 0),
    status = {}
  const order = Object.entries(s.b).sort((a, b) => (b[1].priority || 0) - (a[1].priority || 0))
  for (const [i, b] of order) {
    const d = defs[b.id]
    if (b.left || b.off || !d.staff) status[i] = b.left ? 'Chantier' : b.off ? 'En pause' : 'Actif'
    else if (free < d.staff) status[i] = 'Personnel insuffisant'
    else if (!can(s, d.need)) status[i] = 'En attente de matières'
    else {
      status[i] = 'En production'
      free -= d.staff
    }
  }
  return { status, free }
}
export function output(s, b) {
  const out = {}
  for (const [k, v] of Object.entries(defs[b.id].out)) {
    const bonus = s.tech.includes(
      { wood: 0, plank: 0, food: 1, stone: 2, ore: 2, tool: 4, glass: 4, gold: 5 }[k],
    )
    const winter = seasonId(s) === 3 && b.id === 'farm' && !bonus
    const rich = region(plots.findIndex((_, i) => s.b[i] === b)) === { wood: 1, ore: 2, stone: 3, food: 4 }[k]
    const leader = elders[s.leader],
      policy = leader?.[2] === k ? 1.5 : leader?.[3] === k ? 0.75 : 1
    out[k] = Math.max(
      1,
      Math.round(v * b.level * policy * (bonus ? 1.5 : 1) * (winter ? 0.5 : 1) * (rich ? 1.25 : 1)),
    )
  }
  return out
}
export function tick(s, emit = () => {}) {
  s.t++
  if (s.voyage && !--s.voyage.left) {
    const a = trips[s.voyage.i]
    s.trip++
    s.voyage = null
    transfer(s, a[5])
    note(s, 'Retour • ' + a[0])
    emit(a[0] + ' • Expédition réussie')
  }
  const { status } = run(s)
  for (const [i, b] of Object.entries(s.b)) {
    const d = defs[b.id]
    if (b.left) {
      if (!--b.left) {
        b.level++
        note(s, d.name + ' • Niveau ' + b.level)
        emit(d.name + ' • Niveau ' + b.level, +i)
      }
    } else if (status[i] === 'En production' && ++b.work >= d.cycle && can(s, d.need)) {
      b.work = 0
      transfer(s, d.need, -1)
      const c = output(s, b)
      transfer(s, c)
      for (const k in c) {
        s.made[k] = (s.made[k] || 0) + c[k]
        emit('+' + c[k], +i, k)
      }
    }
  }
  if (s.t % 15 === 0) {
    transfer(s, { wood: 2, stone: 1, food: 2 })
    const cost = Math.ceil(s.pop / (s.hard ? 3 : 4)) + (seasonId(s) === 3 ? 2 : 0)
    s.stock.food = Math.max(0, s.stock.food - cost)
    if (s.t % 30 === 0 && s.stock.food >= s.pop && s.pop < capacity(s)) {
      s.pop++
      emit('Un nouvel habitant rejoint Valbrume')
      note(s, 'Arrivée • ' + citizen(s.pop - 1))
    }
  }
  if (s.t % 120 === 0) {
    const gifts = [{ food: 120 }, { plank: 60, tool: 30 }, { gold: 160, ore: 70 }, { glass: 50 }]
    s.projects.forEach((v, i) => {
      if (v === 3) transfer(s, gifts[i])
    })
    if (day(s) % 4 === 1) emit('Début de la saison • ' + season[seasonId(s)])
    if (s.hard) {
      const levy = Math.min(s.stock.gold, day(s) * 2)
      s.stock.gold -= levy
      note(s, 'Tribut maritime • −' + levy + ' pièces')
    }
  }
}
export const citizen = (i) =>
  cast[i % cast.length].name + (i >= cast.length ? ' ' + (Math.floor(i / cast.length) + 1) : '')

// Long-term civic projects. Each region supplies a founding requirement,
// three shipments and an enduring advantage for the next project.
export const wonders = [
  [
    'Les jardins suspendus',
    4,
    'farm',
    'Les familles souhaitent transformer les terrasses salées en vergers.',
    'Chaque matin, les jardins offrent 120 vivres.',
    [
      ['Creuser les canaux', { stone: 550, tool: 95, plank: 180 }],
      ['Repiquer les arbres', { food: 900, wood: 640, gold: 400 }],
      ['Ouvrir les jardins', { glass: 120, tool: 140, food: 1200 }],
    ],
  ],
  [
    'La grande bibliothèque',
    1,
    'saw',
    'Alba veut rassembler les journaux de bord des exilés sous une seule voûte.',
    'Les archivistes rapportent 60 planches et 30 outils par jour.',
    [
      ['Dresser la charpente', { wood: 1200, plank: 480, stone: 530 }],
      ['Relier les récits', { tool: 220, food: 1300, gold: 850 }],
      ['Sceller les archives', { glass: 190, plank: 650, gold: 1000 }],
    ],
  ],
  [
    'Les écluses d’ambre',
    2,
    'mine',
    'Le fleuve ensable le port. Isaure propose un réseau de bassins pour réguler les crues.',
    'Le péage rapporte 160 pièces et 70 minerais par jour.',
    [
      ['Étayer les berges', { wood: 1500, stone: 1200, food: 1400 }],
      ['Forger les chaînes', { ore: 650, tool: 320, gold: 1400 }],
      ['Mettre en eau', { plank: 850, glass: 200, stone: 1200 }],
    ],
  ],
  [
    'Le palais des aurores',
    3,
    'observatory',
    'Perché sur les neiges, son dôme doit refléter la lumière du phare jusqu’aux îles.',
    'Le palais livre 50 cristaux par jour.',
    [
      ['Tracer la route du col', { food: 2700, plank: 1000, tool: 440 }],
      ['Lever les arches', { stone: 2400, ore: 1000, gold: 2800 }],
      ['Poser la coupole', { glass: 750, tool: 550, gold: 4000 }],
    ],
  ],
]
export function fund(s, i) {
  const w = wonders[i],
    n = s.projects[i]
  if (!w || s.ch !== 12 || n >= 3 || !can(s, w[5][n][1])) return false
  transfer(s, w[5][n][1], -1)
  s.projects[i]++
  note(s, w[0] + ' • ' + w[5][n][0])
  return true
}
export const elders = [
  [4, 'Bois', 'wood', 'food'],
  [0, 'Vivres', 'food', 'wood'],
  [5, 'Outils', 'tool', 'ore'],
  [7, 'Or', 'gold', 'food'],
  [3, 'Minerai', 'ore', 'gold'],
  [9, 'Cristal', 'glass', 'plank'],
]
export function vote(s, i) {
  if (s.ch < 1 || !elders[i] || s.election === day(s)) return false
  s.leader = s.leader === i ? -1 : i
  s.election = day(s)
  note(
    s,
    s.leader === -1 ? 'Conseil sans porte-parole' : citizen(elders[i][0]) + ' prend la tête du conseil.',
  )
  return true
}
