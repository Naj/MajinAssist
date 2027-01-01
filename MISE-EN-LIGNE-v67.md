# MAJIN v67 : mise en ligne

Part de la v66. À poser à la racine du dépôt, en remplaçant les fichiers existants.

| Fichier | Ce qui change |
| --- | --- |
| `3d/majin-ciel.js` | Nouveau. Le fond « Ciel vivant » |
| `3d/majin-3d.js` | Accepte une scène sans grains et un regard plus haut |
| `index.html` | Nouveau choix dans les fonds, réglage d'aperçu, météo transmise au fond |
| `apps/majin-palette.js` | Le fond et ses ciels dans Ctrl+K |

Ni la base D1, ni les fonctions Cloudflare, ni TAF ne changent.

## Ciel vivant

- **L'activer** : Paramètres, Fond d'écran, dernière image avant le dossier. Ou
  Ctrl+K puis `fond ciel`. Les autres fonds ne changent pas et le fond actuel
  reste en place tant que celui-ci n'est pas choisi.
- **L'heure** : lever, coucher, lune et phase de la lune sont calculés pour la
  ville active de la vignette météo.
- **La météo** : celle de la vignette, relue toutes les 10 minutes. Aucune
  requête supplémentaire. Demander à MAJIN la météo d'une autre ville ne change
  pas le ciel ; activer une autre ville, oui.
- **Aperçu des ciels** : sous la liste des fonds, 4 heures et 7 temps à combiner.
  Aussi dans Ctrl+K (`ciel orage`). Le vrai ciel revient au bout de 5 minutes.
- **Plat** : image fixe du même ciel, redessinée chaque minute. **Doux** : scène
  allégée. **Immersif** : tout.
- Si Windows demande de réduire les animations, le ciel suit l'heure et la météo
  sans pluie, neige ni éclair animés.

Le décor est une création originale, calculée en code.
