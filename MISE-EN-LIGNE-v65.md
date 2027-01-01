# MAJIN v65 : mise en ligne

Part de la v64. À poser à la racine du dépôt, en remplaçant les fichiers existants.

| Fichier | Ce qui change |
| --- | --- |
| `index.html` | Quatrième vue de l'agenda, « Ma journée » |
| `apps/majin-journee.js`, `apps/majin-journee.css` | Nouveaux. La vue elle-même |
| `taf/js/taf-majin.js` | TAF envoie ses tâches en retard et du jour, et accepte « Fait » et « Rouvrir » |
| `taf/app.js`, `taf/sw.js` | Un appel de plus pour le pont, numéro de cache |

Ni la base D1, ni les fonctions Cloudflare ne changent.

## Ma journée

- Vignette agenda, bouton « Ma journée ». La vignette TAF doit rester sur l'accueil.
- Glissez une tâche dans un créneau vert, ou « Placer », ou « Tout placer ».
  Échap annule un glissement. Une tâche déjà placée se déplace de la même façon.
- « Fait » archive la tâche dans TAF. « Rouvrir » la réactive, sauf pour une
  tâche récurrente, dont TAF a déjà créé la suivante.
- Les créneaux vont de 9 h à 18 h et évitent les réunions, sauf celles marquées
  « Libre » dans Outlook.
- Une réunion ajoutée après coup s'affiche à côté de la tâche qu'elle chevauche.
- Le planning est synchronisé entre les machines et repart de zéro chaque jour.
  Rien n'est écrit dans Outlook.
