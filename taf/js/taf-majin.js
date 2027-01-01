/*!
 * TAF — pont avec MAJIN.
 *
 * Tout ce qui est propre à la vignette MAJIN vit ici et dans css/taf-majin.css.
 * app.js n'en connaît que window.TAF_MAJIN (chercher « MAJIN » dans app.js) :
 * une future version de TAF se réintègre en reposant ces quelques appels.
 *
 * Messages reçus de MAJIN : majin:ping, majin:mode, majin:theme,
 *   majin:add-task, majin:add-note, majin:import-legacy,
 *   majin:finir-tache, majin:rouvrir-tache
 * Messages envoyés : taf:pret, taf:stats, taf:jour, taf:ack, taf:ctrlk
 */
(function () {
  "use strict";

  var params = new URLSearchParams(location.search);
  var encadre = false;
  try { encadre = window.self !== window.top; } catch (e) { encadre = true; }
  var EMBED = (encadre || params.get("host") === "majin") && !params.get("share");
  var ORIGINE = location.origin;
  var CLE_VUE = "taf-majin-vue";
  var CLE_PLIS = "taf-focus-plis";
  var VUES = ["focus", "liste", "calendrier", "frise"];

  var theme = params.get("theme") === "light" ? "light" : "dark";
  var plein = params.get("mode") === "full";
  var api = null;
  var racine = document.documentElement;

  function lire(cle, defaut) { try { return localStorage.getItem(cle) || defaut; } catch (e) { return defaut; } }
  function ecrire(cle, v) { try { localStorage.setItem(cle, v); } catch (e) { /* stockage indisponible */ } }
  function poster(msg) {
    if (!EMBED || !encadre) return;
    try { window.parent.postMessage(msg, ORIGINE); } catch (e) { /* origine refusée */ }
  }
  function $(s) { return document.querySelector(s); }

  /* ---------- Mode et thème ---------- */
  function poserMode() {
    racine.classList.add("is-embed");
    racine.classList.toggle("is-vignette", !plein);
  }

  /* ---------- Vue : la vignette a la sienne, hors des réglages de TAF ---------- */
  function vue() {
    var v = lire(CLE_VUE, "focus");
    return VUES.indexOf(v) === -1 ? "focus" : v;
  }

  /* ---------- Compteurs ---------- */
  function stats() {
    if (!api) return;
    var a = api.actives();
    var late = a.filter(function (t) { var d = api.daysUntil(t.echeance); return d !== null && d < 0; }).length;
    poster({ type: "taf:stats", count: a.length, late: late });
    /* Pour « Ma journée » dans l'agenda de MAJIN : en retard et du jour seulement. */
    poster({ type: "taf:jour", taches: a.map(function (t) {
      return { id: t.id, sujet: t.sujet, jours: api.daysUntil(t.echeance), rec: !!(t.recurrence && t.recurrence.freq) };
    }).filter(function (t) { return t.jours !== null && t.jours <= 0; })
      .sort(function (x, y) { return x.jours - y.jours; }) });
  }

  /* Terminer ou rouvrir depuis MAJIN : mêmes gestes que dans TAF. */
  function basculer(d, finir) {
    var t = api.data().tasks.find(function (x) { return x.id === d.id && !x.deleted; });
    if (t && !!t.archived !== finir) { if (finir) api.archiveTask(t.id); else api.restoreTask(t.id); }
    poster({ type: "taf:ack", of: finir ? "finir-tache" : "rouvrir-tache", ok: !!t, id: d.id });
  }

  /* ---------- Créations demandées par MAJIN ---------- */
  function nouvelle(champs) {
    var now = new Date().toISOString();
    return Object.assign({
      id: api.uid(), date: api.todayISO(), sujet: "", collaboration: "", objectif: "",
      echeance: "", action: "", commentaire: "", rex: "", archived: false, deleted: false
    }, api.taskDefaults(), champs, { createdAt: now, updatedAt: now });
  }
  var estDate = function (s) { return /^\d{4}-\d{2}-\d{2}$/.test(String(s || "")); };

  function ajouterTache(d) {
    var sujet = String(d.sujet || "").trim();
    if (!sujet) return false;
    var champs = { sujet: sujet };
    if (estDate(d.echeance)) champs.echeance = d.echeance;
    /* Même repère que la reprise : un rappel dicté n'y sera pas repris en double. */
    if (d.legacyId) {
      champs.legacyId = String(d.legacyId);
      if (api.data().tasks.some(function (t) { return t.legacyId === champs.legacyId; })) return true;
    }
    if (d.collaboration) champs.collaboration = String(d.collaboration).trim();
    api.data().tasks.unshift(nouvelle(champs));
    api.enregistrer();
    return true;
  }

  /* Reprise unique des anciennes notes et anciens rappels de MAJIN.
     legacyId empêche les doublons si le message est rejoué. */
  function reprendre(d) {
    var taches = api.data().tasks;
    var vus = new Set(taches.map(function (t) { return t.legacyId; }).filter(Boolean));
    var now = new Date().toISOString(), notes = 0, tasks = 0;
    (d.notes || []).forEach(function (n) {
      if (!n || !n.text) return;
      var k = "note:" + (n.id || n.text);
      if (vus.has(k)) return;
      taches.unshift({ id: "n" + api.uid(), kind: "note", texte: String(n.text), legacyId: k, createdAt: now, updatedAt: now });
      vus.add(k); notes++;
    });
    (d.reminders || []).forEach(function (r) {
      if (!r || !r.title) return;
      var k = "rem:" + (r.id || r.title);
      if (vus.has(k)) return;
      var champs = { sujet: String(r.title), legacyId: k };
      if (estDate(r.date)) champs.echeance = r.date;
      if (r.type === "birthday") champs.commentaire = "Anniversaire — se répétait chaque année dans MAJIN.";
      taches.unshift(nouvelle(champs));
      vus.add(k); tasks++;
    });
    if (notes || tasks) api.enregistrer();
    return { notesAdded: notes, tasksAdded: tasks };
  }

  function recevoir(e) {
    if (e.origin !== ORIGINE || e.source !== window.parent) return;
    var d = e.data || {};
    if (d.type === "majin:ping") stats();
    else if (d.type === "majin:mode") { plein = d.mode === "full"; poserMode(); api.vueChangee(); }
    else if (d.type === "majin:theme") { theme = d.theme === "light" ? "light" : "dark"; api.applyTheme(); }
    else if (d.type === "majin:add-task") {
      var ok = ajouterTache(d);
      poster({ type: "taf:ack", of: "add-task", ok: ok, ref: d.ref });
      if (ok) api.toast("Tâche ajoutée depuis MAJIN.", "ok");
    }
    else if (d.type === "majin:add-note") poster({ type: "taf:ack", of: "add-note", ok: api.addNote(d.texte), ref: d.ref });
    else if (d.type === "majin:finir-tache") basculer(d, true);
    else if (d.type === "majin:rouvrir-tache") basculer(d, false);
    else if (d.type === "majin:import-legacy") {
      var r = reprendre(d);
      poster(Object.assign({ type: "taf:ack", of: "import-legacy", ok: true, ref: d.ref }, r));
      if (r.notesAdded || r.tasksAdded) api.toast("Reprise MAJIN : " + r.tasksAdded + " tâche(s), " + r.notesAdded + " note(s).", "ok");
    }
  }

  /* ============================================================
     Vue Focus — les tâches par urgence, deux lignes chacune
     ============================================================ */
  var GROUPES = [
    { id: "retard", label: "En retard", test: function (d) { return d !== null && d < 0; } },
    { id: "jour", label: "Aujourd'hui", test: function (d) { return d === 0; } },
    { id: "semaine", label: "Cette semaine", test: function (d) { return d !== null && d > 0 && d <= 7; } },
    { id: "mois", label: "Ce mois", test: function (d) { return d !== null && d > 7 && d <= 31; } },
    { id: "apres", label: "Plus tard", test: function (d) { return d !== null && d > 31; } },
    { id: "sans", label: "Sans échéance", test: function (d) { return d === null; } }
  ];
  function plis() { try { return JSON.parse(lire(CLE_PLIS, "{}")) || {}; } catch (e) { return {}; } }

  function quand(d, iso) {
    if (d === null) return "";
    if (d < -1) return -d + " j de retard";
    if (d === -1) return "hier";
    if (d === 0) return "aujourd'hui";
    if (d === 1) return "demain";
    if (d <= 7) return "dans " + d + " j";
    var p = String(iso).split("-");
    return p[2] + "/" + p[1];
  }

  function rendreFocus() {
    var esc = api.esc, f = api.filters;
    /* Les compteurs portent sur toutes les tâches : un filtre posé ne doit pas
       faire croire que les retards ont disparu. */
    var toutes = api.actives(), liste = api.filteredActives();
    var nb = function (fn) { return toutes.filter(fn).length; };
    var j = function (t) { return api.daysUntil(t.echeance); };
    var retard = nb(function (t) { var d = j(t); return d !== null && d < 0; });
    var puce = function (cle, val, n, lib, cls) {
      var on = f[cle] === val;
      return '<button type="button" class="fsum ' + cls + '" data-filtre="' + cle + '" data-val="' + val + '" aria-pressed="' + on + '"><b>' + n + "</b> " + lib + "</button>";
    };
    $("#focus-sum").innerHTML =
      puce("ech", "late", retard, "en retard", retard ? "is-late" : "") +
      puce("ech", "7", nb(function (t) { var d = j(t); return d !== null && d >= 0 && d <= 7; }), "sous 7 jours", "") +
      puce("statut", "bloquee", nb(function (t) { return t.statut === "bloquee"; }), "bloquées", "") +
      '<button type="button" class="fsum" data-filtre="tout" aria-pressed="' + !(f.ech || f.statut || f.collab || f.tag || f.q) + '"><b>' + toutes.length + "</b> actives</button>";

    var p = plis();
    $("#focus-list").innerHTML = GROUPES.map(function (g) {
      var arr = liste.filter(function (t) { return g.test(j(t)); })
        .sort(function (a, b) { return String(a.echeance || "9").localeCompare(String(b.echeance || "9")); });
      /* Un groupe vide n'apprend rien, sauf « En retard » : son absence est une bonne nouvelle. */
      if (!arr.length && (g.id !== "retard" || retard)) return "";
      var corps = p[g.id] ? "" : !arr.length ? '<p class="fgrp-ok">Rien en retard</p>' : arr.map(function (t) {
        var st = api.statuts[t.statut] || api.statuts["en-cours"];
        var meta = [t.collaboration, t.objectif].filter(Boolean).join(" · ");
        return '<div class="frow"><button type="button" class="frow-ok" data-archive="' + esc(t.id) + '" title="Archiver la tâche" aria-label="Archiver : ' + esc(t.sujet || "Sans sujet") + '"></button>' +
          '<button type="button" class="frow-open" data-open="' + esc(t.id) + '"><span class="frow-mid"><span class="frow-s">' + esc(t.sujet || "Sans sujet") + "</span>" +
          (meta ? '<span class="frow-m">' + esc(meta) + "</span>" : "") + "</span>" +
          '<span class="frow-d">' + esc(quand(j(t), t.echeance)) + "</span>" +
          '<span class="frow-b"><i style="background:' + st.color + '"></i>' + esc(st.label) + "</span></button></div>";
      }).join("");
      return '<section class="fgrp fgrp-' + g.id + '"><button type="button" class="fgrp-h" data-pli="' + g.id + '" aria-expanded="' + !p[g.id] + '">' +
        g.label + "<span>" + arr.length + "</span></button>" + corps + "</section>";
    }).join("");
    $("#focus-empty").hidden = liste.length > 0 || !(f.ech || f.statut || f.collab || f.tag || f.q);
  }

  function ajoutRapide() {
    var input = $("#focus-add-input");
    if (!ajouterTache({ sujet: input.value })) return;
    input.value = "";
    api.toast("Tâche ajoutée.", "ok");
  }

  function demarrer(a) {
    api = a;
    if (!EMBED) return;
    poserMode();
    window.addEventListener("message", recevoir);
    /* Le clavier est dans TAF : sans ce relais, Ctrl+K n'atteindrait pas MAJIN. */
    if (encadre) document.addEventListener("keydown", function (e) {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== "k") return;
      e.preventDefault(); poster({ type: "taf:ctrlk" });
    });
    var seg = $("#view-focus");
    seg.hidden = false;
    seg.addEventListener("click", function () { api.setVue("focus"); });
    $("#focus-add-btn").addEventListener("click", ajoutRapide);
    $("#focus-add-input").addEventListener("keydown", function (e) { if (e.key === "Enter") ajoutRapide(); });
    $("#focus-list").addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.pli) { var p = plis(); p[b.dataset.pli] = !p[b.dataset.pli]; ecrire(CLE_PLIS, JSON.stringify(p)); rendreFocus(); }
      else if (b.dataset.open) api.openSheet(b.dataset.open);
      else if (b.dataset.archive) api.archiveTask(b.dataset.archive, b);
    });
    $("#focus-sum").addEventListener("click", function (e) {
      var b = e.target.closest("[data-filtre]");
      if (!b) return;
      var f = api.filters, k = b.dataset.filtre, etait = f[k] === b.dataset.val;
      f.ech = ""; f.statut = "";
      if (k === "tout") { f.q = ""; f.collab = ""; f.tag = ""; $("#q").value = ""; }
      else if (!etait) f[k] = b.dataset.val;
      $("#filtre-echeance").value = f.ech;
      api.renderView();
    });
  }

  window.TAF_MAJIN = {
    embed: EMBED,
    demarrer: demarrer,
    pret: function () { poster({ type: "taf:pret" }); stats(); },
    stats: stats,
    theme: function () { return theme; },
    vue: function () { return vue(); },
    setVue: function (v) { ecrire(CLE_VUE, VUES.indexOf(v) === -1 ? "focus" : v); },
    rendreFocus: rendreFocus
  };
})();
