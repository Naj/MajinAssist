# TAF — Travail à Faire

**by Majin** · Organisateur de tâches collaboratives, archivage et retours d'expérience.

Application web autonome : aucun build, aucune dépendance, aucun serveur. Tout tient dans
des fichiers statiques déposés à la racine, prêts pour Cloudflare Pages.

---

## Nouveautés — frise imprimable, déplacer une barre entière (novembre 2026)

**Déplacer une tâche entière sur la frise**
- Glissez une **barre** : la date de création et l'échéance bougent ensemble, la durée reste la même.
  Une bulle indique la nouvelle période et le décalage (`15/09/2026 → 23/11/2026 (+4 j)`).
- L'**extrémité droite** garde son rôle : elle change l'échéance seule.
- Un simple clic ouvre toujours la fiche (le glisser ne démarre qu'au-delà de 4 px).
- Un toast « Annuler » permet de revenir en arrière ; la synchronisation suit.
- Au clavier : barre sélectionnée, `Alt` + `←` / `→` (avec `Maj` : une semaine), `Entrée` valide, `Échap` annule.
- Les tâches archivées et celles sans échéance ne se déplacent pas en bloc (étirez l'extrémité pour poser une échéance).

**Frise imprimable** — nouveau document dans *Exporter et imprimer* (proposé d'office depuis la vue Frise)
- A4 paysage, une page : une ligne par tâche, de la création à l'échéance, aux couleurs des statuts.
- Période : *toutes les tâches* (comme à l'écran), *4 mois*, *6 mois* ou *12 mois* à partir du mois dernier.
  Les tâches hors période sont comptées dans le sous-titre ; celles qui débordent sont coupées en pointillés.
- Options : appliquer les filtres actifs, grouper par statut, inclure les archivées (en vert, jusqu'à la clôture).
- Repères : mois, semaines quand la place le permet, trait orange « Aujourd'hui », losange d'échéance
  avec sa date, retard hachuré, barre tramée pour les tâches sans échéance, légende.

## Nouveautés — frise interactive, calendrier imprimable, impressions refaites (novembre 2026)

**Frise interactive**
- Glissez l'extrémité droite d'une barre pour changer l'échéance, à la souris ou au doigt. Une bulle indique la nouvelle date et l'écart (« dim. 22/11/2026 (+3 j) »).
- Une tâche sans échéance s'étire de la même façon pour en recevoir une.
- La nouvelle échéance ne peut jamais tomber avant la date de création. Un bouton *Annuler* reste disponible quelques secondes après chaque changement.
- Au clavier : `Tab` jusqu'à la poignée, flèches gauche et droite (`Maj` pour une semaine), `Entrée` pour valider, `Échap` pour annuler.

**Calendrier imprimable**
- Nouveau document *Calendrier du mois* dans *Exporter et imprimer* : A4 paysage, au choix du mois.
- Options : appliquer les filtres actifs, lister les tâches sans échéance sous la grille, inclure les tâches archivées.
- Depuis la vue Calendrier, l'icône d'impression et `Ctrl+P` proposent directement le mois affiché.

**Impressions refaites à la charte Orange**
- **Couleurs et fonds imprimés tels quels** (carré TAF, bloc « by Majin », statuts, retards, tags), même si l'option « Graphiques d'arrière-plan » du navigateur est décochée.
- **En-tête commun** : carré TAF, titre, filet orange, date d'édition. Un pied de page sur chaque document.
- **Liste** : groupes par statut avec leur couleur, case à cocher à la main, échéance relative en couleur, tags.
- **Tableau de bord** : les six chiffres clés et les graphiques de l'écran (barres par mois, horizon, top des collaborations), plus les prochaines échéances avec leur statut.
- **Synthèse REX** : passe en A4 portrait sur deux colonnes, chaque REX dans un encadré, une zone « À retenir pour la suite ». Option *Tenir sur une seule page*, à décocher pour une synthèse longue.
- **Fiche tâche** : carte d'identité (statut, collaboration, dates, difficulté, tags), sections, liens et captures, zone de réunion à bandeau noir.
- **Une seule page, vraiment** : la réduction compte désormais dans la mise en page, donc plus de seconde page presque vide.

**Fenêtre « Exporter et imprimer »**
- Une icône par document.
- Le format affiche l'orientation (« PDF · A4 paysage »).
- **Aperçu fidèle** de chaque document, qui suit les options cochées (le calendrier montre les vraies échéances du mois).
- **Cases à cocher à la charte** : carrées, orange une fois cochées. Elles s'appliquent aussi dans toute l'appli.

---

## Nouveautés — calendrier et frise chronologique (novembre 2026)

Le Kanban est remplacé par deux vues, au choix à côté des filtres : **Liste · Calendrier · Frise**.
La vue choisie est mémorisée, et les filtres (statut, collaboration, tag, échéance, recherche) s'appliquent aux trois.

**Calendrier**
- Mois complet, du lundi au dimanche : chaque tâche est posée sur son échéance, avec la couleur de son statut. Les retards sont en orange.
- **Glisser une tâche sur un autre jour** change son échéance. Un bouton *Annuler* reste disponible quelques secondes.
- Le panneau **Sans échéance** liste les tâches à planifier : il suffit de les glisser sur un jour.
- Un clic sur un jour affiche ses tâches sous la grille. *+ Tâche pour ce jour* ou un double-clic crée une tâche avec cette échéance.
- Les flèches du clavier passent d'un jour à l'autre. *Aujourd'hui* ramène au jour courant.
- Option *Afficher les tâches archivées* : elles apparaissent barrées, au jour de leur clôture.
- Sur téléphone, des carrés de couleur remplacent les intitulés et le détail s'affiche sous la grille.

**Frise chronologique**
- Une ligne par tâche, regroupée par statut. La barre va de la création à l'échéance, un losange marque l'échéance et un trait orange marque aujourd'hui.
- Les retards prolongent la barre en hachuré orange jusqu'à aujourd'hui. Une tâche sans échéance est une barre ouverte jusqu'à aujourd'hui.
- Trois échelles : **Semaines**, **Mois**, **Trimestres** (l'échelle est mémorisée). La frise s'ouvre centrée sur aujourd'hui.
- Option *Afficher les tâches archivées*, de la création à la clôture, en vert.
- Un clic sur une ligne ou une barre ouvre la fiche.

**Autres changements**
- Le bouton *Imprimer* de l'onglet Archives est retiré. La *Synthèse REX* reste, et *Exporter et imprimer* (`Ctrl+P`) propose toujours tous les documents.
- Correction : le filtre « Échéance » et le champ « Date d'échéance » de la fiche portaient le même identifiant, et l'étiquette du champ visait le filtre.

---

## Nouveautés — refonte de l'interface (octobre 2026)

Nouvelle présentation, fidèle à la maquette « TAF — refonte » :

- **Liste**
  - tâches regroupées par statut, chaque groupe repliable (le repli est mémorisé) ;
  - filtre par statut en boutons, avec le nombre de tâches ;
  - échéance relative : « dans 8 j », « 2 j de retard » ;
  - initiales de la collaboration et tags en couleur ;
  - un clic sur le sujet ouvre la fiche, un clic sur une autre cellule la modifie sur place (`Tab` passe toujours à la suivante).
- **Colonnes affichées**
  - au premier lancement de cette version, la liste ne garde que Sujet, Collaboration, Objectif, Date d'échéance et Action ;
  - le statut est donné par les groupes, la date de création s'affiche sous le sujet ;
  - tout se réaffiche depuis le bouton **Colonnes**.
- **Fiche tâche**
  - panneau latéral, statut en boutons, tags en étiquettes (Entrée ou virgule pour ajouter) ;
  - difficulté à côté de la date ;
  - bouton d'impression de la fiche.
- **Kanban** : remplacé en novembre 2026 par le calendrier et la frise chronologique (voir plus haut).
- **Archives**
  - chaque REX en carte à deux colonnes : contexte à gauche (durée, échéance tenue ou dépassée, difficulté), REX à droite ;
  - nouveau filtre **REX à rédiger** ;
  - le filtre par tag fonctionne désormais.
- **Tableau de bord**
  - six chiffres clés, dont le taux de réalisation ;
  - tâches actives par mois de création, horizon des échéances, top des collaborations (en cours et archivées), prochaines échéances.
- **Mode sombre**
  - bouton lune / soleil dans l'en-tête, ou *Réglages → Confort → Apparence* (automatique, clair, sombre) ;
  - l'impression reste toujours en noir sur blanc.
- **Exporter et imprimer** : une seule fenêtre, ouverte par `Ctrl+P`, l'icône d'impression, *Exporter PDF* ou *Réglages*. Elle propose :
  - la liste des tâches (PDF ou CSV, filtres actifs au choix) ;
  - le tableau de bord (avec un encart « Points à remonter » en option) ;
  - la synthèse REX (par période) ;
  - la **fiche tâche imprimable** (nouvelle, A4 portrait, avec une zone de notes de réunion) ;
  - la sauvegarde complète.
- **Raccourci `/`** pour chercher.
- **Mobile**
  - cartes empilées, onglets pleine largeur ;
  - filtres qui défilent sur une ligne ;
  - bouton *Nouvelle tâche* fixé en bas de l'écran.

Rien ne change dans les données : même clé `pic-majin:v1`, mêmes tables D1.

---

## Nouveautés — liens et captures d'écran (octobre 2026)

**Dans la fiche d'une tâche**, une section *Liens et captures* sous le REX :

- **Liens internet**
  - collez une adresse, ou plusieurs d'un coup ;
  - chaque lien s'ouvre dans un nouvel onglet, se copie (ordinateur) ou se partage (mobile).
- **Captures d'écran**
  - `Win+Maj+S` puis `Ctrl+V` dans la fiche ouverte, glisser-déposer, ou *Ajouter une capture* ;
  - sur téléphone, boutons **Photo** et **Galerie** ;
  - les images sont réduites et compressées en WebP (environ 100 à 300 Ko) et rangées dans le navigateur (IndexedDB, pas `localStorage`) ;
  - clic sur une vignette pour l'agrandir ou la télécharger.
- **Indicateurs** dans le tableau, les fiches mobiles et le détail du jour du calendrier : icône lien + nombre, icône image + nombre.
- **REX avant / après**
  - dans la fiche d'une tâche archivée, marquez une capture *Avant* et une *Après* ;
  - elles s'affichent sur la carte d'archive, dans la Synthèse REX et sur son impression.
- **Sauvegarde avec images** : *Réglages* → *Mes données* → case *Inclure les captures d'écran*.
  - L'export JSON garde le même format, avec un champ `images` en plus.
  - L'import restaure les captures qui manquent sur l'appareil.
- **Synchronisation des captures** par Cloudflare R2, avec le **même code d'espace** que la synchro D1 (voir [docs/CLOUDFLARE-R2.md](docs/CLOUDFLARE-R2.md)).
  - Sans R2, tout fonctionne : les captures restent sur l'appareil où elles ont été ajoutées.

**Comportements à connaître :**

- *Dupliquer* recopie les liens et les captures sous de nouveaux identifiants : retirer une capture de la copie ne touche pas l'original.
- Une tâche récurrente replanifiée reprend les liens, pas les captures.
- Une tâche supprimée garde ses images 120 jours, comme sa trace de suppression, puis elles sont effacées ici et sur R2.
- Une nouvelle tâche qui n'a qu'un lien ou une capture n'est pas considérée comme vide.

**Fichiers ajoutés ou modifiés par cette version :**

| Fichier | |
|---|---|
| `index.html` | modifié : nouvelle structure (refonte), module, fenêtre d'export |
| `app.js` | modifié : refonte des écrans, mode sombre, fenêtre d'export, fiche imprimable, pièces jointes, synchro R2 |
| `styles.css` | **réécrit** : nouvelle charte écran clair / sombre ; ouverture animée et impressions conservées |
| `sw.js` | modifié : nouveaux fichiers dans le cache hors ligne, version `taf-majin-v17` |
| `_headers` | modifié : `js/*` et `css/*` jamais mis en cache |
| `functions/api/[[path]].js` | modifié : route `/api/captures/:id` (R2), `r2` dans `/api/ping` |
| `css/taf-pieces-jointes.css` | **nouveau** |
| `js/taf-liens.js`, `js/taf-images.js`, `js/taf-captures-db.js`, `js/taf-captures-sync.js`, `js/taf-pieces-jointes.js`, `js/taf-rex-captures.js`, `js/taf-sauvegarde.js` | **nouveaux** |
| `docs/CLOUDFLARE-R2.md` | **nouveau** : pas à pas R2 |

Les données existantes ne bougent pas : même clé `pic-majin:v1`, mêmes tables D1, aucune migration à lancer.

---

## Ce que fait l'application

**Tâches**
- Tableau reprenant la trame d'origine : Date, Sujet, Collaboration, Objectif, Date d'échéance, Action, Commentaire, REX.
- Saisie directe dans les cellules. `Tab` passe à la cellule suivante, `Échap` annule, `Ctrl+Entrée` valide un champ long.
- Tri sur n'importe quelle colonne (clic sur l'intitulé, second clic pour inverser). Le tri est mémorisé.
- Recherche plein texte, filtre par collaboration, filtre par échéance (en retard / aujourd'hui / sous 7 jours / sans échéance).
- Rail de couleur à gauche de chaque ligne : orange en retard, jaune aujourd'hui, bleu sous 7 jours, gris plus tard.

**Notes en attente**
- Une case sous le tableau pour ce qui n'est pas encore une tâche : une idée, une relance, un point à creuser.
- Saisie au fil de l'eau, `Entrée` pour ajouter. Un clic sur une note la corrige.
- *En faire une tâche* : la note devient une ligne du tableau, son texte passe en sujet, la date du jour est posée et le curseur atterrit sur la collaboration.
- Les notes suivent la synchronisation comme les tâches, et s'impriment en bas de la feuille.

**Archivage et REX**
- Une case à cocher par ligne : la tâche part avec une animation et un son de validation.
- 7 secondes pour annuler via le bandeau qui s'affiche.
- L'onglet Archives présente chaque tâche close sous forme de fiche REX, avec le délai de traitement calculé.
- Le REX se rédige ou se corrige à tout moment. Une tâche archivée peut être réactivée.

**Impression**
- Bouton *Imprimer* : A4 paysage, mise en page identique au tableau d'origine (titre encadré, bloc noir « by Majin »).
- Le contenu est automatiquement mis à l'échelle pour tenir sur **une seule page**.
- Des lignes vides sont ajoutées pour compléter à la main.
- Ce qui est imprimé correspond aux filtres actifs à l'écran.

**Tableau de bord**
- Cinq indicateurs : en cours, en retard, sous 7 jours, archivées, taux de réalisation et délai moyen.
- Répartition par collaboration (en cours / archivées), activité sur 6 mois, état des échéances, prochaines échéances cliquables.

**Réglages**
- Renommage de chaque intitulé de colonne, masquage à l'écran comme à l'impression.
- Rappels d'échéance : bandeau dans l'application + notification système si autorisée. Délai réglable (jour même à 7 jours avant).
- Son de validation, affichage compact.
- Export JSON (sauvegarde complète), export CSV (point-virgule, ouvrable dans Excel).
- Import JSON pour restaurer une sauvegarde : fusion par horodatage, la version la plus récente l'emporte.
- **Import CSV pour ajouter des tâches en lot.** Le bouton *Télécharger le modèle CSV* produit un fichier aux intitulés de vos colonnes du moment, avec trois exemples à remplacer. Complétez-le dans votre tableur, réimportez-le : une ligne devient une tâche.

Le lecteur CSV accepte le point-virgule comme la virgule, les guillemets, les retours à la ligne
dans une cellule, les dates en `26/08/2026` comme en `2026-08-26`, les statuts avec ou sans
accents, et la difficulté en chiffre (1-5) comme en étoiles. Seule la colonne **Sujet** est
obligatoire : une ligne sans sujet est ignorée et signalée.

**Synchronisation multi-appareils**
- Un même **code d'espace** saisi sur plusieurs appareils suffit : tout se retrouve.
- Le code ne quitte jamais votre navigateur. Seule son empreinte SHA-256 part vers le serveur, qui ne peut donc pas lire vos données par lui-même — mais ne le perdez pas, il est irrécupérable.
- Fusion tâche par tâche : la version modifiée le plus récemment l'emporte. Deux appareils peuvent travailler hors ligne puis se rejoindre.
- Une suppression laisse une trace 120 jours, le temps qu'elle atteigne les autres appareils, puis disparaît.
- Voyant d'état dans l'en-tête : vert synchronisé, jaune en attente, orange en cours, gris hors ligne. Un clic force l'échange.

**Rappel du matin, application fermée**
- Un déclencheur Cron interroge chaque matin les échéances et envoie une notification aux appareils abonnés.
- Le message poussé est **vide** : le service worker demande le détail à l'API au moment d'afficher la notification. Rien de personnel ne transite par les serveurs de push de Google ou Apple.
- Sur iPhone : ajoutez d'abord TAF à l'écran d'accueil, puis activez les rappels depuis l'application installée (contrainte iOS, pas de TAF).

**Synthèse REX**
- Bouton *Synthèse REX* dans l'onglet Archives.
- Période au choix : trimestre en cours, trimestre précédent, année, depuis le début.
- Tâches closes, REX rédigés, collaborations engagées, délai moyen ; puis les REX regroupés par collaboration.
- Impression sur **une seule page**, trois colonnes, même en-tête que le reste.

**Ouverture animée**
- Séquence de 10 secondes avec partition Web Audio : les neuf carrés s'assemblent, le bloc TAF apparaît, le titre s'ouvre, les trois mots se posent, le tampon *by Majin* frappe, un balayage orange livre l'application.
- Partition **marimba** : bois chaud, gamme pentatonique montante sur les neuf carrés, roulé d'accord au final. Chaque frappe est une fondamentale sinus doublée d'une attaque brève à 3,94 fois la fréquence — c'est ce rapport inharmonique qui donne le bois.
- Le son se coupe dans Réglages → Confort sans désactiver l'animation.
- *Passer* à tout moment, ou `Échap`. Désactivable dans Réglages → Confort, où l'on peut aussi la revoir.
- Les navigateurs bloquent le son tant que rien n'a été touché : un bouton *Activer le son* apparaît le cas échéant, et le premier clic suffit.
- Animation réduite au strict minimum si le système demande de limiter les mouvements.

**Partout, tout le temps**
- Responsive : tableau sur grand écran, fiches empilées sur mobile.
- PWA installable (bouton *Installer*, ou « Ajouter à l'écran d'accueil » sur iOS).
- Service worker : fonctionne hors ligne une fois la première visite faite.

---

## Raccourcis clavier

| Touche | Effet |
|---|---|
| `N` | Nouvelle tâche |
| `/` | Rechercher |
| `Entrée` | Ajouter la note saisie |
| `Tab` | Cellule suivante |
| `Échap` | Annuler la saisie / fermer un panneau |
| `Ctrl` + `P` | Exporter et imprimer (la fiche ouverte, sinon le document de l'onglet en cours) |
| `Alt` + `←` / `→` | Frise : décaler la tâche sélectionnée d'un jour (`Maj` : une semaine), `Entrée` pour valider |
| `Échap` | Passer l'ouverture animée |

---

## Où sont les données

Toujours dans le `localStorage` du navigateur, sous la clé `pic-majin:v1` : l'application
fonctionne intégralement sans serveur, hors ligne comprise.

Si la synchronisation est activée, une copie part en plus dans votre base D1, rangée sous
l'empreinte de votre code d'espace. Le local reste la référence de travail ; le serveur sert
de point de rendez-vous entre appareils.

**Exporter (JSON)** et **Importer** restent disponibles dans tous les cas — l'import est
additif, il ajoute les tâches absentes sans écraser les vôtres.

---

## Mise en ligne

### 1. Dépôt GitHub

```bash
git init
git add .
git commit -m "TAF — Travail à Faire"
git branch -M main
git remote add origin https://github.com/<votre-compte>/pic-majin.git
git push -u origin main
```

### 2. Cloudflare Pages

Dashboard Cloudflare → **Workers & Pages** → **Create** → **Pages** → **Connect to Git** →
sélectionnez le dépôt, puis :

| Réglage | Valeur |
|---|---|
| Framework preset | `None` |
| Build command | *(laisser vide)* |
| Build output directory | `/` |
| Root directory | *(laisser vide)* |

Les fichiers de l'application sont **à la racine du dépôt** ; le dossier `functions/` est
détecté automatiquement par Pages et devient l'API `/api/*`. Chaque `git push` sur `main`
redéploie.

### 3. Base D1 (synchronisation)

**Sans ligne de commande**, depuis le tableau de bord Cloudflare :
*Storage & Databases* → *D1 SQL Database* → **Create** → nommez la base `pic`.
Puis onglet **Console** de cette base : collez le contenu de `schema.sql` et exécutez.

Avec Wrangler si vous l'avez :

```bash
npx wrangler d1 create pic
npx wrangler d1 execute pic --remote --file=./schema.sql
```

Puis dans le projet Pages → **Settings** → **Bindings** → **D1 database bindings** :

| Variable | Base |
|---|---|
| `DB` | `pic` |

Facultatif, pour que les captures d'écran suivent sur tous les appareils : une liaison R2
`TAF_CAPTURES` vers un bucket `taf-captures` (pas à pas : [docs/CLOUDFLARE-R2.md](docs/CLOUDFLARE-R2.md)).

Vérifiez avec `https://<projet>.pages.dev/api/ping` → doit répondre `{"ok":true,"db":true,…}`.

Dans l'application : **Réglages** → **Synchronisation** → saisissez un code d'espace
(8 caractères minimum), puis le même code sur vos autres appareils.

### 4. Rappels poussés (worker Cron)

Les clés se génèrent **sans rien installer** : ouvrez `tools/generer-cles-vapid.html`
d'un double-clic. Tout se calcule dans le navigateur, hors ligne.

Le worker se crée aussi depuis le tableau de bord : *Workers & Pages* → **Create** →
*Start with Hello World*, collez le contenu de `worker-rappels/src/index.js`, puis dans
*Settings* ajoutez la liaison D1 `DB`, les quatre secrets, et le déclencheur Cron `0 6 * * *`.

Avec Wrangler si vous l'avez :

```bash
node tools/generate-vapid.mjs
cd worker-rappels
# renseignez database_id dans wrangler.toml
npx wrangler secret put VAPID_PUBLIC
npx wrangler secret put VAPID_JWK
npx wrangler secret put VAPID_SUBJECT
npx wrangler secret put CRON_TEST_KEY
npx wrangler deploy
```

Ajoutez aussi `VAPID_PUBLIC` comme **variable d'environnement du projet Pages** : c'est elle
que le navigateur récupère via `/api/push/vapid` pour s'abonner.

Test immédiat sans attendre le matin :
`https://pic-rappels.<votre-sous-domaine>.workers.dev/run?key=<CRON_TEST_KEY>`

Le Cron est réglé sur `0 6 * * *` (UTC) dans `wrangler.toml` — 8 h en heure d'été française.

### 5. Vérifications après le premier déploiement

- `https://<projet>.pages.dev/manifest.webmanifest` renvoie bien du JSON.
- Le bouton *Installer* apparaît dans l'en-tête (Chrome/Edge desktop et Android).
- Rechargez deux fois, coupez le réseau : l'application doit toujours s'ouvrir.

### Aperçu en local

```bash
python3 -m http.server 8080
# puis http://localhost:8080
```

Le service worker et l'installation PWA exigent `http://localhost` ou `https://` :
ils ne fonctionnent pas en `file://`.

---

## Fichiers

```
index.html                    structure de l'application
styles.css                    charte Orange, animations, responsive, feuilles d'impression
app.js                        logique complète (données, tri, archivage, REX, synchro, synthèse)
intro.js                      ouverture animée de 10 s et sa partition Web Audio
js/                           liens, captures d'écran, REX avant / après, sauvegarde avec images
css/taf-pieces-jointes.css    styles des liens et captures
docs/CLOUDFLARE-R2.md         pas à pas pour synchroniser les captures
sw.js                         service worker : cache hors ligne + réception des rappels
manifest.webmanifest          déclaration PWA
schema.sql                    tables D1 (tasks, meta, subs)
functions/api/[[path]].js     API de synchronisation (D1) et des captures (R2), servie par Pages Functions
worker-rappels/               worker Cron qui envoie les rappels du matin
modele-taches-TAF.csv         modèle vierge pour l'import en lot
tools/generer-cles-vapid.html génération des clés dans le navigateur, sans installation
tools/generate-vapid.mjs      même chose en ligne de commande
favicon.svg                   icône navigateur
icon-192.png                  icône PWA
icon-512.png                  icône PWA
icon-maskable-512.png         icône Android adaptative
_headers                      en-têtes Cloudflare Pages (sécurité + cache)
```

---

## Charte graphique

Palette Orange (octobre 2015). Orange `#FF7900` pour l'action et l'urgence, noir et blanc pour
la structure, vert `#50BE87` pour ce qui est accompli, bleu `#4BB4E6` pour la collaboration,
jaune `#FFD200` pour l'imminent. Angles droits, pas d'arrondi, typographie Helvetica Neue / Arial.

## Mettre à jour la version en ligne

Rien à faire : `git push` suffit. Le service worker interroge le réseau en premier pour
`index.html`, `app.js`, `styles.css` et `intro.js`, et `_headers` interdit leur mise en cache
côté navigateur comme côté CDN. Un déploiement s'applique au rechargement suivant.

Le cache ne sert plus que de secours hors ligne : si le réseau est absent, la dernière
version connue est servie. Les icônes et le manifeste, eux, restent en cache une semaine.

Quand une nouvelle version prend la main sur un onglet déjà ouvert, la page se recharge
une fois d'elle-même pour que l'écran corresponde au code servi. L'application vérifie
également l'existence d'une mise à jour toutes les quinze minutes.

## Détails d'implémentation utiles à savoir

Les notes en attente sont rangées dans la même liste que les tâches, avec un champ
`kind: "note"`. Elles héritent ainsi de la synchronisation, de la fusion par horodatage et
des pierres tombales sans qu'il faille toucher au schéma D1 ni à l'API. Partout ailleurs
elles sont filtrées : elles ne comptent pas dans les indicateurs, ne déclenchent pas de
rappel, n'apparaissent pas dans les archives.

Au chargement, une ligne de tâche entièrement vide est supprimée : une ligne créée puis
abandonnée n'encombre plus le tableau.

## Ce que le serveur ne fait pas

Le code d'espace tient lieu de clé d'accès : quiconque le connaît accède aux données de
l'espace. C'est volontairement simple et sans compte à créer. Choisissez un code long et
gardez-le dans un gestionnaire de mots de passe. Si vos données deviennent sensibles,
l'étape suivante serait un chiffrement du contenu dans le navigateur avant envoi — le
serveur ne stockerait alors que des blocs illisibles.


## Renommage

L'application s'appelait auparavant PIC — Programme d'Interaction Collaboratif.
La clé de stockage locale reste `pic-majin:v1` et la liaison D1 reste `DB` :
les renommer effacerait les données déjà présentes dans les navigateurs et
imposerait de tout resynchroniser. Le nom interne de l'API d'ouverture animée
(`window.PICIntro`) est également conservé.
