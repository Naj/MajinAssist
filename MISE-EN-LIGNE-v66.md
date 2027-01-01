# MAJIN v66 : mise en ligne

Part de la v65. À poser à la racine du dépôt, en remplaçant les fichiers existants.

| Fichier | Ce qui change |
| --- | --- |
| `apps/majin-palette.js` | Nouveau. La fenêtre Ctrl+K et ses commandes |
| `index.html` | L'ancienne recherche Ctrl+K laisse la place à ce fichier |
| `taf/js/taf-majin.js` | Ctrl+K répond aussi quand le clavier est dans TAF |
| `taf/sw.js` | Numéro de cache |

Ni la base D1, ni les fonctions Cloudflare ne changent.

## Ctrl+K

- **Ajouter une tâche** : `tâche Rappeler Paul demain`, ou `+ Rappeler Paul demain`.
  Fins reconnues : aujourd'hui, demain, après-demain, un jour de la semaine,
  `15/02`, `15/02/2027`, `dans 3 jours`, `dans 2 semaines`. L'échéance s'affiche
  avant de valider, et une seconde ligne propose la tâche sans échéance.
- **Ma journée**, et les autres vues de l'agenda.
- **Changer de fond** : tapez `fond`. « Annuler » remet l'ancien fond pendant
  10 secondes, image personnelle comprise.
- **Lancer la veille** : tapez `veille`, seule ou avec un nom (`veille lune`).
- Aussi : TAF en grand, onglets, thème clair ou sombre, mode compact,
  contemplation, profondeur 3D, voix, actualités, synchronisation.
- Applications et favoris web se cherchent comme avant, maintenant sans se
  soucier des accents. Rien de ce qui est tapé ici ne part vers l'assistant IA.
- Aucune commande n'efface de données.
