# Agent Society

Un village médiéval 2D (style Pokémon) peuplé de 10 agents autonomes. Chacun a une personnalité, des besoins
(faim, énergie, santé, humeur), un métier, de l'argent, des relations et une mémoire. Leurs décisions viennent
d'un LLM (OpenAI, modèle très peu cher). Ils peuvent faire ce qu'ils veulent : travailler, commercer, offrir,
mentir, voler, se battre, créer de nouveaux objets, prier, chanter… (action `free`).

100 % navigateur : le village tourne sur ton appareil (ordinateur ou téléphone), la clé OpenAI se saisit dans
la page (⚙), reste dans le stockage local et n'est envoyée qu'à api.openai.com. La partie est sauvegardée localement.

## Utiliser
- En ligne (GitHub Pages) : ouvre l'adresse du site, touche ⚙, colle ta clé, « Enregistrer et lancer ».
- En local : `npm start` puis http://localhost:3000 (Node 18+, aucune dépendance).
- `npm run check` vérifie la carte et simule 3 jours sans API.

## Ce qui se passe dans le village
- Chaque habitant a une **ambition**, un **secret**, des relations de départ (famille, rivalités, amours cachées), une **réputation** et des **compétences** qui progressent.
- **Événements** aléatoires (ou déclenchés par toi depuis l'onglet Village) : tempête, fête, caravane, loup, mauvaise récolte, récolte miraculeuse, impôt du seigneur, rumeur.
- Actions : travailler, parler, échanger, donner, acheter/vendre, voler, se battre, cueillir, soigner, payer l'impôt, et l'action libre `free` pour tout le reste. Le modèle peut aussi qualifier une relation (`bond` : ami, amoureux, rival…).
- Interface : bulles et émotes sur la carte, bandeaux d'actualité, chronique quotidienne, graphe des relations, fiche de chaque habitant (pensée, secret, souvenirs).

## Coût
Modèle : détecté avec ta clé (le moins cher d’abord, ex. `gpt-5-nano`). L'interface affiche appels, tokens et coût estimé.
Garde-fou « limite d'appels » (2000 par défaut) : pause automatique. Ordre de grandeur : ~0,0002 $ par décision.
Conseil : crée une clé dédiée avec une limite de dépense basse chez OpenAI.

## Code
- `docs/engine/` : carte (`world.js`), habitants (`agents.js`), règles et actions (`sim.js`), cerveau LLM (`brain.js`)
- `docs/` : interface (canvas, fiches, chronique, marché). 1 tick = 10 min de jeu, 144 ticks par jour.
