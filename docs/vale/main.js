import * as S from './sim.js'
import { createWorld } from './world.js'
import { building } from './art.js'
import { icon } from './icons.js'
const $ = (id) => document.getElementById(id)
const key = 'valbrume.campaign.1'
let s = S.fresh(),
  storage = true
try {
  const saved = JSON.parse(localStorage.getItem(key))
  if (saved?.v === 1 && saved.b?.[0]?.id === 'hall' && saved.stock) s = { ...s, ...saved }
} catch {
  storage = false
}
let speed = 1,
  paused = false,
  screen = '',
  where = -1,
  placing = '',
  page = '',
  tab = 0,
  toastTimer,
  ac,
  frac = 0,
  last = 0,
  drawAt = 0
function save() {
  try {
    localStorage.setItem(key, JSON.stringify(s))
    storage = true
  } catch {
    if (storage) toast('Sauvegarde locale indisponible')
    storage = false
  }
}
function tone(hz = 430, duration = 0.12, vol = 0.053, delay = 0) {
  if (!ac || !s.sound) return
  const o = ac.createOscillator(),
    g = ac.createGain(),
    t = ac.currentTime + delay
  o.type = 'sine'
  o.frequency.value = hz
  o.connect(g)
  g.connect(ac.destination)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012)
  g.gain.exponentialRampToValueAtTime(0.0001, t + duration)
  o.start(t)
  o.stop(t + duration + 0.01)
}
function jingle() {
  ;[392, 493.88, 587, 784].forEach((v, i) => tone(v, 0.57, 0.055, i * 0.1))
}
function toast(text) {
  $('toast').hidden = false
  $('toast').textContent = text
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => ($('toast').hidden = true), 2500)
}
const nav = [
  ['village', 'Village'],
  ['market', 'Marché'],
  ['build', 'Construire'],
  ['trips', 'Expéditions'],
  ['journal', 'Journal'],
]
const btn = (a, t, cl = '', disabled = false) =>
  `<button class="btn ${cl}" data-a="${a}" ${disabled ? 'disabled' : ''}>${t}</button>`
const fmt = (n) => (n > 9999 ? (n / 1000).toFixed(1) + 'k' : n)
const cost = (obj, check = false) =>
  `<span class="cost">${Object.entries(obj)
    .map(
      ([k, n]) =>
        `<span title="${S.names[k]}" aria-label="${n} ${S.names[k]}" class="${check && n > s.stock[k] ? 'warn' : ''}">${icon(k)}${n}</span>`,
    )
    .join('')}</span>`
const bar = (n, max) => `<progress value="${Math.min(n, max)}" max="${max}"></progress>`
const row = (a, html, cl = '') =>
  a
    ? `<button data-a="${a}" class="row ${cl}">${html}<em>›</em></button>`
    : `<div class="row ${cl}">${html}</div>`
const copy = (name, body) =>
  `<div class="grow"><strong>${name}</strong><div class="muted">${body}</div></div>`
const thumb = (id) => `<canvas width="180" height="170" data-id="${id}"></canvas>`
const pair = (...items) => `<div class="pair">${items.join('')}</div>`
const tabs = (titles, active) =>
  `<div class="tabs">${titles.map((t, i) => `<button data-a="tab:${i}" class="${active === i ? 'on' : ''}">${t}</button>`).join('')}</div>`
const roman = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII']
function wonders() {
  const total = s.projects.reduce((a, b) => a + b, 0)
  let html =
    '<label>Reconstruction · ' +
    total +
    ' / 12</label>' +
    bar(total, 12) +
    '<p>' +
    (total === 12
      ? 'Les quatre ouvrages sont achevés. Les îles t’ont donné un nouveau nom, Valbrume la lumineuse.'
      : 'Les quatre régions ont voté de grands travaux. Chacune attend trois livraisons. Développe plusieurs ateliers pour soutenir les chantiers.') +
    '</p>'
  S.wonders.forEach(([n, r, id, desc, perk, stages], i) => {
    let step = s.projects[i],
      stage = stages[step]
    html += '<h3>' + n + '</h3><label>' + S.regions[r] + ' · ' + step + ' / 3</label><p>' + desc + '</p>'
    html += stage
      ? row(
          '',
          copy(stage[0], cost(stage[1], true)) + btn('fund:' + i, 'Livrer', 'primary', !S.can(s, stage[1])),
        )
      : '<p class="good">Ouvrage achevé</p>'
    html += '<p>' + perk + '</p>'
  })
  open('wonders', 'Grands ouvrages', html, 'build')
}
function council() {
  let html =
    '<p>Un vote par jour. Le mandat reste actif jusqu’au prochain vote. Les effets s’appliquent aux ateliers, avec arrondi par cycle. Un second vote pour le même candidat rétablit la neutralité.</p>'
  if (s.ch === 0) html += '<p>Le conseil élit son premier porte-parole au chapitre II.</p>'
  if (s.election === S.day(s)) html += '<label>Prochain vote au jour ' + (S.day(s) + 1) + '</label>'
  S.elders.forEach(([j, label, k, other], i) => {
    const chosen = s.leader === i
    html += row(
      '',
      copy(S.citizen(j) + (chosen ? ' ✓' : ''), label + ' +50 % · ' + S.names[other] + ' −25 %') +
        btn(
          'vote:' + i,
          chosen ? 'Retirer' : 'Élire',
          chosen ? 'primary' : '',
          s.ch === 0 || S.day(s) === s.election,
        ),
    )
  })
  open('council', 'Conseil du village', html, 'crest')
}
const world = createWorld($('world'), $('mini'), s, tap)
$('crest').innerHTML = icon('crest')
$('settings').innerHTML = icon('gear')
$('center').innerHTML = icon('focus')
document.querySelector('nav').innerHTML = nav
  .map(([a, t]) => `<button data-a="${a}">${icon(a)}${t}</button>`)
  .join('')
function hud() {
  const season = S.season[S.seasonId(s)]
  $('date').innerHTML =
    icon(s.t % 120 < 55 || s.t % 120 > 109 ? 'sun' : 'moon') + 'Jour ' + S.day(s) + ' · ' + season
  $('stock').innerHTML = ['wood', 'stone', 'food', 'gold', 'people']
    .map((k) => `<span title="${S.names[k]}">${icon(k)}${fmt(k === 'people' ? s.pop : s.stock[k])}</span>`)
    .join('')
  $('clock').innerHTML =
    `<button data-a="pause" aria-label="${paused ? 'Reprendre' : 'Pause'}">${icon(paused ? 'play' : 'pause')}</button>` +
    [1, 2, 4]
      .map((v) => `<button data-a="speed:${v}" class="${!paused && speed === v ? 'on' : ''}">×${v}</button>`)
      .join('')
  if (s.ch === 12) {
    const total = s.projects.reduce((a, b) => a + b, 0)
    $('quest').innerHTML =
      '<label>Mode libre · ' +
      total +
      ' / 12</label><h3>Grands ouvrages</h3><p>' +
      (total === 12 ? 'Valbrume la lumineuse' : 'Contribuer aux travaux des régions') +
      '</p>' +
      bar(total, 12)
    return
  }
  const goals = S.objectives(s),
    g = goals.find(([k, n]) => S.goalVal(s, k) < n)
  const done = goals.filter(([k, n]) => S.goalVal(s, k) >= n).length
  const live = g && Object.values(s.b).find((b) => b.id === g[0] && b.left)
  const text = live ? 'Chantier en cours · ' + live.left + ' s' : g ? g[2] : 'Réclamer la récompense'
  $('quest').innerHTML =
    `<label>${s.ch < 12 ? 'Chapitre ' + roman[s.ch] + ' · ' + done + '/' + goals.length : 'Mode libre · ' + s.deals + ' contrats'}</label><h3>${S.book[s.ch]?.[0] || 'Les feux de Valbrume'}</h3><p class="${!g ? 'good' : ''}">${text}</p>${bar(done + (live ? 1 - live.left / live.total : 0), goals.length)}`
}
function open(name, title, content, img = name) {
  $('toast').hidden = true
  const same = screen === name && !['story', 'journal', 'village'].includes(name),
    offset = same ? $('body')?.scrollTop : 0
  screen = name
  $('panel').innerHTML =
    `<div class="head">${icon(img)}<h2 id="heading">${title}</h2><button aria-label="Fermer" data-a="close">×</button></div><div id="body">${content}</div>`
  $('panel').hidden = $('veil').hidden = false
  for (const el of document.querySelectorAll('[data-id]'))
    building(el.dataset.id)(el.getContext('2d'), 90, 145, el.dataset.id === 'beacon' ? 0.63 : 0.9)
  $('body').scrollTop = offset || 0
  if (!same) $('panel').querySelector('.head button').focus({ preventScroll: true })
}
function close() {
  screen = ''
  $('panel').hidden = $('veil').hidden = true
  $('panel').innerHTML = ''
  world.select(-1)
  save()
  hud()
}
function place(id, i = -1) {
  close()
  placing = id
  where = i
  world.place(!!id, i)
  $('placement').hidden = !id
  document.querySelector('nav').hidden = !!id
  $('quest').hidden = !!id
  if (!id) return
  if (i >= 0) world.move(...S.plots[i])
  const d = S.defs[id]
  $('placement').innerHTML =
    `<button class="close" aria-label="Annuler" data-a="cancel">×</button><div><b>${d.name}</b><div class="muted">${i < 0 ? 'Touchez un + sur la carte' : S.regions[S.region(i)]}</div>${cost(d.cost, true)}</div>${btn(i < 0 ? 'suggest' : 'confirm', i < 0 ? 'Suggérer' : 'Bâtir', 'primary')}`
}
function tap(type, i) {
  if (placing) {
    if (type === 'plot' && S.valid(s, placing, i)) {
      place(placing, i)
      tone()
    } else toast('Choisis un terrain marqué d’un +')
    return
  }
  if (type === 'story') return story()
  if (type === 'person') return person(i)
  if (type === 'plot') {
    if (S.region(i) > s.trip) return trips()
    if (s.b[i]) return detail(i)
    catalog(i)
  }
}
function catalog(i = -1) {
  where = i
  const items = Object.entries(S.defs)
    .slice(1)
    .map(([id, d]) => {
      const lock = d.ch > s.ch || (id === 'beacon' && Object.values(s.b).some((b) => b.id === id))
      return row(
        lock ? '' : 'plan:' + id,
        thumb(id) +
          copy(
            d.name,
            lock
              ? s.ch < d.ch
                ? 'Chapitre ' + roman[d.ch]
                : 'Déjà construit'
              : cost(d.cost, true) + recipe(d),
          ),
        lock ? 'muted' : '',
      )
    })
    .join('')
  open(
    'build',
    i < 0 ? 'Construire' : S.regions[S.region(i)],
    '<p>Les coûts en rouge dépassent tes réserves. Les ateliers recrutent automatiquement.</p>' + items,
  )
}
function recipe(d, b) {
  if (!d.staff) return d.desc
  return `<div class="pair"><span class="cost">${cost(d.need)}${Object.keys(d.need).length ? ' → ' : ''}${cost(b ? S.output(s, b) : d.out)} / ${d.cycle} s</span>${cost({ people: d.staff })}</div>`
}
function plan(id) {
  const d = S.defs[id],
    i = where,
    free = S.plots.some((_, j) => S.valid(s, id, j))
  open(
    'plan',
    d.name,
    row('', thumb(id) + copy('Construction · ' + d.time + ' s', cost(d.cost, true))) +
      '<p>' +
      d.desc +
      '</p>' +
      (d.staff ? row('', recipe(d)) : '') +
      (!free
        ? '<p>Explore un territoire ou libère un terrain.</p>'
        : !S.can(s, d.cost)
          ? row('market', 'Matériaux manquants • Voir le marché')
          : '') +
      pair(
        btn('back', 'Retour'),
        btn(
          'place:' + id,
          i < 0 ? 'Choisir le terrain' : 'Placer ici',
          'primary',
          !free || !S.can(s, d.cost),
        ),
      ),
    'build',
  )
}
function detail(i) {
  const b = s.b[i],
    d = S.defs[b.id],
    state = S.run(s).status[i]
  world.select(i)
  let html =
    row(
      '',
      thumb(b.id) +
        copy(
          S.regions[S.region(i)] + ' · Niv. ' + b.level,
          state +
            (b.left ? ' · ' + b.left + ' s' : '') +
            (b.left ? bar(b.total - b.left, b.total) : d.staff ? bar(b.work, d.cycle) : ''),
        ),
    ) +
    '<p>' +
    d.desc +
    '</p>'
  if (b.id === 'hall')
    html +=
      btn('council', 'Conseil du village', 'primary') +
      btn('story', s.ch === 12 ? 'Grands ouvrages' : 'Chapitre en cours') +
      btn('research', 'Inventions')
  else if (!b.left) {
    if (d.staff)
      html +=
        row('', recipe(d, b)) +
        pair(
          btn('switch:' + i, b.off ? 'Relancer' : 'Suspendre'),
          btn(
            'priority:' + i,
            b.priority ? 'Priorité haute ✓' : 'Donner priorité',
            b.priority ? 'primary' : '',
          ),
        )
    if (b.level < 3 && b.id !== 'beacon') {
      const c = S.upgradeCost(b)
      html +=
        '<h3>Passer au niveau ' +
        (b.level + 1) +
        '</h3><p>' +
        (d.staff ? 'Augmente le rendement sans mobiliser plus de personnel.' : 'Ajoute quatre lits.') +
        '</p>' +
        pair(cost(c, true), btn('upgrade:' + i, 'Améliorer', 'primary', !S.can(s, c)))
    }
  }
  if (i >= 5 && b.id !== 'beacon') html += btn('remove:' + i, 'Libérer le terrain', 'danger')
  open('detail', d.name, html, 'village')
}
function person(i) {
  const a = S.cast[i % S.cast.length]
  open(
    'person',
    S.citizen(i),
    `<label>${a.job} · ${a.age} ans</label><p class="quote">${a.bio}</p><p>${a.traits.join(' · ')}</p><h3>Ambition</h3><p>${a.ambition}</p><h3>Confidence</h3><p>${s.ch >= 3 ? a.secret : 'À découvrir au chapitre IV.'}</p>` +
      btn('villagers', 'Tous les habitants'),
    'people',
  )
}
function village(t = 0) {
  tab = t
  page = 'village'
  const { free, status } = S.run(s)
  let html = tabs(['Ateliers', 'Habitants', 'Inventions'], t)
  if (t === 0) {
    if (s.ch === 12) html += btn('wonders', 'Grands ouvrages', 'primary')
    html += row(
      'council',
      icon('crest') +
        copy(
          'Conseil du village',
          s.leader < 0
            ? 'Élire un porte-parole'
            : S.citizen(S.elders[s.leader][0]) + ' · ' + S.elders[s.leader][1] + ' +50 %',
        ),
    )
    html += row(
      'stock',
      copy(
        s.pop + ' habitants · ' + free + ' disponibles',
        'Logements ' + s.pop + '/' + S.capacity(s) + ' • Voir les réserves',
      ),
    )
    html += Object.entries(s.b)
      .map(([i, b]) =>
        row(
          'detail:' + i,
          thumb(b.id) +
            copy(
              S.defs[b.id].name + ' · ' + b.level,
              status[i] + (b.left ? ' · ' + b.left + ' s' : '') + (b.priority ? ' · Prioritaire' : ''),
            ),
        ),
      )
      .join('')
  } else if (t === 1) {
    html +=
      '<p>Un habitant arrive toutes les 30 secondes si tu disposes d’un lit libre et d’au moins un vivre par personne. Les ateliers à haute priorité recrutent en premier.</p>'
    html += Array.from({ length: s.pop }, (_, i) =>
      row('person:' + i, icon('people') + copy(S.citizen(i), S.cast[i % S.cast.length].job)),
    ).join('')
  } else
    html += S.tech
      .map(([n, ch, c, e], i) =>
        row(
          '',
          copy(n, e + (s.tech.includes(i) ? '' : cost(c, true))) +
            (s.tech.includes(i)
              ? 'Adoptée'
              : ch > s.ch
                ? 'Ch. ' + roman[ch]
                : btn('tech:' + i, 'Adopter', 'primary', !S.can(s, c))),
        ),
      )
      .join('')
  open('village', 'Le village', html)
}
function stock() {
  const { status } = S.run(s)
  const net = {
    wood: 8,
    stone: 4,
    food: 8 - 4 * (Math.ceil(s.pop / (s.hard ? 3 : 4)) + (S.seasonId(s) === 3 ? 2 : 0)),
  }
  for (const [i, b] of Object.entries(s.b))
    if (status[i] === 'En production' && !b.off) {
      const d = S.defs[b.id]
      for (const [obj, f] of [
        [S.output(s, b), 1],
        [d.need, -1],
      ])
        for (const [k, v] of Object.entries(obj)) net[k] = (net[k] || 0) + ((v * 60) / d.cycle) * f
    }
  open(
    'stock',
    'Réserves',
    '<p>Production nette estimée par minute de jeu, aux conditions actuelles. La cueillette du village assure un minimum de bois, de pierre et de vivres.</p>' +
      Object.entries(s.stock)
        .map(([k, n]) =>
          row(
            '',
            icon(k) +
              copy(S.names[k] + ' · ' + n, '') +
              `<span class="${net[k] < 0 ? 'warn' : 'good'}">${net[k] > 0 ? '+' : ''}${Math.round(net[k] || 0)} / min</span>`,
          ),
        )
        .join('') +
      btn('market', 'Ouvrir le marché', 'primary'),
    'wood',
  )
}
function market() {
  const [c, g] = S.deal(s),
    ok = S.count(s, 'market')
  open(
    'market',
    'Marché',
    pair('<label>Trésor</label>', cost({ gold: s.stock.gold })) +
      row(
        '',
        copy(
          'Contrat n° ' + (s.deals + 1),
          ok ? pair(cost(c, true), '→', cost({ gold: g })) : 'Construis la halle marchande au chapitre III.',
        ) + (ok ? btn('deal', 'Livrer', 'primary', !S.can(s, c)) : ''),
      ) +
      '<p>Échanges par lots de 10. Les prix sont en pièces d’or.</p>' +
      S.types
        .map((k) =>
          row(
            '',
            icon(k) +
              copy(S.names[k], s.stock[k] + ' en stock') +
              btn('sell:' + k, '+' + S.rate(s, k, false) + '<br>Vendre', '', s.stock[k] < 10) +
              btn(
                'buy:' + k,
                '−' + S.rate(s, k, true) + '<br>Acheter',
                '',
                s.stock.gold < S.rate(s, k, true),
              ),
          ),
        )
        .join(''),
  )
}
function trips() {
  const bonus = ['Bois +25 %', 'Minerai +25 %', 'Pierre +25 %', 'Vivres +25 %']
  let html =
    '<p>Les membres de l’expédition quittent temporairement leur atelier. Le voyage continue quand tu fermes ce panneau.</p>'
  S.trips.forEach(([n, ch, staff, sec, c, reward, desc], i) => {
    let v = s.voyage,
      finished = s.trip > i && i < 5,
      ready = s.ch >= ch && i === Math.min(s.trip, 5)
    html += '<h3>' + n + '</h3>'
    if (finished)
      html += row(i < 4 ? 'focus:' + i : '', copy('Exploré', bonus[i] || 'La flotte est rentrée.'))
    else if (v?.i === i) html += row('', copy('En route · ' + v.left + ' s', bar(v.total - v.left, v.total)))
    else if (!ready) html += '<p>Chapitre ' + roman[ch] + ' · Après la mission précédente</p>'
    else
      html +=
        '<p>' +
        desc +
        ' ' +
        (bonus[i] || '') +
        '</p>' +
        pair(cost(c, true), cost({ people: staff })) +
        '<div class="muted">Au retour ' +
        cost(reward) +
        '</div>' +
        btn(
          'sail:' + i,
          'Partir · ' + Math.ceil(sec * (s.tech.includes(3) ? 0.7 : 1)) + ' s',
          'primary',
          !!v || !S.can(s, c) || staff > s.pop,
        )
  })
  open('trips', 'Expéditions', html)
}
function story(index = s.ch) {
  if (index >= 12)
    return open(
      'story',
      'La baie retrouvée',
      '<label>Campagne achevée · Jour ' +
        S.day(s) +
        '</label><p class="quote">' +
        (s.decisions[11]
          ? 'Le comptoir libre ouvre ses portes. Dans la baie, les dix pavillons flottent à la même hauteur.'
          : 'La grande table traverse la place de Valbrume. Personne ne garde les clés. Chacun a sa chaise.') +
        '</p><p>Ton village continue en mode libre. Explore les îles lointaines ou tente une nouvelle aventure en mode Tempête.</p>' +
        btn('wonders', 'Découvrir les grands ouvrages', 'primary') +
        btn('settings', 'Options de partie'),
      'crest',
    )
  const [title, who, line, goals, a, b] = S.book[index]
  let html =
    '<label>Chapitre ' + roman[index] + ' sur XII · ' + who + '</label><p class="quote">« ' + line + ' »</p>'
  if (index < s.ch) html += btn('journal', 'Retour aux chroniques')
  else {
    html += '<h3>Objectifs</h3>'
    for (const [k, n, label] of goals) {
      const v = S.goalVal(s, k)
      let action = S.defs[k]
        ? 'goal:' + k
        : k === 'trip'
          ? 'trips'
          : k === 'deals'
            ? 'market'
            : k === 'research'
              ? 'research'
              : k === 'pop'
                ? 'goal:house'
                : k === 'levels'
                  ? 'village'
                  : k.startsWith('made.')
                    ? 'goal:' + (k === 'made.tool' ? 'forge' : 'observatory')
                    : 'stock'
      html += row(
        v < n ? action : '',
        copy(label, bar(v, n)) + (v >= n ? '<span class="good">✓</span>' : Math.min(v, n) + '/' + n),
      )
    }
    if (S.done(s))
      html +=
        '<h3>' +
        (s.ch === 11 ? 'Qui détiendra les clés ?' : 'Choisis une récompense') +
        '</h3>' +
        pair(
          ...[a, b].map((c, i) =>
            btn('claim:' + i, (index === 11 ? ['Le conseil', 'La guilde'][i] : '') + cost(c), 'primary'),
          ),
        )
    else html += '<p>Touche un objectif pour accéder à l’action correspondante.</p>'
  }
  open('story', title, html, 'journal')
}
function journal(t = 0) {
  page = 'journal'
  tab = t
  open(
    'journal',
    'Journal',
    tabs(['Campagne', 'Chronique', 'Guide'], t) +
      (t === 0
        ? S.book
            .map(([n, who], i) =>
              row(
                i <= s.ch ? 'read:' + i : '',
                copy(
                  roman[i] + ' · ' + n,
                  i < s.ch ? 'Terminé · ' + who : i === s.ch ? 'En cours' : 'À découvrir',
                ),
              ),
            )
            .join('') + (s.ch === 12 ? btn('epilogue', 'Épilogue', 'primary') : '')
        : t === 1
          ? s.log.map(([d, n]) => row('', copy('Jour ' + d, n))).join('')
          : `<h3>Premiers pas</h3><p>Touche le point d’exclamation pour lire le chapitre, puis un objectif pour avancer. Quand tous les objectifs sont cochés, retourne au conseil pour récupérer la récompense.</p>
 <h3>Faire vivre le village</h3><p>Construis sur les terrains +. Les habitants libres prennent automatiquement un poste. Touche un atelier pour le suspendre, le rendre prioritaire ou améliorer son rendement. Le conseil construit même si tous les habitants sont occupés.</p>
 <p>Les fermes et moulins assurent les repas. En hiver, les fermes produisent moins et la consommation augmente. Sans vivres, les nouveaux arrivants attendent. Construis des chaumières pour les accueillir.</p>
 <h3>Ateliers</h3><p>La scierie transforme le bois en planches. La mine fournit le minerai pour la forge et l’observatoire. La halle et l’auberge vendent les surplus de vivres. Consulte les réserves en touchant les ressources en haut de l’écran.</p>
 <h3>Carte et temps</h3><p>Glisse le doigt pour déplacer la carte. Pince pour changer le zoom. Les panneaux mettent le jeu en pause. Un jour dure deux minutes à vitesse normale. Chaque saison dure quatre jours.</p>`),
  )
}
function settings() {
  open(
    'settings',
    'Agent Society',
    `<label>Les feux de Valbrume</label><p>${storage ? 'Sauvegarde automatique dans ce navigateur.' : 'Stockage indisponible. La partie risque d’être perdue.'} ${s.hard ? 'Mode Tempête' : 'Campagne classique'} · Jour ${S.day(s)}</p>` +
      btn('guide', 'Guide du jeu', 'primary') +
      btn('sound', icon(s.sound ? 'sound' : 'mute') + (s.sound ? 'Son activé' : 'Activer le son')) +
      btn('save', 'Sauvegarder maintenant') +
      btn('new', 'Nouvelle partie', 'danger') +
      '<p><a href="./prototype.html">Ouvrir le prototype 3D d’origine</a></p>',
    'gear',
  )
}
function act(action) {
  let [a, v] = action.split(':'),
    i = Number(v)
  const handlers = {
    close,
    settings,
    stock,
    market,
    trips,
    story: () => (s.ch === 12 ? wonders() : story()),
    epilogue: () => story(),
    wonders,
    council,
    vote: () => {
      if (S.vote(s, i)) {
        jingle()
        council()
      }
    },
    fund: () => {
      if (S.fund(s, i)) {
        jingle()
        wonders()
        toast('Livraison reçue • ' + S.wonders[i][0])
      }
    },
    journal: () => journal(),
    village: () => village(),
    build: () => catalog(),
    guide: () => journal(2),
    read: () => story(i),
    tab: () => (page === 'village' ? village(i) : journal(i)),
    research: () => village(2),
    villagers: () => village(1),
    person: () => person(i),
    detail: () => detail(i),
    plan: () => plan(v),
    back: () => catalog(where),
    goal: () => {
      where = -1
      plan(v)
    },
    place: () => place(v, where),
    cancel: () => place(''),
    suggest: () => {
      const p = S.plots.findIndex((_, j) => S.valid(s, placing, j))
      if (p < 0) return toast('Aucun terrain disponible')
      world.move(...S.plots[p])
      place(placing, p)
    },
    confirm: () => {
      if (!S.build(s, placing, where)) return toast('Terrain ou ressources indisponibles')
      world.move(...S.plots[where])
      place('')
      paused = false
      toast('Chantier lancé')
      jingle()
    },
    upgrade: () => {
      if (S.upgrade(s, i)) {
        close()
        paused = false
        toast('Amélioration lancée')
      }
    },
    switch: () => {
      s.b[i].off = !s.b[i].off
      detail(i)
    },
    priority: () => {
      s.b[i].priority = !s.b[i].priority
      detail(i)
    },
    remove: () =>
      open(
        'remove',
        'Libérer ce terrain ?',
        '<p>Tu récupères 60 % des matériaux de base, ou la totalité pour un premier chantier inachevé. Les améliorations seront perdues.</p>' +
          pair(btn('detail:' + i, 'Annuler'), btn('destroy:' + i, 'Démolir', 'danger')),
        'build',
      ),
    destroy: () => {
      if (S.remove(s, i)) close()
      else toast('Reloge les habitants avant de démolir')
    },
    claim: () => {
      if (S.claim(s, i)) {
        jingle()
        story()
      }
    },
    tech: () => {
      if (S.invent(s, i)) {
        jingle()
        village(2)
      }
    },
    sail: () => {
      if (S.travel(s, i)) {
        jingle()
        close()
        paused = false
        toast('Départ pour ' + S.trips[i][0])
      }
    },
    focus: () => {
      close()
      world.move(...S.plots[12 + i * 8])
    },
    deal: () => {
      if (S.trade(s)) {
        jingle()
        market()
      }
    },
    buy: () => {
      if (S.trade(s, v, true)) market()
    },
    sell: () => {
      if (S.trade(s, v, false)) market()
    },
    in: () => world.zoom(1.25),
    out: () => world.zoom(0.8),
    center: () => world.move(),
    pause: () => {
      paused = !paused
      toast(paused ? 'En pause' : 'Reprise')
    },
    speed: () => {
      paused = false
      speed = i
    },
    sound: () => {
      s.sound = !s.sound
      if (s.sound) {
        ac ??= new AudioContext()
        ac.resume()
        jingle()
      }
      settings()
    },
    save: () => {
      save()
      toast(storage ? 'Partie sauvegardée' : 'Échec de la sauvegarde')
    },
    new: () =>
      open(
        'new',
        'Nouvelle partie',
        '<p>Choisir une difficulté remplacera la sauvegarde actuelle de Valbrume. La sauvegarde du prototype reste intacte.</p><p>En mode Tempête, la consommation de vivres augmente et un tribut croissant est prélevé en or chaque matin.</p>' +
          btn('reset:0', 'Recommencer en classique') +
          btn('reset:1', 'Recommencer en Tempête', 'danger') +
          btn('settings', 'Annuler'),
        'crest',
      ),
    reset: () => {
      Object.assign(s, S.fresh(!!i))
      speed = 1
      paused = false
      frac = 0
      world.move()
      place('')
      story()
    },
  }
  handlers[a]?.()
  hud()
  save()
}
document.addEventListener('click', (e) => {
  const action = e.target.closest('[data-a]')?.dataset.a
  if (!action) return
  if (s.sound && !ac) {
    ac = new AudioContext()
    ac.resume()
  }
  tone()
  act(action)
})
$('veil').onclick = close
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (screen) close()
    else if (placing) place('')
  }
  if (e.code === 'Space' && !screen && e.target.tagName !== 'BUTTON') {
    e.preventDefault()
    act('pause')
  }
})
addEventListener('pagehide', save)
document.addEventListener('visibilitychange', () => {
  last = 0
  save()
})
function emit(text, i, k) {
  if (k) world.gain(i, text + ' ' + S.names[k].toLowerCase())
  else {
    toast(text)
    tone(659, 0.35)
  }
}
function animate(now) {
  requestAnimationFrame(animate)
  if (document.hidden || now - drawAt < (screen || paused ? 180 : 30)) return
  drawAt = now
  const dt = last ? Math.min(0.4, (now - last) / 1000) : 0
  last = now
  const running = !paused && !screen
  if (running) {
    frac += dt * speed
    while (frac >= 1) {
      const before = S.done(s)
      S.tick(s, emit)
      frac--
      if (!before && S.done(s)) {
        toast('Chapitre accompli • Ouvre le conseil')
        jingle()
      }
      if (s.t % 5 === 0) save()
      if (s.sound && s.t % 6 === 0)
        tone([196, 246.94, 293.66, 329.63, 392, 293.66, 246.94, 220][(s.t / 6) % 8], 1.7, 0.023)
      hud()
    }
  }
  world.draw(running ? dt * Math.sqrt(speed) : 0, now)
}
hud()
world.draw(0, 0)
$('loading').hidden = true
requestAnimationFrame(animate)
