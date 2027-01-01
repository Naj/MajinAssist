# MAJIN v59 : mise en ligne

Décompressez l'archive à la racine du dépôt, en remplaçant les fichiers
existants. Ne supprimez rien : l'archive ne contient que ce qui change.

| Dossier ou fichier | Ce qui change |
| --- | --- |
| `index.html` | Actualités, agenda Outlook, réglages, fond 3D, pont avec TAF |
| `3d/` | Nouveau. Scènes 3D et bibliothèque Three.js, hébergées chez vous |
| `taf/` | Nouvelle TAF, avec sa vue Focus et son pont MAJIN |
| `functions/api/[[path]].js` | API de TAF, avec les captures d'écran en plus |
| `functions/api/majin/ics-proxy.js` | Accepte outlook.office.com, n'accepte plus Google |
| `schema-taf.sql` | Description exacte de la base TAF. Rien à exécuter |

Ni la base D1 ni le code d'espace TAF ne changent.

## Après le déploiement

1. Paramètres, Agenda Outlook : coller le lien ICS, puis Valider.
2. Paramètres, Thème & Fond d'écran : choisir Plat, Doux ou Immersif. Ce
   réglage reste propre à chaque machine.
3. Si une image personnelle sert de fond, la scène 3D ne s'affiche pas :
   choisir un des cinq thèmes pour la voir.

## Facultatif

Les captures d'écran jointes aux tâches TAF demandent un espace R2 relié au
projet Cloudflare Pages sous le nom `TAF_CAPTURES`. Sans lui, tout le reste
fonctionne.
