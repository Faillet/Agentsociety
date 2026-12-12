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
