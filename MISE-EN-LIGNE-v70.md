# MAJIN v70 : les couleurs suivent le fond

Part de la v69. À poser à la racine du dépôt, en remplaçant les fichiers existants.

| Fichier | Ce qui change |
| --- | --- |
| `3d/majin-assorti.js` | Les couleurs rejoignent « Assorti au fond » |
| `3d/majin-ciel.js`, `3d/majin-3d.js` | Donnent l'heure du ciel et le changement de thème |
| `index.html`, `apps/majin-apps.css` | Case « Les couleurs aussi » ; lueurs et bordures suivent la couleur d'accent |
| `apps/majin-palette.js` | Ctrl+K : « Accorder MAJIN au fond » |

Ni la base D1, ni les fonctions Cloudflare, ni TAF ne changent.

## Les teintes

| Fond | Teinte |
| --- | --- |
| Orazhal | Or |
| Ciel vivant | Bleu de lune la nuit, mauve puis rose le matin, or, vert d'eau, azur en journée, orange le soir |
| Dragon Ball Z, Avengers, Seigneur des Anneaux, Game of Thrones | Ambre, bleu électrique, braise, givre |
| Image ou aucun fond | La couleur d'accent choisie à la main |

- Si « Assorti au fond » est déjà coché, les couleurs changent dès la mise en
  ligne. Décocher « Les couleurs aussi » garde l'ouverture et la veille assorties.
- Cliquer sur une pastille de couleur coupe aussi les couleurs seules. La couleur
  choisie à la main n'est jamais perdue.
- Chaque teinte est éclaircie ou foncée selon le thème sombre ou clair, et le
  texte des boutons passe en noir ou en blanc, pour rester lisible.
- Sans l'accord, les lueurs et bordures suivent maintenant la couleur d'accent
  choisie ; certaines restaient rouges.
