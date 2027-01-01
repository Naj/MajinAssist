// ─────────────────────────────────────────────────────────────────────────────
// MAJIN v66 — Ctrl+K : applications, favoris web et commandes de MAJIN
//
// Tout se passe dans le navigateur : rien de ce qui est tapé ici ne part vers
// l'assistant IA. Les applications viennent de getSearchIndex() (index.html).
//
// Ajouter une commande = une ligne dans commandes() :
//   { n: nom, d: précision, i: icône Tabler, m: 'autres mots', f: () => action }
//   x: mot qui, tapé seul, met cette commande en tête.
//   s: 'texte ' à la place de f : la ligne complète la saisie au lieu d'agir.
// Jamais de commande qui efface des données : Entrée part vite.
// ─────────────────────────────────────────────────────────────────────────────

window.PALETTE = (() => {
  const esc = icsEscapeHtml;
  const $ = (id) => document.getElementById(id);
  const FONDS = [['dragon', 'Dragon Orazhal'], ['dbz', 'Dragon Ball Z'], ['avengers', 'Avengers'], ['sda', 'Seigneur des Anneaux'], ['got', 'Game of Thrones'], ['ciel', 'Ciel vivant']];
  const RELIEFS = [['plat', 'Plat'], ['doux', 'Doux'], ['immersif', 'Immersif']];
  let lignes = [], actif = -1, retour = null;

  const norme = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’]/g, "'").toLowerCase().trim();

  // ── Gestes de MAJIN ────────────────────────────────────────────────────────
  // Une commande doit montrer son effet : rien ne reste caché dessous.
  function degager() {
    if (zenActif) toggleZen();
    if (tafPlein()) tafCollapse();
  }
  function onglet(id) {
    degager();
    swTab(document.querySelector(`.tab[onclick*="'${id}'"]`), id);
  }
  function agenda(vue) {
    onglet('home');
    const v = $('dw-cal');
    if (!v) return dire("La vignette agenda est absente de l'accueil.");
    setCalVue(vue);
    v.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  function veille(id) {
    degager();
    if (id) selectStandbyTheme(id);
    // La touche Entrée qui lance la veille l'arrêterait aussitôt.
    setTimeout(enterStandby, 250);
  }
  function fond(id) {
    const image = localStorage.getItem('majin_wallpaper'), fx = localStorage.getItem('majin_wallpaper_fx');
    const vignette = (x) => document.querySelector(`.wp-thumb[onclick*="'${x}'"]`);
    const poser = (x) => x === 'aucun' ? clearWallpaper(true) : setAnimatedWallpaper(x, vignette(x));
    poser(id);
    // Changer de fond efface l'image personnelle : on la garde le temps d'un regret.
    dire('Fond changé.', 'Annuler', () => { if (image) setWallpaperUrl(image); else poser(fx || 'dragon'); });
  }

  // ── Tâches TAF ─────────────────────────────────────────────────────────────
  const iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const enClair = (s) => new Date(s + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).replace(' 1 ', ' 1er ');
  const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];

  function jourDit(mot) {
    const m = norme(mot), d = new Date();
    d.setHours(12, 0, 0, 0);
    const dans = (n) => { d.setDate(d.getDate() + n); return iso(d); };
    if (m === "aujourd'hui") return dans(0);
    if (m === 'demain') return dans(1);
    if (/^apres[- ]demain$/.test(m)) return dans(2);
    let r = m.match(/^dans (\d{1,3}) (jour|semaine)s?$/);
    if (r) return dans(r[1] * (r[2] === 'jour' ? 1 : 7));
    const j = JOURS.indexOf(m);
    if (j >= 0) return dans((j - d.getDay() + 7) % 7 || 7);
    r = m.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?$/);
    if (!r) return '';
    const essai = (a) => { const x = new Date(a, r[2] - 1, +r[1], 12); return x.getMonth() === r[2] - 1 && x.getDate() === +r[1] ? iso(x) : ''; };
    if (r[3]) return essai(+r[3]);
    // Sans année : la prochaine fois que cette date se présente (29/02 compris).
    for (let a = d.getFullYear(); a <= d.getFullYear() + 8; a++) { const x = essai(a); if (x && x >= iso(d)) return x; }
    return '';
  }
  // La date se lit seulement à la fin : « Rappeler Paul demain ». Dans
  // « Préparer la réunion de lundi », lundi fait partie du nom.
  function decouper(texte) {
    const t = texte.trim();
    const r = t.match(/^(.+?)\s+(?:(?:pour|avant|le|pour le|avant le)\s+)?(aujourd['’]hui|apr[eè]s[- ]demain|demain|dans \d{1,3} (?:jours?|semaines?)|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|\d{1,2}\/\d{1,2}(?:\/\d{4})?)$/i);
    if (!r || /(?:^|\s)(?:de|du|des|d['’]|[aà]|au|et|ou|depuis)$/i.test(r[1])) return { sujet: t, date: '' };
    const date = jourDit(r[2]);
    return date ? { sujet: r[1], date } : { sujet: t, date: '' };
  }
  function lignesTache(texte) {
    const t = decouper(texte);
    const ligne = (sujet, date) => ({ n: 'Ajouter la tâche « ' + sujet + ' »', d: date ? 'TAF, échéance ' + enClair(date) : 'TAF, sans échéance', i: 'checkbox', f: () => ajouter(sujet, date) });
    return t.date ? [ligne(t.sujet, t.date), ligne(texte.trim(), '')] : [ligne(t.sujet, '')];
  }

  const attente = {};   // ajouts dont TAF n'a pas encore accusé réception
  let numero = 0;
  function ajouter(sujet, date) {
    const ref = 'ctrlk-' + Date.now() + '-' + (++numero);
    // Vignette TAF retirée de l'accueil : on ouvre TAF en grand pour qu'elle reçoive.
    if (!$('tafSlot') && !tafPlein()) { tafReady = false; tafExpand(); }
    if (tafFrame) tafFrame.loading = 'eager';   // vignette plus bas que l'écran ou autre onglet
    attente[ref] = { sujet, date, minuterie: setTimeout(() => dire("TAF n'a pas encore répondu. La tâche « " + sujet + " » n'est pas confirmée : gardez MAJIN ouvert."), 8000) };
    tafPost({ type: 'majin:add-task', sujet, echeance: date, ref });
  }
  window.addEventListener('message', (e) => {
    if (e.origin !== location.origin || !tafFrame || e.source !== tafFrame.contentWindow) return;
    const d = e.data || {};
    if (d.type === 'taf:ctrlk') return ouvrir();
    const a = d.type === 'taf:ack' && d.of === 'add-task' && attente[d.ref];
    if (!a) return;
    clearTimeout(a.minuterie); delete attente[d.ref];
    dire(d.ok ? 'Tâche « ' + a.sujet + ' » ajoutée' + (a.date ? ', échéance ' + enClair(a.date) : '') + '.' : "TAF a refusé la tâche « " + a.sujet + ' ».');
  });

  // ── Commandes ──────────────────────────────────────────────────────────────
  function commandes() {
    const relief = window.MAJIN3D ? MAJIN3D.etat().mode : '';
    return [
      { n: 'Ajouter une tâche', d: 'Exemple : tâche Rappeler Paul demain', i: 'checkbox', m: 'taf nouvelle todo rappel', s: 'tâche ' },
      { n: 'Ma journée', d: 'Agenda', i: 'calendar-time', m: 'planning creneaux ouvrir', f: () => agenda('journee') },
      { n: 'Changer de fond', d: "Fond d'écran", i: 'photo', m: 'wallpaper theme image', s: 'fond ' },
      { n: 'Lancer la veille', d: 'Écran de veille actuel', i: 'moon', m: 'pause ecran standby', x: 'veille', f: () => veille() },
      { n: 'Choisir une veille', d: 'Écran de veille', i: 'moon', m: 'changer ecran', s: 'veille ' },
      ...FONDS.map(([id, n]) => ({ n: 'Fond ' + n, d: "Fond d'écran", i: 'photo', f: () => fond(id) })),
      ...(window.MAJINCIEL?.actif() ? [
        { n: 'Ciel réel', d: "Arrêter l'aperçu, revenir à l'heure et à la météo", i: 'cloud', m: 'direct meteo', f: () => MAJINCIEL.direct() },
        ...Object.entries(MAJINCIEL.HEURES).map(([id, x]) => ({ n: 'Ciel ' + x.n.toLowerCase(), d: 'Aperçu de 5 minutes', i: 'cloud', m: 'meteo', f: () => MAJINCIEL.essayer(id, '') })),
        ...Object.entries(MAJINCIEL.TEMPS).map(([id, x]) => ({ n: 'Ciel ' + x[0].toLowerCase(), d: 'Aperçu de 5 minutes', i: 'cloud', m: 'meteo', f: () => MAJINCIEL.essayer('', id) })),
      ] : []),
      { n: 'Fond uni, sans décor', d: "Fond d'écran", i: 'photo', m: 'aucun noir', f: () => fond('aucun') },
      ...STANDBY_THEMES.map((t) => ({ n: 'Veille ' + t.label, d: 'La choisir et la lancer', i: 'moon', f: () => veille(t.id) })),
      { n: 'Ouvrir TAF en grand', d: 'Tâches', i: 'maximize', m: 'taches plein ecran', x: 'taf', f: () => { if (zenActif) toggleZen(); tafExpand(); } },
      { n: "Agenda d'aujourd'hui", d: 'Agenda', i: 'calendar', m: 'jour reunions', f: () => agenda('jour') },
      { n: 'Agenda de la semaine', d: 'Agenda', i: 'calendar-week', m: 'reunions', f: () => agenda('semaine') },
      { n: 'Liste des prochains événements', d: 'Agenda', i: 'list', m: 'reunions', f: () => agenda('liste') },
      { n: "Relire l'agenda", d: 'Agenda', i: 'refresh', m: 'actualiser outlook', f: () => { agenda(calVue); loadIcsCalendar(true); } },
      { n: 'Actualiser les actualités', d: 'À la une', i: 'news', m: 'news infos rafraichir', f: () => { onglet('home'); refreshNewsNow(); } },
      { n: "Aller à l'accueil", d: 'Onglet', i: 'home', f: () => onglet('home') },
      { n: 'Aller aux applications', d: 'Onglet', i: 'apps', f: () => onglet('apps') },
      { n: 'Aller aux paramètres', d: 'Onglet', i: 'settings', m: 'reglages options', f: () => onglet('cfg') },
      { n: isLight ? 'Passer en thème sombre' : 'Passer en thème clair', d: 'Affichage', i: 'sun', m: 'nuit jour mode couleur', f: toggleTheme },
      { n: isCompact ? 'Quitter le mode compact' : 'Passer en mode compact', d: 'Affichage', i: 'layout-navbar', m: 'etendu', f: toggleCompact },
      { n: 'Contemplation', d: "Ne garder que le fond d'écran, Échap pour revenir", i: 'eye-off', m: 'zen masquer interface', f: () => { degager(); toggleZen(); } },
      ...(relief ? RELIEFS.filter(([id]) => id !== relief).map(([id, n]) => ({ n: 'Profondeur 3D ' + n, d: 'Affichage', i: 'badge-3d', m: 'relief', f: () => MAJIN3D.regler(id) })) : []),
      ...(window.MAJIN3D?.assorti ? [
        { n: MAJIN3D.assorti.actif() ? "Ne plus accorder MAJIN au fond" : "Accorder MAJIN au fond", d: 'Assorti au fond', i: 'link', m: 'assortir ecran ouverture veille couleurs accent', f: () => { const v = !MAJIN3D.assorti.actif(); MAJIN3D.assorti.regler(v); if (v) MAJIN3D.assorti.reglerCouleurs(true); dire(v ? 'Ouverture, veille et couleurs assorties au fond.' : 'Les choix faits à la main sont de retour.'); } },
      ] : []),
      ...(window.MAJIN3D?.ouverture ? [
        { n: "Revoir l'ouverture", d: 'Ouverture de MAJIN', i: 'player-play', m: 'intro lancement animation demarrage', x: 'ouverture', f: () => { degager(); MAJIN3D.ouverture.jouer(); } },
        ...MAJIN3D.ouverture.choix.map(([id, n]) => ({ n: 'Ouverture ' + n, d: 'La choisir pour le lancement', i: 'movie', m: 'intro animation demarrage', f: () => { MAJIN3D.ouverture.regler('choix', id); if (id !== 'aucune') { degager(); MAJIN3D.ouverture.jouer(); } else dire('MAJIN s\'ouvrira sans animation.'); } })),
        { n: MAJIN3D.ouverture.son() ? "Couper les sons de l'ouverture" : "Activer les sons de l'ouverture", d: 'Ouverture de MAJIN', i: 'volume', m: 'intro muet', f: () => MAJIN3D.ouverture.regler('son', !MAJIN3D.ouverture.son()) },
      ] : []),
      { n: ttsEnabled ? 'Couper la voix de MAJIN' : 'Activer la voix de MAJIN', d: 'Assistant', i: 'volume', m: 'son muet parler', f: toggleTTS },
      { n: 'Synchroniser maintenant', d: 'Synchronisation', i: 'refresh', m: 'synchro machines', f: () => { if (!SYNC.enabled) degager(); syncLampClick(); } },
    ];
  }

  // ── Recherche ──────────────────────────────────────────────────────────────
  // Du plus proche au plus lointain : nom exact, début du nom, début d'un mot,
  // milieu d'un mot, puis catégorie et autres mots. -1 : ne correspond pas.
  function note(q, nom, autres) {
    const n = norme(nom);
    if (n === q) return 0;
    if (n.startsWith(q)) return 1;
    if ((' ' + n.replace(/['-]/g, ' ')).includes(' ' + q)) return 2;
    if (n.includes(q)) return 3;
    const tout = n + ' ' + norme(autres);
    return q.split(/\s+/).every((mot) => tout.includes(mot)) ? 4 : -1;
  }
  const trier = (liste, max) => liste.filter((x) => x.note >= 0).sort((a, b) => a.note - b.note).slice(0, max);

  function chercher(brut) {
    const q = norme(brut);
    const applis = getSearchIndex().map((a) => ({ app: a, n: a.name, d: a.category, f: () => openUrl(a.url) }));
    if (!q) return { l: commandes().slice(0, 4).concat(applis.slice(0, 8)), a: 0 };

    const tache = brut.match(/^\s*(?:\+|t[aâ]che\s*:?(?=\s|$))\s*(.*)$/i);
    if (tache) {
      if (!tache[1].trim()) return { l: [{ n: 'Écrivez la tâche à la suite', d: 'Exemples de fin : demain, vendredi, 15/02, dans 3 jours', i: 'checkbox', s: brut.trim() + ' ' }], a: 0 };
      return { l: lignesTache(tache[1]), a: 0 };
    }
    // Les commandes ont leurs places réservées : des centaines de favoris web ne
    // peuvent pas les chasser. À égalité, l'application passe devant.
    const trouves = trier(applis.map((x) => ({ ...x, note: note(q, x.n, x.d) })), 30)
      .concat(trier(commandes().map((x) => ({ ...x, note: x.x === q ? 0 : note(q, x.n, x.d + ' ' + (x.m || '')) })), 14))
      .sort((a, b) => a.note - b.note);
    // Rien trouvé : la tâche est proposée, mais Entrée ne la crée pas toute seule.
    const a = trouves.length ? 0 : -1;
    return { l: q.length > 2 ? trouves.concat(lignesTache(brut)) : trouves, a };
  }

  // ── Fenêtre ────────────────────────────────────────────────────────────────
  function ouvrir() {
    if (standbyActive) exitStandby();
    const m = $('searchPaletteModal');
    if (!m.classList.contains('open')) retour = document.activeElement;
    m.classList.add('open');
    $('paletteInput').value = '';
    $('paletteMsg')?.classList.remove('vu');
    rendre();
    setTimeout(() => $('paletteInput').focus(), 50);
  }
  function fermer() {
    closeModal('searchPaletteModal');
    if (retour?.isConnected && retour !== document.body) retour.focus({ preventScroll: true });
    else $('paletteInput').blur();
    retour = null;
  }
  function rendre() {
    const r = chercher($('paletteInput').value);
    lignes = r.l;
    const el = $('paletteResults');
    el.innerHTML = lignes.length ? lignes.map((x, i) => `<div class="palette-row" id="pal-${i}" role="option" data-idx="${i}">
      ${x.app ? iconeApp(x.app, 20, i) : `<i class="ti ti-${x.i}" aria-hidden="true"></i>`}
      <div style="flex:1;min-width:0;"><div class="palette-row-name">${esc(x.n)}</div><div class="palette-row-cat">${esc(x.d)}</div></div>
      ${x.app ? '' : `<span class="palette-genre">${x.s ? 'Suite' : 'Action'}</span>`}</div>`).join('')
      : '<div class="palette-vide">Aucun résultat</div>';
    el.scrollTop = 0;
    viser(r.a);
  }
  function viser(i) {
    actif = Math.min(i, lignes.length - 1);
    document.querySelectorAll('#paletteResults .palette-row').forEach((el, k) => {
      el.classList.toggle('active', k === actif);
      el.setAttribute('aria-selected', k === actif);
    });
    const inp = $('paletteInput');
    if (actif >= 0) inp.setAttribute('aria-activedescendant', 'pal-' + actif); else inp.removeAttribute('aria-activedescendant');
  }
  function lancer(i) {
    const x = lignes[i];
    if (!x) return;
    if (x.s) { const inp = $('paletteInput'); inp.value = x.s; inp.focus(); return rendre(); }
    fermer();
    x.f();
  }
  function touche(e) {
    if (e.isComposing) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!lignes.length) return;
      viser(e.key === 'ArrowDown' ? actif + 1 : Math.max(0, actif - 1));
      $('pal-' + actif)?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (!e.repeat) lancer(actif);   // touche gardée enfoncée : une seule action
    } else if (e.key === 'Escape') {
      e.stopPropagation();            // ne ferme pas aussi TAF ou la contemplation
      fermer();
    }
  }

  // Petit message en bas d'écran, avec un bouton facultatif.
  let minuterieMsg = 0;
  function dire(texte, bouton, action) {
    let t = $('paletteMsg');
    if (!t) { t = document.createElement('div'); t.id = 'paletteMsg'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = texte;
    if (bouton) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = bouton;
      b.onclick = () => { t.classList.remove('vu'); action(); };
      t.appendChild(b);
    }
    t.classList.add('vu');
    clearTimeout(minuterieMsg);
    minuterieMsg = setTimeout(() => t.classList.remove('vu'), bouton ? 10000 : 6000);
  }

  const liste = $('paletteResults');
  liste.addEventListener('click', (e) => { const r = e.target.closest('.palette-row'); if (r) lancer(+r.dataset.idx); });
  // mousemove et non mouseenter : une liste redessinée sous une souris immobile
  // ne doit pas changer la ligne que la touche Entrée va lancer.
  liste.addEventListener('mousemove', (e) => { const r = e.target.closest('.palette-row'); if (r && +r.dataset.idx !== actif) viser(+r.dataset.idx); });
  $('paletteInput').addEventListener('input', rendre);
  $('paletteInput').addEventListener('keydown', touche);
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') { e.preventDefault(); ouvrir(); }
  });

  return { ouvrir, fermer };
})();
