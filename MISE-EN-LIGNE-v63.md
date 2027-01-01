# MAJIN v63 : mise en ligne

Part de la v62. À poser à la racine du dépôt, en remplaçant les fichiers existants.

| Fichier | Ce qui change |
| --- | --- |
| `index.html` | Le dragon remplace Nexus, les veilles passent en 3D, aperçus réels dans les Paramètres |
| `3d/majin-3d.js` | Outils partagés (nuages, éclairs, lumière qui bave), retrait de la scène Nexus |
| `3d/majin-dragon.js` | Nouveau. Orazhal, le dragon d'obsidienne |
| `3d/majin-veilles.js` | Nouveau. Les onze veilles en 3D |
| `3d/dragon-fixe.webp` | Nouveau. Image du dragon pour le mode Plat |
| `3d/veilles/*.webp` | Nouveau. Aperçus des onze veilles |

Ni la base D1, ni TAF, ni les fonctions Cloudflare ne changent.

## Fond d'écran

- Une machine réglée sur Nexus, ou sans choix, passe au dragon toute seule.
- Une image personnelle, « Aucun fond » et les autres thèmes ne bougent pas.
- Mode Plat : une image fixe du dragon. Doux : scène allégée. Immersif : tout.

## Écrans de veille

- La 3D suit le réglage « Profondeur 3D » de chaque machine.
- En mode Plat, ou sans accélération graphique, chaque thème garde son
  animation d'origine.
- Si une machine peine, la finesse de l'image baisse d'elle-même.
- La scène est créée à l'entrée en veille et détruite à la sortie.

Le dragon et les onze scènes sont des créations originales, modélisées en code.
