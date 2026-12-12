# Agent Society

Une colonie en 3D (low-poly, three.js) : dix colons débarquent dans une vallée sauvage avec un feu de camp et
quelques tentes. Il faut tout bâtir : couper du bois, tailler la pierre, miner charbon, fer, argent et or,
construire huttes, entrepôt, ferme, pêcherie, scierie, mine, boulangerie, forge, taverne, chapelle.
Leurs décisions viennent d'un LLM (OpenAI, modèle très peu cher) ; ils ont personnalité, ambition, secret,
relations, réputation, compétences et mémoire.

100 % navigateur : tout tourne sur ton appareil. La clé OpenAI se saisit dans ⚙, reste dans le stockage local
et n'est envoyée qu'à api.openai.com. Sans clé, un cerveau de secours à règles fait vivre la colonie.

## Utiliser
- En ligne (GitHub Pages) : ouvre le site, touche ⚙, colle ta clé, « Enregistrer et lancer ».
- En local : `npm start` puis http://localhost:3000.
- `npm run check` simule 3 jours sans API et affiche un rapport.

## Caméra
Un doigt / glisser : déplacer. Pincer : zoomer. Deux doigts qui tournent (ou clic droit / Maj + glisser) : pivoter. Molette : zoom. Toucher un colon : le suivre et ouvrir sa fiche.

## Mode dieu (onglet Colonie et fiche d'un colon)
Beau temps / orage, événements (tempête, fête, caravane, loups, mauvaise récolte, récolte miraculeuse, rumeur),
don de ressources, miracle (bâtiment qui surgit), finir les chantiers, faire venir un colon, soigner, téléporter
un colon, lui souffler une idée.

## Code
- `docs/engine/` : carte (`mapgen.js`), données (`defs.js`), colons (`agents.js`), règles (`sim.js`), cerveau LLM (`brain.js`).
- `docs/view/` : terrain, bâtiments, personnages, monde 3D. `docs/game.js` : interface. 1 tick = 10 min de jeu.
- `docs/vendor/` : three.js (embarqué).
