// ─────────────────────────────────────────────────────────────────────────────
// MAJIN v65 — « Ma journée », quatrième vue de la vignette agenda
//
// Les tâches TAF en retard et du jour se posent dans les créneaux libres de
// l'agenda. Tout est calculé dans le navigateur ; rien n'est écrit dans Outlook.
//
// Les tâches appartiennent à TAF, qui en envoie la liste (taf:jour). MAJIN ne
// garde que le planning, sous majin_journee, synchronisé entre les machines :
//   { j:'AAAA-MM-JJ', t:{ id:{ a:début, m:durée, n:nom, ok:terminée, rec:récurrente } } }
// Les heures sont en minutes depuis minuit ; a = 0 : durée choisie, pas placée.
// ─────────────────────────────────────────────────────────────────────────────

window.JOURNEE = (() => {
  const CLE = 'majin_journee', PAS = 15, DUREE = 30;
  const esc = icsEscapeHtml;
  let recues = null;        // dernière liste de TAF, null tant qu'elle n'a pas répondu
  let message = '';
  let geste = null;         // glissement en cours
  let ping = '';            // jour pour lequel TAF a été interrogée

  const auj = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const hm = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  const dur = (m) => m > 0 ? calDuree(m * 60000) : '0 min';
  const minuteDe = (d) => d.getHours() * 60 + d.getMinutes();
  const actif = () => calVue === 'journee';

  // ── Planning ───────────────────────────────────────────────────────────────
  function lire() {
    let p = null;
    try { p = JSON.parse(localStorage.getItem(CLE) || 'null'); } catch {}
    const t = {};
    Object.entries((p && p.t) || {}).forEach(([id, x]) => {
      const m = Math.min(480, Math.max(PAS, Math.round(Number(x.m) || DUREE)));
      // Un autre jour : seules les durées choisies survivent.
      if (p.j === auj()) t[id] = { ...x, m, a: Math.min(1425, Math.max(0, Math.round(Number(x.a) || 0))) };
      else if (!x.ok && m !== DUREE && (!recues || recues.some((r) => r.id === id))) t[id] = { m, a: 0 };
    });
    return t;
  }
  function ecrire(t) {
    Object.keys(t).forEach((id) => { if (!t[id].a && t[id].m === DUREE) delete t[id]; });
    try { localStorage.setItem(CLE, JSON.stringify({ j: auj(), t })); } catch {}
  }

  // ── État affichable : réunions, tâches, créneaux ───────────────────────────
  function etat() {
    const d0 = new Date(); d0.setHours(0, 0, 0, 0);
    const d1 = new Date(d0); d1.setDate(d1.getDate() + 1);
    const jour = icsEntre(calIcsEvents, d0, new Date(+d1 - 1));
    const reunions = jour.filter((o) => !o.allDay).map((o) => ({
      n: o.summary, libre: o.libre, prov: o.provisoire, absent: o.absent,
      d: o.start < d0 ? 0 : minuteDe(o.start), f: o.end >= d1 ? 1440 : minuteDe(o.end),
    })).filter((r) => r.f > r.d);

    const plan = lire(), now = minuteDe(new Date());
    const placees = [], reste = [];
    (recues || []).forEach((r) => {
      const p = plan[r.id] || {};
      const t = { id: r.id, n: r.n, r: r.r, rec: r.rec, m: p.m || DUREE, a: p.a || 0, ok: !!p.ok };
      (t.a ? placees : reste).push(t);
    });
    Object.entries(plan).forEach(([id, p]) => {
      if (!p.a || placees.some((t) => t.id === id)) return;
      // Terminée ici : TAF ne l'envoie plus. Ou TAF n'a pas encore répondu.
      if (p.ok || !recues) placees.push({ id, n: p.n || 'Tâche', m: p.m, a: p.a, ok: !!p.ok, rec: p.rec, r: 0 });
    });
    placees.sort((x, y) => x.a - y.a);
    const fins = reunions.concat(placees.map((t) => ({ d: t.a, f: t.a + t.m })));
    const debut = Math.floor(Math.min(CAL_JOURNEE[0] * 60, ...fins.map((x) => x.d)) / 60) * 60;
    const fin = Math.min(1440, Math.ceil(Math.max(CAL_JOURNEE[1] * 60, ...fins.map((x) => x.f)) / 60) * 60);
    return { reunions, placees, reste, now, debut, fin, entier: jour.filter((o) => o.allDay) };
  }
  // Trous de la journée de travail, à partir de maintenant.
  function trous(e, sauf) {
    const pris = e.reunions.filter((r) => !r.libre).map((r) => [r.d, r.f])
      .concat(e.placees.filter((t) => t.id !== sauf).map((t) => [t.a, t.a + t.m]))
      .sort((x, y) => x[0] - y[0]);
    const fin = CAL_JOURNEE[1] * 60, out = [];
    let c = Math.max(CAL_JOURNEE[0] * 60, Math.ceil(e.now / PAS) * PAS);
    pris.concat([[fin, fin]]).forEach(([d, f]) => {
      d = Math.min(d, fin);
      if (d - c >= PAS) out.push([c, d]);
      c = Math.max(c, f);
    });
    return out;
  }
  // Blocs qui se chevauchent : côte à côte. Deux réunions en parallèle, ou une
  // réunion ajoutée dans Outlook sur une tâche déjà placée, restent lisibles.
  function colonnes(blocs) {
    const tri = blocs.slice().sort((x, y) => x.d - y.d || y.f - x.f);
    let groupe = [], fin = -1;
    const clore = () => { const n = Math.max(0, ...groupe.map((b) => b.col)) + 1; groupe.forEach((b) => { b.nb = n; }); };
    tri.forEach((b) => {
      if (b.d >= fin) { clore(); groupe = []; }
      let col = 0;
      while (groupe.some((g) => g.col === col && g.f > b.d)) col++;
      b.col = col; groupe.push(b); fin = Math.max(groupe.length > 1 ? fin : 0, b.f);
    });
    clore();
    return tri;
  }

  // ── Affichage ──────────────────────────────────────────────────────────────
  function html() {
    demander();
    const e = etat(), total = e.fin - e.debut, libres = trous(e);
    const pc = (m) => (m / total * 100).toFixed(3) + '%';
    const pos = (d, f) => `top:${pc(d - e.debut)};height:${pc(f - d)};`;
    const large = (b) => b.nb > 1 ? `left:${b.col / b.nb * 100}%;width:calc(${100 / b.nb}% - 3px);` : '';
    const blocs = colonnes(e.reunions.map((r) => ({ ...r }))
      .concat(e.placees.map((t) => ({ t, d: t.a, f: t.a + t.m }))));
    const aFaire = e.placees.filter((t) => !t.ok);

    const taches = e.reste.map((t) => `<div class="jo-t" data-id="${esc(t.id)}">
      <div class="jo-n"><b>${esc(t.n)}</b><span class="${t.r < 0 ? 'tard' : ''}">${t.r < 0 ? 'Retard ' + -t.r + ' j' : "Aujourd'hui"}</span></div>
      <div class="jo-c"><button type="button" data-do="moins" aria-label="Raccourcir : ${esc(t.n)}"${t.m <= PAS ? ' disabled' : ''}>−</button><span>${dur(t.m)}</span><button type="button" data-do="plus" aria-label="Allonger : ${esc(t.n)}"${t.m >= 480 ? ' disabled' : ''}>+</button>
      <button type="button" class="jo-p" data-do="placer" aria-label="Placer : ${esc(t.n)}">Placer</button></div></div>`).join('');
    const vide = !recues ? `<p class="jo-vide">${document.getElementById('tafSlot') ? 'Lecture des tâches TAF…' : 'La vignette TAF est absente de l\'accueil : remettez-la pour voir vos tâches.'}</p>`
      : e.reste.length ? '' : `<p class="jo-vide">${aFaire.length ? 'Tout est placé.' : 'Aucune tâche en retard ou pour aujourd\'hui.'}</p>`;

    let heures = '';
    for (let m = e.debut; m <= e.fin; m += 60) heures += `<div class="jo-h" style="top:${pc(m - e.debut)}"><span>${m / 60} h</span><i></i></div>`;

    return `<div class="jo">
      <div class="jo-haut"><span><b class="l">${dur(libres.reduce((s, [d, f]) => s + f - d, 0))}</b> libres</span>
        <span><b class="p">${dur(e.reste.reduce((s, t) => s + t.m, 0))}</b> à placer</span>
        <button type="button" class="jo-tout" data-do="tout"${e.reste.length ? '' : ' disabled'}>Tout placer</button>
        <button type="button" data-do="vider"${aFaire.length ? '' : ' disabled'}>Recommencer</button></div>
      <div class="jo-corps"><div class="jo-g">${taches}${vide}
        <p class="jo-msg" role="status">${esc(message)}</p></div>
      <div class="jo-d">${e.entier.length ? `<p class="jo-entier">Journée entière : ${e.entier.map((o) => esc(o.summary)).join(', ')}</p>` : ''}
        <div class="jo-grille" style="--n:${total}">${heures}<div class="jo-zone" data-d="${e.debut}" data-f="${e.fin}">
        ${libres.map(([d, f]) => `<div class="jo-l" style="${pos(d, f)}">${f - d < 30 ? '' : dur(f - d) + (f - d >= 60 && f - d < 120 ? ' libre' : ' libres')}</div>`).join('')}
        ${blocs.map((b) => b.t ? blocTache(b, pos, large) : `<div class="jo-r${b.f <= e.now ? ' fini' : ''}${b.libre ? ' dispo' : ''}${b.prov ? ' prov' : ''}${b.absent ? ' absent' : ''}" style="${pos(b.d, b.f)}${large(b)}" title="${esc(b.n)}, ${hm(b.d)} à ${hm(b.f % 1440)}"><b>${esc(b.n)}</b><span>${hm(b.d)} à ${hm(b.f % 1440)}</span></div>`).join('')}
        ${e.now >= e.debut && e.now <= e.fin ? `<div class="jo-now" style="top:${pc(e.now - e.debut)}"></div>` : ''}
        </div></div></div></div></div>`;
  }
  function blocTache(b, pos, large) {
    const t = b.t, n = esc(t.n);
    const fait = t.ok
      ? (t.rec ? '' : `<button type="button" data-do="rouvrir" aria-label="Rouvrir : ${n}">Rouvrir</button>`)
      : `<button type="button" data-do="fait" aria-label="Terminer : ${n}">Fait</button>`;
    return `<div class="jo-b${t.ok ? ' ok' : ''}${b.nb > 1 ? ' serre' : ''}${t.m < 30 ? ' court' : ''}" data-id="${esc(t.id)}" style="${pos(b.d, b.f)}${large(b)}" title="${n}, ${hm(t.a)} à ${hm((t.a + t.m) % 1440)}"><b>${n}</b><span>${hm(t.a)}</span>${fait}<button type="button" data-do="retirer" aria-label="Retirer du planning : ${n}">✕</button></div>`;
  }
  function rendre() {
    const k = document.activeElement?.closest?.('.jo [data-do]');
    const cle = k && [k.dataset.do, k.closest('[data-id]')?.dataset.id];
    renderCalView();
    if (!cle) return;
    // Le bouton cliqué vient d'être redessiné : le clavier doit y rester.
    const cible = [...document.querySelectorAll('.jo [data-do]')].find((b) => b.dataset.do === cle[0] && b.closest('[data-id]')?.dataset.id === cle[1] && !b.disabled)
      || document.querySelector('.jo button:not([disabled])');
    cible?.focus({ preventScroll: true });
  }

  // ── Actions ────────────────────────────────────────────────────────────────
  function poser(plan, e, t, a) {
    plan[t.id] = { a, m: t.m, n: t.n, ...(t.rec ? { rec: 1 } : {}), ...(t.ok ? { ok: 1 } : {}) };
    e.reste = e.reste.filter((x) => x.id !== t.id);
    e.placees = e.placees.filter((x) => x.id !== t.id).concat([{ ...t, a }]);
  }
  function agir(quoi, id) {
    const e = etat(), plan = lire();
    const t = e.reste.concat(e.placees).find((x) => x.id === id);
    message = '';
    if (quoi === 'tout') {
      let rate = 0;
      e.reste.slice().forEach((x) => { const h = trous(e).find(([d, f]) => f - d >= x.m); if (h) poser(plan, e, x, h[0]); else rate++; });
      if (rate) message = rate > 1 ? rate + " tâches n'entrent plus dans la journée." : "Une tâche n'entre plus dans la journée.";
    } else if (quoi === 'vider') {
      e.placees.forEach((x) => { if (!x.ok && plan[x.id]) plan[x.id].a = 0; });
    } else if (!t) return rendre();
    else if (quoi === 'moins' || quoi === 'plus') {
      const m = quoi === 'plus' ? t.m + PAS - t.m % PAS : Math.ceil(t.m / PAS) * PAS - PAS;
      plan[id] = { a: 0, m: Math.min(480, Math.max(PAS, m)) };
    } else if (quoi === 'placer') {
      const h = trous(e).find(([d, f]) => f - d >= t.m);
      if (h) poser(plan, e, t, h[0]);
      else message = 'Plus de créneau de ' + dur(t.m) + " aujourd'hui.";
    } else if (quoi === 'retirer') {
      if (t.ok) delete plan[id]; else plan[id].a = 0;
    } else if (quoi === 'fait') {
      plan[id] = { a: t.a, m: t.m, n: t.n, ok: 1, ...(t.rec ? { rec: 1 } : {}) };
      if (recues) recues = recues.filter((x) => x.id !== id);
      tafPost({ type: 'majin:finir-tache', id });
    } else if (quoi === 'rouvrir') {
      delete plan[id].ok;
      tafPost({ type: 'majin:rouvrir-tache', id });
    }
    ecrire(plan);
    rendre();
  }

  // ── Glisser-déposer ────────────────────────────────────────────────────────
  function cible(g) {
    const z = document.querySelector('.jo-zone'); if (!z) return null;
    const r = z.getBoundingClientRect();
    if (g.x < r.left - 20 || g.x > r.right + 20) return null;
    const d = Number(z.dataset.d), f = Number(z.dataset.f);
    const v = d + (g.y - r.top) / r.height * (f - d) - g.prise;
    let mieux = null;
    g.trous.forEach(([x, y]) => {
      if (y - x < g.t.m) return;
      const a = Math.min(Math.max(Math.round(v / PAS) * PAS, x), y - g.t.m);
      if (Math.abs(a - v) < 30 && (mieux === null || Math.abs(a - v) < Math.abs(mieux - v))) mieux = a;
    });
    return mieux;
  }
  function suivre() {
    const g = geste, z = document.querySelector('.jo-zone');
    if (!g || !g.parti || !z) return;
    g.a = cible(g);
    let o = z.querySelector('.jo-ombre');
    if (g.a === null) { o?.remove(); return; }
    if (!o) { o = document.createElement('div'); o.className = 'jo-ombre'; z.appendChild(o); }
    const d = Number(z.dataset.d), n = Number(z.dataset.f) - d;
    o.style.top = (g.a - d) / n * 100 + '%'; o.style.height = g.t.m / n * 100 + '%';
    o.textContent = hm(g.a) + ', ' + g.t.n;
  }
  // Vignette étroite : la grille est sous les tâches, la liste défile quand le
  // pointeur approche d'un bord.
  function defiler() {
    if (!geste) return;
    const l = document.getElementById('agendaList');
    if (l && geste.parti) {
      const r = l.getBoundingClientRect(), v = geste.y < r.top + 45 ? -9 : geste.y > r.bottom - 45 ? 9 : 0;
      if (v) { l.scrollTop += v; suivre(); }
    }
    geste.image = requestAnimationFrame(defiler);
  }
  function finir(poserIci) {
    const g = geste; if (!g) return;
    geste = null;
    cancelAnimationFrame(g.image);
    ['pointermove', 'pointerup', 'pointercancel'].forEach((n) => window.removeEventListener(n, surPointeur));
    window.removeEventListener('keydown', surEchap, true);
    document.body.style.userSelect = '';
    if (!g.parti) return;
    if (poserIci && g.a !== null) {
      // Le planning a pu changer pendant le geste (autre machine, TAF).
      const e = etat(), plan = lire(), t = e.reste.concat(e.placees).find((x) => x.id === g.t.id);
      message = '';
      if (t && trous(e, t.id).some(([d, f]) => g.a >= d && g.a + t.m <= f)) { poser(plan, e, t, g.a); ecrire(plan); }
    } else if (poserIci) message = 'Pas de créneau libre assez long à cet endroit.';
    rendre();
  }
  function surPointeur(ev) {
    if (!geste || ev.pointerId !== geste.pid) return;
    if (ev.type === 'pointercancel') return finir(false);
    geste.x = ev.clientX; geste.y = ev.clientY;
    if (ev.type === 'pointerup') { suivre(); return finir(true); }
    if (!geste.parti) {
      if (Math.hypot(geste.x - geste.x0, geste.y - geste.y0) < 6) return;
      geste.parti = true;
      geste.el.classList.add('pris');
      document.querySelector('.jo')?.classList.add('glisse');
      document.body.style.userSelect = 'none';
    }
    suivre();
  }
  function surEchap(ev) { if (ev.key === 'Escape') { ev.stopPropagation(); finir(false); } }

  const vue = document.getElementById('calView');
  vue.addEventListener('click', (ev) => {
    const b = ev.target.closest('.jo [data-do]');
    if (b) agir(b.dataset.do, b.closest('[data-id]')?.dataset.id);
  });
  vue.addEventListener('pointerdown', (ev) => {
    const el = ev.target.closest('.jo [data-id]');
    if (!el || ev.button || geste || ev.target.closest('button')) return;
    const e = etat(), t = e.reste.concat(e.placees).find((x) => x.id === el.dataset.id);
    if (!t || t.ok) return;
    const r = el.getBoundingClientRect();
    geste = { pid: ev.pointerId, el, t, x0: ev.clientX, y0: ev.clientY, x: ev.clientX, y: ev.clientY, a: null, parti: false,
      trous: trous(e, t.id),
      // Bloc déjà placé : on garde le point saisi. Tâche de la liste : son milieu.
      prise: t.a ? (ev.clientY - r.top) / r.height * t.m : t.m / 2 };
    ['pointermove', 'pointerup', 'pointercancel'].forEach((n) => window.addEventListener(n, surPointeur));
    window.addEventListener('keydown', surEchap, true);
    geste.image = requestAnimationFrame(defiler);
  });

  // ── Liaison avec TAF ───────────────────────────────────────────────────────
  // À minuit « aujourd'hui » change : TAF doit refaire son tri.
  function demander() {
    if (ping === auj()) return;
    ping = auj();
    if (tafFrame) tafFrame.loading = 'eager';   // vignette TAF plus bas que l'écran
    tafPost({ type: 'majin:ping' });
  }
  window.addEventListener('message', (ev) => {
    if (ev.origin !== location.origin || !tafFrame || ev.source !== tafFrame.contentWindow) return;
    const d = ev.data || {};
    if (d.type === 'taf:jour' && Array.isArray(d.taches)) {
      const avant = JSON.stringify(recues);
      recues = d.taches.filter((t) => t && t.id).map((t) => ({ id: String(t.id), n: String(t.sujet || 'Sans sujet'), r: Math.min(0, Number(t.jours) || 0), rec: !!t.rec }));
      if (actif() && JSON.stringify(recues) !== avant) rendre();
    }
    if (d.type === 'taf:ack' && d.of === 'finir-tache' && !d.ok) {
      const plan = lire();
      if (plan[d.id]) { delete plan[d.id]; ecrire(plan); }
      message = "TAF n'a pas retrouvé cette tâche.";
      if (actif()) rendre();
    }
  });

  return { html, relire: () => { if (actif()) rendre(); }, occupee: () => !!(geste && geste.parti) };
})();
if (calVue === 'journee') renderCalView();
