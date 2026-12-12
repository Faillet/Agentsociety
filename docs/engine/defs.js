// Données du jeu : objets, bâtiments, objectifs, événements.
export const ITEM = { wood: 'bois', plank: 'planches', stone: 'pierre', coal: 'charbon', iron: 'fer', silver: 'argent', gold: 'or', berries: 'baies', fish: 'poisson', wheat: 'blé', bread: 'pain', meal: 'repas', tool: 'outils' };
export const FOOD = { berries: 14, wheat: 8, fish: 26, bread: 36, meal: 52 };
export const RAW = ['wood', 'stone', 'coal', 'iron', 'silver', 'gold', 'berries', 'fish'];
export const NODE_ITEM = { tree: 'wood', rock: 'stone', coal: 'coal', iron: 'iron', silver: 'silver', gold: 'gold', bush: 'berries' };
export const NEEDS_TOOL = { coal: true, iron: true, silver: true, gold: true };
// size w×h, labor = ticks de travail cumulés pour finir
export const BUILD = {
  hut: { label: 'Hutte', w: 2, h: 2, cost: { wood: 10 }, labor: 8, anchor: 'camp', desc: 'abri : 2 lits (on y dort bien mieux que dehors)' },
  storehouse: { label: 'Entrepôt', w: 3, h: 2, cost: { wood: 12, stone: 4 }, labor: 10, anchor: 'camp', desc: 'point de dépôt et de stockage' },
  farm: { label: 'Ferme', w: 3, h: 3, cost: { wood: 8 }, labor: 10, anchor: 'fields', desc: 'travail : +3 blé' },
  fishery: { label: 'Pêcherie', w: 2, h: 2, cost: { wood: 8 }, labor: 8, anchor: 'water', desc: 'travail : +2 poisson (au bord de l\'eau)' },
  sawmill: { label: 'Scierie', w: 3, h: 2, cost: { wood: 12, stone: 4 }, labor: 12, anchor: 'forest', desc: 'travail : 3 bois → 2 planches' },
  mine: { label: 'Mine', w: 2, h: 2, cost: { wood: 10, plank: 6, stone: 4 }, labor: 14, anchor: 'ore', desc: 'permet de récolter l\'argent et l\'or alentour' },
  bakery: { label: 'Boulangerie', w: 3, h: 2, cost: { wood: 8, stone: 8 }, labor: 12, anchor: 'camp', desc: 'travail : 2 blé → 3 pain' },
  forge: { label: 'Forge', w: 3, h: 2, cost: { wood: 6, stone: 12, plank: 4 }, labor: 14, anchor: 'camp', desc: 'travail : 2 fer + 1 charbon → 2 outils' },
  tavern: { label: 'Taverne', w: 3, h: 3, cost: { plank: 8, stone: 8, silver: 1 }, labor: 16, anchor: 'camp', desc: 'travail : 1 pain/poisson → 2 repas ; on s\'y détend' },
  chapel: { label: 'Chapelle', w: 3, h: 3, cost: { plank: 10, stone: 16, gold: 1 }, labor: 20, anchor: 'camp', desc: 'prière : apaise tout le village' },
};
// objectifs successifs (le prochain non rempli est « l'objectif du village »)
export const GOALS = [
  { id: 'hut3', text: 'Construire 3 huttes pour que chacun dorme à l\'abri', ok: (s) => s.count('hut') >= 3, want: ['hut'] },
  { id: 'store', text: 'Bâtir un entrepôt', ok: (s) => s.count('storehouse') >= 1, want: ['storehouse'] },
  { id: 'farm', text: 'Cultiver : bâtir une ferme', ok: (s) => s.count('farm') >= 1, want: ['farm'] },
  { id: 'fish', text: 'Bâtir une pêcherie', ok: (s) => s.count('fishery') >= 1, want: ['fishery'] },
  { id: 'saw', text: 'Bâtir une scierie (planches)', ok: (s) => s.count('sawmill') >= 1, want: ['sawmill'] },
  { id: 'hut6', text: 'Avoir 6 huttes', ok: (s) => s.count('hut') >= 6, want: ['hut'] },
  { id: 'bake', text: 'Bâtir une boulangerie', ok: (s) => s.count('bakery') >= 1, want: ['bakery'] },
  { id: 'forge', text: 'Allumer une forge (fer + charbon)', ok: (s) => s.count('forge') >= 1, want: ['forge'] },
  { id: 'mine', text: 'Ouvrir une mine (argent, or)', ok: (s) => s.count('mine') >= 1, want: ['mine'] },
  { id: 'tavern', text: 'Ouvrir une taverne', ok: (s) => s.count('tavern') >= 1, want: ['tavern'] },
  { id: 'chapel', text: 'Élever une chapelle', ok: (s) => s.count('chapel') >= 1, want: ['chapel'] },
  { id: 'hut9', text: 'Avoir 9 huttes : accueillir de nouveaux colons', ok: (s) => s.count('hut') >= 9, want: ['hut'] },
];
export const EVENTS = {
  storm: { label: 'Tempête', icon: '⛈', dur: 30, text: "Une tempête éclate : récolter dehors rend moitié moins." },
  festival: { label: 'Fête', icon: '🎉', dur: 18, text: "C'est la fête au camp ! Musique autour du feu : l'humeur remonte." },
  caravan: { label: 'Caravane marchande', icon: '🐪', dur: 36, text: "Une caravane s'arrête au camp : elle échange l'or et l'argent de l'entrepôt contre des vivres et des outils." },
  wolf: { label: 'Loups rôdeurs', icon: '🐺', dur: 48, text: "Des loups rôdent près de la forêt : y travailler est dangereux." },
  blight: { label: 'Mauvaise récolte', icon: '🥀', dur: 144, text: "Un mal frappe les cultures : les fermes rendent moitié moins." },
  harvest: { label: 'Récolte miraculeuse', icon: '🌾', dur: 72, text: "Récolte miraculeuse : les fermes rendent le double." },
  rumor: { label: 'Rumeur', icon: '🗣', dur: 1, text: '' },
};
export const WORK_LABEL = { wood: 'Bûcheronnage', stone: 'Taille de pierre', fish: 'Pêche', wheat: 'Agriculture', coal: 'Charbon', iron: 'Minerai', silver: 'Argent', gold: 'Or', berries: 'Cueillette', bakery: 'Boulangerie', forge: 'Forge', sawmill: 'Scierie', build: 'Construction', tavern: 'Cuisine', church: 'Prière' };
