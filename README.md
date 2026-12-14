# Agent Society · Les feux de Valbrume

[Ouvrir la campagne sur GitHub Pages](https://faillet.github.io/Agentsociety/)

Dans cette aventure de gestion en français, dix rescapés fondent un village pour retrouver les navires perdus au large. Suivez les indices de Maëlle, Bran et Isaure à travers douze chapitres et décidez à qui remettre les clés de Valbrume.

## Jouer

- Ouvrez le chapitre en touchant le **!** au-dessus du conseil. Un objectif actif ouvre le menu correspondant. Revenez au chapitre pour choisir votre récompense.
- Touchez un **+**, ou choisissez **Construire**, un bâtiment, puis un terrain libre. **Suggérer** localise automatiquement le premier terrain disponible. Confirmez avec **Bâtir**.
- Déplacez la carte par glissement et pincez pour zoomer. Touchez une maison, un atelier ou un habitant pour l’inspecter. Les vitesses ×1, ×2, ×4 et la pause restent en haut de la carte. Les panneaux suspendent la partie.
- Consultez le bilan des réserves en touchant la barre de ressources. Ajustez les priorités, les améliorations et le personnel disponible avant une expédition. Le conseil permet de choisir un bonus de production assorti d’une contrepartie.
- Une fois la campagne terminée, les quatre grands ouvrages du mode libre demandent douze livraisons supplémentaires. Le mode Tempête augmente les besoins alimentaires et prélève un tribut en or.

La campagne utilise Canvas 2D et fonctionne sans compte, sans clé API et sans dépendance distante. La partie est sauvegardée dans le stockage local du navigateur toutes les cinq secondes de jeu et lors des actions. Changer de navigateur ou effacer les données du site peut faire perdre la progression. Les parties ne progressent pas en arrière-plan.

## Développement

Avec Node.js 20 ou plus récent, lancer `npm start` puis ouvrir [localhost:3000](http://localhost:3000). Aucune compilation nécessaire. La publication GitHub Pages sert le dossier `docs/` sur la branche `main`.

- `npm test` simule la campagne classique et Tempête, vérifie les objectifs, sauvegardes sérialisées, mandats et livraisons.
- `docs/vale/sim.js` contient les règles, les bâtiments et les chapitres. Le moteur avance par pas d’une seconde.
- `docs/vale/art.js` dessine le terrain et prépare les illustrations mises en cache. `world.js` anime la carte, gère les itinéraires et les gestes tactiles. Les trajets des personnages illustrent l’activité, la production est calculée par atelier.
- `docs/vale/main.js`, `ui.css` et `icons.js` gèrent les commandes et l’interface.

## Version d’origine

Le [prototype 3D](https://faillet.github.io/Agentsociety/prototype.html) reste accessible avec ses propres données, son moteur de simulation et son mode optionnel avec API. Il nécessite WebGL. La nouvelle campagne réutilise ses fiches de personnages et ne lit aucune clé ni sauvegarde de ce prototype. `npm run check` lance les tests historiques.
