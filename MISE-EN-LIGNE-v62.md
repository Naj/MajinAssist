# MAJIN v62 : mise en ligne

Part de la v61. À poser à la racine du dépôt, en remplaçant les fichiers existants.

| Fichier | Ce qui change |
| --- | --- |
| `index.html` | Bandeau « Signal MAJIN » plus fin et immobile au repos, bouton de disposition libre utilisable partout |
| `apps/majin-apps.js` | Le bouton ouvre « Organiser » depuis Console, Roue et Vitrine |
| `apps/majin-apps.css` | Retrait de la règle de la v60 qui cachait le bouton |

Ni la base D1, ni TAF, ni les fonctions Cloudflare ne changent.

## Bouton de disposition libre

- Accueil : il déverrouille les vignettes, comme avant.
- Applications : il ouvre les panneaux, déjà déverrouillés. Un second clic
  verrouille et ramène à la présentation choisie.

## Bandeau « Signal MAJIN »

- Au repos, un filet fixe. L'effet choisi s'anime quand MAJIN réfléchit ou parle.
- Les boutons d'effets apparaissent au survol. Cliquer en montre un aperçu de
  deux secondes et demie.
