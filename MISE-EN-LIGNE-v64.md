# MAJIN v64 : mise en ligne

Part de la v63. À poser à la racine du dépôt, en remplaçant les fichiers existants.
Version de solidité : l'apparence ne change pas.

| Fichier | Ce qui change |
| --- | --- |
| `index.html` | Chat affiché en texte simple, file d'attente de synchro conservée, icônes locales |
| `functions/api/majin/_securite.js` | Nouveau. En-têtes de protection communs aux relais |
| `functions/api/majin/_relais.js`, `feed.js`, `icon.js`, `ics-proxy.js` | Utilisent ces en-têtes |
| `vendor/tabler/` | Nouveau. Icônes de l'interface, version 3.65.0 figée (licence MIT) |
| `_headers` | Durée de cache des icônes |

Ni la base D1, ni TAF ne changent.

## Synchronisation

- Un envoi raté est conservé, même après un rechargement, et retenté tout seul.
- Le voyant n'affiche « À jour » que si rien n'attend.
- Une modification faite sur une autre machine pendant un envoi n'est plus sautée.
- Un réglage trop lourd (plus de 512 Ko, une image de fond par exemple) est
  signalé au lieu d'être ignoré en silence.
- « Récupérer les réglages » remplace aussi les réglages que cette machine avait envoyés.

Rechargez MAJIN sur chaque machine après la mise en ligne.
