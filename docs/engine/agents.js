// Les colons : dix arrivants au camp, puis des immigrants. Chacun a un ancien métier (bonus), un caractère, une ambition et un secret.
const R = (aff, tag) => ({ aff, tag });
export const SEEDS = [
  { name: 'Aldric', age: 41, job: 'fermier', color: '#7a5a2e', hair: '#3b2a18', traits: ['têtu', 'travailleur', 'méfiant envers les étrangers'],
    bio: "Ancien paysan chassé de ses terres par un seigneur : il veut sa propre ferme, à lui.", ambition: "Bâtir la plus belle ferme de la vallée.", secret: "Il a fui sans payer une dette à un marchand.", rumor: "a fui une dette en quittant son ancien village",
    rel: { 'Maëlle': R(25, 'cousine') } },
  { name: 'Maëlle', age: 29, job: 'fermière', color: '#4f8a3c', hair: '#a8541f', traits: ['joyeuse', 'curieuse', 'bavarde'],
    bio: "Elle a suivi son cousin Aldric par goût de l'aventure et pose mille questions.", ambition: "Explorer toute la vallée, jusqu'aux montagnes.", secret: "Elle possède une vieille carte indiquant de l'or dans les montagnes.", rumor: "cache une carte au trésor",
    rel: { 'Aldric': R(25, 'cousin'), 'Perrine': R(20, 'amie') } },
  { name: 'Gaspard', age: 52, job: 'boulanger', color: '#e8d9b0', hair: '#9a9a9a', traits: ['perfectionniste', 'grincheux', 'généreux en secret'],
    bio: "Son pain était réputé. Il veut un vrai four, pas un feu de camp.", ambition: "Ouvrir la première boulangerie de la colonie.", secret: "Il cache toujours un sac de graines de blé rare.", rumor: "garde un sac de blé rare pour lui",
    rel: { 'Odon': R(15, 'vieil ami') } },
  { name: 'Isaure', age: 34, job: 'pêcheuse', color: '#3f7fa8', hair: '#1f2f4a', traits: ['calme', 'observatrice', 'rêveuse'],
    bio: "Fille de pêcheurs, elle lit l'eau comme un livre et parle peu.", ambition: "Trouver le meilleur coin de pêche et nourrir tout le monde.", secret: "Elle a vu des traces de loup près de l'étang le premier soir.", rumor: "a vu des traces de loup et n'a rien dit",
    rel: { 'Bran': R(10, 'voisin') } },
  { name: 'Bran', age: 38, job: 'bûcheron', color: '#8a3a2e', hair: '#5a2a14', traits: ['robuste', 'blagueur', 'impulsif'],
    bio: "Il abat un chêne en vingt coups et chante faux en travaillant.", ambition: "Construire une scierie et devenir indispensable.", secret: "Il a abattu un arbre sacré chez lui, d'où son exil.", rumor: "a été chassé pour avoir coupé un arbre sacré",
    rel: { 'Hildegarde': R(-10, 'rivale') } },
  { name: 'Hildegarde', age: 45, job: 'forgeronne', color: '#555566', hair: '#222222', traits: ['fière', 'exigeante', 'protectrice'],
    bio: "Forgeronne sans forge : sans outils, la colonie ne tiendra pas, et elle le sait.", ambition: "Allumer la première forge avec du fer de la montagne.", secret: "Son ancien atelier a brûlé par sa faute.", rumor: "a brûlé son atelier par négligence",
    rel: { 'Bran': R(-10, 'rival') } },
  { name: 'Odon', age: 47, job: 'aubergiste', color: '#a86a2e', hair: '#6a4a2a', traits: ['jovial', 'curieux', 'rusé'],
    bio: "Il sait écouter. Chaque colonie a besoin d'un endroit où se retrouver le soir.", ambition: "Ouvrir une taverne où tout le monde se retrouve.", secret: "Il note ce que tout le monde lui confie.", rumor: "tient un carnet des confidences de chacun",
    rel: { 'Gaspard': R(15, 'vieil ami') } },
  { name: 'Thibaut', age: 36, job: 'marchand', color: '#6a3a8a', hair: '#2a1a3a', traits: ['ambitieux', 'charmeur', 'calculateur'],
    bio: "Marchand ruiné, il voit dans cette vallée l'occasion de tout recommencer.", ambition: "Trouver de l'argent ou de l'or et attirer les caravanes.", secret: "Il a emporté en cachette quelques pièces d'or de l'ancien village.", rumor: "a emporté de l'or sans le dire",
    rel: { 'Aldric': R(-10, 'ancien créancier') } },
  { name: 'Frère Anselme', age: 60, job: 'prêtre', color: '#e8e8f0', hair: '#cccccc', traits: ['serein', 'têtu dans la foi', 'curieux de tout'],
    bio: "Il veut bâtir une chapelle et veiller sur le moral de tous.", ambition: "Élever une chapelle au cœur du village.", secret: "Il doute de sa foi depuis l'exil.", rumor: "doute en secret",
    rel: { 'Perrine': R(15, 'protégée') } },
  { name: 'Perrine', age: 22, job: 'ménestrelle', color: '#d86aa0', hair: '#7a2a4a', traits: ['espiègle', 'romantique', 'bavarde'],
    bio: "Elle chante pour oublier la route et sait tout ce qui se raconte.", ambition: "Que la colonie ait des fêtes dignes de ce nom.", secret: "Elle est amoureuse de quelqu'un de la troupe, mais ne dira pas qui.", rumor: "est amoureuse en secret",
    rel: { 'Maëlle': R(20, 'amie'), 'Frère Anselme': R(15, 'protecteur') } },
];
export const EXTRA = [
  { name: 'Élise', age: 31, job: 'tisserande', color: '#c8a0d8', hair: '#4a3a2a', traits: ['douce', 'persévérante'], bio: "Arrivée par la route, elle apporte ses mains et sa patience.", ambition: "Habiller la colonie avant l'hiver.", secret: "Elle fuit un mariage arrangé.", rumor: "fuit un mariage arrangé", rel: {} },
  { name: 'Roland', age: 44, job: 'maçon', color: '#9a9a8a', hair: '#3a3a3a', traits: ['silencieux', 'précis'], bio: "Un maçon qui sait lire la pierre.", ambition: "Bâtir quelque chose qui dure mille ans.", secret: "Il a déserté l'armée.", rumor: "est un déserteur", rel: {} },
  { name: 'Sidonie', age: 27, job: 'herboriste', color: '#7ab87a', hair: '#8a5a2a', traits: ['intuitive', 'discrète'], bio: "Elle connaît toutes les herbes et leurs vertus.", ambition: "Soigner chaque malade de la colonie.", secret: "Elle collectionne des poisons.", rumor: "garde des poisons", rel: {} },
  { name: 'Garin', age: 33, job: 'chasseur', color: '#6a5a3a', hair: '#2a1a0a', traits: ['indépendant', 'franc'], bio: "Un chasseur qui préfère la forêt aux gens.", ambition: "Protéger la vallée des loups.", secret: "Il a tué un cerf du seigneur.", rumor: "est un braconnier recherché", rel: {} },
];
// bonus de métier : action → clé
export const JOB_BONUS = { fermier: 'wheat', fermière: 'wheat', boulanger: 'bakery', 'pêcheuse': 'fish', 'bûcheron': 'wood', forgeronne: 'forge', aubergiste: 'tavern', marchand: 'trade', 'prêtre': 'church', 'ménestrelle': 'mood', tisserande: 'mood', 'maçon': 'stone', herboriste: 'berries', chasseur: 'berries' };

// Personnalités chiffrées (0..1) : elles pilotent les réactions, les amitiés et les disputes.
// soc = sociabilité, temper = caractère explosif, greed = cupidité, pious = foi, lazy = paresse, glut = gourmandise, brave = courage, humor = gaieté
export const PROFILE = {
  Aldric: { soc: .25, temper: .65, greed: .35, pious: .3, lazy: .05, glut: .5, brave: .6, humor: .2, speech: 'bourru, phrases courtes', quirk: 'ressasse les terres qu\'on lui a prises', likes: ['travailleur'], dislikes: ['marchand'] },
  'Maëlle': { soc: .9, temper: .3, greed: .3, pious: .3, lazy: .2, glut: .4, brave: .6, humor: .85, speech: 'enjouée, pose des questions', quirk: 'veut tout explorer', likes: ['curieux'], dislikes: [] },
  Gaspard: { soc: .3, temper: .75, greed: .3, pious: .4, lazy: .15, glut: .8, brave: .35, humor: .15, speech: 'grincheux, pointilleux', quirk: 'critique le pain des autres', likes: ['perfectionniste'], dislikes: ['paresseux'] },
  Isaure: { soc: .3, temper: .15, greed: .15, pious: .5, lazy: .25, glut: .3, brave: .4, humor: .4, speech: 'douce, peu de mots', quirk: 'regarde l\'eau en silence', likes: ['calme'], dislikes: ['impulsif'] },
  Bran: { soc: .8, temper: .7, greed: .3, pious: .15, lazy: .2, glut: .75, brave: .85, humor: .85, speech: 'tonitruant, blagueur', quirk: 'chante faux en travaillant', likes: ['blagueur'], dislikes: ['fier'] },
  Hildegarde: { soc: .35, temper: .8, greed: .3, pious: .3, lazy: .05, glut: .4, brave: .8, humor: .2, speech: 'sec, autoritaire', quirk: 'inspecte le travail des autres', likes: ['exigeant'], dislikes: ['impulsif'] },
  Odon: { soc: .95, temper: .2, greed: .55, pious: .35, lazy: .35, glut: .8, brave: .35, humor: .8, speech: 'chaleureux, curieux des autres', quirk: 'note les confidences', likes: ['jovial'], dislikes: [] },
  Thibaut: { soc: .65, temper: .4, greed: .9, pious: .1, lazy: .35, glut: .5, brave: .3, humor: .55, speech: 'enjôleur, parle d\'affaires', quirk: 'compte tout en pièces', likes: ['ambitieux'], dislikes: ['têtu'] },
  'Frère Anselme': { soc: .6, temper: .1, greed: .05, pious: 1, lazy: .3, glut: .3, brave: .5, humor: .5, speech: 'posé, cite des proverbes', quirk: 'bénit les chantiers', likes: ['serein'], dislikes: ['blasphème'] },
  Perrine: { soc: 1, temper: .35, greed: .25, pious: .3, lazy: .4, glut: .55, brave: .4, humor: 1, speech: 'rieuse, fredonne, taquine', quirk: 'fait des rimes', likes: ['romantique'], dislikes: ['grincheux'] },
  'Élise': { soc: .5, temper: .2, greed: .2, pious: .5, lazy: .1, glut: .3, brave: .35, humor: .45, speech: 'timide et polie', quirk: 'tricote partout', likes: ['douce'], dislikes: [] },
  Roland: { soc: .15, temper: .45, greed: .25, pious: .2, lazy: .1, glut: .4, brave: .7, humor: .1, speech: 'laconique', quirk: 'évalue chaque mur du regard', likes: ['précis'], dislikes: [] },
  Sidonie: { soc: .4, temper: .25, greed: .45, pious: .3, lazy: .25, glut: .2, brave: .3, humor: .35, speech: 'mystérieuse, murmure', quirk: 'ramasse des herbes', likes: ['intuitive'], dislikes: [] },
  Garin: { soc: .2, temper: .55, greed: .35, pious: .15, lazy: .15, glut: .6, brave: .95, humor: .35, speech: 'franc et direct', quirk: 'guette les lisières', likes: ['franc'], dislikes: ['marchand'] },
  Mireille: { soc: .75, temper: .5, greed: .5, pious: .2, lazy: .5, glut: .7, brave: .3, humor: .7, speech: 'commère, tout est une histoire', quirk: 'colporte des ragots', likes: ['bavarde'], dislikes: ['discret'] },
  Tancrède: { soc: .55, temper: .35, greed: .2, pious: .6, lazy: .2, glut: .4, brave: .6, humor: .5, speech: 'noble déchu, grandes phrases', quirk: 'parle de son blason', likes: ['fier'], dislikes: [] },
  Noémie: { soc: .7, temper: .3, greed: .25, pious: .4, lazy: .2, glut: .3, brave: .5, humor: .75, speech: 'vive, enthousiaste', quirk: 'invente des jeux', likes: ['joyeuse'], dislikes: [] },
  Ysengrin: { soc: .1, temper: .6, greed: .5, pious: .1, lazy: .6, glut: .5, brave: .5, humor: .2, speech: 'sarcastique', quirk: 'ricane dans son coin', likes: [], dislikes: ['joyeuse'] },
};
EXTRA.push(
  { name: 'Mireille', age: 39, job: 'cuisinière', color: '#d88a5a', hair: '#5a3a2a', traits: ['commère', 'généreuse', 'bruyante'], bio: "Elle sait tout sur tout le monde avant même d'arriver.", ambition: "Tenir la meilleure table de la vallée.", secret: "Elle a inventé la moitié de ses histoires.", rumor: "ment sur son passé", rel: {} },
  { name: 'Tancrède', age: 50, job: 'ancien chevalier', color: '#8a9ab8', hair: '#8a8a8a', traits: ['fier', 'loyal', 'maladroit au travail'], bio: "Un noble ruiné qui n'a jamais tenu une pelle de sa vie.", ambition: "Retrouver son honneur en protégeant le village.", secret: "Son titre est faux.", rumor: "n'est pas vraiment noble", rel: {} },
  { name: 'Noémie', age: 19, job: 'bergère', color: '#e8c86a', hair: '#c88a3a', traits: ['vive', 'rêveuse', 'têtue'], bio: "Elle a quitté sa ferme sans prévenir personne.", ambition: "Voir la mer un jour.", secret: "Elle est recherchée par sa famille.", rumor: "a fugué", rel: {} },
  { name: 'Ysengrin', age: 42, job: 'colporteur', color: '#5a5a4a', hair: '#1a1a1a', traits: ['sarcastique', 'débrouillard', 'solitaire'], bio: "Il vend de tout et ne croit en rien.", ambition: "Amasser assez pour ne plus jamais dépendre de personne.", secret: "Il revend des objets volés.", rumor: "écoule des objets volés", rel: {} },
);
Object.assign(JOB_BONUS, { cuisinière: 'tavern', 'ancien chevalier': 'stone', 'bergère': 'berries', colporteur: 'trade' });
// affinité naturelle de deux colons (-1..1), stable : tempérament, humour, foi, goûts, plus un « feeling » propre au couple
export function compat(a, b) {
  const p = a.p || PROFILE[a.name], q = b.p || PROFILE[b.name]; if (!p || !q) return 0;
  let h = 0; for (const ch of [a.name, b.name].sort().join('|')) h = (h * 31 + ch.charCodeAt(0)) % 1000; const feel = (h / 1000 - 0.5) * 0.8;
  let c = 0.25 - Math.abs(p.temper - q.temper) * 0.5 - Math.max(0, p.temper + q.temper - 1.2) * 0.6 + (1 - Math.abs(p.humor - q.humor)) * 0.2 + (p.pious > .7 && q.pious < .2 ? -0.3 : 0) + (p.soc > .6 && q.soc > .6 ? 0.2 : 0) - Math.abs(p.greed - q.greed) * 0.15 + feel;
  const tagsOf = (x) => x.traits.map((t) => t.toLowerCase());
  if ((p.likes || []).some((t) => tagsOf(b).some((u) => u.includes(t))) || (p.dislikes || []).includes(b.job)) c += ((p.likes || []).some((t) => tagsOf(b).some((u) => u.includes(t))) ? 0.25 : -0.3);
  if ((q.likes || []).some((t) => tagsOf(a).some((u) => u.includes(t)))) c += 0.2;
  if ((p.dislikes || []).some((t) => tagsOf(b).some((u) => u.includes(t))) ) c -= 0.25;
  return Math.max(-1, Math.min(1, c));
}
