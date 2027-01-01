# MAJIN v69 : ouverture et veille assorties au fond

À poser à la racine du dépôt, en remplaçant les fichiers existants. Contient
aussi la v68 (ouvertures animées).

| Fichier | Ce qui change |
| --- | --- |
| `3d/majin-assorti.js` | Nouveau. Le réglage « Assorti au fond » |
| `3d/majin-veilles.js` | Deux veilles de plus : Orazhal et Ciel vivant |
| `3d/majin-ouverture.js` | Une ouverture de plus : Le lever du jour |
| `3d/majin-ciel.js`, `3d/majin-dragon.js`, `3d/majin-3d.js` | Prêtent leurs scènes à l'ouverture et à la veille |
| `3d/ouvertures/lever.webp`, `3d/veilles/orazhal.webp`, `3d/veilles/ciel.webp` | Nouveaux. Aperçus des réglages |
| `index.html` | Le réglage et les deux écrans de veille |
| `apps/majin-palette.js` | Le réglage dans Ctrl+K |

Ni la base D1, ni les fonctions Cloudflare, ni TAF ne changent.

## Assorti au fond

Paramètres, « Thème & Fond d'écran », sous la liste des fonds. Ou Ctrl+K puis
`accorder`. Coupé par défaut.

| Fond | Ouverture | Veille |
| --- | --- | --- |
| Orazhal | L'envol d'Orazhal | Orazhal |
| Ciel vivant | Le lever du jour | Ciel vivant |
| Les quatre autres fonds animés | Celle choisie à la main | Celle du même nom |
| Image ou aucun fond | Celle choisie à la main | Celle choisie à la main |

- Les choix faits à la main restent enregistrés et reviennent quand le réglage
  est coupé. En choisir un autre pendant l'accord coupe le réglage.
- « Aucune » ouverture est toujours respectée.
- Réglage propre à chaque machine, non synchronisé.

## Les nouvelles scènes

- **Veille Orazhal** : il plane, la caméra change lentement de point de vue.
- **Veille Ciel vivant** : le lac à l'heure et au temps de la ville active, dont le
  nom et la météo s'affichent sous l'heure.
- **Le lever du jour** : la nuit pâlit, le soleil passe la crête. Rejoint aussi
  « Tour à tour ».
- Toutes trois se choisissent aussi seules, sans le réglage.
- Plat, ou sans accélération graphique : images fixes pour les veilles, logo pour
  l'ouverture. Doux : scènes allégées.
