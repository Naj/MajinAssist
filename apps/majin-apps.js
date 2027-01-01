// ═══════════════════════════════════════════════════════════════════════════
// MAJIN v60 — Page Applications façon émulateur
//
// Trois présentations au choix (Console, Roue, Vitrine 3D), en plus de la vue
// classique. Rien n'est recopié : les catégories et les applications sont
// lues dans les panneaux existants, qui restent le seul endroit où on les
// organise. Ajouter une présentation = une entrée de plus dans VUES.
// ═══════════════════════════════════════════════════════════════════════════
window.EMU = (() => {
  const K_VUE = 'majin_apps_vue';           // propre à chaque machine
  const K_REC = 'majin_apps_recents';       // propre à chaque machine
  const K_FAV = 'majin_apps_fav';           // synchronisé (voir PREF_KEYS)
  const MAX_RECENTS = 6;
  const NOMS = { classique:'Classique', console:'Console de salon', roue:'Roue des catégories', vitrine:'Vitrine 3D' };
  const TEINTES = ['#0b6fb8','#c25200','#5b2fb8','#1f7a4a','#a3247a','#b0303a','#00757d','#37415c'];

  const esc = (t) => icsEscapeHtml(String(t ?? ''));
  const lire = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const ecrire = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const $ = (id) => document.getElementById(id);

  let vue = localStorage.getItem(K_VUE);
  if (!NOMS[vue]) vue = 'console';
  let cats = [], iCat = -1, iApp = 0, zone = 'roue';
  let organise = false;                     // passage temporaire en vue classique
  let cleCat = null;                        // retrouve la catégorie après un redessin

  // ── Favoris et récents ────────────────────────────────────────────────────
  // Une application est repérée par son adresse et son nom. Si l'un des deux
  // change, l'autre suffit encore à la retrouver.
  const ref = (a) => ({ u: a.url || '', n: a.name || '' });
  const memeRef = (r, a) => r.u === (a.url || '') && r.n === (a.name || '');
  const retrouver = (r, liste) => liste.find((a) => memeRef(r, a))
    || (r.u && liste.find((a) => a.url === r.u)) || liste.find((a) => a.name === r.n);
  const tableau = (k) => { const v = lire(k, []); return Array.isArray(v) ? v.filter((r) => r && typeof r === 'object') : []; };

  function basculerFavori(a) {
    const toutes = toutesLesApps(), favs = tableau(K_FAV);
    const reste = favs.filter((r) => { const t = retrouver(r, toutes); return !(t && memeRef(ref(t), a)); });
    if (reste.length === favs.length) reste.push(ref(a));
    ecrire(K_FAV, reste);
    rendre();
  }
  // Appelée par openUrl() : toute ouverture compte, y compris depuis Ctrl+K
  // ou l'assistant. Les liens qui ne sont pas des applications sont ignorés.
  let enCours = null;
  function noter(url) {
    const a = enCours || toutesLesApps().find((x) => x.url === url);
    enCours = null;
    if (!a) return;
    ecrire(K_REC, [ref(a), ...tableau(K_REC).filter((r) => !memeRef(r, a))].slice(0, 20));
    setTimeout(rendre, 400);                // après l'animation de lancement
  }
  function ouvrir(a) { enCours = a; try { openUrl(a.url); } finally { enCours = null; } }

  // ── Lecture des panneaux existants ────────────────────────────────────────
  function panneaux() {
    const out = [];
    ['tab-perso', 'tab-pro', 'tab-media'].forEach((id) => {
      const g = $(id); if (!g) return;
      const pos = DG.readStore(g);
      const ws = [...g.querySelectorAll('.dash-widget[data-wid]')].map((w, i) => {
        const p = pos[w.dataset.wid] || {};
        return { w, i, y: p.y ?? 999, x: p.x ?? 0 };
      }).sort((a, b) => a.y - b.y || a.x - b.x || a.i - b.i);
      ws.forEach(({ w }) => {
        const wid = w.dataset.wid;
        const cle = wid.startsWith('perso-custom-') ? 'perso-' + wid.slice(13)
          : /^pro-(m365|collab|transport)$/.test(wid) ? wid.slice(4) : wid;
        const apps = getAppArray(cle); if (!apps) return;
        const titre = w.querySelector('.pan-title-editable, .pan-title > span');
        const ico = w.querySelector('.pan-title > i');
        out.push({ cle, nom: (titre?.textContent || cle).trim(),
          ico: ([...(ico?.classList || [])].find((c) => c.startsWith('ti-')) || 'ti-folder').slice(3).replace(/^brand-microsoft$/, 'brand-windows'),   // le premier n'existe plus chez Tabler
          apps: apps.map((a, idx) => ({ ...a, cle, idx, src: a })).filter((a) => a.name) });
      });
    });
    return out;
  }
  const toutesLesApps = () => panneaux().flatMap((p) => p.apps);

  function lireCategories() {
    const ps = panneaux(), toutes = ps.flatMap((p) => p.apps);
    const favs = [], recs = [];
    const vu = (a) => favs.some((f) => memeRef(ref(f), a)) || recs.some((f) => memeRef(ref(f), a));
    tableau(K_FAV).forEach((r) => { const a = retrouver(r, toutes); if (a && !vu(a)) favs.push({ ...a, groupe: 'Favoris', fav: true }); });
    tableau(K_REC).forEach((r) => { const a = retrouver(r, toutes); if (a && !vu(a) && recs.length < MAX_RECENTS) recs.push({ ...a, groupe: 'Récents' }); });
    const estFav = (a) => favs.some((f) => memeRef(ref(f), a));
    cats = [{ cle: '*', nom: 'Favoris et récents', ico: 'star', c: '#a86400', apps: [...favs, ...recs] },
      ...ps.map((p, i) => ({ ...p, c: TEINTES[i % TEINTES.length], apps: p.apps.map((a) => ({ ...a, fav: estFav(a) })) }))
        .filter((p) => p.apps.length)];    // une catégorie vide se remplit dans « Organiser »
    const garde = cats.findIndex((c) => c.cle === cleCat);
    if (garde >= 0) iCat = garde;
    else { iCat = cats.findIndex((c) => c.apps.length); if (iCat < 0) iCat = 0; }
    cleCat = cats[iCat].cle;
    iApp = Math.max(0, Math.min(iApp, cats[iCat].apps.length - 1));
  }

  // ── Visuel d'une application ──────────────────────────────────────────────
  // 1. le réglage choisi dans la vignette, 2. un logo vectoriel hébergé ici,
  // 3. la grande icône du site si elle est assez définie, 4. à défaut, le
  // pictogramme de la vignette ou son initiale. Jamais d'image floue.
  const clair = (hex) => { const n = parseInt(hex.slice(1), 16); return (.299 * (n >> 16) + .587 * (n >> 8 & 255) + .114 * (n & 255)) > 175; };
  function logoDe(a) {
    const nom = cleMarque(a.name), hote = domaineDe(a.url), L = window.MAJIN_LOGOS || [];
    return L.find((l) => l.n.includes(nom))
      || (hote && (L.find((l) => l.h.includes(hote))
        || L.find((l) => l.h.some((h) => !h.startsWith('google.') && hote.endsWith('.' + h)))));
  }
  const images = new Map();                 // adresse → {src, c, plein} ou null
  function chargerIcone(a) {
    const u = urlIconeDe(a.url);
    if (!u.startsWith('https:')) return Promise.resolve(null);
    const site = new URL(u).origin;
    if (!images.has(site)) images.set(site, (async () => {
      try {
        const r = await fetch('/api/majin/icon?url=' + encodeURIComponent(u));
        if (!r.ok) return null;
        const b = await r.blob(); if (!/^image\//.test(b.type)) return null;
        const src = URL.createObjectURL(b), im = new Image();
        im.src = src; await im.decode();
        const svg = b.type.includes('svg');
        if (!svg && Math.min(im.naturalWidth, im.naturalHeight) < 96) { URL.revokeObjectURL(src); return null; }
        const k = document.createElement('canvas'); k.width = k.height = 24;
        const x = k.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, 24, 24);
        const d = x.getImageData(0, 0, 24, 24).data;
        let s = [0, 0, 0], n = 0;
        for (let i = 0; i < d.length; i += 4) {
          const t = d[i] + d[i + 1] + d[i + 2];
          if (d[i + 3] < 128 || t > 690 || t < 60) continue;
          s[0] += d[i]; s[1] += d[i + 1]; s[2] += d[i + 2]; n++;
        }
        // Bords opaques au milieu des côtés : l'image remplit le carré, même si
        // ses coins sont arrondis. Sinon c'est un dessin détouré : une marge.
        const coin = [12 * 4, 12 * 24 * 4, (12 * 24 + 23) * 4, (23 * 24 + 12) * 4].every((i) => d[i + 3] > 200);
        return { src, plein: coin, c: n ? `rgb(${s.map((v) => Math.round(v / n)).join(' ')})` : null };
      } catch { return null; }
    })());
    return images.get(site);
  }
  function visuel(a) {
    const lettre = (t) => ({ h: `<b aria-hidden="true">${esc(t)}</b>` });
    const initiale = (a.name || '?').trim().charAt(0).toUpperCase();
    if (a.iconMode === 'url' && a.iconUrl) return { c: '#ffffff', h: `<img src="${esc(a.iconUrl)}" alt="" data-secours="${esc(initiale)}">`, perso: true };
    if (a.iconMode === 'mono') { const c = a.iconColor || '#E24B4A'; return { c, sombre: clair(c), ...lettre(a.iconLetter || initiale) }; }
    const trace = (d) => ({ h: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${d}"/></svg>` });
    const m = MARQUES[cleMarque(a.name)];
    if (m) return { c: m.c, ...(m.d ? trace(m.d.replace(/\|/g, ' ')) : lettre(m.t)) };
    const l = logoDe(a);
    if (l) return { c: l.c, sombre: clair(l.c), ...trace(l.d) };
    const c = couleurDepuisTexte(domaineDe(a.url) || a.name);
    const ico = /^[a-z0-9-]+$/.test(a.icon || '') && a.icon !== 'link' ? a.icon : '';
    return { c, cherche: true, ...(ico ? { h: `<i class="ti ti-${ico}" aria-hidden="true"></i>` } : lettre(initiale)) };
  }
  // Une catégorie de favoris web peut compter des centaines d'adresses : on ne
  // demande une icône au relais que lorsque sa vignette approche de l'écran.
  const aVoir = new WeakMap();
  const oeil = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    oeil.unobserve(e.target); aVoir.get(e.target)?.();
  }), { rootMargin: '200px' });
  function quandVisible(el, f) { aVoir.set(el, f); oeil.observe(el); }

  // Pose le visuel dans un élément `.emu-ico`, puis l'améliore si le site
  // fournit une icône assez grande.
  function poser(el, a) {
    const v = visuel(a);
    el.style.setProperty('--c', v.c);
    el.classList.toggle('sombre', !!v.sombre);
    el.innerHTML = v.h;
    a.teinte = v.perso ? couleurDepuisTexte(a.name) : v.c;
    if (v.perso) {
      el.classList.add('image');
      const im = el.querySelector('img');
      im.onerror = () => { el.classList.remove('image'); el.style.setProperty('--c', a.teinte); el.innerHTML = `<b aria-hidden="true">${esc(im.dataset.secours)}</b>`; };
    }
    if (v.cherche) quandVisible(el, () => chargerIcone(a).then((im) => {
      if (!im || !el.isConnected) return;
      el.classList.add('image'); el.classList.toggle('marge', !im.plein);
      el.style.setProperty('--c', '#ffffff');
      el.innerHTML = `<img src="${im.src}" alt="">`;
      if (im.c) { a.teinte = im.c; if (courante() === a) ambiance(); }
    }));
  }

  // ── Construction ──────────────────────────────────────────────────────────
  const courante = () => cats[iCat]?.apps[iApp];
  const sousTitre = (a) => [a.sub, a.groupe ? a.groupe.replace(/s$/, '') : ''].filter(Boolean).join(', ');
  const etoile = (a) => `<button type="button" class="emu-fav${a.fav ? ' on' : ''}" data-emu="fav" aria-pressed="${!!a.fav}" aria-label="${a.fav ? 'Retirer' : 'Ajouter'} ${esc(a.name)} ${a.fav ? 'des' : 'aux'} favoris" title="${a.fav ? 'Retirer des favoris' : 'Ajouter aux favoris'}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.8 5.8 6.2.9-4.5 4.4 1.1 6.3L12 17.4l-5.6 3 1.1-6.3L3 9.7l6.2-.9z"/></svg></button>`;
  const tuile = (a, i) => `<div class="emu-app" data-i="${i}"><button type="button" class="emu-go" data-emu="app" aria-label="Ouvrir ${esc(a.name)}"><span class="emu-ico"></span></button>${etoile(a)}<span class="emu-nom">${esc(a.name)}</span></div>`;
  const boite = (a, i) => `<div class="emu-app" data-i="${i}"><button type="button" class="emu-go" data-emu="app" aria-label="Ouvrir ${esc(a.name)}"><span class="emu-ico"></span><span class="emu-tranche"><strong>${esc(a.name)}</strong><small>${esc(sousTitre(a))}</small></span></button>${etoile(a)}</div>`;
  // Les favoris et les récents forment deux groupes titrés sur la même rangée.
  function rangee(apps) {
    if (!apps.length) return vide();
    if (!apps[0].groupe) return apps.map(tuile).join('');
    return ['Favoris', 'Récents'].map((g) => {
      const t = apps.map((a, i) => a.groupe === g ? tuile(a, i) : '').join('');
      return t && `<div class="emu-groupe"><h3>${g}</h3><div>${t}</div></div>`;
    }).join('');
  }
  const vide = () => '<p class="emu-vide">Rien ici pour l’instant. Touchez l’étoile d’une application pour l’ajouter aux favoris. Les dernières ouvertes viendront s’y ranger toutes seules.</p>';
  const puces = () => `<nav class="emu-cats" aria-label="Catégories">${cats.map((c, i) => `<button type="button" data-emu="cat" data-i="${i}"><i class="ti ti-${esc(c.ico)}" aria-hidden="true"></i>${esc(c.nom)}</button>`).join('')}</nav>`;
  const fleche = (sens, nom) => `<button type="button" class="emu-fl ${sens < 0 ? 'g' : 'd'}" data-emu="pas" data-pas="${sens}" aria-label="${nom}"><i class="ti ti-chevron-${sens < 0 ? 'left' : 'right'}" aria-hidden="true"></i></button>`;
  const pied = (aides) => `<footer class="emu-pied">${aides.map(([k, t]) => `<span class="emu-aide"><kbd>${k}</kbd>${t}</span>`).join('')}<button type="button" data-emu="organiser"><i class="ti ti-edit" aria-hidden="true"></i> Organiser</button></footer>`;

  const VUES = {
    console: {
      coque: () => `<div class="emu-fond"></div>${puces()}<div class="emu-scene"><div class="emu-rang"></div>
        <div class="emu-hero"><div><h2></h2><p></p></div><button type="button" class="emu-ouvrir" data-emu="ouvrir">Ouvrir</button></div></div>
        ${pied([['← →', 'Choisir'], ['↑ ↓', 'Catégorie'], ['Entrée', 'Ouvrir'], ['F', 'Favori']])}`,
      contenu(r) { r.querySelector('.emu-rang').innerHTML = rangee(cats[iCat].apps); },
      touche: { ArrowLeft: () => app(-1), ArrowRight: () => app(1), ArrowUp: () => cat(-1), ArrowDown: () => cat(1) },
    },
    roue: {
      coque: () => `<div class="emu-fond"></div><div class="emu-bande">${cats.map((c, i) => `<button type="button" class="emu-rond" data-emu="cat" data-i="${i}" aria-label="${esc(c.nom)}" style="--c:${c.c}"><i class="ti ti-${esc(c.ico)}" aria-hidden="true"></i></button>`).join('')}${fleche(-1, 'Catégorie précédente')}${fleche(1, 'Catégorie suivante')}</div>
        <div class="emu-scene"><h2></h2><p class="emu-nb"></p><div class="emu-rang"></div></div>
        ${pied([['← →', 'Tourner la roue'], ['↓', 'Choisir une application'], ['Entrée', 'Ouvrir'], ['F', 'Favori']])}`,
      contenu(r) {
        const c = cats[iCat], n = cats.length, N = c.apps.length;
        r.querySelector('h2').textContent = c.nom;
        r.querySelector('.emu-nb').textContent = N > 1 ? N + ' applications' : N + ' application';
        r.querySelector('.emu-rang').innerHTML = rangee(c.apps);
        r.querySelectorAll('.emu-rond').forEach((b, i) => {
          let o = i - iCat; if (o > n / 2) o -= n; if (o < -n / 2) o += n;
          const m = Math.abs(o);
          b.style.setProperty('--x', Math.sign(o) * (m ? 1.02 + (m - 1) * .71 : 0));
          b.style.setProperty('--z', m === 0 ? 1.12 : m === 1 ? .66 : .5);
          b.style.opacity = m > 4 ? 0 : m === 0 ? 1 : m === 1 ? .9 : .6;
          b.style.visibility = m > 4 ? 'hidden' : '';
          b.style.zIndex = 9 - m;
        });
      },
      touche: {
        ArrowLeft: () => zone === 'apps' ? app(-1) : cat(-1), ArrowRight: () => zone === 'apps' ? app(1) : cat(1),
        ArrowDown: () => { if (cats[iCat].apps.length) { zone = 'apps'; choix(); } }, ArrowUp: () => { zone = 'roue'; choix(); },
      },
      pas: (s) => cat(s),
    },
    vitrine: {
      coque: () => `<div class="emu-sol" aria-hidden="true"><div></div></div>${puces()}<div class="emu-scene"><div class="emu-rang"></div>${fleche(-1, 'Application précédente')}${fleche(1, 'Application suivante')}</div>
        <div class="emu-hero"><button type="button" class="emu-ouvrir" data-emu="ouvrir"></button></div>
        ${pied([['← →', 'Faire défiler'], ['↑ ↓', 'Catégorie'], ['Entrée', 'Ouvrir'], ['F', 'Favori']])}`,
      contenu(r) { const a = cats[iCat].apps; r.querySelector('.emu-rang').innerHTML = a.length ? a.map(boite).join('') : vide(); },
      choix(r) {
        r.querySelectorAll('.emu-app').forEach((el, i) => {
          const o = i - iApp, m = Math.abs(o), g = Math.sign(o);
          el.style.setProperty('--x', m ? g * (1.1 + (m - 1) * .6) : 0);
          el.style.setProperty('--tz', (m ? -90 - m * 50 : 70) + 'px');
          el.style.setProperty('--ry', -g * 38 + 'deg');
          el.style.zIndex = 50 - m;
          el.style.opacity = m > 4 ? 0 : 1;
          el.style.visibility = m > 4 ? 'hidden' : '';
        });
      },
      touche: { ArrowLeft: () => app(-1), ArrowRight: () => app(1), ArrowUp: () => cat(-1), ArrowDown: () => cat(1) },
      pas: (s) => app(s),
    },
  };

  const actif = () => vue !== 'classique' && !organise;

  function rendre() {
    const r = $('emuApps'); if (!r) return;
    document.body.classList.toggle('apps-emu', actif());
    document.body.classList.toggle('apps-organise', vue !== 'classique' && organise);
    lireCategories();
    rangeeClassique();
    reglage();
    if (!actif()) { r.innerHTML = ''; r.className = ''; return; }
    const haut = $('tab-apps').scrollTop, focus = document.activeElement?.closest?.('#emuApps .emu-app')?.dataset.i;
    r.className = 'emu-' + vue;
    r.innerHTML = VUES[vue].coque();
    contenu();
    $('tab-apps').scrollTop = haut;
    if (focus != null) r.querySelector(`.emu-app[data-i="${focus}"] .emu-go`)?.focus({ preventScroll: true });
  }
  function contenu() {
    const r = $('emuApps');
    VUES[vue].contenu(r);
    r.querySelectorAll('.emu-app').forEach((el) => poser(el.querySelector('.emu-ico'), cats[iCat].apps[+el.dataset.i]));
    r.querySelectorAll('.emu-cats button').forEach((b, i) => b.setAttribute('aria-pressed', i === iCat));
    const p = r.querySelector('.emu-cats [aria-pressed=true]'), n = p?.parentNode;
    if (n && n.scrollWidth > n.clientWidth) n.scrollLeft = p.offsetLeft - n.clientWidth / 2 + p.offsetWidth / 2;
    choix();
  }
  function choix() {
    const r = $('emuApps'), a = courante();
    r.querySelectorAll('.emu-app').forEach((el) => el.classList.toggle('sel', +el.dataset.i === iApp && (vue !== 'roue' || zone === 'apps')));
    VUES[vue].choix?.(r);
    const h = r.querySelector('.emu-hero');
    if (h) {
      h.hidden = !a;
      if (a && vue === 'console') { h.querySelector('h2').textContent = a.name; h.querySelector('p').textContent = [sousTitre(a), a.groupe ? '' : cats[iCat].nom].filter(Boolean).join(', '); }
      if (a && vue === 'vitrine') h.querySelector('button').textContent = 'Ouvrir ' + a.name;
    }
    ambiance();
  }
  function ambiance() {
    $('emuApps').style.setProperty('--amb', vue === 'roue' ? cats[iCat].c : courante()?.teinte || 'var(--r)');
  }
  function cat(pas, absolu) {
    iCat = absolu ?? (iCat + pas + cats.length) % cats.length;
    cleCat = cats[iCat].cle; iApp = 0; zone = 'roue';
    contenu();
  }
  function app(pas, absolu) {
    const n = cats[iCat].apps.length; if (!n) return;
    iApp = absolu ?? (iApp + pas + n) % n;
    choix();
    if (absolu == null && vue !== 'vitrine') $('emuApps').querySelector('.emu-app.sel')?.scrollIntoView({ block: 'nearest' });
  }

  // ── Vue classique : la rangée en tête, et l'étoile sur chaque vignette ────
  function rangeeClassique() {
    const el = $('emuRangee'); if (!el) return;
    const apps = cats[0].apps;
    el.innerHTML = `<div class="emu-retour"><span>Vous organisez vos applications.</span><button type="button" class="btn-sm" data-emu="retour">Revenir à la présentation ${esc(NOMS[vue])}</button></div>
      <div class="emu-bandeau">${apps.length ? rangee(apps) : vide()}</div>`;
    el.querySelectorAll('.emu-app').forEach((t) => poser(t.querySelector('.emu-ico'), apps[+t.dataset.i]));
  }
  function etoiler(el) {                    // appelée par makeAppTile et makeAppRow
    const a = el.majinApp, t = document.createElement('template');
    t.innerHTML = etoile(a);
    const b = t.content.firstChild;
    b.removeAttribute('data-emu');
    b.onclick = (e) => { e.stopPropagation(); basculerFavori(a); };
    el.appendChild(b);
  }
  function majEtoiles() {
    // Les vignettes dessinées avant le chargement de ce fichier n'ont pas d'étoile.
    document.querySelectorAll('#tab-apps .tile, #tab-apps .app-row').forEach((el) => {
      if (el.majinApp && !el.draggable && !el.querySelector('.emu-fav')) etoiler(el);
    });
    document.querySelectorAll('#tab-apps .dash-widget .emu-fav').forEach((b) => {
      const ap = b.parentNode.majinApp;
      const f = cats.slice(1).some((c) => c.apps.some((x) => x.fav && memeRef(ref(x), ap)));
      b.classList.toggle('on', f); b.setAttribute('aria-pressed', f);
      b.title = f ? 'Retirer des favoris' : 'Ajouter aux favoris';
      b.setAttribute('aria-label', `${f ? 'Retirer' : 'Ajouter'} ${ap.name} ${f ? 'des' : 'aux'} favoris`);
    });
  }

  // ── Réglages ──────────────────────────────────────────────────────────────
  function reglage() {
    majEtoiles();
    document.querySelectorAll('[data-vue-apps]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.vueApps === vue));
  }
  function regler(v) {
    if (!NOMS[v]) return;
    if (dashEditMode) {   // reverrouiller les panneaux, même depuis les Paramètres
      const onglet = currentTabId;
      currentTabId = 'apps'; toggleLayoutEdit(); currentTabId = onglet;
    }
    vue = v; organise = false;
    try { localStorage.setItem(K_VUE, v); } catch {}
    rendre();
  }
  function quitterOrganisation() {
    if (dashEditMode) toggleLayoutEdit();   // ne pas laisser la disposition déverrouillée
    organise = false; rendre();
  }

  // Appelé par le bouton « Disposition libre » de l'en-tête.
  function organiser(oui) {
    if (vue === 'classique' || organise === oui) return;
    organise = oui; rendre(); $('tab-apps').scrollTop = 0;
  }

  // ── Gestes ────────────────────────────────────────────────────────────────
  document.addEventListener('click', (e) => {
    const v = e.target.closest?.('[data-vue-apps]'); if (v) return regler(v.dataset.vueApps);
    const b = e.target.closest?.('[data-emu]'); if (!b) return;
    const act = b.dataset.emu, dansRangee = !!b.closest('#emuRangee');
    const carte = b.closest('.emu-app'), i = carte ? +carte.dataset.i : -1;
    const a = carte && (dansRangee ? cats[0] : cats[iCat]).apps[i];
    if (act === 'retour') quitterOrganisation();
    else if (act === 'organiser') { organise = true; rendre(); $('tab-apps').scrollTop = 0; swTab(document.querySelector('.tab.on'), 'apps'); }
    else if (act === 'cat') cat(0, +b.dataset.i);
    else if (act === 'pas') VUES[vue].pas(+b.dataset.pas);
    else if (act === 'fav') basculerFavori(a);
    else if (act === 'ouvrir') { if (courante()) ouvrir(courante()); }
    else if (act === 'app') {
      if (dansRangee) return ouvrir(a);
      // Vitrine : une jaquette de côté passe devant, celle de face s'ouvre.
      if (vue === 'vitrine' && i !== iApp) return app(0, i);
      app(0, i); ouvrir(a);
    }
  });
  // À la souris, survoler suffit à choisir ; au doigt, toucher ouvre.
  document.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || vue !== 'console' || !actif()) return;
    const el = e.target.closest?.('#emuApps .emu-app');
    if (el && +el.dataset.i !== iApp) app(0, +el.dataset.i);
  }, { passive: true });
  document.addEventListener('keydown', (e) => {
    if (!actif() || currentTabId !== 'apps' || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
    const t = e.target;
    if (t.closest?.('input,textarea,select,[contenteditable]') || document.querySelector('.modal.open')) return;
    if ($('standbyScreen')?.style.display !== 'none' || $('tafOverlay')?.style.display === 'flex') return;
    const f = VUES[vue].touche[e.key];
    if (f) { e.preventDefault(); if (t.closest?.('#emuApps')) t.blur(); return f(); }
    if (e.key === 'Enter' && !t.closest?.('button,a')) {
      if (vue === 'roue' && zone === 'roue') return VUES.roue.touche.ArrowDown();
      if (courante()) { e.preventDefault(); ouvrir(courante()); }
    }
    if (e.key.toLowerCase() === 'f' && !e.repeat) {
      const el = t.closest?.('#emuApps .emu-app');
      const a = el ? cats[iCat].apps[+el.dataset.i] : (vue !== 'roue' || zone === 'apps') && courante();
      if (a) basculerFavori(a);
    }
  });

  // En vue classique, une vignette ajoutée, modifiée ou supprimée dans un
  // panneau met à jour la rangée du haut.
  let attente;
  const guet = new MutationObserver(() => { clearTimeout(attente); attente = setTimeout(() => {
    if (!actif()) { lireCategories(); rangeeClassique(); reglage(); }
  }, 150); });
  ['tab-perso', 'tab-pro', 'tab-media'].forEach((id) => { if ($(id)) guet.observe($(id), { childList: true, subtree: true }); });

  rendre();
  return { rendre, regler, noter, etoiler, organiser };
})();
