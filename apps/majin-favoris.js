// ═══════════════════════════════════════════════════════════════════════════
// MAJIN v61 — Import des favoris web (Edge, Chrome, Firefox)
//
// Le fichier est lu dans le navigateur, il n'est envoyé nulle part. On choisit
// ce qu'on garde et où on le range, puis les liens retenus deviennent des
// vignettes ordinaires dans les catégories de la page Applications.
// À ne pas confondre avec majin_apps_fav, les applications marquées d'une étoile.
// ═══════════════════════════════════════════════════════════════════════════
window.FAVWEB = (() => {
  const MAX_STOCKAGE = 500000;              // la synchronisation refuse au-delà de 512 Ko par réglage
  const SANS_DOSSIER = 'Favoris web';
  const MODES = { principal: 'Par dossier principal', dossier: 'Un par dossier', unique: 'Tout ensemble' };
  const $ = (id) => document.getElementById(id);
  const esc = (t) => icsEscapeHtml(String(t ?? ''));
  const n = (v, un, des) => `${v.toLocaleString('fr-FR')} ${v > 1 ? des : un}`;

  let liens = [], groupes = [], mode = 'principal', filtre = '', ignores = 0, dernier = null;

  // ── Lecture du fichier ────────────────────────────────────────────────────
  // Chaque favori devient { n: nom, u: adresse, racine, dossiers: [noms] }. La
  // racine est un dossier du navigateur lui-même (barre de favoris…).
  function lireHtml(texte) {
    const doc = new DOMParser().parseFromString(texte, 'text/html'), out = [];
    // Le titre H3 précède la liste DL de son contenu, parfois avec une
    // description DD entre les deux : on suit donc l'ordre du document.
    const suivre = (noeud, ctx) => {
      for (const el of noeud.children) {
        if (el.tagName === 'H3') {
          ctx.titre = el.textContent.trim() || 'Sans nom';
          ctx.estRacine = el.hasAttribute('personal_toolbar_folder') || el.hasAttribute('unfiled_bookmarks_folder');
        } else if (el.tagName === 'DL') {
          const sous = { racine: ctx.racine, dossiers: ctx.dossiers };
          if (ctx.titre && ctx.estRacine) sous.racine = ctx.titre;
          else if (ctx.titre) sous.dossiers = [...ctx.dossiers, ctx.titre];
          ctx.titre = null;
          suivre(el, sous);
        } else if (el.tagName === 'A') {
          out.push({ n: el.textContent, u: el.getAttribute('href') || '', racine: ctx.racine, dossiers: ctx.dossiers });
        } else suivre(el, ctx);
      }
    };
    suivre(doc.body, { racine: '', dossiers: [] });
    return out;
  }
  function lireJson(texte) {
    const d = JSON.parse(texte), out = [];
    const suivre = (x, racine, dossiers) => {
      if (!x || typeof x !== 'object') return;
      const u = x.uri || x.url;             // Firefox, puis Chrome et Edge
      if (u) out.push({ n: x.title ?? x.name, u: String(u), racine, dossiers });
      else (Array.isArray(x.children) ? x.children : []).forEach((c) => {
        const nom = c && (c.title ?? c.name);
        suivre(c, racine, c && Array.isArray(c.children) && nom ? [...dossiers, String(nom)] : dossiers);
      });
    };
    if (d && d.roots) {
      const noms = { bookmark_bar: 'Barre de favoris', other: 'Autres favoris', synced: 'Favoris du mobile' };
      Object.entries(d.roots).forEach(([k, x]) => suivre(x, noms[k] || '', []));
    } else if (d && Array.isArray(d.children)) {
      const noms = { toolbarFolder: 'Barre personnelle', bookmarksMenuFolder: 'Menu des marque-pages', unfiledBookmarksFolder: 'Autres marque-pages', mobileFolder: 'Marque-pages du mobile' };
      d.children.forEach((x) => suivre(x, noms[x?.root] || x?.title || '', []));
    }
    return out;
  }

  // Deux adresses qui ne diffèrent que par http/https, www ou la barre finale
  // désignent la même page.
  const cleUrl = (u) => {
    try { const x = new URL(urlIconeDe(u) || u); return x.hostname.replace(/^www\./, '') + (x.port && ':' + x.port) + x.pathname.replace(/\/+$/, '') + x.search + x.hash; }
    catch { return String(u); }
  };
  const destinations = () => buildMoveOptions(null);
  const urlsPresentes = () => new Set(destinations().flatMap((d) => (getAppArray(d.key) || []).map((a) => cleUrl(a.url))));

  async function charger(fichier) {
    if (!fichier) return;
    dernier = null;
    try {
      const texte = (await fichier.text()).replace(/^\uFEFF/, '');
      if (texte.startsWith('mozLz40')) throw new Error('Cette sauvegarde de Firefox est compressée. Exportez plutôt les marque-pages au format HTML.');
      let bruts = [];
      if (/^\s*\{/.test(texte)) { try { bruts = lireJson(texte); } catch { throw new Error('Ce fichier JSON est abîmé ou incomplet. Exportez-le de nouveau.'); } }
      else bruts = lireHtml(texte);
      if (!bruts.length) throw new Error('Aucun favori dans ce fichier. Choisissez le fichier HTML exporté par Edge, Chrome ou Firefox.');
      const presentes = urlsPresentes(), vues = new Set();
      ignores = 0; liens = [];
      bruts.forEach((b) => {
        const u = b.u.trim();
        // Scripts, pages internes et recherches enregistrées ne s'ouvrent pas depuis MAJIN.
        if (!/^https?:\/\/[^\s/]/i.test(u)) { ignores++; return; }
        const k = cleUrl(u), etat = presentes.has(k) ? 'deja' : vues.has(k) ? 'double' : '';
        vues.add(k);
        const nom = String(b.n || '').replace(/\s+/g, ' ').trim() || domaineDe(u) || u;
        liens.push({ ...b, u, n: nom.length > 120 ? nom.slice(0, 119) + '…' : nom, etat, on: !etat });
      });
      if (!liens.length) throw new Error('Ce fichier ne contient aucune adresse web.');
      filtre = '';
      grouper(); dessiner();
    } catch (e) {
      liens = []; groupes = []; dessiner();
      etat(e.message, true);
    }
  }

  // ── Rangement ─────────────────────────────────────────────────────────────
  const memeNom = (a, b) => a.trim().toLocaleLowerCase('fr') === b.trim().toLocaleLowerCase('fr');
  const nomCourt = (d) => d.label.split(' — ').slice(1).join(' — ');
  function grouper() {
    const m = new Map();
    liens.forEach((l) => {
      const cle = mode === 'unique' ? '' : mode === 'principal' ? (l.dossiers[0] || l.racine)
        : JSON.stringify([l.racine, ...l.dossiers]);
      if (!m.has(cle)) m.set(cle, { nom: mode === 'unique' ? SANS_DOSSIER : (mode === 'principal' ? l.dossiers[0] : l.dossiers.at(-1)) || l.racine || SANS_DOSSIER, chemin: l.dossiers, liens: [], dest: '' });
      m.get(cle).liens.push(l);
    });
    groupes = [...m.values()];
    // « Divers » dans deux dossiers différents : on ajoute le dossier parent.
    const comptes = {};
    groupes.forEach((g) => { const k = g.nom.toLowerCase(); comptes[k] = (comptes[k] || 0) + 1; });
    const ds = destinations();
    groupes.forEach((g) => {
      if (comptes[g.nom.toLowerCase()] > 1 && g.chemin.length > 1) g.nom = g.chemin.slice(-2).join(' / ');
      g.dest = ds.find((d) => memeNom(nomCourt(d), g.nom))?.key || '';
    });
  }
  const visibles = (g) => filtre ? g.liens.filter((l) => (l.n + ' ' + l.u).toLowerCase().includes(filtre)) : g.liens;
  const coches = () => liens.filter((l) => l.on).length;

  function importer() {
    const cats = JSON.parse(localStorage.getItem('majin_perso_cats') || '{}');
    const choisis = groupes.map((g) => ({ g, apps: g.liens.filter((l) => l.on).map((l) => ({ name: l.n, url: l.u, icon: 'link', sub: '', web: 1 })) })).filter((x) => x.apps.length);
    if (!choisis.length) return;
    const cles = ['majin_perso', 'majin_m365', 'majin_collab', 'majin_transport', 'majin_media', 'majin_pro_custom', 'majin_media_custom'];
    const actuel = Math.max(...cles.map((k) => (localStorage.getItem(k) || '').length));
    if (actuel + JSON.stringify(choisis.map((x) => x.apps)).length > MAX_STOCKAGE)
      return etat('Trop de favoris à la fois pour la synchronisation. Décochez-en une partie, puis réessayez.', true);

    const ds = destinations(), creees = [], ajouts = [];
    choisis.forEach(({ g, apps }) => {
      let cle = ds.some((d) => d.key === g.dest) ? g.dest : '';
      if (!cle) {
        const nom = g.nom.trim() || SANS_DOSSIER;
        // Deux dossiers de même nom se rejoignent dans une seule catégorie.
        cle = ds.find((d) => memeNom(nomCourt(d), nom))?.key;
        if (!cle) {
          const id = 'custom_' + Date.now() + '_' + creees.length;
          cats[id] = nom; persoApps[id] = []; viewModes['perso-custom-' + id] = 'grid';
          cle = 'perso-' + id;
          creees.push(id); ds.push({ key: cle, label: 'Personnel — ' + nom });
        }
      }
      getAppArray(cle).push(...apps);
      ajouts.push({ cle, apps });
    });
    dernier = { creees, ajouts };
    try { ecrire(cats, ajouts); }
    catch {                                 // stockage du navigateur plein
      annuler();
      return etat('Le navigateur n’a plus assez de place. Rien n’a été importé : décochez une partie des favoris.', true);
    }
    const nb = ajouts.reduce((s, a) => s + a.apps.length, 0), nbCat = new Set(ajouts.map((a) => a.cle)).size;
    liens = []; groupes = [];
    dessiner();
    etat(`${n(nb, 'favori rangé', 'favoris rangés')} dans ${n(nbCat, 'catégorie', 'catégories')}.`);
  }
  function ecrire(cats, ajouts) {
    localStorage.setItem('majin_perso_cats', JSON.stringify(cats));
    const touchees = new Set(ajouts.map((a) => a.cle));
    touchees.forEach(saveAppArray);
    saveViewModes();
    renderPersoCustomWidget();
    touchees.forEach((c) => { if (!c.startsWith('perso-custom_')) reRenderList(c); });
    DG.apply(); DG.refreshHandles();
    EMU.rendre();
  }
  // Retire exactement ce que l'import vient d'ajouter. Une catégorie créée
  // pour l'occasion ne disparaît que si rien d'autre n'y a été mis depuis.
  function annuler() {
    if (!dernier) return;
    const { creees, ajouts } = dernier;
    dernier = null;
    ajouts.forEach(({ cle, apps }) => {
      const t = getAppArray(cle), s = new Set(apps);
      if (t) for (let i = t.length - 1; i >= 0; i--) if (s.has(t[i])) t.splice(i, 1);
    });
    const cats = JSON.parse(localStorage.getItem('majin_perso_cats') || '{}');
    creees.forEach((id) => { if (!persoApps[id]?.length) { delete cats[id]; delete persoApps[id]; delete viewModes['perso-custom-' + id]; } });
    // Toujours réécrire majin_perso : les catégories retirées y figuraient.
    ecrire(cats, [...ajouts.filter((a) => !creees.some((id) => a.cle === 'perso-' + id)), { cle: 'perso-sante' }]);
    dessiner();
    etat('Import annulé. Vos applications sont revenues à leur état précédent.');
  }

  // ── Affichage ─────────────────────────────────────────────────────────────
  function etat(msg, erreur) {
    const el = $('favwebEtat');
    el.hidden = !msg; el.classList.toggle('err', !!erreur);
    el.innerHTML = `<span>${esc(msg)}</span>` + (dernier ? '<button type="button" class="btn-sm" data-fw="voir">Voir la page Applications</button><button type="button" class="btn-ghost" data-fw="annuler">Annuler cet import</button>' : '');
  }
  const ETATS = { deja: 'Déjà dans MAJIN', double: 'En double' };
  const ligne = (l) => `<label class="fw-lien"><input type="checkbox" data-fw="lien" data-l="${liens.indexOf(l)}"${l.on ? ' checked' : ''}><span><strong>${esc(l.n)}</strong><small>${esc(domaineDe(l.u))}</small></span>${l.etat ? `<em>${ETATS[l.etat]}</em>` : ''}</label>`;
  function dessiner() {
    const el = $('favwebListe');
    etat('');
    el.hidden = !liens.length;
    if (!liens.length) { el.innerHTML = ''; return; }
    const nbD = liens.filter((l) => l.etat).length, notes = [];
    if (nbD) notes.push(`${n(nbD, 'favori décoché, déjà présent ou en double', 'favoris décochés, déjà présents ou en double')}`);
    if (ignores) notes.push(`${n(ignores, 'entrée ignorée, ce n’est pas une adresse web', 'entrées ignorées, ce ne sont pas des adresses web')}`);
    el.innerHTML = `
      <p class="fw-resume"><strong>${n(liens.length, 'favori lu', 'favoris lus')}.</strong> ${notes.length ? esc(notes.join(' ; ')) + '.' : ''}</p>
      <div class="setting-row"><div class="setting-lbl">Ranger :</div>
        <div class="emu-choix" role="group" aria-label="Rangement">${Object.entries(MODES).map(([k, t]) => `<button type="button" data-fw="mode" data-mode="${k}" aria-pressed="${k === mode}">${t}</button>`).join('')}</div></div>
      <div class="fw-outils"><input class="setting-inp" id="favwebFiltre" type="search" placeholder="Chercher un favori" aria-label="Chercher un favori" value="${esc(filtre)}">
        <button type="button" class="btn-ghost" data-fw="tout">Tout cocher</button><button type="button" class="btn-ghost" data-fw="rien">Tout décocher</button></div>
      <div class="fw-groupes" id="favwebGroupes"></div>
      <div class="fw-fin"><button type="button" class="btn-sm" id="favwebOk" data-fw="importer"></button><button type="button" class="btn-ghost" data-fw="abandon">Abandonner</button></div>`;
    dessinerGroupes();
  }
  function dessinerGroupes() {
    const ds = destinations();
    $('favwebGroupes').innerHTML = groupes.map((g, i) => {
      const v = visibles(g); if (!v.length) return '';
      const nom = esc(g.nom);
      return `<details class="fw-groupe" data-g="${i}"${filtre || g.ouvert ? ' open' : ''}><summary>
        <input type="checkbox" data-fw="groupe" aria-label="Importer ${nom}">
        <input class="setting-inp" data-fw="nom" value="${nom}" aria-label="Nom de la catégorie" maxlength="60"${g.dest ? ' disabled' : ''}>
        <select class="setting-inp" data-fw="dest" aria-label="Destination de ${nom}"><option value="">Nouvelle catégorie</option>${ds.map((d) => `<option value="${esc(d.key)}"${d.key === g.dest ? ' selected' : ''}>${esc(d.label)}</option>`).join('')}</select>
        <span class="fw-nb"></span><i class="ti ti-chevron-down" aria-hidden="true"></i></summary><div class="fw-liens"></div></details>`;
    }).join('') || '<p class="fw-resume">Aucun favori ne correspond à cette recherche.</p>';
    $('favwebGroupes').querySelectorAll('.fw-groupe').forEach((d) => { if (d.open) remplir(d); });
    compter();
  }
  // Les liens d'un dossier ne sont dessinés qu'à son ouverture.
  function remplir(d) { const z = d.querySelector('.fw-liens'); if (!z.childElementCount) z.innerHTML = visibles(groupes[d.dataset.g]).map(ligne).join(''); }
  function compter() {
    $('favwebGroupes').querySelectorAll('.fw-groupe').forEach((d) => {
      const g = groupes[d.dataset.g], v = visibles(g), c = v.filter((l) => l.on).length, b = d.querySelector('[data-fw=groupe]');
      b.checked = c === v.length; b.indeterminate = c > 0 && c < v.length;
      d.querySelector('.fw-nb').textContent = `${c} sur ${v.length}`;
    });
    const t = coches(), ok = $('favwebOk');
    ok.disabled = !t; ok.textContent = t ? `Importer ${n(t, 'favori', 'favoris')}` : 'Importer';
  }
  function cocher(ls, on) { ls.forEach((l) => { l.on = on; }); }
  const rafraichirCases = () => $('favwebGroupes').querySelectorAll('[data-fw=lien]').forEach((c) => { c.checked = liens[c.dataset.l].on; });

  // ── Gestes ────────────────────────────────────────────────────────────────
  const pan = $('favwebPan');
  pan.addEventListener('click', (e) => {
    const b = e.target.closest('[data-fw]');
    // Dans l'en-tête d'un dossier, les champs ne doivent pas l'ouvrir ou le fermer.
    if (e.target.closest('summary') && b && b.dataset.fw !== 'groupe') e.preventDefault();
    if (!b) return;
    const a = b.dataset.fw;
    if (a === 'mode') { mode = b.dataset.mode; grouper(); dessiner(); }
    else if (a === 'tout' || a === 'rien') { cocher(groupes.flatMap(visibles), a === 'tout'); rafraichirCases(); compter(); }
    else if (a === 'importer') importer();
    else if (a === 'annuler') annuler();
    else if (a === 'abandon') { liens = []; groupes = []; dessiner(); }
    else if (a === 'voir') swTab(document.querySelector(`.tab[onclick*="'apps'"]`), 'apps');
  });
  // Un espace tapé dans le nom ne doit pas replier le dossier.
  pan.addEventListener('keyup', (e) => { if (e.key === ' ' && e.target.matches('summary input:not([type=checkbox])')) e.preventDefault(); });
  pan.addEventListener('change', (e) => {
    const t = e.target, a = t.dataset.fw;
    if (t.id === 'favwebFichier') { charger(t.files[0]); t.value = ''; return; }
    const g = groupes[t.closest('.fw-groupe')?.dataset.g];
    if (a === 'lien') { liens[t.dataset.l].on = t.checked; compter(); }
    else if (a === 'groupe') { cocher(visibles(g), t.checked); rafraichirCases(); compter(); }
    else if (a === 'dest') { g.dest = t.value; t.parentNode.querySelector('[data-fw=nom]').disabled = !!t.value; }
  });
  pan.addEventListener('input', (e) => {
    if (e.target.dataset.fw === 'nom') groupes[e.target.closest('.fw-groupe').dataset.g].nom = e.target.value;
    if (e.target.id === 'favwebFiltre') { filtre = e.target.value.trim().toLowerCase(); dessinerGroupes(); }
  });
  pan.addEventListener('toggle', (e) => {
    if (!e.target.matches('.fw-groupe')) return;
    if (!filtre) groupes[e.target.dataset.g].ouvert = e.target.open;
    if (e.target.open) remplir(e.target);
  }, true);
  const depot = $('favwebDepot');
  ['dragover', 'dragleave', 'drop'].forEach((t) => depot.addEventListener(t, (e) => {
    e.preventDefault(); depot.classList.toggle('survol', t === 'dragover');
    if (t === 'drop') charger(e.dataTransfer.files[0]);
  }));

  return { charger };
})();
