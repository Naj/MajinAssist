# MAJIN v61 : mise en ligne

Part de la v60. À poser à la racine du dépôt, en remplaçant les fichiers existants.

| Fichier | Ce qui change |
| --- | --- |
| `index.html` | Panneau « Importer mes favoris web », panneaux des Paramètres qui se réduisent entièrement, nom des catégories personnelles |
| `apps/majin-favoris.js` | Nouveau. Lecture, tri et import du fichier de favoris |
| `apps/majin-apps.js` | Icônes demandées seulement quand la vignette approche de l'écran |
| `apps/majin-apps.css` | Style de l'import, noms longs limités à trois lignes |

Ni la base D1, ni TAF, ni les fonctions Cloudflare ne changent.

## Importer des favoris

Paramètres, « Importer mes favoris web ». Fichiers acceptés : l'export HTML
d'Edge, Chrome ou Firefox, la sauvegarde JSON de Firefox et le fichier
`Bookmarks` de Chrome ou Edge.

- Les favoris importés deviennent des vignettes ordinaires, synchronisées et
  comprises dans l'export des préférences.
- Réimporter un fichier plus récent ne propose que les nouvelles adresses.
- « Annuler cet import » reste disponible jusqu'au rechargement de la page.
- L'assistant ne reçoit pas les favoris importés. La recherche Ctrl+K les trouve.

Ne déposez pas votre fichier de favoris dans ce dépôt : il est public.
