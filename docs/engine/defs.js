// Données du jeu : objets, bâtiments, objectifs, événements.
export const ITEM = { wood: 'bois', plank: 'planches', stone: 'pierre', coal: 'charbon', iron: 'fer', silver: 'argent', gold: 'or', berries: 'baies', fish: 'poisson', wheat: 'blé', bread: 'pain', meal: 'repas', tool: 'outils' };
export const FOOD = { berries: 14, wheat: 8, fish: 26, bread: 36, meal: 52 };
export const RAW = ['wood', 'stone', 'coal', 'iron', 'silver', 'gold', 'berries', 'fish'];
export const NODE_ITEM = { tree: 'wood', rock: 'stone', coal: 'coal', iron: 'iron', silver: 'silver', gold: 'gold', bush: 'berries' };
export const NEEDS_TOOL = { coal: true, iron: true, silver: true, gold: true };
// size w×h, labor = ticks de travail cumulés pour finir
export const BUILD = {
  hut: { label: 'Hutte', w: 2, h: 2, cost: { wood: 14 }, labor: 65, anchor: 'camp', desc: 'abri : 2 lits (on y dort bien mieux que dehors)' },
  storehouse: { label: 'Entrepôt', w: 3, h: 2, cost: { wood: 18, stone: 8 }, labor: 86, anchor: 'camp', desc: 'point de dépôt et de stockage' },
  farm: { label: 'Ferme', w: 3, h: 3, cost: { wood: 12 }, labor: 79, anchor: 'fields', desc: 'travail : +3 blé' },
  fishery: { label: 'Pêcherie', w: 2, h: 2, cost: { wood: 12 }, labor: 65, anchor: 'water', desc: "travail : +2 poisson (au bord de l'eau)" },
  sawmill: { label: 'Scierie', w: 3, h: 2, cost: { wood: 18, stone: 8 }, labor: 108, anchor: 'forest', desc: 'travail : 3 bois → 2 planches' },
  well: { label: 'Puits', w: 2, h: 2, cost: { stone: 12, wood: 4 }, labor: 72, anchor: 'camp', desc: 'soigne et réconforte ceux qui y passent ; limite les maladies' },
  windmill: { label: 'Moulin', w: 3, h: 3, cost: { wood: 14, plank: 8, stone: 10 }, labor: 144, anchor: 'fields', desc: 'les fermes rendent +1 blé par tick de travail' },
  mine: { label: 'Mine', w: 2, h: 2, cost: { wood: 14, plank: 8, stone: 8 }, labor: 126, anchor: 'ore', desc: "permet de récolter l'argent et l'or alentour" },
  bakery: { label: 'Boulangerie', w: 3, h: 2, cost: { wood: 12, stone: 12 }, labor: 108, anchor: 'camp', desc: 'travail : 2 blé → 3 pain' },
  forge: { label: 'Forge', w: 3, h: 2, cost: { wood: 8, stone: 18, plank: 6 }, labor: 126, anchor: 'camp', desc: 'travail : 2 fer + 1 charbon → 2 outils' },
  tavern: { label: 'Taverne', w: 3, h: 3, cost: { plank: 12, stone: 12, silver: 1 }, labor: 144, anchor: 'camp', desc: "travail : 1 pain/poisson → 2 repas ; on s'y détend" },
  watchtower: { label: 'Tour de guet', w: 2, h: 2, cost: { plank: 10, stone: 14, iron: 2 }, labor: 126, anchor: 'forest', desc: 'les loups attaquent trois fois moins ; le village se sent en sécurité' },
  chapel: { label: 'Chapelle', w: 3, h: 3, cost: { plank: 14, stone: 24, gold: 1 }, labor: 180, anchor: 'camp', desc: 'prière : apaise tout le village ; on s\'y marie' },
};
// objectifs successifs (le prochain non rempli est « l'objectif du village »)
const n = (s, t) => s.count(t);
export const GOALS = [
  { id: 'hut3', text: "Construire 3 huttes pour que chacun dorme à l'abri", ok: (s) => n(s, 'hut') >= 3, want: ['hut'], tip: 'Coupez du bois : 14 bois par hutte.' },
  { id: 'store', text: 'Bâtir un entrepôt', ok: (s) => n(s, 'storehouse') >= 1, want: ['storehouse'], tip: 'Il faut aussi un peu de pierre : taillez les rochers.' },
  { id: 'farm', text: 'Cultiver : bâtir une ferme', ok: (s) => n(s, 'farm') >= 1, want: ['farm'], tip: 'Les baies ne suffiront pas longtemps.' },
  { id: 'fish', text: 'Bâtir une pêcherie', ok: (s) => n(s, 'fishery') >= 1, want: ['fishery'], tip: "Au bord de l'eau." },
  { id: 'saw', text: 'Bâtir une scierie (planches)', ok: (s) => n(s, 'sawmill') >= 1, want: ['sawmill'], tip: 'Les planches ouvrent la mine, la forge et la taverne.' },
  { id: 'well', text: 'Creuser un puits', ok: (s) => n(s, 'well') >= 1, want: ['well'], tip: "L'eau pure protège des maladies." },
  { id: 'hut6', text: 'Avoir 6 huttes', ok: (s) => n(s, 'hut') >= 6, want: ['hut'], tip: 'Deux colons par hutte.' },
  { id: 'bake', text: 'Bâtir une boulangerie', ok: (s) => n(s, 'bakery') >= 1, want: ['bakery'], tip: 'Le pain nourrit bien mieux que le blé cru.' },
  { id: 'forge', text: 'Allumer une forge (fer + charbon)', ok: (s) => n(s, 'forge') >= 1, want: ['forge'], tip: 'Les outils se brisent : il en faudra toujours.' },
  { id: 'mine', text: 'Ouvrir une mine (argent, or)', ok: (s) => n(s, 'mine') >= 1, want: ['mine'], tip: 'À côté des gisements, dans la montagne au nord.' },
  { id: 'wind', text: 'Dresser un moulin', ok: (s) => n(s, 'windmill') >= 1, want: ['windmill'], tip: 'Les fermes rendent plus de blé.' },
  { id: 'tavern', text: 'Ouvrir une taverne', ok: (s) => n(s, 'tavern') >= 1, want: ['tavern'], tip: 'Il faut une pièce d\'argent.' },
  { id: 'pop12', text: 'Atteindre 12 habitants', ok: (s) => s.agents.length >= 12, want: ['hut'], tip: 'Des lits et des vivres attirent les voyageurs.' },
  { id: 'tower', text: 'Bâtir une tour de guet', ok: (s) => n(s, 'watchtower') >= 1, want: ['watchtower'], tip: 'Contre les loups.' },
  { id: 'chapel', text: 'Élever une chapelle', ok: (s) => n(s, 'chapel') >= 1, want: ['chapel'], tip: "Il faudra de l'or." },
  { id: 'hut10', text: 'Avoir 10 huttes', ok: (s) => n(s, 'hut') >= 10, want: ['hut'], tip: 'Le village grandit.' },
  { id: 'wed', text: 'Célébrer un mariage à la chapelle', ok: (s) => s.weddings >= 1, want: [], tip: "Deux colons très proches peuvent s'aimer…" },
  { id: 'rich', text: 'Réunir 20 pains et 6 outils en réserve', ok: (s) => (s.stock.bread || 0) >= 20 && (s.stock.tool || 0) >= 6, want: [], tip: 'Un village prévoyant résiste à tout.' },
  { id: 'pop16', text: 'Atteindre 16 habitants', ok: (s) => s.agents.length >= 16, want: ['hut'], tip: 'Un vrai bourg.' },
  { id: 'city', text: 'Prospérité : 24 bâtiments et humeur générale au-dessus de 70', ok: (s) => s.buildings.filter((b) => b.done && b.type !== 'camp').length >= 24 && s.avgMood() > 70, want: [], tip: 'Fête, taverne et chapelle aident le moral.' },
];
export const EVENTS = {
  storm: { label: 'Tempête', icon: '⛈', dur: 30, text: "Une tempête éclate : récolter dehors rend moitié moins." },
  festival: { label: 'Fête', icon: '🎉', dur: 18, text: "C'est la fête au camp ! Musique autour du feu : l'humeur remonte." },
  caravan: { label: 'Caravane marchande', icon: '🐪', dur: 36, text: "Une caravane s'arrête au camp : elle échange l'or et l'argent de l'entrepôt contre des vivres et des outils." },
  wolf: { label: 'Loups rôdeurs', icon: '🐺', dur: 48, text: "Des loups rôdent près de la forêt : y travailler est dangereux." },
  blight: { label: 'Mauvaise récolte', icon: '🥀', dur: 144, text: "Un mal frappe les cultures : les fermes rendent moitié moins." },
  harvest: { label: 'Récolte miraculeuse', icon: '🌾', dur: 72, text: "Récolte miraculeuse : les fermes rendent le double." },
  sickness: { label: 'Fièvre', icon: '🤒', dur: 60, text: "Une fièvre court au camp : certains tombent malades. Le puits et le repos aident." },
  bard: { label: 'Ménestrel de passage', icon: '🎻', dur: 24, text: "Un ménestrel de passage joue sur la place : tout le monde s'arrête pour l'écouter." },
  rumor: { label: 'Rumeur', icon: '🗣', dur: 1, text: '' },
};
export const WORK_LABEL = { wood: 'Bûcheronnage', stone: 'Taille de pierre', fish: 'Pêche', wheat: 'Agriculture', coal: 'Charbon', iron: 'Minerai', silver: 'Argent', gold: 'Or', berries: 'Cueillette', bakery: 'Boulangerie', forge: 'Forge', sawmill: 'Scierie', build: 'Construction', tavern: 'Cuisine', church: 'Prière' };
