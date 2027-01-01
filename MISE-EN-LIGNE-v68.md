# MAJIN v68 : ouvertures animées

À poser à la racine du dépôt, en remplaçant les fichiers existants.

| Fichier | Ce qui change |
| --- | --- |
| `3d/majin-ouverture.js` | Nouveau. Les quatre scènes, leurs sons, l'arrivée des vignettes |
| `3d/ouvertures/` | Nouveau. Les quatre aperçus des réglages |
| `3d/majin-3d.js` | Le fond se prépare avant l'ouverture et se met en pause dessous |
| `index.html` | Écran de démarrage et réglage « Ouverture de MAJIN » |
| `apps/majin-palette.js` | Les ouvertures dans Ctrl+K |

Ni la base D1, ni les fonctions Cloudflare, ni TAF ne changent.

## Les ouvertures

- **L'envol d'Orazhal**, **L'éveil**, **La porte de zellige**, **La traversée** :
  environ 4,5 secondes chacune, puis les vignettes prennent leur place, chaque
  ouverture à sa manière.
- **Tour à tour** (par défaut) : une ouverture différente à chaque lancement.
- **Logo MAJIN** : l'ouverture d'origine, raccourcie. **Aucune** : pas d'ouverture.

## Passer, couper

- Un clic, une touche ou « Passer » affiche MAJIN tout de suite.
- Paramètres, « Thème & Fond d'écran », « Ouverture de MAJIN » : choix, sons,
  une fois par jour seulement, et « Voir l'ouverture ».
- Le navigateur peut bloquer le son tant que la page n'a reçu ni clic ni touche.
  Le bouton affiche alors « Activer le son » et la scène continue.
- Ces réglages sont propres à chaque machine et ne sont pas synchronisés.

## Machines modestes

- Doux : moins de grains, sans la lumière qui bave, vignettes plus sobres.
- Plat, ou sans accélération graphique : le logo, sans charger la 3D en Plat.
- Une scène qui saccade s'allège, puis s'arrête d'elle-même.
- Si le système demande moins d'animations : le nom seul, moins d'une seconde.
