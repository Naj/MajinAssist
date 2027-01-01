/*!
 * MAJIN — ouverture, veille et couleurs assorties au fond d'écran.
 *
 * Réglage propre à chaque machine (jamais synchronisé) : majin_assorti = oui.
 * Coupé par défaut. L'ouverture et la veille choisies à la main restent
 * enregistrées : elles reviennent dès que le réglage est coupé, et servent
 * encore pour un fond qui n'a pas de scène à lui (image, aucun fond).
 *
 * majin_assorti_couleurs = non garde la couleur d'accent choisie à la main.
 *
 * Assortir un fond : une entrée dans PAIRES, avec les identifiants de SCENES
 * (majin-ouverture.js) et de VEILLES (majin-veilles.js), et une « teinte » :
 * une couleur, ou une fonction qui la donne. Sa clarté est corrigée ensuite pour
 * rester lisible, en thème sombre comme en thème clair.
 */
(function () {
  'use strict';
  var M = window.MAJIN3D; if (!M) return;
  var CLE = 'majin_assorti', PAIRES = {
    dragon: { nom: 'Orazhal', ouverture: 'orazhal', veille: 'orazhal', teinte: 0xe6b450 },
    ciel: { nom: 'Ciel vivant', ouverture: 'lever', veille: 'ciel', teinte: ciel },
    dbz: { nom: 'Dragon Ball Z', veille: 'dbz', teinte: 0xff9a2e }, avengers: { nom: 'Avengers', veille: 'avengers', teinte: 0x4fa8ff },
    sda: { nom: 'Seigneur des Anneaux', veille: 'sda', teinte: 0xe0803f }, got: { nom: 'Game of Thrones', veille: 'got', teinte: 0x8ecbf0 }
  };
  var oui = false, couleurs = true; try { oui = localStorage.getItem(CLE) === 'oui'; couleurs = localStorage.getItem(CLE + '_couleurs') !== 'non'; } catch (e) { /* indisponible */ }
  function garder(c, v) { try { localStorage.setItem(c, v ? 'oui' : 'non'); } catch (e) { /* indisponible */ } }
  function paire() { return PAIRES[M.etat().theme] || {}; }
  function nom(liste, id) { var x = (liste || []).filter(function (v) { return (v.id || v[0]) === id; })[0]; return x ? x.label || x[1] : id; }

  function phrase() {
    var p = paire(), o = M.ouverture, sans = o && o.choisie() === 'aucune';
    if (!oui) return 'L’ouverture, la veille et les couleurs suivent le fond d’écran choisi.';
    if (!p.nom) return 'Ce fond n’a pas de scène à lui : les choix faits à la main sont gardés.';
    var v = 'veille « ' + nom(window.majinVeilles, p.veille) + ' »';
    if (sans) return 'Avec ' + p.nom + ' : ' + v + '. L’ouverture reste sur « Aucune ».';
    return p.ouverture ? 'Avec ' + p.nom + ' : ouverture « ' + nom(o && o.choix, p.ouverture) + ' », ' + v + '.'
      : 'Avec ' + p.nom + ' : ' + v + '. L’ouverture reste celle choisie à la main.';
  }
  /* ============================================================
     Les couleurs
     ============================================================ */
  // Ciel vivant : la teinte suit la hauteur du soleil, en degrés. Le matin et le
  // soir n'ont pas les mêmes couleurs près de l'horizon.
  var NUIT = [[-12, 0x8fa8f0]], HAUT = [[5, 0xf2b654], [9, 0x7cc9b4], [15, 0x5fb8f2]];
  var MATIN = NUIT.concat([[-6, 0xb79cf0], [0, 0xf591a4]], HAUT), SOIR = NUIT.concat([[-6, 0xd68bd8], [0, 0xff8a55]], HAUT);
  function rvb(h) { return [h >> 16 & 255, h >> 8 & 255, h & 255]; }
  function mele(a, b, k) { return a.map(function (v, i) { return v + (b[i] - v) * k; }); }
  function ciel() {
    if (!window.MAJINCIEL) return rvb(HAUT[2][1]);
    var s = window.MAJINCIEL.soleil(), l = s.x < 0 ? MATIN : SOIR, i = 0;
    while (i < l.length - 2 && s.h > l[i + 1][0]) i++;
    return mele(rvb(l[i][1]), rvb(l[i + 1][1]), Math.max(0, Math.min(1, (s.h - l[i][0]) / (l[i + 1][0] - l[i][0]))));
  }
  function lum(c) { var v = c.map(function (x) { x /= 255; return x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); }); return v[0] * .2126 + v[1] * .7152 + v[2] * .0722; }
  function contraste(a, b) { a = lum(a); b = lum(b); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05); }
  // Éclaircit ou fonce jusqu'à se lire sur la surface la moins favorable du thème.
  function lisible(c, clair) {
    var face = rvb(clair ? 0xe4e4ea : 0x2a2a34), vers = clair ? [0, 0, 0] : [255, 255, 255], k = 0, r;
    // Foncer ternit : sur thème clair, la couleur est d'abord rendue plus vive.
    if (clair) { var g = (c[0] + c[1] + c[2]) / 3; c = c.map(function (v) { return Math.max(0, Math.min(255, g + (v - g) * 1.8)); }); }
    r = c;
    while (contraste(r, face) < 4.8 && k < 1) { k += .02; r = mele(c, vers, k); }
    return r.map(Math.round);
  }
  function teinte() { var t = oui && couleurs && paire().teinte; return !t ? null : typeof t === 'function' ? t() : rvb(t); }
  // Une feuille de style par-dessus la couleur choisie, qui n'est jamais modifiée.
  var feuille = null, posee = '';
  function teindre() {
    var t = teinte(), R = document.documentElement, clair = R.classList.contains('light'), css = '';
    if (t) {
      var c = lisible(t, clair), n = c.join(','), sombre = [20, 16, 10];
      css = ':root:root{--r:rgb(' + n + ')!important;--r-rgb:' + n + '!important;--rb:rgba(' + n + ',.18)!important;--bor:rgba(' + n + ',.3)!important;--r-on:' + (contraste(c, sombre) > contraste(c, [255, 255, 255]) ? 'rgb(' + sombre + ')' : '#fff') + '!important;}';
    }
    if (css === posee) return; posee = css;
    if (!feuille) { feuille = document.createElement('style'); feuille.id = 'assortiTeinte'; document.head.appendChild(feuille); }
    feuille.textContent = css; R.classList.toggle('teinte', !!t);
    var a = document.getElementById('accentAssorti'); if (a) a.style.display = t ? '' : 'none';
    // Le filet du bandeau est un dessin : il ne suit pas les styles tout seul.
    if (window.drawWave && document.readyState === 'complete') window.drawWave();
  }

  function maj() {
    teindre();
    var k = document.getElementById('assortiCouleurs'); if (k) { k.checked = couleurs; k.disabled = !oui; k.parentNode.style.opacity = oui ? '' : '.5'; }
    var c = document.getElementById('assortiCase'), t = document.getElementById('assortiEtat');
    if (c) c.checked = oui; if (t) t.textContent = phrase();
    if (M.ouverture) M.ouverture.afficher();
    if (window.renderStandbyThemes) window.renderStandbyThemes();
  }
  M.assorti = {
    actif: function () { return oui; },
    // Identifiant à jouer, ou '' : le choix fait à la main s'applique.
    ouverture: function () { return oui && paire().ouverture || ''; },
    veille: function () { return oui && paire().veille || ''; },
    regler: function (v) { oui = !!v; garder(CLE, oui); maj(); },
    couleurs: function () { return couleurs; },
    reglerCouleurs: function (v) { if (couleurs === !!v) return; couleurs = !!v; garder(CLE + '_couleurs', couleurs); maj(); },
    teindre: teindre,
    // Un autre choix fait à la main l'emporte : le réglage se coupe.
    choisi: function (quoi, id) { var a = M.assorti[quoi](); if (a && id !== a) M.assorti.regler(false); },
    maj: maj
  };
  document.addEventListener('change', function (e) { if (e.target.id === 'assortiCase') M.assorti.regler(e.target.checked); if (e.target.id === 'assortiCouleurs') M.assorti.reglerCouleurs(e.target.checked); });
  setInterval(function () { if (!document.hidden) teindre(); }, 60000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) teindre(); });
  teindre();
  addEventListener('load', function () { setTimeout(maj, 0); });
})();
