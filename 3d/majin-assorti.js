/*!
 * MAJIN — ouverture et veille assorties au fond d'écran.
 *
 * Réglage propre à chaque machine (jamais synchronisé) : majin_assorti = oui.
 * Coupé par défaut. L'ouverture et la veille choisies à la main restent
 * enregistrées : elles reviennent dès que le réglage est coupé, et servent
 * encore pour un fond qui n'a pas de scène à lui (image, aucun fond).
 *
 * Assortir un fond : une entrée dans PAIRES, avec les identifiants de SCENES
 * (majin-ouverture.js) et de VEILLES (majin-veilles.js).
 */
(function () {
  'use strict';
  var M = window.MAJIN3D; if (!M) return;
  var CLE = 'majin_assorti', PAIRES = {
    dragon: { nom: 'Orazhal', ouverture: 'orazhal', veille: 'orazhal' },
    ciel: { nom: 'Ciel vivant', ouverture: 'lever', veille: 'ciel' },
    dbz: { nom: 'Dragon Ball Z', veille: 'dbz' }, avengers: { nom: 'Avengers', veille: 'avengers' },
    sda: { nom: 'Seigneur des Anneaux', veille: 'sda' }, got: { nom: 'Game of Thrones', veille: 'got' }
  };
  var oui = false; try { oui = localStorage.getItem(CLE) === 'oui'; } catch (e) { /* indisponible */ }
  function paire() { return PAIRES[M.etat().theme] || {}; }
  function nom(liste, id) { var x = (liste || []).filter(function (v) { return (v.id || v[0]) === id; })[0]; return x ? x.label || x[1] : id; }

  function phrase() {
    var p = paire(), o = M.ouverture, sans = o && o.choisie() === 'aucune';
    if (!oui) return 'L’ouverture et la veille suivent le fond d’écran choisi.';
    if (!p.nom) return 'Ce fond n’a pas de scène à lui : les choix faits à la main sont gardés.';
    var v = 'veille « ' + nom(window.majinVeilles, p.veille) + ' »';
    if (sans) return 'Avec ' + p.nom + ' : ' + v + '. L’ouverture reste sur « Aucune ».';
    return p.ouverture ? 'Avec ' + p.nom + ' : ouverture « ' + nom(o && o.choix, p.ouverture) + ' », ' + v + '.'
      : 'Avec ' + p.nom + ' : ' + v + '. L’ouverture reste celle choisie à la main.';
  }
  function maj() {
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
    regler: function (v) { oui = !!v; try { localStorage.setItem(CLE, oui ? 'oui' : 'non'); } catch (e) { /* indisponible */ } maj(); },
    // Un autre choix fait à la main l'emporte : le réglage se coupe.
    choisi: function (quoi, id) { var a = M.assorti[quoi](); if (a && id !== a) M.assorti.regler(false); },
    maj: maj
  };
  document.addEventListener('change', function (e) { if (e.target.id === 'assortiCase') M.assorti.regler(e.target.checked); });
  addEventListener('load', function () { setTimeout(maj, 0); });
})();
