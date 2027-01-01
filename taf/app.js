/* ============================================================
   TAF — Travail à Faire · by Majin
   Stockage local, aucune dépendance externe.
   ============================================================ */
(function () {
"use strict";

/* ---------- Constantes ---------- */
const STORE_KEY = "pic-majin:v1";   // inchangé : renommer la clé effacerait vos données
const APP_TITLE = "TAF - TRAVAIL À FAIRE";

const DEFAULT_COLUMNS = [
  { key:"date",          label:"Date",             type:"date", visible:true },
  { key:"sujet",         label:"Sujet",            type:"text", visible:true },
  { key:"collaboration", label:"Collaboration",    type:"text", visible:true },
  { key:"objectif",      label:"Objectif",         type:"text", visible:true },
  { key:"echeance",      label:"Date d'échéance",  type:"date", visible:true },
  { key:"statut",        label:"Statut",           type:"statut", visible:true },
  { key:"action",        label:"Action",           type:"long", visible:true },
  { key:"commentaire",   label:"Commentaire",      type:"long", visible:true },
  { key:"score",         label:"Difficulté",       type:"score", visible:true },
  { key:"rex",           label:"REX",              type:"long", visible:true }
];

/* Ordre d'affichage et de tri des statuts */
const STATUT_ORDER = ["en-cours", "en-attente", "bloquee", "deleguee"];

const COL_WIDTH = { date:7, sujet:12, collaboration:10, objectif:10,
                    echeance:9, action:15, commentaire:17, rex:15 };

const DEFAULT_SETTINGS = {
  reminders:true, lead:1, sound:true, dense:false, intro:true, introSon:true,
  sortKey:"echeance", sortDir:"asc",
  vue:"liste",           // liste | calendrier | frise
  friseZoom:"mois",      // semaine | mois | trimestre
  calArchives:false,     // calendrier : afficher les tâches archivées
  friseArchives:false,   // frise : afficher les tâches archivées
  theme:"auto",          // auto | clair | sombre
  closedGroups:{}        // groupes de statut repliés dans la liste
};

/* Valeurs par défaut d'une tâche — utilisées à la création et à la migration */
function taskDefaults() {
  return {
    statut:"en-cours",   // en-cours | en-attente | bloquee | deleguee
    tags:[],             // ["formation","déploiement",…]
    score:null,          // 1-5 étoiles, posé à l'archivage
    recurrence:null,     // null | { freq:"semaine"|"mois"|"trimestre", count:0 }
    linkedTo:[],         // [id, id, …]
    comments:[],         // [{id,texte,at,updatedAt}] — stocké localement, sync par D1
    shareToken:null      // token de partage lecture seule
  };
}

/* Statuts disponibles */
const STATUTS = {
  "en-cours":   { label:"En cours",   pluriel:"En cours",   color:"var(--o-orange)",    railCls:"st-encours" },
  "en-attente": { label:"En attente", pluriel:"En attente", color:"var(--o-yellow)",    railCls:"st-attente" },
  "bloquee":    { label:"Bloquée",    pluriel:"Bloquées",   color:"var(--st-bloquee)",  railCls:"st-bloquee" },
  "deleguee":   { label:"Déléguée",   pluriel:"Déléguées",  color:"var(--st-deleguee)", railCls:"st-deleguee"}
};

const DEFAULT_SYNC = { enabled:false, space:"", lastAt:null, pushEndpoint:null };
const API = "/api";
const TOMBSTONE_DAYS = 120;
/* Pont MAJIN : présent et actif seulement dans la vignette (js/taf-majin.js). */
const MAJIN = window.TAF_MAJIN && window.TAF_MAJIN.embed ? window.TAF_MAJIN : null;
const vueActive = () => MAJIN ? MAJIN.vue() : (data.settings.vue || "liste");

/* Déclaré avant le chargement : migrateSettings() s'exécute pendant load(). */
let migrated = false;

/* ---------- Utilitaires ---------- */
const $  = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const uid = () => "t" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

function todayISO(d) {
  const x = d ? new Date(d) : new Date();
  return new Date(x.getTime() - x.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
}
function frDate(iso) {
  if (!iso) return "";
  const p = String(iso).split("-");
  return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : iso;
}
function daysUntil(iso) {
  if (!iso) return null;
  const a = new Date(todayISO() + "T00:00:00");
  const b = new Date(iso + "T00:00:00");
  return Math.round((b - a) / 864e5);
}
function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, c =>
    ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
}
const MONTHS = ["janv","févr","mars","avr","mai","juin","juil","août","sept","oct","nov","déc"];
const MOIS = ["janvier","février","mars","avril","mai","juin","juillet","août","septembre","octobre","novembre","décembre"];
const JOURS = ["lun.","mar.","mer.","jeu.","ven.","sam.","dim."];

/* ---------- Affichage : initiales, couleurs de tags, échéance relative ---------- */
function initials(name) {
  const w = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (!w.length) return "";
  return (w.length === 1 ? w[0].slice(0, 2) : w[0][0] + w[1][0]).toUpperCase();
}
/* Une couleur stable par tag, tirée de la palette secondaire Orange */
function tagCls(tag) {
  let h = 0;
  for (const ch of String(tag).toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return "tag-chip tag-c" + (h % 6);
}
function relOf(iso) {
  const d = daysUntil(iso);
  if (d === null) return null;
  if (d < 0)  return { k:"late",  cls:"rel rel-late",  label: (-d) + " j de retard" };
  if (d === 0) return { k:"today", cls:"rel rel-today", label:"aujourd'hui" };
  if (d <= 7) return { k:"soon",  cls:"rel rel-soon",  label:"dans " + d + " j" };
  return { k:"later", cls:"rel rel-later", label:"dans " + d + " j" };
}
const railOf = t => "r-" + ((relOf(t.echeance) || {}).k || "none");
const ICO = {
  comment:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/></svg>',
  chevron:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
  x:'<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  moon:'<svg class="svg-ico" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>',
  sun:'<svg class="svg-ico" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>'
};
function svgSpan(cls, svg, label) {
  const s = el("span", label ? { class:cls, role:"img", "aria-label":label, title:label } : { class:cls });
  s.innerHTML = svg;
  return s;
}

/* ---------- Pièces jointes (liens internet, captures d'écran) ----------
   Module dans js/ : il range les images dans IndexedDB et, si la synchro
   est active et le bucket R2 relié, les envoie sur Cloudflare R2. */
const PJ = () => (window.TAF && window.TAF.piecesJointes) ? window.TAF : null;
const aDesPJ = t => !!((t.liens || []).length || (t.captures || []).length);
/* Copie des liens avec de nouveaux identifiants (duplication, récurrence) */
const copierLiens = liens => (liens || []).map(l => ({ ...l, id: uid() }));

/* ---------- État ---------- */
let data = load();
let view = "taches";
let filters = { q:"", collab:"", ech:"", tag:"", statut:"", qArch:"", collabArch:"", tagArch:"", rexTodo:false };
let editing = null;          // fonction de validation de la cellule en cours
let lastUndo = null;         // { type, task }

function load() {
  let raw = null;
  try { raw = JSON.parse(localStorage.getItem(STORE_KEY) || "null"); } catch (e) { raw = null; }
  const d = raw && typeof raw === "object" ? raw : {};
  const cols = Array.isArray(d.columns) && d.columns.length ? d.columns : DEFAULT_COLUMNS;
  return {
    version: 1,
    columns: DEFAULT_COLUMNS.map(def => {
      const found = cols.find(c => c.key === def.key);
      return found ? { ...def, label: found.label || def.label, visible: found.visible !== false } : { ...def };
    }),
    tasks: Array.isArray(d.tasks) ? d.tasks : [],
    settings: migrateSettings({ ...DEFAULT_SETTINGS, ...(d.settings || {}) }),
    sync: { ...DEFAULT_SYNC, ...(d.sync || {}) },
    metaUpdatedAt: d.metaUpdatedAt || new Date(0).toISOString()
  };
}

/* Migration des tâches existantes vers le modèle v2 */
function migrateTasks() {
  let changed = false;
  const defs = taskDefaults();
  data.tasks.forEach(t => {
    Object.entries(defs).forEach(([k, v]) => {
      if (t[k] === undefined) { t[k] = Array.isArray(v) ? [] : v; changed = true; }
    });
  });
  if (changed) save();
}

/* Ancien réglage « ambiance sonore » : seul le marimba subsiste. */
function migrateSettings(s) {
  if (typeof s.introSound === "string") {
    s.introSon = s.introSound !== "aucun";
    delete s.introSound;
    migrated = true;
  }
  return s;
}

/* Les suppressions laissent une trace le temps que les autres appareils
   la reçoivent, puis disparaissent pour de bon. */
/* Une ligne créée puis laissée entièrement vide ne veut rien dire :
   on la retire au chargement suivant. */
function pruneEmptyTasks() {
  const keys = ["sujet", "collaboration", "objectif", "echeance", "action", "commentaire", "rex"];
  let n = 0;
  live().forEach(t => {
    if (keys.every(k => !String(t[k] || "").trim()) && !aDesPJ(t)) {
      t.deleted = true;
      t.deletedAt = new Date().toISOString();
      touch(t);
      n++;
    }
  });
  if (n) { save(); queueSync(); }
  return n;
}

function purgeTombstones() {
  const limit = Date.now() - TOMBSTONE_DAYS * 864e5;
  const before = data.tasks.length;
  const purgees = data.tasks.filter(t => t.deleted && new Date(t.deletedAt || 0).getTime() <= limit);
  data.tasks = data.tasks.filter(t => !t.deleted || new Date(t.deletedAt || 0).getTime() > limit);
  if (data.tasks.length !== before) save();
  /* Une tâche supprimée garde ses images tant que l'annulation reste possible
     sur un autre appareil ; elles partent avec la trace de suppression. */
  if (PJ()) purgees.forEach(t => {
    if (!(t.captures || []).length) return;
    PJ().capturesDb.supprimerParTache(t.id).catch(() => {});
    const s = PJ().capturesSync;
    if (s && s.estActif()) t.captures.forEach(c => s.supprimer(c.id).catch(() => {}));
  });
}
function save() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(data)); }
  catch (e) { toast("Sauvegarde impossible : l'espace du navigateur est plein.", "warn"); }
}
const cols     = () => data.columns;
const visCols  = () => data.columns.filter(c => c.visible);
const labelOf  = k => (data.columns.find(c => c.key === k) || {}).label || k;
const live     = () => data.tasks.filter(t => !t.deleted && t.kind !== "note");
const notes    = () => data.tasks
  .filter(t => !t.deleted && t.kind === "note")
  .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
const actives  = () => live().filter(t => !t.archived);
const archived = () => live().filter(t => t.archived);
const touch    = t => { t.updatedAt = new Date().toISOString(); };
function touchMeta() { data.metaUpdatedAt = new Date().toISOString(); }

/* ---------- Statut d'échéance ---------- */
function statusOf(t) {
  if (t.archived) return { cls:"st-done", label:"Archivée" };
  // Statut personnalisé non-en-cours prime sur l'échéance
  const st = t.statut || "en-cours";
  if (st !== "en-cours") {
    const s = STATUTS[st] || STATUTS["en-cours"];
    return { cls:"st-statut st-" + st, label:s.label };
  }
  const d = daysUntil(t.echeance);
  if (d === null) return { cls:"st-none",  label:"Sans échéance" };
  if (d < 0)      return { cls:"st-late",  label:"En retard" };
  if (d === 0)    return { cls:"st-today", label:"Aujourd'hui" };
  if (d <= 7)     return { cls:"st-soon",  label:"Sous 7 jours" };
  return { cls:"st-far", label:"À venir" };
}

/* ---------- Filtrage & tri ---------- */
function matches(t, q) {
  if (!q) return true;
  const s = q.toLowerCase();
  return cols().some(c => String(t[c.key] || "").toLowerCase().includes(s));
}
function filteredActives() {
  let list = actives().filter(t => matches(t, filters.q));
  if (filters.collab) list = list.filter(t => (t.collaboration || "") === filters.collab);
  if (filters.tag) list = list.filter(t => (t.tags || []).includes(filters.tag));
  if (filters.statut) list = list.filter(t => (t.statut || "en-cours") === filters.statut);
  if (filters.ech) {
    list = list.filter(t => {
      const d = daysUntil(t.echeance);
      if (filters.ech === "none")  return d === null;
      if (d === null) return false;
      if (filters.ech === "late")  return d < 0;
      if (filters.ech === "today") return d === 0;
      if (filters.ech === "7")     return d >= 0 && d <= 7;
      return true;
    });
  }
  return sortList(list);
}
function sortList(list) {
  const { sortKey:k, sortDir:dir } = data.settings;
  const sign = dir === "desc" ? -1 : 1;
  const col = cols().find(c => c.key === k);
  const type = col ? col.type : "text";

  return list.slice().sort((a, b) => {
    if (type === "statut") {
      const ia = STATUT_ORDER.indexOf(a.statut || "en-cours");
      const ib = STATUT_ORDER.indexOf(b.statut || "en-cours");
      return (ia - ib) * sign;
    }
    if (type === "score") {
      const sa = a.score || 0, sb = b.score || 0;
      if (!sa && !sb) return 0;
      if (!sa) return 1;         // non notées toujours en fin
      if (!sb) return -1;
      return (sa - sb) * sign;
    }
    const va = a[k] || "", vb = b[k] || "";
    if (!va && !vb) return 0;
    if (!va) return 1;
    if (!vb) return -1;
    if (type === "date") return (va < vb ? -1 : va > vb ? 1 : 0) * sign;
    return String(va).localeCompare(String(vb), "fr", { sensitivity:"base", numeric:true }) * sign;
  });
}
function filteredArchives() {
  let list = archived().filter(t => matches(t, filters.qArch));
  if (filters.collabArch) list = list.filter(t => (t.collaboration || "") === filters.collabArch);
  if (filters.tagArch) list = list.filter(t => (t.tags || []).includes(filters.tagArch));
  if (filters.rexTodo) list = list.filter(t => !(t.rex || "").trim());
  return list.sort((a, b) => String(b.archivedAt || "").localeCompare(String(a.archivedAt || "")));
}

/* ============================================================
   RENDU — Tableau des tâches
   ============================================================ */
function renderTable() {
  if (vueActive() !== "liste") { renderView(); return; }
  const head = $("#head-row");
  head.innerHTML = "";
  head.appendChild(el("th", { class:"col-check" }, el("span", { class:"sr-only" }, "Archiver")));
  const W = { sujet:"24%", collaboration:"170px", echeance:"130px", date:"110px", statut:"120px", score:"110px" };
  visCols().forEach(c => {
    const on = data.settings.sortKey === c.key;
    const th = el("th", {
      class:"sortable" + (on ? " is-sorted" : ""), "data-sort":c.key, tabindex:"0", role:"button",
      title:"Trier par " + c.label, "aria-sort": on ? (data.settings.sortDir === "asc" ? "ascending" : "descending") : "none"
    });
    if (W[c.key]) th.style.width = W[c.key];
    th.append(c.label, el("span", { class:"sort-mark" }, on ? (data.settings.sortDir === "asc" ? "↑" : "↓") : ""));
    head.appendChild(th);
  });
  head.appendChild(el("th", { class:"col-tools" }, el("span", { class:"sr-only" }, "Ouvrir la fiche")));

  const body = $("#body-taches");
  body.innerHTML = "";
  const list = filteredActives();
  const ncol = String(visCols().length + 2);
  const closed = data.settings.closedGroups || {};
  let i = 0;

  /* Un groupe par statut, dans l'ordre métier ; le tri choisi s'applique dans chaque groupe. */
  STATUT_ORDER.forEach(st => {
    const rows = list.filter(t => (t.statut || "en-cours") === st);
    if (!rows.length) return;
    const isClosed = !!closed[st];
    const grp = el("tr", { class:"grp" });
    const td = el("td", { colspan:ncol });
    const btn = el("button", { type:"button", class:"grp-btn", "data-grp":st, "aria-expanded": String(!isClosed) });
    const sq = el("span", { class:"grp-sq", "aria-hidden":"true" });
    sq.style.background = STATUTS[st].color;
    btn.append(sq, el("span", { class:"grp-label" }, STATUTS[st].label),
      el("span", { class:"grp-n" }, String(rows.length)),
      el("span", { class:"grp-arrow" }, isClosed ? "Afficher" : "Réduire"));
    td.appendChild(btn);
    grp.appendChild(td);
    body.appendChild(grp);
    if (!isClosed) rows.forEach(t => body.appendChild(rowFor(t, i++)));
  });

  $("#empty-taches").hidden = list.length > 0;
  $(".table-scroll").hidden = list.length === 0;
  $(".hint").hidden = list.length === 0;
  refreshCounters();
}

/* Une ligne du tableau (et, sur mobile, une carte) */
function rowFor(t, i) {
  const tr = el("tr", { class:"row", "data-id":t.id });
  tr.style.animationDelay = Math.min(i * 18, 360) + "ms";

  const tdC = el("td", { class:"col-check " + railOf(t) });
  tdC.appendChild(el("button", { class:"check-box", "data-act":"archive", type:"button",
    title:"Archiver la tâche", "aria-label":"Archiver « " + (t.sujet || "cette tâche") + " »" }));
  tr.appendChild(tdC);

  visCols().forEach(c => {
    const td = el("td", { class:"k-" + c.key });
    const shown = cellValue(t, c);
    const isSujet = c.key === "sujet";
    const cell = el("div", {
      class:"cell", "data-act": isSujet ? "sujet" : "edit", "data-key":c.key, tabindex:"0", role:"button",
      title: isSujet ? "Ouvrir la fiche" : c.label + " — cliquez pour modifier"
    });

    if (isSujet) {
      cell.appendChild(el("span", { class:"sujet-link" }, t.sujet || "Sans sujet"));
      const meta = el("div", { class:"sujet-meta" });
      (t.tags || []).forEach(tg => meta.appendChild(el("span", { class:tagCls(tg) }, tg)));
      if (t.date && !visCols().some(x => x.key === "date")) meta.appendChild(el("span", { class:"sujet-date" }, "créée le " + frDate(t.date)));
      if (PJ() && aDesPJ(t)) meta.appendChild(PJ().piecesJointes.indicateurs(t));
      if (meta.childNodes.length) cell.appendChild(meta);
    } else if (c.key === "collaboration") {
      if (shown) {
        const w = el("div", { class:"collab" });
        w.append(el("span", { class:"avatar", "aria-hidden":"true" }, initials(shown)), el("span", {}, shown));
        cell.appendChild(w);
      } else cell.classList.add("is-empty");
    } else if (c.key === "echeance") {
      const r = relOf(t.echeance);
      if (r) {
        cell.appendChild(el("span", { class:r.cls }, r.label));
        cell.appendChild(el("div", { class:"rel-date" }, frDate(t.echeance)));
      } else cell.appendChild(el("span", { class:"no-date" }, "Sans date"));
    } else if (c.type === "statut") {
      cell.appendChild(el("span", { class:"statut-badge badge-" + (t.statut || "en-cours") }, shown));
    } else if (c.type === "score") {
      if (t.score) {
        const sc = el("span", { class:"score-cell", title:t.score + " sur 5" });
        sc.append(el("b", {}, "★".repeat(t.score)), el("i", {}, "★".repeat(5 - t.score)));
        cell.appendChild(sc);
      } else cell.classList.add("is-empty");
    } else if (shown) {
      cell.appendChild(el("span", { class:"cell-text" }, shown));
    } else cell.classList.add("is-empty");

    td.appendChild(cell);
    tr.appendChild(td);
  });

  const tdT = el("td", { class:"col-tools" });
  const tools = el("div", { class:"tools" });
  if ((t.commentaire || "").trim() || (t.comments || []).some(x => !x.deleted)) {
    tools.appendChild(svgSpan("tool-ico", ICO.comment, "A un commentaire ou un journal"));
  }
  const open = el("button", { class:"tool-open", "data-act":"open", type:"button", "aria-label":"Ouvrir la fiche", title:"Ouvrir la fiche" });
  open.innerHTML = ICO.chevron;
  tools.appendChild(open);
  tdT.appendChild(tools);
  tr.appendChild(tdT);
  return tr;
}

/* Rendu texte d'une cellule, selon le type de colonne */
function cellValue(t, col) {
  const v = t[col.key];
  if (col.type === "date")   return frDate(v);
  if (col.type === "statut")  return (STATUTS[v || "en-cours"] || STATUTS["en-cours"]).label;
  if (col.type === "score")   return v ? "★".repeat(v) + "☆".repeat(5 - v) : "";
  return v || "";
}

function pctWidth(key) {
  const total = visCols().reduce((s, c) => s + (COL_WIDTH[c.key] || 10), 0) || 1;
  return (((COL_WIDTH[key] || 10) / total) * 93).toFixed(2);
}
function el(tag, attrs, text) {
  const n = document.createElement(tag);
  if (attrs) for (const k in attrs) if (attrs[k] != null) n.setAttribute(k, attrs[k]);
  if (text != null) n.append(text);
  return n;
}

function refreshCounters() {
  const a = actives();
  const late = a.filter(t => { const d = daysUntil(t.echeance); return d !== null && d < 0; }).length;
  const soon = a.filter(t => { const d = daysUntil(t.echeance); return d !== null && d >= 0 && d <= 7; }).length;
  $("#head-count").textContent = a.length;
  $("#head-late").textContent = late;
  $("#head-soon").textContent = soon;
  $("#head-sub-word").textContent = a.length > 1 ? "tâches actives" : "tâche active";
  $("#badge-taches").textContent = a.length;
  $("#badge-archives").textContent = archived().length;
  const opts = list => [...new Set(list.map(t => (t.collaboration || "").trim()).filter(Boolean))]
    .sort((x, y) => x.localeCompare(y, "fr"));
  fillSelect($("#f-collab"), opts(actives()), filters.collab, "Collaboration");
  fillSelect($("#f-collab-arch"), opts(archived()), filters.collabArch, "Collaboration");
  refreshTagSelects();
  renderStatutSeg();
  renderRexSeg();
  $$(".fsel").forEach(sel => sel.classList.toggle("is-set", !!sel.value));
  if (MAJIN) MAJIN.stats();
}

/* Filtre par statut, en boutons avec leur nombre */
function renderStatutSeg() {
  const box = $("#seg-statut");
  if (!box) return;
  const a = actives();
  box.innerHTML = "";
  [{ k:"", label:"Toutes", n:a.length }]
    .concat(STATUT_ORDER.map(k => ({ k, label:STATUTS[k].pluriel, n:a.filter(t => (t.statut || "en-cours") === k).length })))
    .forEach(s => {
      const b = el("button", { type:"button", class:"seg", "data-statut":s.k, "aria-pressed": String(filters.statut === s.k) });
      b.append(s.label + " ", el("span", { class:"cnt" }, String(s.n)));
      box.appendChild(b);
    });
}
function renderRexSeg() {
  const box = $("#seg-rex");
  if (!box) return;
  const ar = archived();
  const todo = ar.filter(t => !(t.rex || "").trim()).length;
  box.innerHTML = "";
  const all = el("button", { type:"button", class:"seg", "data-todo":"0", "aria-pressed": String(!filters.rexTodo) });
  all.append("Toutes ", el("span", { class:"cnt" }, String(ar.length)));
  const td = el("button", { type:"button", class:"seg", "data-todo":"1", "aria-pressed": String(!!filters.rexTodo) });
  td.append("REX à rédiger ", el("span", { class:"cnt" }, String(todo)));
  box.append(all, td);
}
function fillSelect(sel, values, current, placeholder) {
  sel.innerHTML = "";
  sel.appendChild(el("option", { value:"" }, placeholder));
  values.forEach(v => {
    const o = el("option", { value:v }, v);
    if (v === current) o.selected = true;
    sel.appendChild(o);
  });
}

/* ============================================================
   Édition en ligne
   ============================================================ */
function openEditorFor(id, key) {
  // Toute saisie en cours est validée avant d'ouvrir la suivante
  if (editing) { const done = editing; editing = null; done(false); }

  const tr = $(`tr[data-id="${id}"]`);
  if (!tr) return;
  const cellEl = $(`.cell[data-key="${key}"]`, tr);
  const task = data.tasks.find(t => t.id === id);
  const col = cols().find(c => c.key === key);
  if (!cellEl || !task || !col) return;

  /* Statut : liste déroulante, validée au choix */
  if (col.type === "statut") {
    const sel = el("select", { class:"cell-editor" });
    STATUT_ORDER.forEach(k => {
      const o = el("option", { value:k }, STATUTS[k].label);
      if ((task.statut || "en-cours") === k) o.selected = true;
      sel.appendChild(o);
    });
    cellEl.replaceWith(sel);
    sel.focus();
    const done = () => {
      if (sel.value !== (task.statut || "en-cours")) {
        task.statut = sel.value; touch(task); save(); queueSync();
      }
      editing = null; renderTable();
    };
    sel.addEventListener("change", done);
    sel.addEventListener("blur", () => { if (editing) { editing = null; renderTable(); } });
    sel.addEventListener("keydown", e => {
      if (e.key === "Escape") { editing = null; renderTable(); }
    });
    editing = () => {};
    return;
  }

  /* Difficulté : cinq étoiles cliquables directement dans la cellule */
  if (col.type === "score") {
    const box = el("div", { class:"cell-stars" });
    for (let i = 1; i <= 5; i++) {
      const b = el("button", { class:"cell-star" + (i <= (task.score || 0) ? " is-on" : ""),
        "data-v":i, title:i + " sur 5" }, "★");
      b.addEventListener("mousedown", e => {
        e.preventDefault();
        task.score = task.score === i ? null : i;
        touch(task); save(); queueSync();
        editing = null; renderTable();
      });
      box.appendChild(b);
    }
    cellEl.replaceWith(box);
    box.setAttribute("tabindex", "0");
    box.focus();
    box.addEventListener("blur", () => { if (editing) { editing = null; renderTable(); } });
    editing = () => {};
    return;
  }

  const input = col.type === "date"
    ? el("input", { type:"date", class:"cell-editor" })
    : el(col.type === "long" ? "textarea" : "input", { class:"cell-editor", type:"text" });
  input.value = task[key] || "";

  cellEl.replaceWith(input);
  input.focus();
  if (input.select && col.type !== "date") input.select();

  function commit(moveNext) {
    const v = input.value.trim();
    if (v !== (task[key] || "")) {
      task[key] = v;
      touch(task);
      save(); queueSync();
    }
    const target = moveNext ? nextCell(id, key) : null;
    renderTable();
    if (target) openEditorFor(target.id, target.key);
  }
  editing = commit;

  input.addEventListener("blur", () => { if (editing === commit) { editing = null; commit(false); } });
  input.addEventListener("keydown", e => {
    if (e.key === "Escape") { e.preventDefault(); editing = null; renderTable(); }
    else if (e.key === "Tab") { e.preventDefault(); editing = null; commit(!e.shiftKey); }
    else if (e.key === "Enter" && (col.type !== "long" || e.ctrlKey || e.metaKey)) {
      e.preventDefault(); editing = null; commit(false);
    }
  });
}
function nextCell(id, key) {
  const keys = visCols().map(c => c.key);
  const i = keys.indexOf(key);
  if (i < keys.length - 1) return { id, key:keys[i + 1] };
  const closed = data.settings.closedGroups || {};
  const list = filteredActives();
  const shown = STATUT_ORDER.filter(st => !closed[st])
    .flatMap(st => list.filter(t => (t.statut || "en-cours") === st));
  const pos = shown.findIndex(t => t.id === id);
  if (pos > -1 && pos < shown.length - 1) return { id:shown[pos + 1].id, key:keys[0] };
  return null;
}

/* ============================================================
   Créer / archiver / restaurer / supprimer
   ============================================================ */
function newTask(preset) {
  /* Appelée aussi comme écouteur d'événement : on ignore alors l'événement reçu. */
  const extra = (preset && typeof preset === "object" && !(preset instanceof Event)) ? preset : {};
  const t = { id:uid(), date:todayISO(), sujet:"", collaboration:"", objectif:"",
              echeance:"", action:"", commentaire:"", rex:"",
              archived:false, deleted:false,
              ...taskDefaults(), ...extra,
              createdAt:new Date().toISOString(), updatedAt:new Date().toISOString() };
  data.tasks.unshift(t);
  save(); queueSync();
  if (vueActive() === "liste") { data.settings.sortKey = "date"; data.settings.sortDir = "desc"; }
  renderView();
  openSheet(t.id, { isNew:true });
}

/* Duplication : tout est repris sauf l'historique propre à la tâche d'origine */
function duplicateTask(id) {
  const src = data.tasks.find(x => x.id === id);
  if (!src) return;
  const now = new Date().toISOString();
  const copy = {
    ...src,
    id: uid(),
    sujet: (src.sujet || "Sans sujet") + " (copie)",
    date: todayISO(),
    archived: false,
    archivedAt: undefined,
    deleted: false,
    deletedAt: undefined,
    rex: "",
    score: null,
    comments: [],
    linkedTo: [],
    liens: copierLiens(src.liens),
    captures: [],            // recopiées juste après, avec leurs propres identifiants
    notifiedFor: undefined,
    createdAt: now,
    updatedAt: now
  };
  data.tasks.unshift(copy);
  save(); queueSync();
  renderTable(); renderBoard();
  openSheet(copy.id);
  toast("Tâche dupliquée. Ajustez le sujet et l'échéance.", "ok");

  /* Les images sont copiées sous de nouveaux identifiants : retirer une capture
     de la copie ne doit pas l'effacer de l'original. */
  if (PJ() && (src.captures || []).length) {
    PJ().capturesDb.dupliquerVers(src.id, copy.id, PJ().liens.nouvelId).then(copies => {
      copy.captures = copies.map(c => ({ id:c.id, nom:c.nom, largeur:c.largeur, hauteur:c.hauteur,
        taille:c.taille, type:c.type, ajouteLe:c.ajouteLe }));
      touch(copy); save(); queueSync(); renderView();
      if (sheetId === copy.id) openSheet(copy.id);
    }).catch(() => {});
  }
}

function archiveTask(id, sourceEl) {
  const t = data.tasks.find(x => x.id === id);
  if (!t) return;
  if (sourceEl) { sourceEl.classList.add("is-on"); burst(sourceEl); }
  ding();
  const tr = $(`tr[data-id="${id}"]`);
  const finish = () => {
    t.archived = true;
    t.archivedAt = new Date().toISOString();
    touch(t);

  // Récurrence
  if (t.recurrence && t.recurrence.freq) {
    const next = { ...t, id:uid(), archived:false, archivedAt:undefined,
                   rex:"", score:null, comments:[], linkedTo:[],
                   liens:copierLiens(t.liens), captures:[],
                   createdAt:new Date().toISOString(), updatedAt:new Date().toISOString() };
    const base = t.echeance ? new Date(t.echeance + "T00:00:00") : new Date();
    const steps = { semaine:7, mois:30, trimestre:91 };
    base.setDate(base.getDate() + (steps[t.recurrence.freq] || 7));
    next.echeance = todayISO(base);
    next.date = todayISO();
    next.recurrence = { ...t.recurrence, count:(t.recurrence.count||0) + 1 };
    data.tasks.unshift(next);
    toast(`Tâche récurrente replanifiée au ${frDate(next.echeance)}.`, "ok");
  }

    save(); queueSync();
    renderTable(); renderArchives(); renderBoard();
    lastUndo = { type:"archive", id };
    toast(`« ${t.sujet || "Tâche"} » archivée. Pensez à écrire le REX.`, "ok", "Annuler", () => undo());
  };
  if (tr) { tr.classList.add("is-leaving"); setTimeout(finish, 420); } else finish();
}
function restoreTask(id) {
  const t = data.tasks.find(x => x.id === id);
  if (!t) return;
  t.archived = false; delete t.archivedAt; delete t.deleted; delete t.deletedAt;
  touch(t);
  save(); queueSync(); renderTable(); renderArchives(); renderBoard();
  toast(`« ${t.sujet || "Tâche"} » réactivée.`, "ok");
}
function deleteTask(id) {
  const t = data.tasks.find(x => x.id === id);
  if (!t) return;
  t.deleted = true;
  t.deletedAt = new Date().toISOString();
  touch(t);
  save(); queueSync(); renderTable(); renderArchives(); renderBoard();
  lastUndo = { type:"delete", id };
  toast(`« ${t.sujet || "Tâche"} » supprimée.`, "warn", "Annuler", () => undo());
}
function undo() {
  if (!lastUndo) return;
  if (lastUndo.type === "archive") restoreTask(lastUndo.id);
  else if (lastUndo.type === "delete") {
    const t = data.tasks.find(x => x.id === lastUndo.id);
    if (t) {
      delete t.deleted; delete t.deletedAt;
      touch(t);
      save(); queueSync(); renderTable(); renderArchives(); renderBoard();
      toast("Tâche rétablie.", "ok");
    }
  }
  lastUndo = null;
}

/* Éclat de squares Orange à l'archivage */
function burst(anchor) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const r = anchor.getBoundingClientRect();
  const wrap = el("div", { class:"burst" });
  wrap.style.left = (r.left + r.width / 2) + "px";
  wrap.style.top = (r.top + r.height / 2) + "px";
  const palette = ["#50BE87", "#FF7900", "#4BB4E6", "#FFD200", "#0A6E31"];
  for (let i = 0; i < 12; i++) {
    const p = el("i");
    const ang = (Math.PI * 2 * i) / 12 + Math.random();
    const dist = 42 + Math.random() * 46;
    p.style.background = palette[i % palette.length];
    p.style.setProperty("--bx", Math.cos(ang) * dist + "px");
    p.style.setProperty("--by", Math.sin(ang) * dist + "px");
    p.style.setProperty("--br", (Math.random() * 320 - 160) + "deg");
    p.style.animation = `burstOut ${520 + Math.random() * 260}ms cubic-bezier(.2,.8,.3,1) forwards`;
    wrap.appendChild(p);
  }
  document.body.appendChild(wrap);
  setTimeout(() => wrap.remove(), 900);
}
let audioCtx = null;
function ding() {
  if (!data.settings.sound) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const now = audioCtx.currentTime;
    [880, 1318.5].forEach((f, i) => {
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = "sine"; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, now + i * 0.09);
      g.gain.exponentialRampToValueAtTime(0.16, now + i * 0.09 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.09 + 0.22);
      o.connect(g); g.connect(audioCtx.destination);
      o.start(now + i * 0.09); o.stop(now + i * 0.09 + 0.25);
    });
  } catch (e) { /* audio indisponible */ }
}

/* ============================================================
   Panneau détail
   ============================================================ */
let sheetId = null, sheetIsNew = false;
let sheetPJ = null, sheetRex = null;     // modules montés dans la fiche ouverte

function demonterPJ() {
  if (sheetPJ) { sheetPJ.detruire(); sheetPJ = null; }
  if (sheetRex) { sheetRex.detruire(); sheetRex = null; }
}

/* Liens internet, captures d'écran et, pour une tâche archivée, le choix avant / après du REX */
function buildSheetPJ(t, body) {
  if (!PJ()) return;
  body.appendChild(el("div", { class:"sheet-divider" }, "Liens et captures"));
  const zone = el("div", { class:"form-field sheet-pj" });
  body.appendChild(zone);
  const zoneRex = t.archived ? el("div", { class:"form-field sheet-pj-rex" }) : null;
  if (zoneRex) body.appendChild(zoneRex);

  const monterRex = () => {
    if (!zoneRex || !PJ().rexCaptures) return;
    if (sheetRex) sheetRex.detruire();
    sheetRex = PJ().rexCaptures.monter(zoneRex, { tache:t, onChange: changement });
  };
  function changement() {
    touch(t); save(); queueSync();
    monterRex();               // la liste avant / après suit les captures ajoutées ou retirées
  }
  sheetPJ = PJ().piecesJointes.monter(zone, { tache:t, onChange: changement });
  monterRex();
}

function openSheet(id, opts) {
  const t = data.tasks.find(x => x.id === id);
  if (!t) return;
  demonterPJ();
  sheetId = id;
  sheetIsNew = !!(opts && opts.isNew);
  $("#sheet-eyebrow").textContent = sheetIsNew
    ? "Nouvelle tâche"
    : t.archived
      ? "Archivée le " + frDate(String(t.archivedAt || "").slice(0, 10)) + " · REX"
      : "Tâche · créée le " + frDate(t.date || String(t.createdAt || "").slice(0, 10));
  $("#sheet-title").textContent = t.sujet || "Nouvelle tâche";

  const body = $("#sheet-body");
  body.innerHTML = "";
  const col = k => cols().find(c => c.key === k);
  const ordre = ["sujet", "statut", "collaboration", "echeance", "date", "score", "tags", "objectif", "action", "commentaire", "rex"];
  const demi = { collaboration:1, echeance:1, date:1, score:1 };

  ordre.forEach(k => {
    if (k === "tags") { body.appendChild(sheetTags(t)); return; }
    const c = col(k);
    if (!c) return;
    if (c.type === "statut") body.appendChild(sheetStatut(t, c));
    else if (c.type === "score") body.appendChild(sheetScore(t, c, true));
    else body.appendChild(sheetField(t, c, !!demi[k]));
  });
  /* Colonnes éventuellement ajoutées plus tard */
  cols().filter(c => !ordre.includes(c.key)).forEach(c => body.appendChild(sheetField(t, c, false)));

  buildSheetPJ(t, body);

  body.appendChild(el("div", { class:"sheet-divider" }, "Compléments"));
  buildSheetExtra(t, body);

  $("#sheet-archive").hidden = !!t.archived || sheetIsNew;
  $("#sheet-restore").hidden = !t.archived;
  $("#sheet-duplicate").hidden = sheetIsNew;
  $("#sheet-print").hidden = sheetIsNew;
  $("#sheet-validate").textContent = sheetIsNew ? "Créer la tâche" : "Valider";
  $("#sheet-backdrop").hidden = false;
  document.body.style.overflow = "hidden";
  body.scrollTop = 0;

  /* Sur une nouvelle tâche, le curseur se pose directement dans le sujet */
  if (sheetIsNew) {
    const f = $("#f-sujet");
    if (f) f.focus();
  }
}

/* Champ texte, date ou long de la fiche */
function sheetField(t, c, half) {
  const wrap = el("div", { class:"form-field" + (half ? " half" : "") + (c.key === "rex" ? " is-rex" : "") });
  wrap.appendChild(el("label", { for:"f-" + c.key }, c.label));
  let f;
  if (c.type === "date") f = el("input", { type:"date", id:"f-" + c.key });
  else if (c.type === "long") f = el("textarea", { id:"f-" + c.key, rows: c.key === "objectif" ? "2" : "3" });
  else f = el("input", { type:"text", id:"f-" + c.key });
  f.value = t[c.key] || "";
  if (c.key === "rex") f.placeholder = "Ce qui a marché, ce qu'on refait, ce qu'on évite la prochaine fois.";

  let badge = null;
  if (c.key === "echeance") {
    const line = el("div", { class:"field-inline" });
    badge = el("span");
    line.append(f, badge);
    wrap.appendChild(line);
  } else wrap.appendChild(f);

  const majBadge = () => {
    if (!badge) return;
    const r = relOf(f.value);
    badge.className = r ? r.cls : "";
    badge.textContent = r ? r.label : "";
  };
  majBadge();
  f.addEventListener("input", () => {
    t[c.key] = f.value;
    touch(t); save(); queueSync();
    if (c.key === "sujet") $("#sheet-title").textContent = f.value || "Nouvelle tâche";
    majBadge();
  });
  return wrap;
}

/* Statut en boutons, comme dans le filtre de la liste */
function sheetStatut(t, c) {
  const wrap = el("div", { class:"form-field" });
  wrap.appendChild(el("span", { class:"lbl", id:"lbl-statut" }, c.label));
  const grp = el("div", { class:"seg-group", role:"group", "aria-labelledby":"lbl-statut" });
  STATUT_ORDER.forEach(k => {
    const b = el("button", { type:"button", class:"seg", "aria-pressed": String((t.statut || "en-cours") === k) }, STATUTS[k].label);
    b.addEventListener("click", () => {
      t.statut = k; touch(t); save(); queueSync();
      $$(".seg", grp).forEach(x => x.setAttribute("aria-pressed", String(x === b)));
      renderView();
    });
    grp.appendChild(b);
  });
  wrap.appendChild(grp);
  return wrap;
}

/* Difficulté : cinq étoiles */
function sheetScore(t, c, half) {
  const wrap = el("div", { class:"form-field" + (half ? " half" : "") });
  wrap.appendChild(el("span", { class:"lbl" }, c.label));
  const row = el("div", { class:"score-row" });
  const note = el("span", { class:"score-note" }, t.score ? t.score + " / 5" : "Non noté");
  for (let i = 1; i <= 5; i++) {
    const b = el("button", { type:"button", class:"star-btn" + (i <= (t.score || 0) ? " is-on" : ""), "aria-label":"Note " + i + " sur 5" }, "★");
    b.addEventListener("click", () => {
      t.score = t.score === i ? null : i;
      touch(t); save(); queueSync();
      $$(".star-btn", row).forEach((x, j) => x.classList.toggle("is-on", j < (t.score || 0)));
      note.textContent = t.score ? t.score + " / 5" : "Non noté";
    });
    row.appendChild(b);
  }
  row.appendChild(note);
  wrap.appendChild(row);
  return wrap;
}

/* Tags en étiquettes : Entrée ou virgule pour ajouter, croix pour retirer */
function sheetTags(t) {
  const wrap = el("div", { class:"form-field" });
  wrap.appendChild(el("label", { for:"s-tags" }, "Tags"));
  const row = el("div", { class:"tag-edit" });
  const input = el("input", { type:"text", id:"s-tags", class:"tag-add", placeholder:"+ Ajouter", list:"tags-connus", autocomplete:"off" });
  const dl = el("datalist", { id:"tags-connus" });
  [...new Set(live().flatMap(x => x.tags || []))].sort((a, b) => a.localeCompare(b, "fr"))
    .forEach(tg => dl.appendChild(el("option", { value:tg })));
  const changed = () => { touch(t); save(); queueSync(); refreshTagSelects(); };
  const render = () => {
    $$(".tag-chip", row).forEach(n => n.remove());
    (t.tags || []).forEach(tg => {
      const chip = el("span", { class:tagCls(tg) }, tg);
      const x = el("button", { type:"button", class:"tag-x", "aria-label":"Retirer le tag " + tg });
      x.innerHTML = ICO.x;
      x.addEventListener("click", () => { t.tags = (t.tags || []).filter(v => v !== tg); changed(); render(); input.focus(); });
      chip.appendChild(x);
      row.insertBefore(chip, input);
    });
  };
  const ajouter = () => {
    const vals = input.value.split(",").map(v => v.trim()).filter(Boolean);
    if (!vals.length) return;
    t.tags = [...new Set([...(t.tags || []), ...vals])];
    input.value = "";
    changed(); render();
  };
  input.addEventListener("keydown", e => {
    if (e.key === "Enter" || e.key === ",") { e.preventDefault(); ajouter(); }
    else if (e.key === "Backspace" && !input.value && (t.tags || []).length) {
      t.tags = t.tags.slice(0, -1); changed(); render();
    }
  });
  input.addEventListener("blur", ajouter);
  row.append(input, dl);
  render();
  wrap.appendChild(row);
  return wrap;
}

/* Validation : une nouvelle tâche restée entièrement vide est abandonnée */
function validateSheet() {
  const t = data.tasks.find(x => x.id === sheetId);
  if (t && sheetIsNew) {
    const keys = ["sujet","collaboration","objectif","echeance","action","commentaire","rex"];
    if (keys.every(k => !String(t[k] || "").trim()) && !aDesPJ(t)) {
      t.deleted = true; t.deletedAt = new Date().toISOString(); touch(t);
      save(); queueSync();
      closeSheet();
      toast("Tâche vide abandonnée.", "warn");
      return;
    }
    toast(`« ${t.sujet || "Tâche"} » créée.`, "ok");
  }
  closeSheet();
}
function closeSheet() {
  demonterPJ();
  $("#sheet-backdrop").hidden = true;
  document.body.style.overflow = "";
  sheetId = null;
  sheetIsNew = false;
  renderTable(); renderArchives(); renderBoard();
}

/* ============================================================
   Archives / REX
   ============================================================ */
function renderArchives() {
  const list = filteredArchives();
  const box = $("#rex-list");
  box.innerHTML = "";
  $("#empty-archives").hidden = list.length > 0;
  renderRexSeg();

  list.forEach((t, i) => {
    const card = el("article", { class:"rex-card", "data-id":t.id });
    card.style.animationDelay = Math.min(i * 30, 400) + "ms";

    /* Colonne de gauche : le contexte */
    const side = el("div", { class:"rex-side" });
    if ((t.tags || []).length) {
      const tr = el("div", { class:"tag-row" });
      t.tags.forEach(tg => tr.appendChild(el("span", { class:tagCls(tg) }, tg)));
      side.appendChild(tr);
    }
    const info = (label, valeur) => {
      const d = el("div");
      d.append(el("span", { class:"ml" }, label));
      if (valeur instanceof Node) d.appendChild(valeur); else d.append(valeur);
      side.appendChild(d);
    };
    info(labelOf("collaboration"), t.collaboration || "—");
    const lt = leadTime(t);
    const fin = String(t.archivedAt || "").slice(0, 10);
    const duree = el("span");
    if (lt !== null) duree.appendChild(el("strong", {}, lt + (lt > 1 ? " jours" : " jour")));
    duree.append((lt !== null ? " · " : "") + "du " + frDate(t.date) + " au " + frDate(fin));
    info("Durée", duree);
    let ech = "sans échéance";
    if (t.echeance && fin) {
      const ecart = Math.round((new Date(fin + "T00:00:00") - new Date(t.echeance + "T00:00:00")) / 864e5);
      ech = ecart <= 0 ? "tenue (" + frDate(t.echeance) + ")" : "dépassée de " + ecart + " j";
    }
    info("Échéance", ech);
    if (t.score) info("Difficulté", "★".repeat(t.score) + "☆".repeat(5 - t.score));
    card.appendChild(side);

    /* Colonne principale : le REX */
    const main = el("div", { class:"rex-main" });
    const top = el("div", { class:"rex-top" });
    const h = el("h3", { class:"rex-sujet" });
    h.appendChild(el("button", { type:"button", "data-act":"open" }, t.sujet || "Sans sujet"));
    const links = el("div", { class:"rex-links" });
    links.append(el("button", { type:"button", class:"link-btn", "data-act":"open" }, "Modifier"),
                 el("button", { type:"button", class:"link-btn", "data-act":"restore" }, "Réactiver"));
    top.append(h, links);
    main.appendChild(top);

    if (t.objectif) {
      const o = el("p", { class:"rex-obj" });
      o.append(el("strong", {}, labelOf("objectif") + " · "), t.objectif);
      main.appendChild(o);
    }
    const aDesCaptures = PJ() && (t.captures || []).length;
    if ((t.rex || "").trim()) {
      main.appendChild(el("div", { class:"rex-text" }, t.rex));
    } else {
      const todo = el("div", { class:"rex-todo" });
      const txt = el("span");
      txt.append(el("strong", {}, "REX à rédiger."), el("span", { class:"muted" }, " Deux lignes suffisent, tant que c'est encore frais."));
      todo.append(txt, el("button", { type:"button", class:"dark-btn", "data-act":"open" }, "Écrire le REX"));
      if (aDesCaptures && !PJ().rexCaptures.aDesCapturesRex(t)) {
        todo.appendChild(el("button", { type:"button", class:"ghost-btn", "data-act":"open" }, "Choisir avant / après"));
      }
      main.appendChild(todo);
    }
    if (PJ() && PJ().rexCaptures.aDesCapturesRex(t)) {
      const slot = el("div", { class:"rex-captures" });
      main.appendChild(slot);
      PJ().rexCaptures.affichage(t).then(b => slot.appendChild(b));
    }
    card.appendChild(main);
    box.appendChild(card);
  });
}
function leadTime(t) {
  if (!t.date || !t.archivedAt) return null;
  const a = new Date(t.date + "T00:00:00"), b = new Date(t.archivedAt);
  const d = Math.round((b - a) / 864e5);
  return d >= 0 ? d : null;
}

/* ============================================================
   Tableau de bord
   ============================================================ */
function renderBoard() {
  const a = actives(), ar = archived(), all = live();
  const late = a.filter(t => { const d = daysUntil(t.echeance); return d !== null && d < 0; });
  const soon = a.filter(t => { const d = daysUntil(t.echeance); return d !== null && d >= 0 && d <= 7; });
  const blocked = a.filter(t => t.statut === "bloquee");
  const rate = all.length ? Math.round((ar.length / all.length) * 100) : 0;

  const bd = $("#bord-date");
  if (bd) bd.textContent = "Situation au " + new Date().toLocaleDateString("fr-FR", { day:"numeric", month:"long", year:"numeric" });

  /* Chiffres clés */
  const kpis = [
    { n:a.length, l:"Tâches actives" },
    { n:late.length, l:"En retard", c:"is-late" },
    { n:soon.length, l:"Échéance sous 7 jours" },
    { n:blocked.length, l:"Bloquées", c:"is-blocked" },
    { n:ar.length, l:"Archivées en REX" },
    { n:rate + "%", l:`Taux de réalisation · ${ar.length} sur ${all.length}`, c:"is-rate" }
  ];
  const row = $("#kpi-row");
  row.innerHTML = "";
  kpis.forEach(k => {
    const box = el("div", { class:"kpi" + (k.c ? " " + k.c : "") });
    const num = el("span", { class:"kv" }, "0");
    box.append(num, el("span", { class:"kl" }, k.l));
    row.appendChild(box);
    countUp(num, k.n);
  });

  /* Tâches actives par mois de création, sur six mois */
  const months = [];
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    /* Clé en heure locale : toISOString() recule d'un mois quand le fuseau est en avance sur UTC. */
    const key = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
    months.push({ key, name:MONTHS[d.getMonth()], n:0 });
  }
  let anciennes = 0;
  a.forEach(t => {
    const m = months.find(x => x.key === String(t.date || t.createdAt || "").slice(0, 7));
    if (m) m.n++; else anciennes++;
  });
  const mMax = Math.max(1, ...months.map(m => m.n));
  const cm = $("#chart-months");
  cm.innerHTML = "";
  const chart = el("div", { class:"vchart", role:"img",
    "aria-label": months.map(m => m.name + " : " + m.n).join(", ") });
  const labels = el("div", { class:"vlabels", "aria-hidden":"true" });
  months.forEach(m => {
    const c = el("div", { class:"vcol", title:`${m.name} : ${m.n} tâche${m.n > 1 ? "s" : ""} active${m.n > 1 ? "s" : ""} créée${m.n > 1 ? "s" : ""}` });
    const bar = el("div", { class:"vbar" });
    c.append(el("span", { class:"vnum" }, String(m.n)), bar);
    chart.appendChild(c);
    labels.appendChild(el("span", {}, m.name));
    requestAnimationFrame(() => { bar.style.height = Math.max(m.n ? 4 : 0, (m.n / mMax) * 150) + "px"; });
  });
  cm.append(chart, labels);
  if (anciennes) cm.appendChild(el("p", { class:"cfg-note" }, `+ ${anciennes} tâche${anciennes > 1 ? "s" : ""} active${anciennes > 1 ? "s" : ""} créée${anciennes > 1 ? "s" : ""} avant cette période.`));

  /* Horizon des échéances */
  const between = (lo, hi) => a.filter(t => { const d = daysUntil(t.echeance); return d !== null && d >= lo && d <= hi; }).length;
  const horizon = [];
  if (late.length) horizon.push({ l:"En retard", n:late.length, late:true });
  horizon.push({ l:"Sous 7 jours", n:soon.length },
               { l:"8 à 30 jours", n:between(8, 30) },
               { l:"Plus de 30 jours", n:a.filter(t => { const d = daysUntil(t.echeance); return d !== null && d > 30; }).length },
               { l:"Sans date", n:a.filter(t => !t.echeance).length });
  const hMax = Math.max(1, ...horizon.map(h => h.n));
  const ce = $("#chart-echeance");
  ce.innerHTML = "";
  horizon.forEach(h => {
    const r = el("div", { class:"hrow", title:`${h.l} : ${h.n}` });
    const track = el("div", { class:"htrack" });
    const bar = el("span", { class:"hbar" + (h.late ? " is-late" : "") });
    track.appendChild(bar);
    r.append(el("span", { class:"hname" }, h.l), track, el("span", { class:"hnum" }, String(h.n)));
    ce.appendChild(r);
    requestAnimationFrame(() => { bar.style.width = (h.n / hMax) * 100 + "%"; });
  });

  /* Top des collaborations : toutes les tâches, en cours et archivées */
  const topEl = $("#chart-top");
  topEl.innerHTML = "";
  const tally = {};
  all.forEach(t => {
    const name = (t.collaboration || "").trim();
    if (!name) return;
    tally[name] = tally[name] || { total:0, ouvertes:0, closes:0, notes:[] };
    tally[name].total++;
    t.archived ? tally[name].closes++ : tally[name].ouvertes++;
    if (t.score) tally[name].notes.push(t.score);
  });
  const rank = Object.entries(tally).sort((x, y) => y[1].total - x[1].total || x[0].localeCompare(y[0], "fr"));
  const sub = $("#top-sub");
  if (sub) sub.textContent = "Toutes les tâches, en cours et archivées" + (rank.length > 8 ? ` · ${rank.length - 8} autre${rank.length - 8 > 1 ? "s" : ""}` : "");
  if (!rank.length) {
    topEl.appendChild(el("p", { class:"cfg-note" }, "Le classement apparaîtra dès qu'une tâche portera une collaboration."));
  } else {
    const maxT = rank[0][1].total;
    rank.slice(0, 8).forEach(([name, v]) => {
      const dif = v.notes.length ? ` · difficulté ${(v.notes.reduce((s2, n) => s2 + n, 0) / v.notes.length).toFixed(1)}/5` : "";
      const r = el("div", { class:"hrow", title:`${name} : ${v.total} tâche${v.total > 1 ? "s" : ""} · ${v.ouvertes} en cours · ${v.closes} archivée${v.closes > 1 ? "s" : ""}${dif}` });
      const track = el("div", { class:"htrack" });
      const fo = el("span", { class:"hbar" }), fd = el("span", { class:"hbar is-done" });
      track.append(fo, fd);
      r.append(el("span", { class:"hname" }, name), track, el("span", { class:"hnum" }, String(v.total)));
      topEl.appendChild(r);
      requestAnimationFrame(() => {
        fo.style.width = (v.ouvertes / maxT) * 100 + "%";
        fd.style.width = (v.closes / maxT) * 100 + "%";
      });
    });
  }

  /* Prochaines échéances */
  const next = a.filter(t => t.echeance).sort((x, y) => x.echeance.localeCompare(y.echeance)).slice(0, 6);
  const nl = $("#next-list");
  nl.innerHTML = "";
  if (!next.length) nl.appendChild(el("li", { class:"cfg-note", style:"border:0;padding:6px 0" }, "Aucune échéance posée pour l'instant."));
  next.forEach(t => {
    const d = daysUntil(t.echeance);
    const li = el("li");
    const b = el("button", { type:"button", class:"next-row", title: d < 0 ? (-d) + " j de retard" : d === 0 ? "Aujourd'hui" : "Dans " + d + " j" });
    b.append(el("span", { class:"next-date" + (d < 0 ? " is-late" : "") }, frDate(t.echeance).slice(0, 5)),
             el("span", { class:"next-sujet" }, (t.sujet || "Sans sujet") + (t.statut === "bloquee" ? " (bloquée)" : "")),
             el("span", { class:"next-collab" }, t.collaboration || ""));
    b.addEventListener("click", () => openSheet(t.id));
    li.appendChild(b);
    nl.appendChild(li);
  });
}
function countUp(node, target) {
  const isPct = typeof target === "string";
  const end = isPct ? parseInt(target, 10) : target;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || end === 0) {
    node.textContent = isPct ? end + "%" : end; return;
  }
  const dur = 650, t0 = performance.now();
  (function step(t) {
    const p = Math.min(1, (t - t0) / dur);
    const v = Math.round(end * (1 - Math.pow(1 - p, 3)));
    node.textContent = isPct ? v + "%" : v;
    if (p < 1) requestAnimationFrame(step);
  })(t0);
}

/* ============================================================
   Impression — documents à la charte Orange
   Chaque document : en-tête (carré TAF, titre, « by Majin »), filet
   orange, contenu, pied de page. Les couleurs et les fonds sont
   imprimés (print-color-adjust), quel que soit le réglage du navigateur.
   ============================================================ */
const PCOUL = { "en-cours":"#FF7900", "en-attente":"#FFD200", "bloquee":"#492191", "deleguee":"#085EBD", "archivee":"#50BE87" };
const P = {
  head(titre, sous) {
    return `<header class="pd-head">
      <div class="pd-logo">TAF</div>
      <div class="pd-titles"><div class="pd-kicker">Travail à Faire</div><h1>${esc(titre)}</h1>${sous ? `<p>${sous}</p>` : ""}</div>
      <div class="pd-right"><b class="pd-majin">by Majin</b><span>Édité le ${esc(frDate(todayISO()))}</span></div>
    </header>`;
  },
  foot(gauche) {
    return `<footer class="pd-foot"><span>${esc(gauche)}</span><span>TAF — Travail à Faire · by Majin</span></footer>`;
  },
  statut(t) {
    const k = t.archived ? "archivee" : (t.statut || "en-cours");
    return `<span class="pd-badge pd-b-${k}">${esc(t.archived ? "Archivée" : STATUTS[k].label)}</span>`;
  },
  rel(iso) {
    const r = relOf(iso);
    return r ? `<span class="pd-rel pd-rel-${r.k}">${esc(r.label)}</span>` : "";
  },
  tags(t) {
    return (t.tags || []).map(g => `<span class="pd-tag ${tagCls(g).split(" ")[1]}">${esc(g)}</span>`).join("");
  },
  etoiles(n) {
    return n ? `<span class="pd-stars">${"★".repeat(n)}<i>${"★".repeat(5 - n)}</i></span>` : "";
  },
  lignes(n) { return '<div class="pd-line"></div>'.repeat(n); },
  s(n, mot) { return n + " " + (n > 1 ? mot.split(" ").map(w => w + "s").join(" ") : mot); }
};
/* Résumé lisible des filtres actifs de la liste */
function filtresTexte() {
  const f = [];
  if (filters.q) f.push("recherche « " + filters.q + " »");
  if (filters.statut) f.push(STATUTS[filters.statut].pluriel.toLowerCase());
  if (filters.collab) f.push(filters.collab);
  if (filters.tag) f.push("tag " + filters.tag);
  if (filters.ech) f.push({ late:"en retard", today:"aujourd'hui", "7":"sous 7 jours", none:"sans échéance" }[filters.ech]);
  return f;
}

function buildPrint(mode, opts) {
  const o = opts || {};
  const area = $("#print-area");
  if (mode === "synthese") return buildPrintSynth(area, o);
  if (mode === "bord") return buildPrintBoard(o);
  if (mode === "fiche") return buildPrintFiche(o.tache, o);
  if (mode === "calendrier") return buildPrintCalendrier(o);
  if (mode === "frise") return buildPrintFrise(o);
  return buildPrintListe(area, mode, o);
}

/* ── Liste des tâches (A4 paysage) ── */
function buildPrintListe(area, mode, opts) {
  const o = { filtres:true, grouper:true, notes:true, blancs:true, unePage:true, ...(opts || {}) };
  const arch = mode === "archives";
  const list = arch ? filteredArchives() : (o.filtres ? filteredActives() : sortList(actives()));
  const pc = visCols();
  const W = { sujet:24, collaboration:13, objectif:17, echeance:11, action:21, commentaire:18, rex:18, date:8, statut:9, score:8 };
  const tot = pc.reduce((n, c) => n + (W[c.key] || 12), 0);
  const ths = `<th class="pd-ck"></th>` + pc.map(c => `<th style="width:${((W[c.key] || 12) / tot * 96).toFixed(1)}%">${esc(c.label)}</th>`).join("");

  const cell = (t, c) => {
    if (c.key === "sujet") return `<td class="pd-sujet"><b>${esc(t.sujet || "Sans sujet")}</b>${(t.tags || []).length ? `<div class="pd-tags">${P.tags(t)}</div>` : ""}</td>`;
    if (c.key === "echeance") return `<td>${t.echeance ? (arch ? "" : P.rel(t.echeance)) + `<div class="pd-date">${esc(frDate(t.echeance))}</div>` : `<span class="pd-muted">Sans date</span>`}</td>`;
    if (c.type === "statut") return `<td>${P.statut(t)}</td>`;
    if (c.type === "score") return `<td>${P.etoiles(t.score)}</td>`;
    return `<td class="${c.type === "long" || c.key === "objectif" ? "pd-long" : ""}">${esc(cellValue(t, c))}</td>`;
  };
  const rail = t => arch ? PCOUL.archivee : ({ late:"#FF7900", today:"#FFD200", soon:"#4BB4E6" }[(relOf(t.echeance) || {}).k] || "transparent");
  const ligne = t => `<tr><td class="pd-ck" style="box-shadow:inset 3pt 0 0 ${rail(t)}"><span class="pd-box${arch ? " is-done" : ""}"></span></td>${pc.map(c => cell(t, c)).join("")}</tr>`;

  let rows;
  if (!arch && o.grouper) {
    rows = STATUT_ORDER.map(st => {
      const g = list.filter(t => (t.statut || "en-cours") === st);
      return g.length ? `<tr class="pd-grp"><td colspan="${pc.length + 1}"><i style="background:${PCOUL[st]}"></i>${esc(STATUTS[st].label)}<em>${g.length}</em></td></tr>` + g.map(ligne).join("") : "";
    }).join("");
  } else rows = list.map(ligne).join("");

  const pending = (arch || !o.notes) ? [] : notes();
  const blanks = o.blancs ? Math.max(0, Math.min(10, 16 - list.length - pending.length)) : 0;
  const blankRows = Array.from({ length:blanks },
    () => `<tr class="pd-blank"><td class="pd-ck"><span class="pd-box"></span></td>${pc.map(() => "<td></td>").join("")}</tr>`).join("");
  const notesBlock = pending.length
    ? `<section class="pd-notes"><h3>Notes en attente<em>${pending.length}</em></h3><ul>${pending.map(n => `<li>${esc(n.texte)}</li>`).join("")}</ul></section>`
    : "";

  const late = arch ? 0 : list.filter(t => (relOf(t.echeance) || {}).k === "late").length;
  const f = (!arch && o.filtres) ? filtresTexte() : [];
  const sous = P.s(list.length, arch ? "tâche archivée" : "tâche active") +
    (late ? ` · <b class="pd-late">${late} en retard</b>` : "") +
    (f.length ? " · filtres : " + esc(f.join(", ")) : "");

  area.innerHTML = `<div class="pd">` +
    P.head(arch ? "Archives et retours d'expérience" : "Tâches en cours", sous) +
    `<table class="pd-table"><thead><tr>${ths}</tr></thead><tbody>${rows}${blankRows}</tbody></table>` +
    notesBlock + P.foot(arch ? "Archives" : "Liste des tâches") + `</div>`;
  fitToPage(area, { fit:o.unePage });
}

/* ── Tableau de bord (A4 paysage) ── */
function buildPrintBoard(opts) {
  const o = { prochaines:true, points:false, ...(opts || {}) };
  const area = $("#print-area");
  const a = actives(), ar = archived(), all = live();
  const late = a.filter(t => { const d = daysUntil(t.echeance); return d !== null && d < 0; });
  const soon = a.filter(t => { const d = daysUntil(t.echeance); return d !== null && d >= 0 && d <= 7; });
  const blocked = a.filter(t => t.statut === "bloquee");
  const rate = all.length ? Math.round((ar.length / all.length) * 100) : 0;

  const kpis = [
    [a.length, "Tâches actives", ""], [late.length, "En retard", "is-late"], [soon.length, "Échéance sous 7 jours", ""],
    [blocked.length, "Bloquées", "is-blocked"], [ar.length, "Archivées en REX", ""],
    [rate + " %", `Taux de réalisation · ${ar.length} sur ${all.length}`, "is-rate"]
  ];

  /* Tâches actives par mois de création, sur six mois */
  const now = new Date(), months = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({ key: d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"), name: MONTHS[d.getMonth()], n:0 });
  }
  a.forEach(t => { const m = months.find(x => x.key === String(t.date || t.createdAt || "").slice(0, 7)); if (m) m.n++; });
  const mMax = Math.max(1, ...months.map(m => m.n));

  /* Horizon des échéances */
  const between = (lo, hi) => a.filter(t => { const d = daysUntil(t.echeance); return d !== null && d >= lo && d <= hi; }).length;
  const horizon = [["En retard", late.length, "#FF7900"], ["Sous 7 jours", soon.length, "#FF7900"], ["8 à 30 jours", between(8, 30), "#FF7900"],
    ["Plus de 30 jours", a.filter(t => { const d = daysUntil(t.echeance); return d !== null && d > 30; }).length, "#FF7900"],
    ["Sans date", a.filter(t => !t.echeance).length, "#8F8F8F"]];
  const hMax = Math.max(1, ...horizon.map(h => h[1]));

  /* Top des collaborations */
  const tally = {};
  all.forEach(t => {
    const n = (t.collaboration || "").trim();
    if (!n) return;
    tally[n] = tally[n] || { total:0, ouvertes:0, closes:0 };
    tally[n].total++; t.archived ? tally[n].closes++ : tally[n].ouvertes++;
  });
  const top = Object.entries(tally).sort((x, y) => y[1].total - x[1].total || x[0].localeCompare(y[0], "fr")).slice(0, 7);
  const tMax = top.length ? top[0][1].total : 1;

  const hrow = (label, n, parts) => `<div class="pd-hrow"><span>${esc(label)}</span><div class="pd-track">${
    parts.map(([w, c]) => `<i style="width:${w}%;background:${c}"></i>`).join("")}</div><b>${n}</b></div>`;

  const next = a.filter(t => t.echeance).sort((x, y) => x.echeance.localeCompare(y.echeance)).slice(0, 8);

  area.innerHTML = `<div class="pd">` +
    P.head("Tableau de bord", "Situation au " + esc(dateLongue(todayISO()).replace(/^\w+ /, "")) + ` · ${P.s(all.length, "tâche suivie")} · ${P.s(Object.keys(tally).length, "collaboration")}`) +
    `<div class="pd-kpis">${kpis.map(([n, l, c]) => `<div class="pd-kpi ${c}"><b>${esc(String(n))}</b><span>${esc(l)}</span></div>`).join("")}</div>` +
    `<div class="pd-grid3">
       <section class="pd-panel"><h3>Tâches actives par mois de création</h3>
         <div class="pd-vchart">${months.map(m => `<div class="pd-vcol"><b>${m.n}</b><i style="height:${Math.round(m.n / mMax * 100)}%"></i></div>`).join("")}</div>
         <div class="pd-vlab">${months.map(m => `<span>${esc(m.name)}</span>`).join("")}</div></section>
       <section class="pd-panel"><h3>Horizon des échéances</h3>${horizon.map(([l, n, c]) => hrow(l, n, [[n / hMax * 100, c]])).join("")}</section>
       <section class="pd-panel"><h3>Top des collaborations</h3>${
         top.length ? top.map(([n, v]) => hrow(n, v.total, [[v.ouvertes / tMax * 100, "#FF7900"], [v.closes / tMax * 100, "#50BE87"]])).join("") +
           `<div class="pd-legend"><span><i style="background:#FF7900"></i>En cours</span><span><i style="background:#50BE87"></i>Archivées</span></div>`
         : `<p class="pd-muted">Aucune collaboration renseignée.</p>`}</section>
     </div>` +
    ((o.prochaines || o.points) ? `<div class="${o.prochaines && o.points ? "pd-grid2" : ""}">` +
      (o.prochaines ? `<section class="pd-panel"><h3>Prochaines échéances</h3>${next.length
        ? `<table class="pd-table pd-compact"><thead><tr><th style="width:13%">Échéance</th><th style="width:15%">Délai</th><th>Sujet</th><th style="width:20%">Collaboration</th><th style="width:13%">Statut</th></tr></thead><tbody>${
          next.map(t => `<tr><td>${esc(frDate(t.echeance))}</td><td>${P.rel(t.echeance)}</td><td class="pd-sujet"><b>${esc(t.sujet || "Sans sujet")}</b></td><td>${esc(t.collaboration || "")}</td><td>${P.statut(t)}</td></tr>`).join("")}</tbody></table>`
        : `<p class="pd-muted">Aucune échéance posée.</p>`}</section>` : "") +
      (o.points ? `<section class="pd-panel pd-points"><h3>Points à remonter</h3>${P.lignes(7)}</section>` : "") +
    `</div>` : "") +
    P.foot("Tableau de bord") + `</div>`;
  fitToPage(area);
}

/* ── Synthèse REX (A4 portrait, deux colonnes) ── */
function buildPrintSynth(area, opts) {
  const o = { contexte:true, journal:true, vides:true, captures:true, unePage:true, ...(opts || {}) };
  const d = synthData(o.range || synthRange);
  if (!o.vides) {
    Object.keys(d.groups).forEach(k => {
      d.groups[k] = d.groups[k].filter(t => (t.rex || "").trim());
      if (!d.groups[k].length) delete d.groups[k];
    });
  }
  const champ = (label, valeur) => valeur ? `<div class="pd-f"><span>${esc(label)}</span><p>${esc(valeur)}</p></div>` : "";
  const stats = [[d.stats.closes, "tâches closes"], [d.stats.avec + " / " + d.stats.closes, "REX rédigés"],
                 [d.stats.collabs, "collaborations"], [d.stats.moyen === null ? "—" : d.stats.moyen + " j", "délai moyen"]];

  const groups = Object.entries(d.groups).sort((a, b) => b[1].length - a[1].length).map(([name, items]) =>
    `<section class="pd-group"><h3>${esc(name)}<em>${P.s(items.length, "tâche")}</em></h3>${items.map(t => {
      const journal = (t.comments || []).filter(c => !c.deleted).sort((x, y) => String(x.at).localeCompare(String(y.at)));
      const lt = leadTime(t);
      return `<article class="pd-item">
        <h4>${esc(t.sujet || "Sans sujet")}</h4>
        <p class="pd-meta">Ouverte le ${esc(frDate(t.date))} · close le ${esc(frDate(String(t.archivedAt).slice(0, 10)))}${lt !== null ? " · " + lt + " j" : ""}${t.score ? " · " + P.etoiles(t.score) : ""}</p>
        ${(t.tags || []).length ? `<div class="pd-tags">${P.tags(t)}</div>` : ""}
        ${o.contexte ? champ(labelOf("objectif"), t.objectif) + champ(labelOf("action"), t.action) + champ(labelOf("commentaire"), t.commentaire) : ""}
        ${o.journal && journal.length ? `<div class="pd-f"><span>Journal de bord</span>${journal.map(c => `<p><b>${esc(frDate(c.at.slice(0, 10)))}</b> ${esc(c.texte)}</p>`).join("")}</div>` : ""}
        ${(t.rex || "").trim() ? `<div class="pd-rexbox"><span>${esc(labelOf("rex"))}</span>${esc(t.rex.trim())}</div>`
          : `<div class="pd-rexvide"><b>REX à rédiger</b>${P.lignes(2)}</div>`}
        ${o.captures && PJ() && PJ().rexCaptures.aDesCapturesRex(t) ? `<div class="pd-f"><span>Avant / après</span><div data-rexcap="${esc(t.id)}"></div></div>` : ""}
      </article>`;
    }).join("")}</section>`).join("");

  area.innerHTML = `<div class="pd">` +
    P.head("Synthèse REX — " + d.bounds.label, "Retours d'expérience des tâches closes sur la période") +
    `<div class="pd-stats">${stats.map(([n, l]) => `<div class="pd-kpi"><b>${esc(String(n))}</b><span>${esc(l)}</span></div>`).join("")}</div>` +
    (groups ? `<div class="pd-cols2">${groups}</div>` : `<p class="pd-muted">Aucune tâche archivée sur cette période.</p>`) +
    `<section class="pd-retenir"><h3>À retenir pour la suite</h3>${P.lignes(3)}</section>` +
    P.foot("Synthèse REX · " + d.bounds.label) + `</div>`;
  fitToPage(area, { portrait:true, fit:o.unePage });

  /* Vignettes avant / après : chargées depuis IndexedDB, puis on recalcule l'échelle. */
  const slots = $$("[data-rexcap]", area);
  if (!slots.length || !PJ()) return Promise.resolve();
  return Promise.all(slots.map(slot => {
    const t = data.tasks.find(x => x.id === slot.dataset.rexcap);
    return t ? PJ().rexCaptures.affichage(t, { impression:true }).then(b => slot.appendChild(b)) : null;
  })).then(() => fitToPage(area, { portrait:true, fit:o.unePage }), () => fitToPage(area, { portrait:true, fit:o.unePage }));
}

/* ── Calendrier du mois (A4 paysage) ── */
function buildPrintCalendrier(opts) {
  const o = { filtres:true, archives:false, sansDate:true, ...(opts || {}) };
  const area = $("#print-area");
  const today = todayISO();
  const mois = o.mois || calMois || today.slice(0, 7);
  const [y, m] = mois.split("-").map(Number);
  const decalage = (new Date(y, m - 1, 1).getDay() + 6) % 7;
  const nbJours = new Date(y, m, 0).getDate();
  const semaines = Math.ceil((decalage + nbJours) / 7);
  const debut = isoLocal(new Date(y, m - 1, 1 - decalage));

  const liste = o.filtres ? filteredActives() : sortList(actives());
  const parJour = {};
  const ajout = (iso, it) => (parJour[iso] = parJour[iso] || []).push(it);
  liste.filter(t => t.echeance).forEach(t => ajout(t.echeance, { t, arch:false }));
  if (o.archives) (o.filtres ? archivesFiltrees() : archived()).forEach(t => ajout(String(t.archivedAt).slice(0, 10), { t, arch:true }));
  const rang = it => it.arch ? 9 : STATUT_ORDER.indexOf(it.t.statut || "en-cours");
  Object.values(parJour).forEach(l => l.sort((a, b) => rang(a) - rang(b)));
  const duMois = Object.keys(parJour).filter(k => k.slice(0, 7) === mois);
  const nb = duMois.reduce((n, k) => n + parJour[k].filter(i => !i.arch).length, 0);
  const nbLate = duMois.reduce((n, k) => n + parJour[k].filter(i => !i.arch && k < today).length, 0);
  const sansDate = liste.filter(t => !t.echeance);

  const H = semaines > 5 ? 70 : 84;
  let corps = "";
  for (let w = 0; w < semaines; w++) {
    corps += "<tr>";
    for (let i = 0; i < 7; i++) {
      const iso = ajoutJours(debut, w * 7 + i);
      const items = parJour[iso] || [];
      const cls = [iso.slice(0, 7) !== mois ? "is-other" : "", i > 4 ? "is-we" : "", iso === today ? "is-today" : ""].filter(Boolean).join(" ");
      const MAX = 5;
      corps += `<td class="${cls}" style="height:${H}px"><span class="pd-dnum">${dateDe(iso).getDate()}</span>${
        items.slice(0, MAX).map(it => `<div class="pd-ev${it.arch ? " is-arch" : ""}${!it.arch && iso < today ? " is-late" : ""}" style="--c:${it.arch ? PCOUL.archivee : PCOUL[it.t.statut || "en-cours"]}">${esc(it.t.sujet || "Sans sujet")}</div>`).join("")}${
        items.length > MAX ? `<div class="pd-more">+ ${items.length - MAX} autre${items.length - MAX > 1 ? "s" : ""}</div>` : ""}</td>`;
    }
    corps += "</tr>";
  }
  const f = o.filtres ? filtresTexte() : [];
  const titre = MOIS[m - 1].replace(/^./, c => c.toUpperCase()) + " " + y;

  area.innerHTML = `<div class="pd">` +
    P.head("Calendrier — " + titre, P.s(nb, "échéance") + " ce mois-ci" + (nbLate ? ` · <b class="pd-late">${nbLate} en retard</b>` : "") +
      (f.length ? " · filtres : " + esc(f.join(", ")) : "")) +
    `<table class="pd-cal"><thead><tr>${JOURS.map((j, i) => `<th class="${i > 4 ? "is-we" : ""}">${esc(j.replace(".", ""))}</th>`).join("")}</tr></thead><tbody>${corps}</tbody></table>` +
    `<div class="pd-cal-foot">` +
      (o.sansDate && sansDate.length ? `<section class="pd-nodate"><h3>Sans échéance<em>${sansDate.length}</em></h3><ul>${
        sansDate.map(t => `<li><i style="background:${PCOUL[t.statut || "en-cours"]}"></i>${esc(t.sujet || "Sans sujet")}${t.collaboration ? ` <span>· ${esc(t.collaboration)}</span>` : ""}</li>`).join("")}</ul></section>` : `<div style="flex:1"></div>`) +
      `<div class="pd-leg">${STATUT_ORDER.map(k => `<span><i style="background:${PCOUL[k]}"></i>${esc(STATUTS[k].label)}</span>`).join("")}${
        o.archives ? `<span><i style="background:${PCOUL.archivee}"></i>Archivée</span>` : ""}<span><i class="is-late"></i>En retard</span></div>` +
    `</div>` + P.foot("Calendrier · " + titre) + `</div>`;
  fitToPage(area);
}

/* ── Frise chronologique (A4 paysage) ──
   Une ligne par tâche, de la création à l'échéance, groupée par statut.
   Période : « auto » = la même que l'écran, sinon 4, 6 ou 12 mois à partir du mois dernier. */
function buildPrintFrise(opts) {
  const o = { periode:"auto", filtres:true, grouper:true, archives:false, ...(opts || {}) };
  const area = $("#print-area");
  const today = todayISO();
  const court = iso => iso.slice(8, 10) + "/" + iso.slice(5, 7);

  const barre = (t, arch) => {
    let deb = debutTache(t);
    const fin = arch ? String(t.archivedAt).slice(0, 10) : (t.echeance || today);
    if (fin < deb) deb = fin;
    return { t, arch, deb, fin, ech: arch ? null : (t.echeance || null),
             retard: !arch && t.echeance && t.echeance < today, sansDate: !arch && !t.echeance };
  };
  const liste = o.filtres ? filteredActives() : sortList(actives());
  let groupes = STATUT_ORDER.map(st => ({
    k:st, label:STATUTS[st].pluriel, c:PCOUL[st],
    items: liste.filter(t => (t.statut || "en-cours") === st).map(t => barre(t, false))
  }));
  if (o.archives) groupes.push({ k:"archivee", label:"Archivées", c:PCOUL.archivee,
    items:(o.filtres ? archivesFiltrees() : archived()).map(t => barre(t, true)) });
  groupes = groupes.filter(g => g.items.length);
  groupes.forEach(g => g.items.sort((a, b) => (a.ech || a.fin || "9999").localeCompare(b.ech || b.fin || "9999") || a.deb.localeCompare(b.deb)));
  if (!o.grouper) {
    const tout = groupes.flatMap(g => g.items);
    tout.sort((a, b) => (a.ech || a.fin).localeCompare(b.ech || b.fin) || a.deb.localeCompare(b.deb));
    groupes = tout.length ? [{ k:"", label:"", items:tout }] : [];
  }

  /* Période */
  const d = dateDe(today);
  let min, max;
  if (o.periode === "auto") {
    min = ajoutJours(today, -14); max = ajoutJours(today, 45);
    groupes.forEach(g => g.items.forEach(b => {
      const fin = b.retard ? today : b.fin;
      if (b.deb < min) min = b.deb;
      if (fin > max) max = fin;
    }));
    if (ecartJours(min, today) > 400) min = ajoutJours(today, -400);
    if (ecartJours(today, max) > 400) max = ajoutJours(today, 400);
    const a = dateDe(min), z = dateDe(max);
    min = isoLocal(new Date(a.getFullYear(), a.getMonth(), 1));
    max = isoLocal(new Date(z.getFullYear(), z.getMonth() + 1, 0));
  } else {
    const n = { "4m":4, "6m":6, "12m":12 }[o.periode] || 6;
    min = isoLocal(new Date(d.getFullYear(), d.getMonth() - 1, 1));
    max = isoLocal(new Date(d.getFullYear(), d.getMonth() - 1 + n, 0));
  }
  /* On écarte ce qui tombe entièrement hors période */
  let horsPeriode = 0;
  groupes.forEach(g => {
    const avant = g.items.length;
    g.items = g.items.filter(b => !((b.retard ? today : b.fin) < min || b.deb > max));
    horsPeriode += avant - g.items.length;
  });
  groupes = groupes.filter(g => g.items.length);
  const nbT = groupes.reduce((n, g) => n + g.items.length, 0);

  const LAB = 200, W = 1054 - LAB - 6;
  const nbJ = ecartJours(min, max) + 1;
  const PX = W / nbJ;
  const x = iso => Math.max(0, Math.min(nbJ, ecartJours(min, iso))) * PX;
  const px = v => v.toFixed(1) + "px";

  /* Échelle : les mois, puis les semaines si la place le permet */
  let mois = "", grille = "";
  for (let m = dateDe(min); isoLocal(m) <= max; m = new Date(m.getFullYear(), m.getMonth() + 1, 1)) {
    const a = isoLocal(m), b = isoLocal(new Date(m.getFullYear(), m.getMonth() + 1, 0));
    const l = x(a), w = x(b) + PX - l;
    const nom = (w > 88 ? MOIS[m.getMonth()] + " " + m.getFullYear() : MONTHS[m.getMonth()] + (m.getMonth() === 0 || w > 45 ? " " + String(m.getFullYear()).slice(2) : ""))
      .replace(/^./, c => c.toUpperCase());
    mois += `<span class="pf-mois${m.getMonth() % 2 ? " is-alt" : ""}" style="left:${px(l)};width:${px(w)}">${esc(nom)}</span>`;
    if (l > 0) grille += `<i class="pf-l-mois" style="left:${px(l)}"></i>`;
  }
  let semaines = "";
  if (PX * 7 >= 18) {
    for (let i = 0; i < nbJ; i++) {
      const iso = ajoutJours(min, i);
      if (dateDe(iso).getDay() !== 1) continue;
      const l = x(iso);
      if (iso.slice(8) !== "01") grille += `<i class="pf-l-sem" style="left:${px(l)}"></i>`;
      if (PX * 7 >= 22) semaines += `<span class="pf-sem" style="left:${px(l)}">${dateDe(iso).getDate()}</span>`;
    }
  }
  const tx = today >= min && today <= max ? x(today) + PX / 2 : null;
  if (tx != null) grille += `<i class="pf-l-auj" style="left:${px(tx)}"></i>`;

  /* Lignes */
  let lignes = "";
  groupes.forEach(g => {
    if (g.label) lignes += `<div class="pf-grp"><span class="pf-lab"><i style="background:${g.c}"></i>${esc(g.label)}<em>${g.items.length}</em></span></div>`;
    g.items.forEach(b => {
      const t = b.t;
      const c = b.arch ? PCOUL.archivee : PCOUL[t.statut || "en-cours"];
      const fonce = !b.arch && (t.statut === "bloquee" || t.statut === "deleguee");
      const l = x(b.deb), fin = x(b.fin) + PX;
      const coupeG = b.deb < min, coupeD = b.fin > max;
      const sous = [t.collaboration, b.arch ? "clôturée le " + court(b.fin) : b.ech ? "échéance " + frDate(b.ech) : "sans échéance"].filter(Boolean).join(" · ");
      let piste = `<span class="pf-bar${b.sansDate ? " is-sansdate" : ""}${coupeG ? " is-cut-l" : ""}${coupeD ? " is-cut-r" : ""}" style="left:${px(l)};width:${px(Math.max(PX, fin - l, 3))};--c:${c}"></span>`;
      if (b.retard) piste += `<span class="pf-retard" style="left:${px(fin)};width:${px(Math.max(2, (tx != null ? tx + PX / 2 : W) - fin))}"></span>`;
      if (b.ech && b.ech <= max) piste += `<span class="pf-ech${b.retard ? " is-late" : ""}" style="left:${px(x(b.ech) + PX / 2)}"></span>`;
      const fx = b.retard && tx != null ? tx + PX / 2 : fin;
      const dt = b.ech ? court(b.ech) : b.arch ? court(b.fin) : "";
      if (dt && !coupeD) piste += fx > W - 34 ? `<span class="pf-dt is-in" style="right:${px(W - l + 3)}">${dt}</span>` : `<span class="pf-dt" style="left:${px(fx + 5)}">${dt}</span>`;
      lignes += `<div class="pf-row${b.arch ? " is-arch" : ""}"><span class="pf-lab"><b>${esc(t.sujet || "Sans sujet")}</b><small>${esc(sous)}</small></span><span class="pf-track">${piste}</span></div>`;
    });
  });

  const f = o.filtres ? filtresTexte() : [];
  const nbLate = groupes.reduce((n, g) => n + g.items.filter(b => b.retard).length, 0);
  const per = MOIS[dateDe(min).getMonth()] + " " + dateDe(min).getFullYear() + " → " + MOIS[dateDe(max).getMonth()] + " " + dateDe(max).getFullYear();

  area.innerHTML = `<div class="pd">` +
    P.head("Frise chronologique", esc(per) + " · " + P.s(nbT, "tâche") +
      (nbLate ? ` · <b class="pd-late">${nbLate} en retard</b>` : "") +
      (horsPeriode ? ` · ${horsPeriode} hors période` : "") +
      (f.length ? " · filtres : " + esc(f.join(", ")) : "")) +
    (nbT ? `<div class="pf" style="--lab:${LAB}px;--w:${W}px">
      <div class="pf-head"><span class="pf-lab pf-corner">Tâche</span><span class="pf-axis"><span class="pf-r-mois">${mois}</span>${
        semaines || tx != null ? `<span class="pf-r-sem">${semaines}${tx != null ? `<b class="pf-auj" style="left:${px(tx)}">Aujourd'hui</b>` : ""}</span>` : ""}</span></div>
      <div class="pf-body"><div class="pf-grille">${grille}</div>${lignes}</div>
    </div>` : `<p class="pd-muted">Aucune tâche sur cette période.</p>`) +
    `<div class="pd-leg pf-leg">${(o.grouper ? [] : STATUT_ORDER).map(k => `<span><i style="background:${PCOUL[k]}"></i>${esc(STATUTS[k].label)}</span>`).join("")}${
      !o.grouper && o.archives ? `<span><i style="background:${PCOUL.archivee}"></i>Archivée</span>` : ""}` +
      `<span><i class="pf-k-bar"></i>De la création à l'échéance</span><span><i class="pf-k-ech"></i>Échéance</span>` +
      `<span><i class="pf-k-retard"></i>Retard</span><span><i class="pf-k-sans"></i>Sans échéance (jusqu'à aujourd'hui)</span>` +
      `<span><i class="pf-k-auj"></i>Aujourd'hui</span></div>` +
    P.foot("Frise chronologique · " + per) + `</div>`;
  fitToPage(area);
}

function fitToPage(area, opts) {
  const o = opts || {};
  const portrait = !!o.portrait;
  /* Orientation de la page : une règle @page ajoutée en dernier l'emporte. */
  let st = document.getElementById("print-page");
  if (!st) { st = document.createElement("style"); st.id = "print-page"; document.head.appendChild(st); }
  st.textContent = portrait ? "@page{size:A4 portrait;margin:10mm}" : "@page{size:A4 landscape;margin:9mm}";
  if (o.fit === false) { document.documentElement.style.setProperty("--print-scale", "1"); return; }
  const PAGE_W = portrait ? 718 : 1054, PAGE_H = portrait ? 1046 : 726;   // A4 moins les marges, en px @96dpi
  area.style.cssText = "display:block;position:absolute;left:-99999px;top:0;width:" + PAGE_W + "px";
  const h = area.scrollHeight;
  area.style.cssText = "";
  const scale = Math.max(0.45, Math.min(1, (PAGE_H * 0.97) / (h || 1)));   // petite marge de sécurité
  document.documentElement.style.setProperty("--print-scale", scale.toFixed(3));
}

/* ── Fiche d'une tâche, pour un point ou une réunion (A4 portrait) ── */
function buildPrintFiche(t, opts) {
  const o = { reunion:true, journal:true, pj:true, ...(opts || {}) };
  const area = $("#print-area");
  if (!t) { area.innerHTML = ""; return; }
  const sec = (titre, contenu, cls) => contenu ? `<section class="pd-sec ${cls || ""}"><h3>${esc(titre)}</h3>${contenu}</section>` : "";
  const para = v => (v || "").trim() ? `<p>${esc(v)}</p>` : "";
  const journal = (t.comments || []).filter(c => !c.deleted).sort((x, y) => String(x.at).localeCompare(String(y.at)));
  const liens = t.liens || [], caps = t.captures || [];

  let html = `<div class="pd">` +
    P.head(t.sujet || "Sans sujet", "Fiche tâche" + (t.archived ? " · archivée le " + esc(frDate(String(t.archivedAt).slice(0, 10))) : "")) +
    `<div class="pd-meta6">
      <div><span>${esc(labelOf("statut"))}</span><b>${P.statut(t)}</b></div>
      <div><span>${esc(labelOf("collaboration"))}</span><b>${esc(t.collaboration || "—")}</b></div>
      <div><span>Créée le</span><b>${esc(frDate(t.date) || "—")}</b></div>
      <div><span>${esc(labelOf("echeance"))}</span><b>${t.echeance ? esc(frDate(t.echeance)) + " " + (t.archived ? "" : P.rel(t.echeance)) : "—"}</b></div>
      <div><span>${esc(labelOf("score"))}</span><b>${P.etoiles(t.score) || "—"}</b></div>
      <div><span>Tags</span><b>${P.tags(t) || "—"}</b></div>
    </div>`;
  html += sec(labelOf("objectif"), para(t.objectif));
  html += sec(labelOf("action"), para(t.action));
  html += sec(labelOf("commentaire"), para(t.commentaire));
  if (o.journal) html += sec("Journal de bord", journal.length
    ? journal.map(c => `<p class="pd-jl"><b>${esc(frDate(c.at.slice(0, 10)))}</b> ${esc(c.texte)}</p>`).join("")
    : `<p class="pd-muted">Aucune entrée pour l'instant.</p>`);
  if (t.archived || (t.rex || "").trim()) {
    html += sec(labelOf("rex"), (t.rex || "").trim() ? `<div class="pd-rexbox">${esc(t.rex.trim())}</div>` : `<div class="pd-rexvide"><b>REX à rédiger</b>${P.lignes(3)}</div>`);
  }
  if (o.pj && (liens.length || caps.length)) {
    html += `<div class="pd-two">` +
      (liens.length ? sec(`Liens · ${liens.length}`, liens.map(l => `<div class="pd-lien"><b>${esc(l.titre)}</b><span>${esc(l.url)}</span></div>`).join("")) : "<div></div>") +
      (caps.length ? sec(`Captures d'écran · ${caps.length}`, `<div class="pd-shots">${caps.slice(0, 4).map(c =>
        `<figure><img data-cap="${esc(c.id)}" alt="${esc(c.nom)}"><figcaption>${esc(c.nom)}</figcaption></figure>`).join("")}</div>` +
        (caps.length > 4 ? `<p class="pd-muted">+ ${caps.length - 4} autre(s) dans l'application</p>` : "")) : "") +
      `</div>`;
  }
  if (o.reunion) {
    html += `<section class="pd-meeting">
      <h3>Point du ____ / ____ / ________ <span>avec : ______________________________</span></h3>
      <div>
        <div class="pd-l">Décisions</div>${P.lignes(3)}
        <div class="pd-l">Suite à donner</div>
        <table class="pd-table pd-todo"><thead><tr><th style="width:18pt"></th><th>Quoi</th><th style="width:120pt">Qui</th><th style="width:80pt">Pour quand</th></tr></thead>
        <tbody>${'<tr><td class="pd-ck"><span class="pd-box"></span></td><td></td><td></td><td></td></tr>'.repeat(3)}</tbody></table>
        <div class="pd-l">Nouveau statut</div>
        <div class="pd-st">${STATUT_ORDER.map(k => `<span><span class="pd-box"></span><i style="background:${PCOUL[k]}"></i>${esc(STATUTS[k].label)}</span>`).join("")}<span><span class="pd-box"></span><i style="background:${PCOUL.archivee}"></i>Terminée → REX</span></div>
      </div>
    </section>`;
  }
  html += P.foot("Fiche tâche · " + (t.sujet || "")) + `</div>`;
  area.innerHTML = html;
  fitToPage(area, { portrait:true });

  /* Vignettes des captures : lues dans IndexedDB (ou sur R2), puis nouvelle mise à l'échelle */
  const imgs = $$("img[data-cap]", area);
  if (!imgs.length || !PJ()) return Promise.resolve();
  return Promise.all(imgs.map(img => {
    const meta = caps.find(c => c.id === img.dataset.cap);
    return PJ().piecesJointes.obtenirCapture(meta, t.id).then(enr => {
      if (!enr) { img.replaceWith(el("p", { class:"pd-muted" }, "Image absente de cet appareil")); return; }
      return new Promise(ok => { img.onload = img.onerror = ok; img.src = URL.createObjectURL(enr.vignette || enr.blob); });
    }).catch(() => {});
  })).then(() => fitToPage(area, { portrait:true }));
}

function doPrint(mode, opts) {
  /* buildPrint peut rendre une promesse (images à charger) : on l'attend. */
  Promise.resolve(buildPrint(mode, opts)).catch(() => {}).then(() => setTimeout(() => window.print(), 60));
}

/* ============================================================
   Rappels
   ============================================================ */
function checkReminders() {
  if (!data.settings.reminders) return;
  const lead = Number(data.settings.lead);
  const today = todayISO();
  const due = actives().filter(t => {
    const d = daysUntil(t.echeance);
    return d !== null && d <= lead && t.notifiedFor !== today;
  });
  if (!due.length) return;

  due.forEach(t => { t.notifiedFor = today; });
  save();

  const first = due[0];
  const d = daysUntil(first.echeance);
  const when = d < 0 ? `en retard de ${-d} j` : d === 0 ? "à échéance aujourd'hui" : `à échéance dans ${d} j`;
  const msg = due.length === 1
    ? `« ${first.sujet || "Tâche"} » est ${when}.`
    : `${due.length} tâches arrivent à échéance, dont « ${first.sujet || "Tâche"} ».`;

  toast(msg, "warn", "Voir", () => { setView("taches"); $("#filtre-echeance").value = "7"; filters.ech = "7"; renderView(); refreshCounters(); });

  if ("Notification" in window && Notification.permission === "granted" && !data.sync.pushEndpoint) {
    try {
      new Notification("TAF — rappel d'échéance", { body: msg, icon:"icon-192.png", tag:"taf-rappel" });
    } catch (e) { /* iOS hors PWA */ }
  }
}

/* ============================================================
   Toasts
   ============================================================ */
function toast(msg, kind, actionLabel, action) {
  const t = el("div", { class:"toast" + (kind ? " is-" + kind : "") });
  t.appendChild(el("p", {}, msg));
  if (actionLabel) {
    const b = el("button", {}, actionLabel);
    b.addEventListener("click", () => { action && action(); dismiss(); });
    t.appendChild(b);
  }
  $("#toasts").appendChild(t);
  const timer = setTimeout(dismiss, actionLabel ? 7000 : 3800);
  function dismiss() {
    clearTimeout(timer);
    t.classList.add("is-out");
    setTimeout(() => t.remove(), 300);
  }
}

/* ============================================================
   Réglages
   ============================================================ */
function openCfg() {
  const ul = $("#col-list");
  ul.innerHTML = "";
  cols().forEach(c => {
    const li = el("li", { class:"col-item" });
    const chk = el("input", { type:"checkbox" });
    chk.checked = c.visible;
    chk.addEventListener("change", () => { c.visible = chk.checked; touchMeta(); save(); queueSync(); renderTable(); });
    const txt = el("input", { type:"text", value:c.label, "aria-label":"Intitulé de la colonne" });
    txt.addEventListener("input", () => { c.label = txt.value || c.key; touchMeta(); save(); queueSync(); renderTable(); renderArchives(); });
    li.append(chk, txt, el("span", { class:"grip", title:"Colonne " + c.key }, "▤"));
    ul.appendChild(li);
  });
  renderSyncBlock();
  majEtatCaptures();
  majInfoExportImages();
  updatePushState();
  $("#cfg-intro").checked = data.settings.intro !== false;
  $("#cfg-introson").checked = data.settings.introSon !== false;
  $("#cfg-reminders").checked = data.settings.reminders;
  $("#cfg-lead").value = String(data.settings.lead);
  $("#cfg-sound").checked = data.settings.sound;
  $("#cfg-dense").checked = data.settings.dense;
  $("#cfg-theme").value = data.settings.theme || "auto";
  updateNotifState();
  const bytes = new Blob([JSON.stringify(data)]).size;
  $("#storage-state").textContent = `${live().length} tâche(s) · ${(bytes / 1024).toFixed(1)} Ko dans ce navigateur.`;
  $("#cfg-backdrop").hidden = false;
  document.body.style.overflow = "hidden";
}
function renderSyncBlock() {
  const on = data.sync.enabled;
  $("#sync-form").hidden = on;
  $("#sync-active").hidden = !on;
  $("#sync-fingerprint").textContent = on ? data.sync.space.slice(0, 8) : "";
  setSyncState(on ? (data.sync.lastAt ? "ok" : "pending") : "off");
}

function closeCfg() {
  $("#cfg-backdrop").hidden = true;
  document.body.style.overflow = "";
}
function updateNotifState() {
  const s = $("#notif-state"), btn = $("#cfg-notif-ask");
  if (!("Notification" in window)) {
    s.textContent = "Ce navigateur ne gère pas les notifications système. Les rappels restent affichés dans l'application.";
    btn.hidden = true; return;
  }
  if (Notification.permission === "granted") { s.textContent = "Notifications système autorisées."; btn.hidden = true; }
  else if (Notification.permission === "denied") { s.textContent = "Notifications refusées dans les réglages du navigateur. Les rappels s'affichent dans l'application."; btn.hidden = true; }
  else { s.textContent = "Les notifications système demandent votre autorisation."; btn.hidden = false; }
}

/* Export / import */
function exportJSON() {
  const avecImages = PJ() && $("#cfg-export-images") && $("#cfg-export-images").checked;
  if (!avecImages) {
    download(`pic-majin-${todayISO()}.json`, JSON.stringify(data, null, 2), "application/json");
    toast("Sauvegarde exportée.", "ok");
    return;
  }
  /* Même format qu'avant, avec un champ « images » en plus : les anciennes
     versions de TAF l'ignorent, la nouvelle restaure les captures. */
  toast("Préparation de la sauvegarde avec les images…", "ok");
  PJ().sauvegarde.collecterImages(data.tasks.filter(t => !t.deleted)).then(r => {
    download(`pic-majin-${todayISO()}.json`, JSON.stringify({ ...data, images:r.images }), "application/json");
    toast(`Sauvegarde exportée avec ${r.nombre} image(s)` +
      (r.manquantes ? ` · ${r.manquantes} introuvable(s) sur cet appareil` : "") + ".", r.manquantes ? "warn" : "ok");
  }, () => toast("Lecture des images impossible : sauvegarde annulée.", "warn"));
}
function majInfoExportImages() {
  const info = $("#export-images-info");
  if (!info || !PJ()) return;
  const e = PJ().sauvegarde.estimer({ taches: live() });
  info.textContent = e.images
    ? `${e.images} capture(s), environ ${PJ().images.formaterPoids(e.octets)} en plus`
    : "aucune capture pour l'instant";
}
function exportCSV(opts) {
  const c = visCols();
  const head = ["Statut", ...c.map(x => x.label)];
  const source = opts && opts.filtres ? filteredActives() : live();
  const rows = source.map(t => [
    t.archived ? "Archivée" : "En cours",
    ...c.map(x => x.type === "date" ? frDate(t[x.key]) : (t[x.key] || ""))
  ]);
  const csv = [head, ...rows]
    .map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(";"))
    .join("\r\n");
  download(`pic-majin-${todayISO()}.csv`, "\uFEFF" + csv, "text/csv");
  toast("Export CSV prêt (séparateur point-virgule, lisible par Excel).", "ok");
}
function download(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = el("a", { href:url, download:name });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function importJSON(file) {
  const r = new FileReader();
  r.onload = () => {
    let parsed;
    try {
      parsed = JSON.parse(r.result);
    } catch (e) {
      toast("Fichier illisible : ce n'est pas du JSON valide.", "warn");
      return;
    }
    if (!parsed || !Array.isArray(parsed.tasks)) {
      toast("Format inattendu : ce fichier n'est pas un export TAF.", "warn");
      return;
    }

    /* Fusion identique à la synchronisation : la version modifiée
       le plus récemment l'emporte, tâche par tâche. */
    const byId = new Map(data.tasks.map(t => [t.id, t]));
    let added = 0, updated = 0, ignored = 0, tombs = 0;

    parsed.tasks.forEach(t => {
      if (!t || typeof t.id !== "string") return;
      if (t.deleted) tombs++;
      const local = byId.get(t.id);
      if (!local) {
        data.tasks.push({ ...taskDefaults(), ...t });
        byId.set(t.id, t);
        if (!t.deleted) added++;      // une trace de suppression n'est pas un ajout
        return;
      }
      if (String(t.updatedAt || "") > String(local.updatedAt || "")) {
        Object.assign(local, t);
        if (!t.deleted) updated++;
      } else if (!t.deleted) {
        ignored++;
      }
    });

    if (Array.isArray(parsed.columns) && parsed.columns.length) {
      data.columns = DEFAULT_COLUMNS.map(def => {
        const f = parsed.columns.find(c => c.key === def.key);
        return f ? { ...def, label:f.label || def.label, visible:f.visible !== false } : { ...def };
      });
      touchMeta();
    }

    migrateTasks();
    save(); queueSync(); renderAll();

    /* Captures contenues dans la sauvegarde : on complète celles qui manquent ici. */
    if (parsed.images && PJ()) {
      PJ().sauvegarde.restaurerImages(parsed.images, data.tasks.filter(t => !t.deleted)).then(n => {
        if (n) { toast(`${n} capture(s) restaurée(s).`, "ok"); renderAll(); }
      });
    }

    /* Compte rendu honnête : on distingue ce qui a été repris de ce
       qui n'était qu'une trace de suppression. */
    const vivantes = (parsed.tasks || []).filter(t => t && !t.deleted).length;
    const parts = [];
    if (added)   parts.push(`${added} ajoutée(s)`);
    if (updated) parts.push(`${updated} mise(s) à jour`);
    if (ignored) parts.push(`${ignored} déjà à jour`);

    if (!vivantes && tombs) {
      toast(`Fichier lu, mais il ne contient aucune tâche vivante : ${tombs} trace(s) de suppression uniquement.`, "warn");
    } else if (!parts.length) {
      toast("Rien à importer : votre version est déjà la plus récente.", "warn");
    } else {
      toast("Import terminé — " + parts.join(", ") + ".", "ok");
    }
  };
  r.onerror = () => toast("Lecture du fichier impossible.", "warn");
  r.readAsText(file);
}


/* ============================================================
   Import CSV — modèle à compléter dans un tableur
   Séparateur point-virgule ou virgule, détecté automatiquement.
   ============================================================ */

/* Découpage respectant les guillemets et les retours à la ligne internes */
function parseCSV(text) {
  text = text.replace(/^\uFEFF/, "");                 // BOM Excel
  const firstLine = text.slice(0, text.indexOf("\n") > -1 ? text.indexOf("\n") : text.length);
  const sep = (firstLine.split(";").length > firstLine.split(",").length) ? ";" : ",";

  const rows = [];
  let row = [], champ = "", dansGuillemets = false;

  for (let i = 0; i < text.length; i++) {
    const c = text[i], suivant = text[i + 1];
    if (dansGuillemets) {
      if (c === '"' && suivant === '"') { champ += '"'; i++; }
      else if (c === '"') dansGuillemets = false;
      else champ += c;
    } else if (c === '"') {
      dansGuillemets = true;
    } else if (c === sep) {
      row.push(champ); champ = "";
    } else if (c === "\n") {
      row.push(champ); champ = "";
      if (row.some(x => x.trim())) rows.push(row);
      row = [];
    } else if (c !== "\r") {
      champ += c;
    }
  }
  row.push(champ);
  if (row.some(x => x.trim())) rows.push(row);
  return rows;
}

/* Les intitulés sont reconnus sans tenir compte des accents ni de la casse */
const sansAccents = s => String(s || "")
  .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .toLowerCase().trim();

const ENTETES = {
  date:["date","date de creation","creation"],
  sujet:["sujet","titre","tache","tâche"],
  collaboration:["collaboration","collaborateur","avec","qui"],
  objectif:["objectif","but"],
  echeance:["date d'echeance","echeance","date echeance","deadline","pour le"],
  statut:["statut","etat"],
  action:["action","actions","a faire"],
  commentaire:["commentaire","commentaires","note"],
  score:["difficulte","difficulté","score","etoiles"],
  rex:["rex","retour d'experience","retour"],
  tags:["tags","tag","mots cles","etiquettes"]
};

function cleDepuisEntete(h) {
  const n = sansAccents(h);
  for (const [cle, variantes] of Object.entries(ENTETES)) {
    if (variantes.some(v => sansAccents(v) === n)) return cle;
  }
  return null;
}

/* Accepte 25/08/2026, 25-08-2026 et 2026-08-25 */
function dateDepuisTexte(v) {
  const s = String(v || "").trim();
  if (!s) return "";
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return s;
  m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/);
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return "";
}

function statutDepuisTexte(v) {
  const n = sansAccents(v).replace(/[\s_]+/g, "-");
  if (!n) return "en-cours";
  if (n.startsWith("en-attente") || n === "attente") return "en-attente";
  if (n.startsWith("bloqu")) return "bloquee";
  if (n.startsWith("delegu")) return "deleguee";
  return "en-cours";
}

function scoreDepuisTexte(v) {
  const s = String(v || "").trim();
  if (!s) return null;
  const etoiles = (s.match(/★/g) || []).length;
  if (etoiles) return Math.min(5, etoiles);
  const n = parseInt(s, 10);
  return (n >= 1 && n <= 5) ? n : null;
}

function importCSV(file) {
  const r = new FileReader();
  r.onload = () => {
    const rows = parseCSV(String(r.result));
    if (rows.length < 2) {
      toast("Fichier vide : il faut une ligne d'intitulés puis au moins une tâche.", "warn");
      return;
    }

    const entetes = rows[0].map(cleDepuisEntete);
    if (!entetes.includes("sujet")) {
      toast("Colonne « Sujet » introuvable. Repartez du modèle fourni.", "warn");
      return;
    }

    const now = new Date().toISOString();
    let ajoutees = 0, ignorees = 0;

    rows.slice(1).forEach(cells => {
      const brut = {};
      entetes.forEach((cle, i) => { if (cle) brut[cle] = (cells[i] || "").trim(); });

      if (!brut.sujet) { ignorees++; return; }        // une tâche sans sujet n'a pas de sens

      data.tasks.unshift({
        ...taskDefaults(),
        id: uid(),
        date: dateDepuisTexte(brut.date) || todayISO(),
        sujet: brut.sujet,
        collaboration: brut.collaboration || "",
        objectif: brut.objectif || "",
        echeance: dateDepuisTexte(brut.echeance),
        statut: statutDepuisTexte(brut.statut),
        action: brut.action || "",
        commentaire: brut.commentaire || "",
        score: scoreDepuisTexte(brut.score),
        rex: brut.rex || "",
        tags: (brut.tags || "").split(/[,;|]/).map(s => s.trim()).filter(Boolean),
        archived: false,
        createdAt: now,
        updatedAt: now
      });
      ajoutees++;
    });

    if (!ajoutees) {
      toast("Aucune ligne exploitable : la colonne Sujet est vide partout.", "warn");
      return;
    }
    save(); queueSync(); renderAll();
    toast(`${ajoutees} tâche(s) importée(s)` +
          (ignorees ? `, ${ignorees} ligne(s) sans sujet ignorée(s).` : "."), "ok");
  };
  r.onerror = () => toast("Lecture du fichier impossible.", "warn");
  r.readAsText(file, "UTF-8");
}

/* Modèle généré à partir de vos intitulés de colonnes du moment */
function telechargerModele() {
  const entetes = ["Date", labelOf("sujet"), labelOf("collaboration"), labelOf("objectif"),
                   "Date d'échéance", "Statut", labelOf("action"), labelOf("commentaire"),
                   "Difficulté", "Tags", labelOf("rex")];

  const exemples = [
    [frDate(todayISO()), "Préparer la réunion de lancement", "Laurence", "Cadrer le périmètre",
     frDate(todayISO(Date.now() + 7 * 864e5)), "En cours", "Rédiger l'ordre du jour",
     "Support à diffuser 48 h avant", "3", "cadrage,réunion", ""],
    [frDate(todayISO()), "Récupérer la capsule", "Yohan", "Déployer sur la plateforme",
     frDate(todayISO(Date.now() + 14 * 864e5)), "En attente", "Relancer le fournisseur",
     "", "", "déploiement", ""]
  ];

  const ligne = arr => arr.map(v => `"${String(v).replace(/"/g, '""')}"`).join(";");
  const csv = [ligne(entetes), ...exemples.map(ligne)].join("\r\n");

  download(`modele-taches-TAF.csv`, "\uFEFF" + csv, "text/csv;charset=utf-8");
  toast("Modèle téléchargé. Remplissez-le, puis réimportez-le avec « Importer… ».", "ok");
}

/* ============================================================
   Notes en attente
   Ce qui n'est pas encore une tâche : une idée, une relance,
   un point à creuser. Une note se transforme en tâche d'un clic.
   ============================================================ */
function addNote(text) {
  const v = String(text || "").trim();
  if (!v) return false;
  const now = new Date().toISOString();
  data.tasks.unshift({ id:"n" + uid(), kind:"note", texte:v, createdAt:now, updatedAt:now });
  save(); queueSync(); renderNotes();
  return true;
}

function deleteNote(id) {
  const n = data.tasks.find(t => t.id === id);
  if (!n) return;
  n.deleted = true;
  n.deletedAt = new Date().toISOString();
  touch(n);
  save(); queueSync(); renderNotes();
  lastUndo = { type:"delete", id };
  toast("Note supprimée.", "warn", "Annuler", () => {
    const t = data.tasks.find(x => x.id === id);
    if (t) { delete t.deleted; delete t.deletedAt; touch(t); save(); queueSync(); renderNotes(); }
  });
}

/* La note devient une tâche : son texte passe en sujet, la date du jour
   est posée, et le curseur atterrit sur la collaboration à renseigner. */
function noteToTask(id) {
  const n = data.tasks.find(t => t.id === id);
  if (!n) return;
  const now = new Date().toISOString();
  const t = {
    id:uid(), date:todayISO(), sujet:n.texte, collaboration:"", objectif:"",
    echeance:"", action:"", commentaire:"", rex:"",
    archived:false, createdAt:now, updatedAt:now
  };
  data.tasks.unshift(t);
  n.deleted = true;
  n.deletedAt = now;
  touch(n);
  save(); queueSync();

  setView("taches");
  renderTable(); renderNotes(); renderBoard();
  const tr = $(`tr[data-id="${t.id}"]`);
  if (tr) tr.scrollIntoView({ block:"center", behavior:"smooth" });
  openEditorFor(t.id, "collaboration");
  toast(`« ${t.sujet} » est devenue une tâche. Complétez la collaboration et l'échéance.`, "ok");
}

function renderNotes() {
  const list = notes();
  const box = $("#notes-list");
  if (!box) return;
  box.innerHTML = "";
  $("#notes-count").textContent = list.length;
  $("#notes-empty").hidden = list.length > 0;

  list.forEach((n, i) => {
    const li = el("li", { class:"note", "data-id":n.id });
    li.style.animationDelay = Math.min(i * 25, 300) + "ms";
    li.appendChild(el("span", { class:"note-tick" }));
    li.appendChild(el("span", {
      class:"note-text", "data-act":"edit", tabindex:"0", role:"button",
      title:"Cliquez pour modifier"
    }, n.texte));
    const acts = el("span", { class:"note-acts" });
    acts.appendChild(el("button", { class:"mini-btn", "data-act":"convert" }, "En faire une tâche"));
    acts.appendChild(el("button", { class:"note-x", "data-act":"del", title:"Supprimer la note", "aria-label":"Supprimer la note" }, "✕"));
    li.appendChild(acts);
    box.appendChild(li);
  });
}

function editNote(id) {
  const n = data.tasks.find(t => t.id === id);
  const li = $(`.note[data-id="${id}"]`);
  if (!n || !li) return;
  const span = $(".note-text", li);
  const input = el("input", { type:"text", class:"note-editor" });
  input.value = n.texte;
  span.replaceWith(input);
  input.focus(); input.select();

  let closed = false;
  const commit = () => {
    if (closed) return;
    closed = true;
    const v = input.value.trim();
    if (!v) { deleteNote(id); return; }
    if (v !== n.texte) { n.texte = v; touch(n); save(); queueSync(); }
    renderNotes();
  };
  input.addEventListener("blur", commit);
  input.addEventListener("keydown", e => {
    if (e.key === "Enter") { e.preventDefault(); commit(); }
    else if (e.key === "Escape") { e.preventDefault(); closed = true; renderNotes(); }
  });
}


/* ── Panneau détail v2 : statut, tags, score, récurrence, liens, fil ── */
function buildSheetExtra(t, body) {
  // Récurrence
  const recWrap = el("div", { class:"form-field" });
  recWrap.appendChild(el("label", {}, "Récurrence après archivage"));
  const recSel = el("select", { id:"f-rec" });
  [["","Aucune"],["semaine","Chaque semaine"],["mois","Chaque mois"],["trimestre","Chaque trimestre"]]
    .forEach(([v, l]) => {
      const o = el("option", { value:v }, l);
      if ((t.recurrence && t.recurrence.freq) === v || (!t.recurrence && v === "")) o.selected = true;
      recSel.appendChild(o);
    });
  recSel.addEventListener("change", () => {
    t.recurrence = recSel.value ? { freq:recSel.value, count:(t.recurrence||{}).count||0 } : null;
    touch(t); save(); queueSync();
  });
  recWrap.appendChild(recSel); body.appendChild(recWrap);

  // Liens vers d'autres tâches
  const lkWrap = el("div", { class:"form-field" });
  lkWrap.appendChild(el("label", {}, "Lié à d'autres tâches"));
  const lkList = el("ul", { class:"link-list" });
  renderLinks(t, lkList);
  lkWrap.appendChild(lkList);
  const lkAdd = el("select", { class:"link-add-sel", "aria-label":"Ajouter un lien" });
  lkAdd.appendChild(el("option", { value:"" }, "Relier à…"));
  actives().filter(x => x.id !== t.id && !(t.linkedTo||[]).includes(x.id)).forEach(x => {
    lkAdd.appendChild(el("option", { value:x.id }, x.sujet || x.id));
  });
  lkAdd.addEventListener("change", () => {
    if (!lkAdd.value) return;
    t.linkedTo = [...new Set([...(t.linkedTo||[]), lkAdd.value])];
    touch(t); save(); queueSync(); renderLinks(t, lkList);
    lkAdd.querySelector("option[value='']").selected = true;
    lkAdd.querySelector(`option[value="${lkAdd.value}"]`)?.remove();
  });
  lkWrap.appendChild(lkAdd); body.appendChild(lkWrap);

  // Fil de commentaires
  const cmWrap = el("div", { class:"form-field" });
  cmWrap.appendChild(el("label", {}, "Journal de bord"));
  const cmFil = el("div", { class:"comment-fil" });
  renderComments(t, cmFil);
  cmWrap.appendChild(cmFil);
  const cmAdd = el("div", { class:"comment-add" });
  const cmIn = el("textarea", { placeholder:"Ajouter une note horodatée…", rows:"2" });
  const cmBtn = el("button", { class:"primary-btn", style:"align-self:flex-end" }, "Ajouter");
  cmBtn.addEventListener("click", () => {
    const v = cmIn.value.trim(); if (!v) return;
    const now = new Date().toISOString();
    const cmt = { id:uid(), texte:v, at:now, updatedAt:now };
    t.comments = [...(t.comments||[]), cmt];
    touch(t); save(); queueSync();
    cmIn.value = ""; renderComments(t, cmFil);
  });
  cmIn.addEventListener("keydown", e => {
    if ((e.ctrlKey||e.metaKey) && e.key==="Enter") { e.preventDefault(); cmBtn.click(); }
  });
  cmAdd.append(cmIn, cmBtn); cmWrap.append(cmAdd); body.appendChild(cmWrap);
}

function renderLinks(t, ul) {
  ul.innerHTML = "";
  (t.linkedTo||[]).forEach(id => {
    const linked = data.tasks.find(x => x.id === id);
    if (!linked) return;
    const li = el("li", { class:"link-item" });
    li.appendChild(el("span", {}, linked.sujet || id));
    const rm = el("button", { class:"note-x", title:"Retirer le lien" }, "✕");
    rm.addEventListener("click", () => {
      t.linkedTo = (t.linkedTo||[]).filter(x => x !== id);
      touch(t); save(); queueSync(); renderLinks(t, ul);
    });
    li.appendChild(rm); ul.appendChild(li);
  });
  if (!(t.linkedTo||[]).length) {
    ul.appendChild(el("li", { class:"cfg-note" }, "Aucun lien."));
  }
}

function renderComments(t, fil) {
  fil.innerHTML = "";
  const list = (t.comments||[]).filter(c => !c.deleted)
    .sort((a, b) => String(a.at).localeCompare(String(b.at)));
  list.forEach(c => {
    const div = el("div", { class:"comment" });
    div.appendChild(el("span", { class:"comment-when" }, frDate(c.at.slice(0,10)) + " " + c.at.slice(11,16)));
    div.appendChild(el("p", { class:"comment-text" }, c.texte));
    const rm = el("button", { class:"note-x", title:"Supprimer" }, "✕");
    rm.addEventListener("click", () => {
      c.deleted = true; touch(t); save(); queueSync(); renderComments(t, fil);
    });
    div.appendChild(rm); fil.appendChild(div);
  });
  if (!list.length) fil.appendChild(el("p", { class:"cfg-note" }, "Aucune note pour l'instant."));
}

function refreshTagSelects() {
  const allTags = [...new Set(live().flatMap(t => t.tags||[]))].sort();
  ["f-tag","f-tag-arch"].forEach(id => {
    const sel = $("#"+id);
    if (!sel) return;
    const cur = sel.value;
    sel.innerHTML = "";
    sel.appendChild(el("option", { value:"" }, "Tag"));
    allTags.forEach(tg => {
      const o = el("option", { value:tg }, tg);
      if (tg === cur) o.selected = true;
      sel.appendChild(o);
    });
  });
}





/* ============================================================
   Partage en lecture seule
   ============================================================ */
const SHARE_KEY = "taf-share-token";

function openSharePanel() {
  const existing = data.sync.shareToken;
  const pnl = $("#share-panel");
  if (!pnl) return;
  pnl.innerHTML = "";
  if (existing) {
    const url = new URL("./", location.href).href.split(/[?#]/)[0] + "?share=" + existing;
    pnl.appendChild(el("p", { class:"cfg-note" },
      "Partagez ce lien en lecture seule. Tous ceux qui l'ont peuvent voir vos tâches en cours, sans pouvoir les modifier."));
    const row = el("div", { class:"sound-pick" });
    const inp = el("input", { type:"text", value:url, readonly:"true" });
    const cp = el("button", { class:"ghost-btn" }, "Copier");
    cp.addEventListener("click", () => {
      navigator.clipboard.writeText(url).catch(() => {});
      cp.textContent = "Copié"; setTimeout(() => cp.textContent = "Copier", 1400);
    });
    row.append(inp, cp); pnl.appendChild(row);
    const rm = el("button", { class:"danger-btn", style:"margin-top:10px" }, "Révoquer le lien");
    rm.addEventListener("click", () => {
      data.sync.shareToken = null; save(); queueSync(); openSharePanel();
      toast("Lien révoqué. L'ancienne URL ne fonctionne plus.", "ok");
    });
    pnl.appendChild(rm);
  } else {
    pnl.appendChild(el("p", { class:"cfg-note" },
      "Créez un lien public en lecture seule pour permettre à un collègue de suivre vos tâches sans accéder aux réglages."));
    const btn = el("button", { class:"primary-btn" }, "Créer un lien de partage");
    btn.addEventListener("click", async () => {
      const token = uid() + uid();
      data.sync.shareToken = token;
      save(); queueSync();
      if (data.sync.enabled) {
        try {
          await fetch("/api/sync", {
            method:"POST", headers:{ "Content-Type":"application/json" },
            body: JSON.stringify({ space:data.sync.space, tasks:data.tasks,
              meta:{ columns:data.columns, settings:{}, updatedAt:data.metaUpdatedAt },
              shareToken:token })
          });
        } catch(e) { /* hors ligne */ }
      }
      openSharePanel();
    });
    pnl.appendChild(btn);
  }
}

/* Lecture seule : on vérifie si on est en mode partage */
function checkShareMode() {
  const url = new URL(location.href);
  const token = url.searchParams.get("share");
  if (!token) return false;
  document.body.classList.add("is-share");
  document.title = "TAF — Vue partagée";
  loadSharedView(token);
  return true;
}

async function loadSharedView(token) {
  const msg = el("div", { class:"share-loading" }, "Chargement de la vue partagée…");
  document.body.innerHTML = ""; document.body.appendChild(msg);
  try {
    const r = await fetch("/api/share/" + token);
    if (!r.ok) throw new Error("Lien invalide ou expiré.");
    const d = await r.json();
    renderReadOnly(d.tasks || [], d.columns || []);
  } catch(e) {
    msg.textContent = "Lien invalide ou expiré. Demandez un nouveau lien au propriétaire.";
  }
}

function renderReadOnly(tasks, cols) {
  document.body.innerHTML = `
    <header class="app-head"><div class="app-head-in">
      <div class="logo-square"><span>TAF</span></div>
      <div class="head-titles">
        <h1>Travail à Faire</h1>
        <p class="head-sub" style="color:var(--o-yellow)">Vue en lecture seule</p>
      </div>
      <div class="majin-block">by Majin</div>
    </div></header>
    <main class="app-main" id="share-main"></main>`;
  const main = document.getElementById("share-main");
  const actives = tasks.filter(t => !t.deleted && !t.archived);
  if (!actives.length) { main.innerHTML = "<p style='padding:40px;color:var(--o-grey-2)'>Aucune tâche en cours à afficher.</p>"; return; }
  const wrap = el("div", { class:"table-scroll", style:"border:2px solid var(--o-black)" });
  const table = el("table", { class:"pic-table" });
  const thead = el("thead"); const tr = el("tr");
  tr.appendChild(el("th", {}, "Statut"));
  (cols.length ? cols : []).filter(c => c.visible).forEach(c => tr.appendChild(el("th",{},c.label)));
  thead.appendChild(tr); table.appendChild(thead);
  const tbody = el("tbody");
  actives.forEach(t => {
    const row = el("tr");
    const st = STATUTS[t.statut||"en-cours"]||STATUTS["en-cours"];
    const td0 = el("td", {}); td0.appendChild(el("span",{class:"statut-badge badge-" + (t.statut||"en-cours")},st.label));
    row.appendChild(td0);
    (cols.length ? cols : []).filter(c => c.visible).forEach(c => {
      const v = c.type==="date" ? frDate(t[c.key]) : (t[c.key]||"—");
      row.appendChild(el("td",{},v));
    });
    tbody.appendChild(row);
  });
  table.appendChild(tbody); wrap.appendChild(table); main.appendChild(wrap);
}

/* ============================================================
   Synchronisation multi-appareils (Cloudflare D1)
   Le code d'espace ne quitte jamais l'appareil : seul son
   empreinte SHA-256 est envoyée au serveur.
   ============================================================ */
let syncTimer = null, syncing = false;

async function spaceHash(passphrase) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("pic:" + passphrase));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
}

function setSyncState(state, detail) {
  const dot = $("#sync-dot");
  if (!dot) return;
  const labels = {
    off:"Synchronisation désactivée",
    ok:"Synchronisé",
    running:"Synchronisation en cours…",
    pending:"Modifications en attente",
    offline:"Hors ligne — sauvegarde locale",
    error:"Échec de la synchronisation"
  };
  dot.className = "sync-status is-" + state;
  const court = { off:"Sur cet appareil", ok:"Synchronisé", running:"Synchronisation…",
                  pending:"En attente", offline:"Hors ligne", error:"Échec de synchro" };
  const txt = $("#sync-txt");
  if (txt) txt.textContent = court[state] || state;
  const when = data.sync.lastAt ? " · dernier échange à " + new Date(data.sync.lastAt).toLocaleTimeString("fr-FR", { hour:"2-digit", minute:"2-digit" }) : "";
  dot.title = (labels[state] || state) + (detail ? " — " + detail : "") + when +
              (data.sync.enabled ? " · cliquer pour synchroniser" : " · cliquer pour l'activer");
  const line = $("#sync-state");
  if (line) line.textContent = (labels[state] || state) + (detail ? " — " + detail : "") + when;
}

function queueSync() {
  if (!data.sync.enabled) return;
  setSyncState("pending");
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => syncNow(true), 1500);
}

function settingsForSync() {
  return { reminders:data.settings.reminders, lead:data.settings.lead };
}

async function syncNow(silent) {
  if (!data.sync.enabled || !data.sync.space) return;
  if (syncing) return;
  if (!navigator.onLine) { setSyncState("offline"); return; }
  syncing = true;
  setSyncState("running");
  try {
    const res = await fetch(API + "/sync", {
      method:"POST",
      headers:{ "Content-Type":"application/json" },
      body: JSON.stringify({
        space: data.sync.space,
        tasks: data.tasks,
        meta: { columns:data.columns, settings:settingsForSync(), updatedAt:data.metaUpdatedAt }
      })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || ("HTTP " + res.status));
    }
    const payload = await res.json();
    const changed = mergeRemote(payload);
    data.sync.lastAt = payload.serverTime || new Date().toISOString();
    save();
    setSyncState("ok");
    if (changed) { renderAll(); if (!silent) toast("Données à jour sur cet appareil.", "ok"); }
    else if (!silent) toast("Tout est déjà synchronisé.", "ok");
  } catch (e) {
    setSyncState(navigator.onLine ? "error" : "offline", String(e.message || e));
    if (!silent) toast("Synchronisation impossible : " + (e.message || e), "warn");
  } finally {
    syncing = false;
  }
}

/* Fusion : la version la plus récemment modifiée gagne, tâche par tâche. */
function mergeRemote(payload) {
  let changed = false;
  const byId = new Map(data.tasks.map(t => [t.id, t]));

  (payload.tasks || []).forEach(r => {
    if (!r || !r.id) return;
    const local = byId.get(r.id);
    if (!local) { data.tasks.push(r); changed = true; return; }
    const a = String(r.updatedAt || ""), b = String(local.updatedAt || "");
    if (a > b) { Object.assign(local, r); changed = true; }
  });

  const m = payload.meta;
  if (m && m.updatedAt && String(m.updatedAt) > String(data.metaUpdatedAt)) {
    if (Array.isArray(m.columns) && m.columns.length) {
      data.columns = DEFAULT_COLUMNS.map(def => {
        const f = m.columns.find(c => c.key === def.key);
        return f ? { ...def, label:f.label || def.label, visible:f.visible !== false } : { ...def };
      });
    }
    if (m.settings) {
      if (typeof m.settings.lead === "number") data.settings.lead = m.settings.lead;
      if (typeof m.settings.reminders === "boolean") data.settings.reminders = m.settings.reminders;
    }
    data.metaUpdatedAt = m.updatedAt;
    changed = true;
  }
  return changed;
}

/* Les captures utilisent le même code d'espace que la synchro D1.
   Elles ne partent vers R2 que si le projet a la liaison TAF_CAPTURES
   (vérifié via /api/ping) ; sinon elles restent sur l'appareil. */
async function configurerCaptures() {
  if (!PJ() || !PJ().capturesSync) return;
  const s = PJ().capturesSync;
  if (!data.sync.enabled || !data.sync.space) {
    s.configurer({ espace:"" });
    majEtatCaptures();
    return;
  }
  let r2 = data.sync.r2 === true;          // hors ligne : dernier état connu
  try {
    const r = await fetch(API + "/ping", { cache:"no-store" });
    if (r.ok) { r2 = !!(await r.json()).r2; }
  } catch (e) { /* hors ligne */ }
  if (data.sync.r2 !== r2) { data.sync.r2 = r2; save(); }
  s.configurer({ url: API + "/captures", espace: r2 ? data.sync.space : "" });
  majEtatCaptures();
  if (r2) s.toutSynchroniser(live(), t => { touch(t); save(); queueSync(); }).then(majEtatCaptures);
}
function majEtatCaptures() {
  const line = $("#captures-state");
  if (!line || !PJ() || !PJ().capturesSync) return;
  const s = PJ().capturesSync;
  if (!data.sync.enabled) { line.textContent = ""; return; }
  if (!s.estActif()) {
    line.textContent = "Captures d'écran : sur cet appareil uniquement (aucun bucket R2 relié au projet, voir docs/CLOUDFLARE-R2.md).";
    return;
  }
  const attente = s.enAttente(live());
  line.textContent = attente
    ? `Captures d'écran : ${attente} en attente d'envoi vers R2.`
    : "Captures d'écran : disponibles sur tous vos appareils (Cloudflare R2).";
}

async function enableSync(passphrase) {
  const code = String(passphrase || "").trim();
  if (code.length < 8) { toast("Le code d'espace doit faire au moins 8 caractères.", "warn"); return false; }
  data.sync.space = await spaceHash(code);
  data.sync.enabled = true;
  touchMeta();
  save();
  await writeSpaceForWorker();
  await syncNow(false);
  configurerCaptures();
  return true;
}

function disableSync() {
  data.sync.enabled = false;
  data.sync.space = "";
  data.sync.lastAt = null;
  save();
  configurerCaptures();
  setSyncState("off");
  toast("Synchronisation désactivée. Les données restent sur cet appareil.", "ok");
}

/* Le service worker a besoin de l'espace pour composer la notification. */
async function writeSpaceForWorker() {
  if (!("caches" in window)) return;
  try {
    const c = await caches.open("pic-meta");
    await c.put("/__pic/space", new Response(data.sync.space || ""));
  } catch (e) { /* sans importance */ }
}

/* ============================================================
   Rappels poussés (Web Push)
   ============================================================ */
function b64ToBytes(base64) {
  const pad = "=".repeat((4 - base64.length % 4) % 4);
  const raw = atob((base64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, c => c.charCodeAt(0));
}

async function enablePush() {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
    toast("Ce navigateur ne gère pas les rappels poussés. Sur iPhone, ajoutez d'abord TAF à l'écran d'accueil.", "warn");
    return;
  }
  if (!data.sync.enabled) { toast("Activez d'abord la synchronisation : les rappels s'appuient dessus.", "warn"); return; }

  const perm = await Notification.requestPermission();
  if (perm !== "granted") { toast("Autorisation refusée. Les rappels resteront dans l'application.", "warn"); updatePushState(); return; }

  try {
    const reg = await navigator.serviceWorker.ready;
    const { publicKey } = await (await fetch(API + "/push/vapid")).json();
    if (!publicKey) throw new Error("clé serveur absente");

    const sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: b64ToBytes(publicKey)
    });
    const res = await fetch(API + "/push/subscribe", {
      method:"POST", headers:{ "Content-Type":"application/json" },
      body: JSON.stringify({ space:data.sync.space, subscription:sub.toJSON() })
    });
    if (!res.ok) throw new Error("enregistrement refusé");

    data.sync.pushEndpoint = sub.endpoint;
    save();
    await writeSpaceForWorker();
    toast("Rappels activés. Vous serez prévenu chaque matin, application fermée.", "ok");
  } catch (e) {
    toast("Activation impossible : " + (e.message || e), "warn");
  }
  updatePushState();
}

async function disablePush() {
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub) {
      await fetch(API + "/push/unsubscribe", {
        method:"POST", headers:{ "Content-Type":"application/json" },
        body: JSON.stringify({ endpoint: sub.endpoint })
      }).catch(() => {});
      await sub.unsubscribe();
    }
  } catch (e) { /* déjà parti */ }
  data.sync.pushEndpoint = null;
  save();
  updatePushState();
  toast("Rappels poussés désactivés.", "ok");
}

async function updatePushState() {
  const line = $("#push-state"), on = $("#btn-push-on"), off = $("#btn-push-off");
  if (!line) return;
  if (!("PushManager" in window)) {
    line.textContent = "Rappels poussés indisponibles ici. Sur iPhone, ajoutez TAF à l'écran d'accueil puis rouvrez ce réglage.";
    if (on) on.hidden = true; if (off) off.hidden = true;
    return;
  }
  let active = false;
  try {
    const reg = await navigator.serviceWorker.ready;
    active = !!(await reg.pushManager.getSubscription());
  } catch (e) { active = false; }
  line.textContent = active
    ? "Rappels actifs : une notification chaque matin si une échéance approche, même application fermée."
    : "Inactifs. Les rappels ne s'affichent que si TAF est ouvert.";
  if (on) on.hidden = active;
  if (off) off.hidden = !active;
}

/* ============================================================
   Synthèse REX par période
   ============================================================ */
function periodBounds(range) {
  const now = new Date();
  const y = now.getFullYear(), q = Math.floor(now.getMonth() / 3);
  const mk = (yy, mm, dd) => new Date(Date.UTC(yy, mm, dd)).toISOString().slice(0, 10);

  if (range === "q-current") return { from:mk(y, q * 3, 1), to:mk(y, q * 3 + 3, 0), label:`T${q + 1} ${y}` };
  if (range === "q-prev") {
    const pq = q === 0 ? 3 : q - 1, py = q === 0 ? y - 1 : y;
    return { from:mk(py, pq * 3, 1), to:mk(py, pq * 3 + 3, 0), label:`T${pq + 1} ${py}` };
  }
  if (range === "year") return { from:mk(y, 0, 1), to:mk(y, 12, 0), label:`Année ${y}` };
  return { from:"0000-01-01", to:"9999-12-31", label:"Depuis le début" };
}

function synthData(range) {
  const b = periodBounds(range);
  const list = archived().filter(t => {
    const d = String(t.archivedAt || "").slice(0, 10);
    return d && d >= b.from && d <= b.to;
  }).sort((x, y) => String(x.archivedAt).localeCompare(String(y.archivedAt)));

  const delays = list.map(leadTime).filter(v => v !== null);
  const groups = {};
  list.forEach(t => {
    const k = (t.collaboration || "").trim() || "Sans collaboration";
    (groups[k] = groups[k] || []).push(t);
  });

  return {
    bounds:b, list, groups,
    stats:{
      closes:list.length,
      avec:list.filter(t => (t.rex || "").trim()).length,
      collabs:Object.keys(groups).length,
      moyen:delays.length ? Math.round(delays.reduce((s, v) => s + v, 0) / delays.length) : null
    }
  };
}

let synthRange = "q-current";

function openSynth() {
  $("#synth-range").value = synthRange;
  renderSynth();
  $("#synth-backdrop").hidden = false;
  document.body.style.overflow = "hidden";
}
function closeSynth() {
  $("#synth-backdrop").hidden = true;
  document.body.style.overflow = "";
}

function renderSynth() {
  const d = synthData(synthRange);
  $("#synth-title").textContent = "Synthèse REX — " + d.bounds.label;
  const box = $("#synth-body");
  box.innerHTML = "";

  if (!d.list.length) {
    box.appendChild(el("p", { class:"synth-empty" },
      "Aucune tâche archivée sur cette période. Choisissez une période plus large."));
    $("#synth-print").disabled = true;
    return;
  }
  $("#synth-print").disabled = false;

  const stats = el("div", { class:"synth-stats" });
  [
    [d.stats.closes, "tâches closes"],
    [d.stats.avec + " / " + d.stats.closes, "REX rédigés"],
    [d.stats.collabs, "collaborations"],
    [d.stats.moyen === null ? "—" : d.stats.moyen + " j", "délai moyen"]
  ].forEach(([n, l]) => {
    const s = el("div", { class:"synth-stat" });
    s.appendChild(el("strong", {}, String(n)));
    s.appendChild(el("span", {}, l));
    stats.appendChild(s);
  });
  box.appendChild(stats);

  Object.entries(d.groups)
    .sort((a, b2) => b2[1].length - a[1].length)
    .forEach(([name, items]) => {
      const sec = el("section", { class:"synth-group" });
      const h = el("h3", { class:"synth-group-title" });
      h.append(name, el("span", { class:"synth-group-n" }, items.length + " tâche" + (items.length > 1 ? "s" : "")));
      sec.appendChild(h);
      items.forEach(t => {
        const it = el("article", { class:"synth-item" + ((t.rex || "").trim() ? "" : " is-void") });
        const head = el("div", { class:"synth-item-head" });
        head.appendChild(el("strong", {}, t.sujet || "Sans sujet"));
        head.appendChild(el("span", { class:"synth-when" },
          frDate(String(t.archivedAt).slice(0, 10)) + (leadTime(t) !== null ? " · " + leadTime(t) + " j" : "")));
        it.appendChild(head);
        if (t.objectif) it.appendChild(el("p", { class:"synth-obj" }, labelOf("objectif") + " : " + t.objectif));
        it.appendChild(el("p", { class:"synth-rex" },
          (t.rex || "").trim() || "REX non rédigé."));
        if (PJ() && PJ().rexCaptures.aDesCapturesRex(t)) {
          const slot = el("div", { class:"rex-captures" });
          it.appendChild(slot);
          PJ().rexCaptures.affichage(t).then(b => slot.appendChild(b));
        }
        sec.appendChild(it);
      });
      box.appendChild(sec);
    });
}

/* ============================================================
   Navigation & événements
   ============================================================ */
/* ============================================================
   Exporter et imprimer — une seule fenêtre pour tous les documents
   ============================================================ */
const EXPORT_DOCS = [
  { k:"liste", title:"Liste des tâches", desc:"Le tableau, groupé par statut", fmts:["pdf", "csv"], land:true,
    ico:'<rect x="3" y="4" width="18" height="16"/><path d="M3 9h18M7 13h10M7 16.5h7"/>' },
  { k:"cal",   title:"Calendrier du mois", desc:"Les échéances d'un mois, à afficher ou à emporter", fmts:["pdf"], land:true,
    ico:'<rect x="3" y="5" width="18" height="16"/><path d="M3 10h18M8 3v4M16 3v4M7 14h3M14 14h3M7 17.5h3"/>' },
  { k:"frise", title:"Frise chronologique", desc:"Le planning des tâches, de la création à l'échéance", fmts:["pdf"], land:true,
    ico:'<path d="M3 4v16"/><rect x="5" y="6" width="9" height="3"/><rect x="9" y="11" width="11" height="3"/><rect x="6" y="16" width="7" height="3"/>' },
  { k:"bord",  title:"Tableau de bord", desc:"Chiffres clés, graphiques, échéances", fmts:["pdf"], land:true,
    ico:'<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>' },
  { k:"synth", title:"Synthèse REX", desc:"Les retours d'expérience d'une période", fmts:["pdf"], land:false,
    ico:'<path d="M5 3h10l4 4v14H5z"/><path d="M15 3v4h4M8 12h8M8 15.5h8M8 19h5"/>' },
  { k:"fiche", title:"Fiche tâche", desc:"Une tâche, pour un point ou une réunion", fmts:["pdf"], land:false,
    ico:'<rect x="5" y="3" width="14" height="18"/><path d="M8 7h8M8 10.5h8M8 14h4"/><rect x="8" y="16.5" width="2.5" height="2.5"/>' },
  { k:"sauv",  title:"Sauvegarde complète", desc:"Tout TAF dans un seul fichier, images comprises", fmts:["json"], land:false,
    ico:'<path d="M12 3v12M7 10l5 5 5-5M4 17v4h16v-4"/>' }
];
const exp = {
  doc:"liste", fmt:"pdf", tache:null,
  liste:{ filtres:true, grouper:true, notes:true, blancs:true, unePage:true },
  cal:{ mois:null, filtres:true, archives:false, sansDate:true },
  frise:{ periode:"auto", filtres:true, grouper:true, archives:false },
  bord:{ prochaines:true, points:false },
  synth:{ contexte:true, journal:true, vides:true, captures:true, unePage:true },
  fiche:{ reunion:true, journal:true, pj:true },
  sauv:{ actives:true, archives:true, images:true }
};

function openExport(doc, tacheId) {
  if (doc) exp.doc = doc;
  if (tacheId) exp.tache = tacheId;
  if (doc === "cal") exp.cal.mois = calMois || todayISO().slice(0, 7);
  renderExport();
  $("#export-backdrop").hidden = false;
  document.body.style.overflow = "hidden";
  const on = $("#export-docs .doc.is-on");
  if (on) on.focus();
}
function closeExport() {
  $("#export-backdrop").hidden = true;
  if ($("#sheet-backdrop").hidden && $("#cfg-backdrop").hidden && $("#synth-backdrop").hidden) document.body.style.overflow = "";
}
/* Document proposé selon l'endroit où l'on se trouve */
function docParDefaut() {
  if (!$("#sheet-backdrop").hidden && sheetId) return "fiche";
  if (view === "bord") return "bord";
  if (view === "archives") return "synth";
  const v = data.settings.vue || "liste";
  return v === "calendrier" ? "cal" : v === "frise" ? "frise" : "liste";
}

function renderExport() {
  const cur = EXPORT_DOCS.find(d => d.k === exp.doc) || EXPORT_DOCS[0];
  if (!cur.fmts.includes(exp.fmt)) exp.fmt = cur.fmts[0];
  const svg = path => `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;

  /* Liste des documents */
  const docs = $("#export-docs");
  docs.innerHTML = "";
  EXPORT_DOCS.forEach(d => {
    const b = el("button", { type:"button", class:"doc" + (d.k === cur.k ? " is-on" : ""), "aria-pressed": String(d.k === cur.k) });
    const ic = el("span", { class:"doc-ico" });
    ic.innerHTML = svg(d.ico);
    const t = el("span", { class:"doc-txt" });
    t.append(el("span", { class:"dt" }, d.title), el("span", { class:"dd" }, d.desc));
    b.append(ic, t);
    b.addEventListener("click", () => {
      exp.doc = d.k;
      if (d.k === "cal" && !exp.cal.mois) exp.cal.mois = calMois || todayISO().slice(0, 7);
      renderExport(); $("#export-docs .doc.is-on").focus();
    });
    docs.appendChild(b);
  });

  /* Format */
  const box = $("#export-opts");
  box.innerHTML = "";
  const fmtWrap = el("div");
  fmtWrap.appendChild(el("span", { class:"lbl" }, "Format"));
  const FL = { pdf:"PDF", csv:"CSV (Excel)", json:"JSON" };
  const formatPage = cur.land ? "A4 paysage" : "A4 portrait";
  if (cur.fmts.length > 1) {
    const grp = el("div", { class:"seg-group", role:"group", "aria-label":"Format" });
    cur.fmts.forEach(f => {
      const b = el("button", { type:"button", class:"seg", "aria-pressed": String(f === exp.fmt) }, FL[f] + (f === "pdf" ? " · " + formatPage : ""));
      b.addEventListener("click", () => { exp.fmt = f; renderExport(); });
      grp.appendChild(b);
    });
    fmtWrap.appendChild(grp);
  } else {
    fmtWrap.appendChild(el("span", { class:"fmt-chip" }, FL[exp.fmt] + (exp.fmt === "pdf" ? " · " + formatPage : "")));
  }
  const NOTES = {
    pdf:"Couleurs de la charte Orange, imprimées telles quelles. Pour un fichier, choisissez « Enregistrer au format PDF » dans la fenêtre d'impression.",
    csv:"Point-virgule, accents conservés : s'ouvre directement dans Excel.",
    json:"Pour sauvegarder, changer d'appareil ou repartir de zéro sans rien perdre."
  };
  fmtWrap.appendChild(el("p", { class:"export-note" }, NOTES[exp.fmt]));
  box.appendChild(fmtWrap);

  /* Options */
  const opts = el("div", { class:"export-optlist" });
  const o = exp[cur.k];
  const titre = t => opts.appendChild(el("span", { class:"lbl", style:"margin:0" }, t));
  const chk = (key, label, small) => {
    const l = el("label", { class:"opt" });
    const c = el("input", { type:"checkbox" });
    c.checked = !!o[key];
    c.addEventListener("change", () => { o[key] = c.checked; majApercu(); });
    const t = el("span", {}, label);
    if (small) t.appendChild(el("small", {}, small));
    l.append(c, t);
    opts.appendChild(l);
    return c;
  };
  const choix = (label, options, val, onChange) => {
    const l = el("label", { class:"opt-sel" });
    l.appendChild(el("span", { class:"lbl" }, label));
    const sel = el("select", { class:"sel" });
    options.forEach(op => { if (op.groupe) sel.appendChild(op.groupe); else { const e = el("option", { value:op[0] }, op[1]); if (op[0] === val) e.selected = true; sel.appendChild(e); } });
    sel.addEventListener("change", () => { onChange(sel.value); majApercu(); });
    l.appendChild(sel);
    opts.appendChild(l);
    return sel;
  };
  const f = filtresTexte();
  const filtreInfo = n => `${n} · ${f.length ? f.join(", ") : "aucun filtre en cours"}`;

  if (cur.k === "liste") {
    titre("Contenu");
    chk("filtres", "Appliquer les filtres actifs", filtreInfo(P.s(filteredActives().length, "ligne")));
    if (exp.fmt === "pdf") {
      chk("grouper", "Grouper par statut");
      chk("notes", "Inclure les notes en attente");
      chk("blancs", "Lignes vides pour compléter à la main", "Autant que la page le permet");
      chk("unePage", "Tenir sur une seule page", "Le texte est réduit si besoin");
    }
  } else if (cur.k === "cal") {
    const base = new Date();
    const moisOpts = [];
    for (let i = -3; i <= 9; i++) {
      const d = new Date(base.getFullYear(), base.getMonth() + i, 1);
      moisOpts.push([isoLocal(d).slice(0, 7), MOIS[d.getMonth()].replace(/^./, c => c.toUpperCase()) + " " + d.getFullYear()]);
    }
    if (!moisOpts.some(m => m[0] === o.mois)) {
      const [yy, mm] = o.mois.split("-").map(Number);
      moisOpts.unshift([o.mois, MOIS[mm - 1].replace(/^./, c => c.toUpperCase()) + " " + yy]);
    }
    choix("Mois", moisOpts, o.mois, v => { o.mois = v; });
    titre("Contenu");
    chk("filtres", "Appliquer les filtres actifs", f.length ? f.join(", ") : "Aucun filtre en cours");
    chk("sansDate", "Lister les tâches sans échéance", "Sous le calendrier, pour les planifier à la main");
    chk("archives", "Inclure les tâches archivées", "Au jour de leur clôture, barrées");
  } else if (cur.k === "frise") {
    choix("Période", [["auto", "Toutes les tâches"], ["4m", "4 mois autour d'aujourd'hui"], ["6m", "6 mois à partir du mois dernier"], ["12m", "12 mois à partir du mois dernier"]],
      o.periode, v => { o.periode = v; });
    titre("Contenu");
    chk("filtres", "Appliquer les filtres actifs", f.length ? f.join(", ") : "Aucun filtre en cours");
    chk("grouper", "Grouper par statut");
    chk("archives", "Inclure les tâches archivées", "De la création à la clôture, en vert");
  } else if (cur.k === "bord") {
    titre("Contenu");
    chk("prochaines", "Liste des prochaines échéances");
    chk("points", "Ajouter un encart « Points à remonter »", "Lignes vides pour un entretien ou une réunion");
  } else if (cur.k === "synth") {
    choix("Période", [["q-current", "Trimestre en cours"], ["q-prev", "Trimestre précédent"], ["year", "Année en cours"], ["all", "Depuis le début"]],
      synthRange, v => { synthRange = v; });
    titre("Contenu");
    chk("contexte", "Rappeler la tâche entière", "Objectif, action et commentaire au-dessus du REX");
    chk("journal", "Inclure le journal de bord");
    chk("vides", "Signaler les REX non rédigés", "Avec des lignes pour les compléter");
    if (PJ()) chk("captures", "Captures avant / après");
    chk("unePage", "Tenir sur une seule page", "Décochez pour une synthèse longue, sur plusieurs pages");
  } else if (cur.k === "fiche") {
    const liste = actives().concat(archived());
    if (!exp.tache || !liste.some(t => t.id === exp.tache)) exp.tache = liste.length ? liste[0].id : null;
    const grpA = el("optgroup", { label:"En cours" }), grpR = el("optgroup", { label:"Archivées" });
    liste.forEach(t => {
      const op = el("option", { value:t.id }, t.sujet || "Sans sujet");
      if (t.id === exp.tache) op.selected = true;
      (t.archived ? grpR : grpA).appendChild(op);
    });
    choix("Tâche", [grpA.children.length ? { groupe:grpA } : null, grpR.children.length ? { groupe:grpR } : null].filter(Boolean), exp.tache, v => { exp.tache = v; });
    titre("Contenu");
    chk("reunion", "Zone de notes de réunion", "Décisions et suite à donner, à remplir à la main");
    chk("journal", "Inclure le journal de bord");
    if (PJ()) chk("pj", "Liens et captures d'écran", "Adresses complètes et vignettes");
  } else if (cur.k === "sauv") {
    titre("Contenu");
    chk("actives", "Tâches actives et notes en attente");
    chk("archives", "Archives et REX");
    if (PJ()) {
      const e = PJ().sauvegarde.estimer({ taches: live() });
      chk("images", "Inclure les images", e.images ? `Captures d'écran · ${e.images} image(s), environ ${PJ().images.formaterPoids(e.octets)}` : "Aucune capture pour l'instant");
    }
    const rb = el("div", { class:"restore-box" });
    rb.append(el("strong", {}, "Restaurer une sauvegarde"),
      el("span", {}, "Les tâches déjà présentes sont conservées : seules les plus récentes ou les manquantes sont reprises."));
    const btn = el("button", { type:"button", class:"ghost-btn", style:"height:40px;margin-top:6px;font-size:14px" }, "Choisir un fichier…");
    btn.addEventListener("click", () => $("#file-import").click());
    rb.appendChild(btn);
    opts.appendChild(rb);
  }
  box.appendChild(opts);
  majApercu();

  function majApercu() {
    const pv = $("#export-pv");
    pv.className = "pv-page " + (cur.k === "sauv" ? "pv-file" : cur.land ? "pv-land" : "pv-port");
    pv.innerHTML = apercuDoc(cur.k);
    let info = "";
    if (cur.k === "liste") {
      const n = exp.liste.filtres ? filteredActives().length : actives().length;
      info = exp.fmt === "csv" ? `Fichier .csv · ${P.s(exp.liste.filtres ? n : live().length, "ligne")}` : `A4 paysage · ${P.s(n, "ligne")}` + (exp.liste.unePage ? " · 1 page" : "");
    } else if (cur.k === "cal") {
      const [yy, mm] = exp.cal.mois.split("-").map(Number);
      info = "A4 paysage · " + MOIS[mm - 1] + " " + yy + " · 1 page";
    } else if (cur.k === "frise") {
      const n = (exp.frise.filtres ? filteredActives() : actives()).length + (exp.frise.archives ? archived().length : 0);
      info = `A4 paysage · ${P.s(n, "tâche")} · 1 page`;
    } else if (cur.k === "bord") info = "A4 paysage · 1 page";
    else if (cur.k === "synth") info = `A4 portrait · ${P.s(synthData(synthRange).list.length, "tâche close")}` + (exp.synth.unePage ? " · 1 page" : "");
    else if (cur.k === "fiche") info = exp.tache ? "A4 portrait · 1 page" : "Aucune tâche à imprimer";
    else info = "Fichier .json · à garder en lieu sûr";
    $("#export-info").textContent = info;
    const go = $("#export-go");
    go.textContent = exp.fmt === "csv" ? "Télécharger le CSV" : exp.fmt === "json" ? "Télécharger la sauvegarde" : "Imprimer / PDF";
    go.disabled = cur.k === "fiche" && !exp.tache;
  }
}

/* Aperçu miniature, fidèle à la mise en page de chaque document */
function apercuDoc(k) {
  if (k === "sauv") return `<div class="pv-json"><b>{ }</b><span>JSON</span></div>`;
  const tete = `<div class="pv-head"><i class="pv-logo"></i><span class="pv-tt"><b></b><em></em></span><i class="pv-majin"></i></div>`;
  const ligne = (w, c) => `<div class="pv-row">${c ? `<i class="pv-ck"></i>` : ""}<span style="width:${w}%"></span></div>`;
  let corps = "";
  if (k === "liste") {
    const o = exp.liste;
    const list = o.filtres ? filteredActives() : actives();
    const grp = STATUT_ORDER.map(st => ({ st, n: list.filter(t => (t.statut || "en-cours") === st).length })).filter(g => g.n);
    let rows = 0;
    const MAX = 11;
    if (o.grouper) grp.forEach(g => {
      if (rows >= MAX) return;
      corps += `<div class="pv-grp"><i style="background:${PCOUL[g.st]}"></i><span></span></div>`;
      for (let i = 0; i < Math.min(g.n, 4) && rows < MAX; i++, rows++) corps += ligne(55 + (i * 17) % 40, true);
    });
    else for (let i = 0; i < Math.min(list.length, MAX); i++, rows++) corps += ligne(55 + (i * 17) % 40, true);
    if (o.blancs) for (let i = rows; i < MAX; i++) corps += `<div class="pv-row pv-blank"><i class="pv-ck"></i></div>`;
    if (o.notes && notes().length) corps += `<div class="pv-notes"></div>`;
  } else if (k === "cal") {
    const [y, m] = exp.cal.mois.split("-").map(Number);
    const dec = (new Date(y, m - 1, 1).getDay() + 6) % 7;
    const nbJ = new Date(y, m, 0).getDate();
    const sem = Math.ceil((dec + nbJ) / 7);
    const deb = isoLocal(new Date(y, m - 1, 1 - dec));
    const src = exp.cal.filtres ? filteredActives() : actives();
    const parJour = {};
    src.filter(t => t.echeance).forEach(t => (parJour[t.echeance] = parJour[t.echeance] || []).push(PCOUL[t.statut || "en-cours"]));
    if (exp.cal.archives) archived().forEach(t => (parJour[String(t.archivedAt).slice(0, 10)] = parJour[String(t.archivedAt).slice(0, 10)] || []).push(PCOUL.archivee));
    let g = `<div class="pv-cal">`;
    for (let i = 0; i < sem * 7; i++) {
      const iso = ajoutJours(deb, i);
      const c = parJour[iso] || [];
      g += `<span class="${i % 7 > 4 ? "is-we" : ""}${iso.slice(0, 7) !== exp.cal.mois ? " is-other" : ""}${iso === todayISO() ? " is-today" : ""}">${
        c.slice(0, 3).map(col => `<i style="background:${col}"></i>`).join("")}</span>`;
    }
    corps = g + `</div>` + (exp.cal.sansDate ? `<div class="pv-row" style="margin-top:3px"><span style="width:60%"></span></div>` : "");
  } else if (k === "frise") {
    const src = (exp.frise.filtres ? filteredActives() : actives()).slice(0, 12);
    let r = `<div class="pv-frise"><i class="pv-now"></i>`;
    let groupe = "";
    src.forEach((t, i) => {
      const st = t.statut || "en-cours";
      if (exp.frise.grouper && st !== groupe) { groupe = st; r += `<div class="pv-fgrp"><i style="background:${PCOUL[st]}"></i><span></span></div>`; }
      const l = 4 + (i * 13) % 30, w = 18 + (i * 23) % 45;
      r += `<div class="pv-frow"><span class="pv-flab"></span><span class="pv-ftrack"><i style="left:${l}%;width:${w}%;background:${t.echeance ? PCOUL[st] : "transparent"};${t.echeance ? "" : "box-shadow:inset 0 0 0 1px " + PCOUL[st]}"></i></span></div>`;
    });
    if (exp.frise.archives) r += `<div class="pv-frow"><span class="pv-flab"></span><span class="pv-ftrack"><i style="left:2%;width:30%;background:#50BE87"></i></span></div>`;
    corps = r + `</div>`;
  } else if (k === "bord") {
    corps = `<div class="pv-kpis">${["", "is-late", "", "is-blocked", "", "is-rate"].map(c => `<i class="${c}"></i>`).join("")}</div>
      <div class="pv-g3">
        <div class="pv-panel"><div class="pv-vbars">${[30, 55, 40, 80, 70, 95].map(h => `<i style="height:${h}%"></i>`).join("")}</div></div>
        <div class="pv-panel">${[70, 40, 90, 55].map(w => `<div class="pv-hbar"><i style="width:${w}%"></i></div>`).join("")}</div>
        <div class="pv-panel">${[[60, 30], [45, 20], [30, 25], [25, 10]].map(([a, b]) => `<div class="pv-hbar"><i style="width:${a}%"></i><i class="is-done" style="width:${b}%"></i></div>`).join("")}</div>
      </div>` +
      (exp.bord.prochaines || exp.bord.points ? `<div class="pv-g2">${exp.bord.prochaines ? `<div class="pv-panel">${[70, 85, 60, 75].map(w => ligne(w, false)).join("")}</div>` : ""}${exp.bord.points ? `<div class="pv-panel pv-dots"></div>` : ""}</div>` : "");
  } else if (k === "synth") {
    const col = () => `<div class="pv-col"><div class="pv-ghead"></div>${ligne(80)}<div class="pv-rex"></div>${ligne(70)}<div class="pv-rex"></div>${exp.synth.vides ? `<div class="pv-rexvide"></div>` : ""}</div>`;
    corps = `<div class="pv-kpis pv-k4">${"<i></i>".repeat(4)}</div><div class="pv-cols">${col()}${col()}</div>`;
  } else if (k === "fiche") {
    corps = `<div class="pv-meta">${"<i></i>".repeat(6)}</div>${[["90", true], ["75"], ["85"]].map(([w]) => `<div class="pv-sec"></div>${ligne(w)}`).join("")}` +
      (exp.fiche.journal ? `<div class="pv-sec"></div>${ligne(60)}` : "") +
      (exp.fiche.pj ? `<div class="pv-two"><span></span><span class="pv-img"></span></div>` : "") +
      (exp.fiche.reunion ? `<div class="pv-meeting"><b></b><i></i><i></i><i></i></div>` : "");
  }
  return tete + `<div class="pv-body">${corps}</div><div class="pv-foot"></div>`;
}

function runExport() {
  const d = exp.doc;
  if (d === "liste" && exp.fmt === "csv") { exportCSV({ filtres:exp.liste.filtres }); closeExport(); return; }
  if (d === "sauv") { exportSauvegarde(exp.sauv); closeExport(); return; }
  closeExport();
  if (d === "liste") doPrint("taches", exp.liste);
  else if (d === "cal") doPrint("calendrier", { ...exp.cal });
  else if (d === "frise") doPrint("frise", { ...exp.frise });
  else if (d === "bord") doPrint("bord", exp.bord);
  else if (d === "synth") doPrint("synthese", { ...exp.synth, range:synthRange });
  else if (d === "fiche") doPrint("fiche", { ...exp.fiche, tache: data.tasks.find(t => t.id === exp.tache) });
}

/* Sauvegarde JSON au format habituel, avec les images si demandé */
function exportSauvegarde(o) {
  const garde = t => t.deleted || (t.kind === "note" ? o.actives : t.archived ? o.archives : o.actives);
  const copie = { ...data, tasks: data.tasks.filter(garde) };
  const nom = `pic-majin-${todayISO()}.json`;
  if (!(o.images && PJ())) {
    download(nom, JSON.stringify(copie, null, 2), "application/json");
    toast("Sauvegarde exportée.", "ok");
    return;
  }
  toast("Préparation de la sauvegarde avec les images…", "ok");
  PJ().sauvegarde.collecterImages(copie.tasks.filter(t => !t.deleted)).then(r => {
    download(nom, JSON.stringify({ ...copie, images:r.images }), "application/json");
    toast(`Sauvegarde exportée avec ${r.nombre} image(s)` + (r.manquantes ? ` · ${r.manquantes} introuvable(s) sur cet appareil` : "") + ".",
      r.manquantes ? "warn" : "ok");
  }, () => toast("Lecture des images impossible : sauvegarde annulée.", "warn"));
}

/* ============================================================
   Thème clair / sombre
   ============================================================ */
const mqSombre = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
function themeEffectif() {
  if (MAJIN) return MAJIN.theme();      // la vignette suit l'habillage choisi dans MAJIN
  const s = data.settings.theme || "auto";
  return (s === "sombre" || (s === "auto" && mqSombre && mqSombre.matches)) ? "dark" : "light";
}
function applyTheme() {
  const th = themeEffectif();
  document.documentElement.setAttribute("data-theme", th);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", th === "dark" ? "#000000" : "#FF7900");
  const b = $("#btn-theme");
  if (b) {
    const lib = th === "dark" ? "Passer en mode clair" : "Passer en mode sombre";
    b.innerHTML = th === "dark" ? ICO.sun : ICO.moon;
    b.title = lib; b.setAttribute("aria-label", lib);
  }
  const sel = $("#cfg-theme");
  if (sel) sel.value = data.settings.theme || "auto";
}
if (mqSombre && mqSombre.addEventListener) {
  mqSombre.addEventListener("change", () => { if ((data.settings.theme || "auto") === "auto") applyTheme(); });
}

/* Liste / calendrier / frise */
/* ============================================================
   Utilitaires de dates (heure locale, jamais toISOString)
   ============================================================ */
const isoLocal = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const dateDe = iso => { const p = String(iso).split("-").map(Number); return new Date(p[0], p[1] - 1, p[2]); };
const ajoutJours = (iso, n) => { const d = dateDe(iso); d.setDate(d.getDate() + n); return isoLocal(d); };
const ecartJours = (a, b) => Math.round((dateDe(b) - dateDe(a)) / 864e5);
const debutTache = t => t.date || String(t.createdAt || "").slice(0, 10) || todayISO();
function dateLongue(iso) {
  const d = dateDe(iso);
  const j = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"][d.getDay()];
  return j + " " + d.getDate() + " " + MOIS[d.getMonth()] + " " + d.getFullYear();
}
/* Archives soumises aux mêmes filtres que la liste (sauf statut et échéance) */
function archivesFiltrees() {
  return archived().filter(t => matches(t, filters.q) &&
    (!filters.collab || (t.collaboration || "") === filters.collab) &&
    (!filters.tag || (t.tags || []).includes(filters.tag)));
}
/* Changement d'échéance par glisser-déposer, avec annulation */
function deplacerEcheance(id, iso) {
  const t = data.tasks.find(x => x.id === id);
  if (!t || t.archived || t.echeance === iso) return;
  const avant = t.echeance || "";
  t.echeance = iso; t.notifiedFor = undefined;
  touch(t); save(); queueSync(); renderView(); renderBoard();
  toast(`« ${t.sujet || "Tâche"} » : échéance le ${frDate(iso)}.`, "ok", "Annuler", () => {
    t.echeance = avant; touch(t); save(); queueSync(); renderView(); renderBoard();
  });
}

/* Décaler une tâche entière : la création et l'échéance bougent ensemble, la durée reste la même */
function decalerTache(id, jours) {
  const t = data.tasks.find(x => x.id === id);
  if (!t || t.archived || !t.echeance || !jours) return;
  const avant = { date:t.date, echeance:t.echeance };
  t.date = ajoutJours(debutTache(t), jours);
  t.echeance = ajoutJours(t.echeance, jours);
  t.notifiedFor = undefined;
  touch(t); save(); queueSync(); renderView(); renderBoard();
  toast(`« ${t.sujet || "Tâche"} » décalée de ${jours > 0 ? "+" : ""}${jours} j : du ${frDate(t.date)} au ${frDate(t.echeance)}.`, "ok", "Annuler", () => {
    t.date = avant.date; t.echeance = avant.echeance; touch(t); save(); queueSync(); renderView(); renderBoard();
  });
}

/* ============================================================
   Vue calendrier — les tâches posées sur leur échéance
   ============================================================ */
let calMois = null;     // "AAAA-MM" affiché
let calJour = null;     // jour sélectionné "AAAA-MM-JJ"

function renderCalendrier() {
  const box = $("#cal-board");
  if (!box) return;
  const today = todayISO();
  if (!calMois) calMois = today.slice(0, 7);
  if (!calJour) calJour = today;
  $("#empty-taches").hidden = true;

  const [y, m] = calMois.split("-").map(Number);
  const premier = new Date(y, m - 1, 1);
  const decalage = (premier.getDay() + 6) % 7;            // lundi en premier
  const nbJours = new Date(y, m, 0).getDate();
  const semaines = Math.ceil((decalage + nbJours) / 7);
  const debut = isoLocal(new Date(y, m - 1, 1 - decalage));

  const actives = filteredActives();
  const parJour = {};
  const ajout = (iso, item) => (parJour[iso] = parJour[iso] || []).push(item);
  actives.filter(t => t.echeance).forEach(t => ajout(t.echeance, { t, arch:false }));
  if (data.settings.calArchives) archivesFiltrees().forEach(t => ajout(String(t.archivedAt).slice(0, 10), { t, arch:true }));
  const rang = it => it.arch ? 9 : STATUT_ORDER.indexOf(it.t.statut || "en-cours");
  Object.values(parJour).forEach(l => l.sort((a, b) => rang(a) - rang(b) || String(a.t.sujet).localeCompare(String(b.t.sujet), "fr")));
  const sansDate = actives.filter(t => !t.echeance);
  const dansLeMois = Object.keys(parJour).filter(k => k.slice(0, 7) === calMois)
    .reduce((n, k) => n + parJour[k].filter(i => !i.arch).length, 0);

  box.innerHTML = "";

  /* Barre de navigation */
  const bar = el("div", { class:"cal-bar" });
  const prev = el("button", { type:"button", class:"ibtn", "data-cal":"prev", "aria-label":"Mois précédent", title:"Mois précédent" }, "‹");
  const next = el("button", { type:"button", class:"ibtn", "data-cal":"next", "aria-label":"Mois suivant", title:"Mois suivant" }, "›");
  const titre = el("h2", { class:"cal-titre", "aria-live":"polite" }, MOIS[m - 1].replace(/^./, c => c.toUpperCase()) + " " + y);
  const auj = el("button", { type:"button", class:"ghost-btn cal-auj", "data-cal":"today" }, "Aujourd'hui");
  const nb = el("span", { class:"cal-nb" }, dansLeMois + (dansLeMois > 1 ? " échéances ce mois-ci" : " échéance ce mois-ci"));
  const arch = el("label", { class:"opt cal-opt" });
  const ck = el("input", { type:"checkbox", "data-cal":"arch" });
  ck.checked = !!data.settings.calArchives;
  arch.append(ck, el("span", {}, "Afficher les tâches archivées"));
  bar.append(prev, titre, next, auj, nb, el("span", { class:"spacer" }), arch);
  box.appendChild(bar);

  /* Grille du mois */
  const grille = el("div", { class:"cal-grid", role:"grid", "aria-label":"Calendrier des échéances" });
  const tete = el("div", { class:"cal-row cal-head", role:"row" });
  JOURS.forEach((j, i) => tete.appendChild(el("div", { class:"cal-dow" + (i > 4 ? " is-we" : ""), role:"columnheader" }, j)));
  grille.appendChild(tete);

  for (let w = 0; w < semaines; w++) {
    const row = el("div", { class:"cal-row", role:"row" });
    for (let i = 0; i < 7; i++) {
      const iso = ajoutJours(debut, w * 7 + i);
      const items = parJour[iso] || [];
      const autreMois = iso.slice(0, 7) !== calMois;
      const cell = el("div", {
        class:"cal-day" + (autreMois ? " is-other" : "") + (i > 4 ? " is-we" : "") +
              (iso === today ? " is-today" : "") + (iso === calJour ? " is-sel" : "") + (iso < today ? " is-past" : ""),
        role:"gridcell", "data-day":iso, "aria-selected": String(iso === calJour)
      });
      const num = el("button", { type:"button", class:"cal-num", "data-sel":iso,
        "aria-label":dateLongue(iso) + (items.length ? " · " + items.length + " tâche" + (items.length > 1 ? "s" : "") : ""),
        title:"Double-clic : nouvelle tâche pour ce jour" }, String(dateDe(iso).getDate()));
      cell.appendChild(num);
      const MAX = 3;
      items.slice(0, MAX).forEach(it => cell.appendChild(puceCalendrier(it, today)));
      if (items.length > MAX) {
        cell.appendChild(el("button", { type:"button", class:"cal-more", "data-sel":iso }, "+ " + (items.length - MAX) + " autre" + (items.length - MAX > 1 ? "s" : "")));
      }
      /* Sur téléphone : des carrés de couleur à la place des intitulés */
      if (items.length) {
        const dots = el("span", { class:"cal-dots", "aria-hidden":"true" });
        items.slice(0, 4).forEach(it => {
          const d = el("i");
          d.style.background = it.arch ? "var(--o-green)" : STATUTS[it.t.statut || "en-cours"].color;
          dots.appendChild(d);
        });
        cell.appendChild(dots);
      }
      row.appendChild(cell);
    }
    grille.appendChild(row);
  }
  box.appendChild(grille);

  /* Sous la grille : le jour choisi et les tâches sans échéance */
  const bas = el("div", { class:"cal-bottom" });

  const jour = el("section", { class:"panel cal-panel", "aria-labelledby":"cal-jour-t" });
  const hj = el("div", { class:"cal-panel-head" });
  const hjt = el("div");
  const itemsJour = parJour[calJour] || [];
  hjt.append(el("h3", { class:"ptitle", id:"cal-jour-t" }, dateLongue(calJour).replace(/^./, c => c.toUpperCase())),
             el("p", { class:"psub" }, itemsJour.length ? itemsJour.length + " tâche" + (itemsJour.length > 1 ? "s" : "") : "Aucune tâche ce jour-là"));
  hj.append(hjt, el("button", { type:"button", class:"ghost-btn", "data-cal":"new" }, "+ Tâche pour ce jour"));
  jour.appendChild(hj);
  const ul = el("ul", { class:"cal-list" });
  itemsJour.forEach(it => ul.appendChild(ligneCalendrier(it.t, it.arch, today)));
  jour.appendChild(ul);
  bas.appendChild(jour);

  const sd = el("section", { class:"panel cal-panel cal-nodate", "data-nodate":"1", "aria-labelledby":"cal-sd-t" });
  const hs = el("div");
  hs.append(el("h3", { class:"ptitle", id:"cal-sd-t" }, "Sans échéance · " + sansDate.length),
            el("p", { class:"psub" }, "Glissez une tâche sur un jour pour lui donner une échéance"));
  sd.appendChild(hs);
  const ul2 = el("ul", { class:"cal-list" });
  sansDate.forEach(t => ul2.appendChild(ligneCalendrier(t, false, today, true)));
  if (!sansDate.length) ul2.appendChild(el("li", { class:"cfg-note", style:"border:0" }, "Toutes les tâches filtrées ont une échéance."));
  sd.appendChild(ul2);
  bas.appendChild(sd);
  box.appendChild(bas);
}

function puceCalendrier(it, today) {
  const t = it.t;
  const st = t.statut || "en-cours";
  const late = !it.arch && t.echeance < today;
  const b = el("button", {
    type:"button", class:"cal-chip" + (it.arch ? " is-arch" : "") + (late ? " is-late" : ""),
    "data-open":t.id, draggable: it.arch ? "false" : "true",
    title:(t.sujet || "Sans sujet") + (t.collaboration ? " · " + t.collaboration : "") +
          (it.arch ? " · archivée" : " · " + STATUTS[st].label + (late ? " · en retard" : ""))
  });
  b.style.setProperty("--chip", it.arch ? "var(--o-green)" : STATUTS[st].color);
  b.appendChild(el("span", { class:"cal-chip-t" }, t.sujet || "Sans sujet"));
  return b;
}

function ligneCalendrier(t, arch, today, glissable) {
  const li = el("li");
  const b = el("button", { type:"button", class:"cal-line", "data-open":t.id, draggable: glissable ? "true" : "false" });
  const sq = el("span", { class:"grp-sq", "aria-hidden":"true" });
  sq.style.background = arch ? "var(--o-green)" : STATUTS[t.statut || "en-cours"].color;
  const txt = el("span", { class:"cal-line-t" });
  txt.append(el("span", { class:"cal-line-s" }, t.sujet || "Sans sujet"),
             el("span", { class:"cal-line-c" }, [t.collaboration, arch ? "archivée" : STATUTS[t.statut || "en-cours"].label].filter(Boolean).join(" · ")));
  b.append(sq, txt);
  if (!arch && t.echeance && t.echeance < today) b.appendChild(el("span", { class:"rel rel-late" }, ecartJours(t.echeance, today) + " j de retard"));
  if (PJ() && aDesPJ(t)) b.appendChild(PJ().piecesJointes.indicateurs(t));
  li.appendChild(b);
  return li;
}

function wireCalendrier() {
  const box = $("#cal-board");
  box.addEventListener("click", e => {
    const c = e.target.closest("[data-cal]");
    if (c && c.dataset.cal !== "arch") {
      const [y, m] = calMois.split("-").map(Number);
      if (c.dataset.cal === "prev") calMois = isoLocal(new Date(y, m - 2, 1)).slice(0, 7);
      else if (c.dataset.cal === "next") calMois = isoLocal(new Date(y, m, 1)).slice(0, 7);
      else if (c.dataset.cal === "today") { calJour = todayISO(); calMois = calJour.slice(0, 7); }
      else if (c.dataset.cal === "new") { newTask({ echeance: calJour }); return; }
      renderCalendrier();
      return;
    }
    const o = e.target.closest("[data-open]");
    if (o) { openSheet(o.dataset.open); return; }
    const sel = e.target.closest("[data-sel]") || e.target.closest(".cal-day");
    if (sel) {
      const iso = sel.dataset.sel || sel.dataset.day;
      calJour = iso;
      if (iso.slice(0, 7) !== calMois) calMois = iso.slice(0, 7);
      renderCalendrier();
      const f = $(`.cal-num[data-sel="${iso}"]`);
      if (f) f.focus();
    }
  });
  box.addEventListener("dblclick", e => {
    const d = e.target.closest(".cal-day");
    if (d && !e.target.closest("[data-open]")) newTask({ echeance: d.dataset.day });
  });
  box.addEventListener("change", e => {
    if (e.target.dataset.cal === "arch") { data.settings.calArchives = e.target.checked; save(); renderCalendrier(); }
  });
  /* Clavier : flèches pour changer de jour */
  box.addEventListener("keydown", e => {
    const n = e.target.closest(".cal-num");
    if (!n) return;
    const pas = { ArrowLeft:-1, ArrowRight:1, ArrowUp:-7, ArrowDown:7 }[e.key];
    if (!pas) return;
    e.preventDefault();
    calJour = ajoutJours(n.dataset.sel, pas);
    calMois = calJour.slice(0, 7);
    renderCalendrier();
    const f = $(`.cal-num[data-sel="${calJour}"]`);
    if (f) f.focus();
  });
  /* Glisser une tâche sur un autre jour change son échéance */
  box.addEventListener("dragstart", e => {
    const o = e.target.closest("[data-open]");
    if (!o || o.getAttribute("draggable") !== "true") return;
    e.dataTransfer.setData("text/plain", o.dataset.open);
    e.dataTransfer.effectAllowed = "move";
    o.classList.add("is-dragging");
  });
  box.addEventListener("dragend", e => {
    const o = e.target.closest("[data-open]");
    if (o) o.classList.remove("is-dragging");
    $$(".cal-day.is-over", box).forEach(d => d.classList.remove("is-over"));
  });
  box.addEventListener("dragover", e => {
    const d = e.target.closest(".cal-day");
    if (!d) return;
    e.preventDefault();
    $$(".cal-day.is-over", box).forEach(x => { if (x !== d) x.classList.remove("is-over"); });
    d.classList.add("is-over");
  });
  box.addEventListener("drop", e => {
    const d = e.target.closest(".cal-day");
    if (!d) return;
    e.preventDefault();
    d.classList.remove("is-over");
    const id = e.dataTransfer.getData("text/plain");
    if (id) deplacerEcheance(id, d.dataset.day);
  });
}

/* ============================================================
   Vue frise chronologique — de la création à l'échéance
   ============================================================ */
let friseCentree = "";   // zoom pour lequel la frise a déjà été centrée sur aujourd'hui
let friseGeo = { min:"", PX:10, nbJ:0 };   // géométrie de la frise affichée (pour l'étirement des barres)

function renderFrise() {
  const box = $("#frise-board");
  if (!box) return;
  $("#empty-taches").hidden = true;
  const today = todayISO();
  const zoom = data.settings.friseZoom || "mois";
  const PX = { semaine:30, mois:10, trimestre:3.5 }[zoom] || 10;
  const LABEL = window.matchMedia && matchMedia("(max-width:720px)").matches ? 150 : 280;

  /* Les barres */
  const barre = (t, arch) => {
    let deb = debutTache(t);
    let fin = arch ? String(t.archivedAt).slice(0, 10) : (t.echeance || today);
    if (fin < deb) deb = fin;
    return { t, arch, deb, fin, ech: arch ? null : (t.echeance || null),
             retard: !arch && t.echeance && t.echeance < today, sansDate: !arch && !t.echeance };
  };
  const actives = filteredActives();
  const groupes = STATUT_ORDER.map(st => ({
    k:st, label:STATUTS[st].label, color:STATUTS[st].color,
    items: actives.filter(t => (t.statut || "en-cours") === st).map(t => barre(t, false))
  })).filter(g => g.items.length);
  if (data.settings.friseArchives) {
    const ar = archivesFiltrees().map(t => barre(t, true));
    if (ar.length) groupes.push({ k:"archives", label:"Archivées", color:"var(--o-green)", items:ar });
  }
  /* Dans chaque groupe : par échéance, les « sans date » à la fin */
  groupes.forEach(g => g.items.sort((a, b) => (a.ech || a.fin || "9999").localeCompare(b.ech || b.fin || "9999") || a.deb.localeCompare(b.deb)));
  const toutes = groupes.flatMap(g => g.items);

  /* Période affichée : du plus ancien début au plus lointain terme, bornée à deux ans */
  let min = ajoutJours(today, -14), max = ajoutJours(today, 45);
  toutes.forEach(b => {
    const fin = b.retard ? today : b.fin;
    if (b.deb < min) min = b.deb;
    if (fin > max) max = fin;
  });
  if (ecartJours(min, today) > 400) min = ajoutJours(today, -400);
  if (ecartJours(today, max) > 400) max = ajoutJours(today, 400);
  const d0 = dateDe(min);
  min = isoLocal(new Date(d0.getFullYear(), d0.getMonth(), 1));          // début de mois
  const d1 = dateDe(max);
  max = isoLocal(new Date(d1.getFullYear(), d1.getMonth() + 1, 0));      // fin de mois
  const nbJ = ecartJours(min, max) + 1;
  const W = Math.round(nbJ * PX);
  const x = iso => Math.round(Math.max(0, Math.min(nbJ, ecartJours(min, iso))) * PX);
  friseGeo = { min, PX, nbJ };

  box.innerHTML = "";

  /* Commandes */
  const bar = el("div", { class:"cal-bar" });
  const zg = el("div", { class:"seg-group", role:"group", "aria-label":"Échelle" });
  [["semaine", "Semaines"], ["mois", "Mois"], ["trimestre", "Trimestres"]].forEach(([k, l]) => {
    zg.appendChild(el("button", { type:"button", class:"seg" + (k === zoom ? " is-on" : ""), "data-zoom":k, "aria-pressed": String(k === zoom) }, l));
  });
  const arch = el("label", { class:"opt cal-opt" });
  const ck = el("input", { type:"checkbox", "data-frise":"arch" });
  ck.checked = !!data.settings.friseArchives;
  arch.append(ck, el("span", {}, "Afficher les tâches archivées"));
  const leg = el("div", { class:"fr-legend", "aria-hidden":"true" });
  leg.innerHTML = '<span><i class="fr-k"></i>De la création à l\'échéance</span>' +
                  '<span><i class="fr-k is-retard"></i>Retard</span>' +
                  '<span><i class="fr-k is-sansdate"></i>Sans échéance</span>' +
                  '<span><i class="fr-k is-ech"></i>Échéance</span>';
  bar.append(zg, el("button", { type:"button", class:"ghost-btn cal-auj", "data-frise":"today" }, "Aujourd'hui"),
             el("span", { class:"spacer" }), leg, arch);
  box.appendChild(bar);
  box.appendChild(el("p", { class:"fr-astuce" }, "Glissez une barre pour décaler la tâche entière · glissez son extrémité droite pour changer l'échéance · cliquez pour ouvrir la fiche."));

  if (!toutes.length) {
    box.appendChild(el("div", { class:"empty" }, "Aucune tâche ne correspond à ces filtres."));
    return;
  }

  const sc = el("div", { class:"fr-scroll", tabindex:"0", role:"region", "aria-label":"Frise chronologique des tâches" });
  const inner = el("div", { class:"fr-inner" });
  inner.style.width = (LABEL + W) + "px";
  inner.style.setProperty("--lab", LABEL + "px");

  /* Repères verticaux : début de semaine (zoom semaine et mois) ou de mois */
  const lundi0 = (7 - ((dateDe(min).getDay() + 6) % 7)) % 7;
  const fond = zoom === "trimestre"
    ? "none"
    : `repeating-linear-gradient(to right, transparent 0, transparent ${7 * PX - 1}px, var(--line) ${7 * PX - 1}px, var(--line) ${7 * PX}px)`;
  inner.style.setProperty("--grille", fond);
  inner.style.setProperty("--grille-x", (lundi0 * PX) + "px");

  /* En-tête : mois, puis semaines ou jours */
  const head = el("div", { class:"fr-head" });
  const hl = el("div", { class:"fr-label fr-corner" }, toutes.length + " tâche" + (toutes.length > 1 ? "s" : ""));
  const ht = el("div", { class:"fr-scale" });
  ht.style.width = W + "px";
  const rMois = el("div", { class:"fr-scale-row fr-months" });
  for (let d = dateDe(min); isoLocal(d) <= max; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
    const a = isoLocal(d), b = isoLocal(new Date(d.getFullYear(), d.getMonth() + 1, 0));
    const c = el("span", { class:"fr-month" }, (zoom === "trimestre" ? MONTHS[d.getMonth()] : MOIS[d.getMonth()]) + (d.getMonth() === 0 || zoom !== "trimestre" ? " " + d.getFullYear() : ""));
    c.style.left = x(a) + "px"; c.style.width = (x(b) + PX - x(a)) + "px";
    rMois.appendChild(c);
  }
  ht.appendChild(rMois);
  if (zoom !== "trimestre") {
    const rSub = el("div", { class:"fr-scale-row fr-sub" });
    if (zoom === "semaine") {
      for (let i = 0; i < nbJ; i++) {
        const iso = ajoutJours(min, i), dd = dateDe(iso);
        const c = el("span", { class:"fr-tick" + (dd.getDay() === 0 || dd.getDay() === 6 ? " is-we" : "") + (iso === today ? " is-today" : "") }, String(dd.getDate()));
        c.style.left = (i * PX) + "px"; c.style.width = PX + "px";
        rSub.appendChild(c);
      }
    } else {
      for (let i = lundi0; i < nbJ; i += 7) {
        const iso = ajoutJours(min, i);
        const c = el("span", { class:"fr-tick" }, String(dateDe(iso).getDate()));
        c.style.left = (i * PX) + "px"; c.style.width = (7 * PX) + "px";
        rSub.appendChild(c);
      }
    }
    ht.appendChild(rSub);
  }
  const tag = el("span", { class:"fr-today-tag", "aria-hidden":"true" }, "Aujourd'hui");
  tag.style.left = (x(today) + PX / 2) + "px";
  if (zoom !== "semaine") ht.appendChild(tag);   // en semaines, le jour est déjà surligné
  head.append(hl, ht);
  inner.appendChild(head);

  /* Lignes */
  groupes.forEach(g => {
    const gr = el("div", { class:"fr-row fr-grp" });
    const gl = el("div", { class:"fr-label" });
    const sq = el("span", { class:"grp-sq", "aria-hidden":"true" });
    sq.style.background = g.color;
    gl.append(sq, el("span", { class:"grp-label" }, g.label), el("span", { class:"grp-n" }, String(g.items.length)));
    gr.append(gl, el("div", { class:"fr-track" }));
    inner.appendChild(gr);

    g.items.forEach(b => {
      const t = b.t;
      const row = el("div", { class:"fr-row" });
      const lab = el("button", { type:"button", class:"fr-label fr-name", "data-open":t.id, title:"Ouvrir la fiche" });
      lab.append(el("span", { class:"fr-s" }, t.sujet || "Sans sujet"),
                 el("span", { class:"fr-c" }, [t.collaboration, b.arch ? "close le " + frDate(b.fin) : b.ech ? "échéance " + frDate(b.ech) : "sans échéance"].filter(Boolean).join(" · ")));
      const track = el("div", { class:"fr-track" });

      const dureeTxt = ecartJours(b.deb, b.fin) + 1;
      const tip = `${t.sujet || "Sans sujet"} · du ${frDate(b.deb)} au ${frDate(b.fin)} (${dureeTxt} j)` +
                  (b.retard ? ` · ${ecartJours(b.ech, today)} j de retard` : "") + (b.sansDate ? " · sans échéance" : "");
      const mobile = !b.arch && !!b.ech;   // une tâche avec échéance se décale en entier
      const bx = el("button", { type:"button", class:"fr-bar" + (b.arch ? " is-arch" : "") + (b.sansDate ? " is-sansdate" : "") + (mobile ? " is-movable" : ""),
        "data-open":t.id, "data-move": mobile ? t.id : null,
        title: tip + (mobile ? " · glisser pour décaler la tâche entière" : ""),
        "aria-label": tip + (mobile ? ". Alt et flèches pour décaler la tâche entière, Entrée pour valider." : "") });
      bx.style.left = x(b.deb) + "px";
      bx.style.width = Math.max(PX, x(b.fin) + PX - x(b.deb)) + "px";
      bx.style.setProperty("--bar", b.arch ? "var(--o-green)" : g.color);
      track.appendChild(bx);
      if (b.retard) {
        const r = el("span", { class:"fr-retard", "aria-hidden":"true" });
        r.style.left = (x(b.ech) + PX) + "px";
        r.style.width = Math.max(2, x(today) - x(b.ech)) + "px";
        track.appendChild(r);
      }
      if (b.ech) {
        const m = el("span", { class:"fr-ech" + (b.retard ? " is-late" : ""), "aria-hidden":"true" });
        m.style.left = (x(b.ech) + PX / 2) + "px";
        track.appendChild(m);
      }
      /* Extrémité étirable : glisser pour changer l'échéance */
      if (!b.arch) {
        const grip = el("button", { type:"button", class:"fr-grip", "data-grip":t.id,
          title: b.ech ? "Glisser pour changer l'échéance" : "Glisser pour poser une échéance",
          "aria-label": `Échéance de « ${t.sujet || "Sans sujet"} » : ${b.ech ? frDate(b.ech) : "aucune"}. Flèches gauche et droite pour la déplacer, Maj pour une semaine, Entrée pour valider, Échap pour annuler.` });
        grip.style.left = (x(b.fin) + PX) + "px";
        track.appendChild(grip);
      }
      row.append(lab, track);
      inner.appendChild(row);
    });
  });

  /* Ligne d'aujourd'hui */
  const now = el("div", { class:"fr-today", "aria-hidden":"true" });
  now.style.left = (LABEL + x(today) + PX / 2) + "px";
  inner.appendChild(now);

  sc.appendChild(inner);
  box.appendChild(sc);

  /* À la première ouverture (et à chaque changement d'échelle) : aujourd'hui en vue */
  if (friseCentree !== zoom) {
    friseCentree = zoom;
    requestAnimationFrame(() => { sc.scrollLeft = Math.max(0, x(today) - (sc.clientWidth - LABEL) * 0.3); });
  } else if (box.dataset.scroll) {
    sc.scrollLeft = Number(box.dataset.scroll);
  }
  sc.addEventListener("scroll", () => { box.dataset.scroll = String(sc.scrollLeft); }, { passive:true });
}

function wireFrise() {
  const box = $("#frise-board");
  let suppressClick = false;
  box.addEventListener("click", e => {
    if (suppressClick || e.target.closest(".fr-grip")) { suppressClick = false; e.preventDefault(); return; }
    const z = e.target.closest("[data-zoom]");
    if (z) { data.settings.friseZoom = z.dataset.zoom; save(); renderFrise(); return; }
    const td = e.target.closest('[data-frise="today"]');
    if (td) { friseCentree = ""; renderFrise(); return; }
    const o = e.target.closest("[data-open]");
    if (o) openSheet(o.dataset.open);
  });
  box.addEventListener("change", e => {
    if (e.target.dataset.frise === "arch") { data.settings.friseArchives = e.target.checked; save(); renderFrise(); }
  });

  /* ── Deux gestes sur une barre ──
     « fin »  : la poignée à droite change l'échéance ;
     « bloc » : la barre entière décale création et échéance ensemble.
     À la souris, au doigt ou au clavier (poignée : flèches ; barre : Alt + flèches ;
     Maj = une semaine ; Entrée valide ; Échap annule). */
  let drag = null;
  const SEUIL = 4;   // px avant de considérer qu'on glisse (en dessous, c'est un clic)
  const xg = iso => Math.round(Math.max(0, Math.min(friseGeo.nbJ, ecartJours(friseGeo.min, iso))) * friseGeo.PX);
  const JS = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];
  const jourCourt = iso => JS[dateDe(iso).getDay()] + " " + frDate(iso);

  function demarrer(cible, mode, clientX) {
    const id = mode === "fin" ? cible.dataset.grip : cible.dataset.move;
    const t = data.tasks.find(x => x.id === id);
    if (!t || t.archived) return null;
    const row = cible.closest(".fr-row");
    const ech = t.echeance || todayISO();
    return {
      t, mode, cible, row, x0:clientX, moved:false, jours:0,
      deb0:debutTache(t), ech0:ech, cur:ech, deb:debutTache(t),
      bar: row.querySelector(".fr-bar"), grip: row.querySelector(".fr-grip"),
      ech: row.querySelector(".fr-ech"), retard: row.querySelector(".fr-retard"), tip:null
    };
  }
  function apercu(d) {
    const PX = friseGeo.PX, today = todayISO();
    if (!d.tip) {
      d.tip = el("span", { class:"fr-tip", role:"status" });
      d.row.querySelector(".fr-track").appendChild(d.tip);
      d.row.classList.add("is-dragging", d.mode === "bloc" ? "is-moving" : "is-stretching");
    }
    const left = xg(d.deb), fin = xg(d.cur) + PX;
    d.bar.style.left = left + "px";
    d.bar.style.width = Math.max(PX, fin - left) + "px";
    d.bar.classList.remove("is-sansdate");
    if (d.grip) d.grip.style.left = fin + "px";
    const late = d.cur < today;
    if (d.retard) {
      d.retard.style.display = late ? "" : "none";
      if (late) { d.retard.style.left = fin + "px"; d.retard.style.width = Math.max(2, xg(today) - xg(d.cur)) + "px"; }
    }
    if (!d.ech) { d.ech = el("span", { class:"fr-ech", "aria-hidden":"true" }); d.row.querySelector(".fr-track").appendChild(d.ech); }
    d.ech.style.left = (xg(d.cur) + PX / 2) + "px";
    d.ech.classList.toggle("is-late", late);
    if (d.mode === "bloc") {
      d.tip.textContent = `${frDate(d.deb)} → ${frDate(d.cur)}` + (d.jours ? ` (${d.jours > 0 ? "+" : ""}${d.jours} j)` : "");
      d.tip.style.left = fin + "px";
    } else {
      const ecart = d.t.echeance ? ecartJours(d.t.echeance, d.cur) : null;
      d.tip.textContent = jourCourt(d.cur) + (ecart ? ` (${ecart > 0 ? "+" : ""}${ecart} j)` : d.t.echeance ? "" : " · nouvelle échéance");
      d.tip.style.left = fin + "px";
    }
  }
  function regler(d, jours) {
    if (d.mode === "bloc") {
      d.jours = jours;
      d.deb = ajoutJours(d.deb0, jours);
      d.cur = ajoutJours(d.ech0, jours);
    } else {
      let iso = ajoutJours(d.ech0, jours);
      if (iso < d.deb0) iso = d.deb0;            // jamais avant la création
      d.jours = ecartJours(d.ech0, iso);
      d.cur = iso;
    }
  }
  function terminer(d, valider) {
    d.row.classList.remove("is-dragging", "is-moving", "is-stretching");
    const id = d.t.id;
    if (valider && d.mode === "bloc" && d.jours) decalerTache(id, d.jours);
    else if (valider && d.mode === "fin" && d.cur !== (d.t.echeance || "") && (d.moved || d.t.echeance)) deplacerEcheance(id, d.cur);
    else renderFrise();
    if (d.clavier) {
      const g = d.mode === "fin" ? $(`.fr-grip[data-grip="${id}"]`) : $(`.fr-bar[data-move="${id}"]`);
      if (g) g.focus();
    }
  }

  box.addEventListener("pointerdown", e => {
    if (e.button > 0 || drag) return;
    const g = e.target.closest(".fr-grip");
    const b = !g && e.target.closest(".fr-bar[data-move]");
    if (!g && !b) return;
    if (g) e.preventDefault();
    drag = demarrer(g || b, g ? "fin" : "bloc", e.clientX);
    if (drag) (g || b).setPointerCapture(e.pointerId);
  });
  box.addEventListener("pointermove", e => {
    if (!drag || drag.clavier) return;
    const dx = e.clientX - drag.x0;
    if (!drag.moved && Math.abs(dx) < SEUIL) return;
    drag.moved = true;
    const jours = Math.round(dx / friseGeo.PX);
    if (jours !== drag.jours || !drag.tip) {
      regler(drag, jours);
      apercu(drag);
    }
  });
  const relache = e => {
    if (!drag || drag.clavier) return;
    const d = drag; drag = null;
    if (!d.moved) return;                      // simple clic : la fiche s'ouvre normalement
    suppressClick = true; setTimeout(() => { suppressClick = false; }, 0);
    terminer(d, e.type === "pointerup");
  };
  box.addEventListener("pointerup", relache);
  box.addEventListener("pointercancel", relache);

  box.addEventListener("keydown", e => {
    const g = e.target.closest(".fr-grip");
    const b = !g && e.target.closest(".fr-bar[data-move]");
    if (!g && !b) return;
    const pas = { ArrowLeft:-1, ArrowRight:1 }[e.key];
    if (pas && (g || e.altKey)) {
      e.preventDefault();
      if (!drag) { drag = demarrer(g || b, g ? "fin" : "bloc", 0); if (!drag) return; drag.clavier = true; }
      drag.moved = true;
      regler(drag, drag.jours + pas * (e.shiftKey ? 7 : 1));
      apercu(drag);
    } else if (e.key === "Enter" && drag && drag.clavier) {
      e.preventDefault();
      const d = drag; drag = null; terminer(d, true);
    } else if (e.key === "Escape" && drag && drag.clavier) {
      e.preventDefault(); e.stopPropagation();
      const d = drag; drag = null; terminer(d, false);
    }
  });
  box.addEventListener("focusout", e => {
    if (drag && drag.clavier && e.target === drag.cible) { const d = drag; drag = null; terminer(d, false); }
  });
}

function setVue(v) {
  if (MAJIN) MAJIN.setVue(v);
  else {
    if (!["liste", "calendrier", "frise"].includes(v)) v = "liste";
    data.settings.vue = v; save();
  }
  majBoutonsVue();
  renderView();
}
function majBoutonsVue() {
  const v = vueActive();
  document.body.dataset.vue = v;
  $$("[data-vue]").forEach(b => {
    if (b.tagName !== "BUTTON") return;
    b.classList.toggle("is-on", b.dataset.vue === v);
    b.setAttribute("aria-pressed", String(b.dataset.vue === v));
  });
}

function setView(v) {
  view = v;
  $$(".tab").forEach(t => {
    const on = t.dataset.view === v;
    t.classList.toggle("is-active", on);
    t.setAttribute("aria-selected", on ? "true" : "false");
  });
  $$(".view").forEach(s => s.classList.toggle("is-active", s.id === "view-" + v));
  if (v === "bord") renderBoard();
  if (v === "archives") renderArchives();
  window.scrollTo({ top:0, behavior:"smooth" });
}

/* Rend la vue des tâches : liste, calendrier ou frise selon le mode actif. */
function renderView() {
  const v = vueActive();
  if (v === "focus") { MAJIN.rendreFocus(); refreshCounters(); $("#empty-taches").hidden = actives().length > 0; }
  else if (v === "calendrier") { renderCalendrier(); refreshCounters(); }
  else if (v === "frise") { renderFrise(); refreshCounters(); }
  else renderTable();
}

function renderAll() {
  renderView();
  renderNotes(); renderArchives(); renderBoard();
}

function wire() {
  $$(".tab").forEach(t => t.addEventListener("click", () => setView(t.dataset.view)));

  $("#btn-new").addEventListener("click", newTask);
  $("#empty-taches").addEventListener("click", e => {
    if (e.target.dataset.act === "new-from-empty") newTask();
  });
  $("#btn-print").addEventListener("click", () => openExport(docParDefaut()));
  $("#btn-columns").addEventListener("click", openCfg);
  $("#btn-settings").addEventListener("click", openCfg);

  /* Filtres */
  let qTimer;
  $("#q").addEventListener("input", e => {
    clearTimeout(qTimer);
    qTimer = setTimeout(() => { filters.q = e.target.value; renderView(); }, 130);
  });
  $("#f-collab").addEventListener("change", e => { filters.collab = e.target.value; renderView(); });
  $("#f-collab-arch").addEventListener("change", () => refreshCounters());
  $("#filtre-echeance").addEventListener("change", e => { filters.ech = e.target.value; renderView(); });
  $("#f-tag").addEventListener("change", e => { filters.tag = e.target.value; renderView(); });
  $("#seg-statut").addEventListener("click", e => {
    const b = e.target.closest("[data-statut]");
    if (!b) return;
    filters.statut = b.dataset.statut; renderView();
  });
  $("#seg-rex").addEventListener("click", e => {
    const b = e.target.closest("[data-todo]");
    if (!b) return;
    filters.rexTodo = b.dataset.todo === "1"; renderArchives();
  });
  $("#f-tag-arch").addEventListener("change", e => { filters.tagArch = e.target.value; renderArchives(); refreshCounters(); });
  /* Liste / calendrier / frise */
  ["liste", "calendrier", "frise"].forEach(v => $("#view-" + v).addEventListener("click", () => setVue(v)));
  wireCalendrier();
  wireFrise();
  $("#q-arch").addEventListener("input", e => { filters.qArch = e.target.value; renderArchives(); });
  $("#f-collab-arch").addEventListener("change", e => { filters.collabArch = e.target.value; renderArchives(); });

  /* Tri */
  $("#head-row").addEventListener("click", e => {
    const th = e.target.closest("th[data-sort]");
    if (!th) return;
    const k = th.dataset.sort;
    if (data.settings.sortKey === k) data.settings.sortDir = data.settings.sortDir === "asc" ? "desc" : "asc";
    else { data.settings.sortKey = k; data.settings.sortDir = "asc"; }
    save(); renderTable();
  });
  $("#head-row").addEventListener("keydown", e => {
    if ((e.key === "Enter" || e.key === " ") && e.target.dataset.sort) { e.preventDefault(); e.target.click(); }
  });

  /* Actions dans le tableau */
  $("#body-taches").addEventListener("click", e => {
    const g = e.target.closest("[data-grp]");
    if (g) {
      const st = g.dataset.grp;
      data.settings.closedGroups = { ...(data.settings.closedGroups || {}), [st]: !(data.settings.closedGroups || {})[st] };
      save(); renderTable();
      const again = $(`[data-grp="${st}"]`);
      if (again) again.focus();
      return;
    }
    const tr = e.target.closest("tr");
    if (!tr) return;
    const act = e.target.closest("[data-act]");
    if (!act) return;
    const id = tr.dataset.id;
    if (act.dataset.act === "sujet") openSheet(id);
    else if (act.dataset.act === "archive") archiveTask(id, act);
    else if (act.dataset.act === "open") openSheet(id);
    else if (act.dataset.act === "edit") openEditorFor(id, act.dataset.key);
  });
  $("#body-taches").addEventListener("keydown", e => {
    const c = e.target.closest(".cell");
    if (c && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      if (c.dataset.key === "sujet") openSheet(c.closest("tr").dataset.id);
      else openEditorFor(c.closest("tr").dataset.id, c.dataset.key);
    }
  });

  /* Archives */
  $("#rex-list").addEventListener("click", e => {
    const card = e.target.closest(".rex-card");
    const act = e.target.closest("[data-act]");
    if (!card || !act) return;
    if (act.dataset.act === "open") openSheet(card.dataset.id);
    else if (act.dataset.act === "restore") restoreTask(card.dataset.id);
  });

  /* Panneau détail */
  $("#sheet-close").addEventListener("click", closeSheet);
  $("#sheet-print").addEventListener("click", () => { const id = sheetId; openExport("fiche", id); });
  $("#sheet-backdrop").addEventListener("click", e => { if (e.target.id === "sheet-backdrop") closeSheet(); });
  $("#sheet-validate").addEventListener("click", validateSheet);
  $("#sheet-duplicate").addEventListener("click", () => {
    const id = sheetId; closeSheet(); duplicateTask(id);
  });
  $("#sheet-archive").addEventListener("click", () => { const id = sheetId; closeSheet(); archiveTask(id); });
  $("#sheet-restore").addEventListener("click", () => { const id = sheetId; closeSheet(); restoreTask(id); });
  $("#sheet-delete").addEventListener("click", () => {
    const id = sheetId;
    const t = data.tasks.find(x => x.id === id);
    if (!t) return;
    if (confirm(`Supprimer « ${t.sujet || "cette tâche"} » ? Une tâche archivée garde son REX ; une suppression l'efface partout, sur tous vos appareils.`)) {
      closeSheet(); deleteTask(id);
    }
  });

  /* Réglages */
  $("#cfg-close").addEventListener("click", closeCfg);
  $("#cfg-done").addEventListener("click", closeCfg);
  $("#cfg-backdrop").addEventListener("click", e => { if (e.target.id === "cfg-backdrop") closeCfg(); });
  $("#cfg-reminders").addEventListener("change", e => {
    data.settings.reminders = e.target.checked; touchMeta(); save(); queueSync();
  });
  $("#cfg-lead").addEventListener("change", e => {
    data.settings.lead = Number(e.target.value); touchMeta(); save(); queueSync();
  });
  $("#cfg-sound").addEventListener("change", e => { data.settings.sound = e.target.checked; save(); if (e.target.checked) ding(); });
  $("#cfg-dense").addEventListener("change", e => {
    data.settings.dense = e.target.checked; save();
    document.body.classList.toggle("is-dense", data.settings.dense);
  });
  $("#cfg-notif-ask").addEventListener("click", () => {
    if (!("Notification" in window)) return;
    Notification.requestPermission().then(() => {
      updateNotifState();
      if (Notification.permission === "granted") toast("Rappels système activés.", "ok");
    });
  });
  /* Logo → retour aux tâches */
  const logoBtn = $("#logo-btn");
  if (logoBtn) {
    logoBtn.addEventListener("click", () => {
      logoBtn.classList.remove("is-clicked");
      void logoBtn.offsetWidth;            // force reflow pour relancer l'animation
      logoBtn.classList.add("is-clicked");
      setTimeout(() => logoBtn.classList.remove("is-clicked"), 450);
      setView("taches");
    });
  }

  /* Notes en attente */
  $("#note-add").addEventListener("click", () => {
    if (addNote($("#note-input").value)) $("#note-input").value = "";
    $("#note-input").focus();
  });
  $("#note-input").addEventListener("keydown", e => {
    if (e.key === "Enter") { e.preventDefault(); $("#note-add").click(); }
  });
  $("#notes-list").addEventListener("click", e => {
    const li = e.target.closest(".note");
    const act = e.target.closest("[data-act]");
    if (!li || !act) return;
    if (act.dataset.act === "convert") noteToTask(li.dataset.id);
    else if (act.dataset.act === "del") deleteNote(li.dataset.id);
    else if (act.dataset.act === "edit") editNote(li.dataset.id);
  });
  $("#notes-list").addEventListener("keydown", e => {
    const t = e.target.closest(".note-text");
    if (t && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      editNote(t.closest(".note").dataset.id);
    }
  });

  /* Synchronisation */
  $("#btn-sync-on").addEventListener("click", async () => {
    const code = $("#cfg-space").value;
    if (await enableSync(code)) { $("#cfg-space").value = ""; renderSyncBlock(); }
  });
  $("#btn-sync-off").addEventListener("click", () => { disableSync(); renderSyncBlock(); });
  $("#btn-sync-now").addEventListener("click", () => syncNow(false));
  $("#sync-dot").addEventListener("click", () => { data.sync.enabled ? syncNow(false) : openCfg(); });
  $("#cfg-space").addEventListener("keydown", e => { if (e.key === "Enter") $("#btn-sync-on").click(); });

  /* Rappels poussés */
  $("#btn-push-on").addEventListener("click", enablePush);
  $("#btn-push-off").addEventListener("click", disablePush);

  /* Synthèse REX */
  $("#btn-synth").addEventListener("click", openSynth);
  $("#btn-print-bord").addEventListener("click", () => openExport("bord"));

  /* Exporter et imprimer */
  $("#export-close").addEventListener("click", closeExport);
  $("#export-cancel").addEventListener("click", closeExport);
  $("#export-go").addEventListener("click", runExport);
  $("#export-backdrop").addEventListener("click", e => { if (e.target.id === "export-backdrop") closeExport(); });
  $("#cfg-export-open").addEventListener("click", () => { closeCfg(); openExport("sauv"); });

  /* Thème */
  $("#btn-theme").addEventListener("click", () => {
    data.settings.theme = themeEffectif() === "dark" ? "clair" : "sombre";
    save(); applyTheme();
  });
  $("#cfg-theme").addEventListener("change", e => { data.settings.theme = e.target.value; save(); applyTheme(); });
  $("#synth-close").addEventListener("click", closeSynth);
  $("#synth-print").addEventListener("click", () => doPrint("synthese"));
  $("#synth-range").addEventListener("change", e => { synthRange = e.target.value; renderSynth(); });
  $("#synth-backdrop").addEventListener("click", e => { if (e.target.id === "synth-backdrop") closeSynth(); });

  /* Partage lecture seule */
  $("#btn-share-open").addEventListener("click", openSharePanel);

  /* Ouverture animée */
  $("#cfg-intro").addEventListener("change", e => { data.settings.intro = e.target.checked; save(); });
  $("#cfg-introson").addEventListener("change", e => {
    data.settings.introSon = e.target.checked; save();
  });
  $("#btn-intro-replay").addEventListener("click", () => {
    closeCfg();
    setTimeout(() => window.PICIntro && window.PICIntro.play({ sound: data.settings.introSon !== false }), 250);
  });

  $("#cfg-export").addEventListener("click", exportJSON);
  $("#cfg-csv").addEventListener("click", exportCSV);
  $("#cfg-import").addEventListener("click", () => $("#file-import").click());
  $("#file-import").addEventListener("change", e => {
    const f = e.target.files[0];
    if (f) {
      const nom = f.name.toLowerCase();
      if (nom.endsWith(".csv") || nom.endsWith(".txt")) importCSV(f);
      else importJSON(f);
    }
    e.target.value = "";
  });
  $("#cfg-modele").addEventListener("click", telechargerModele);
  $("#cfg-reset").addEventListener("click", async () => {
    const n = live().length + notes().length;
    const synced = data.sync.enabled;
    const msg = synced
      ? `Effacer ${n} élément(s) ? La suppression sera propagée à tous vos appareils synchronisés. Exportez d'abord si vous voulez les garder.`
      : `Effacer ${n} élément(s) de ce navigateur ? Exportez d'abord si vous voulez les garder.`;
    if (!confirm(msg)) return;

    /* On ne vide pas la liste : on marque tout comme supprimé, sinon la
       synchronisation suivante redescendrait les tâches depuis le serveur. */
    const now = new Date().toISOString();
    data.tasks.forEach(t => {
      if (t.deleted) return;
      t.deleted = true;
      t.deletedAt = now;
      t.updatedAt = now;
    });
    lastUndo = null;
    save();
    closeCfg();
    renderAll();

    if (synced) {
      toast("Effacement en cours de propagation…", "warn");
      await syncNow(true);
      toast("Données effacées ici et sur vos autres appareils.", "ok");
    } else {
      toast("Données effacées.", "warn");
    }
  });

  /* Raccourcis */
  document.addEventListener("keydown", e => {
    if (e.key === "Escape") {
      if (document.querySelector("dialog.pj-visionneuse[open]")) return;   // la visionneuse se ferme d'abord
      if (!$("#export-backdrop").hidden) closeExport();
      else if (!$("#sheet-backdrop").hidden) closeSheet();
      else if (!$("#synth-backdrop").hidden) closeSynth();
      else if (!$("#cfg-backdrop").hidden) closeCfg();
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "p") {
      e.preventDefault();
      openExport(docParDefaut(), !$("#sheet-backdrop").hidden ? sheetId : null);
    }
    if (e.key === "/" && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) &&
        $("#sheet-backdrop").hidden && $("#export-backdrop").hidden && $("#cfg-backdrop").hidden) {
      e.preventDefault();
      if (view === "bord") setView("taches");
      (view === "archives" ? $("#q-arch") : $("#q")).focus();
    }
    if (e.key === "n" && !e.ctrlKey && !e.metaKey && !e.altKey &&
        !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) && view === "taches") {
      e.preventDefault(); newTask();
    }
  });
  window.addEventListener("beforeprint", () => { if (!$("#print-area").innerHTML) buildPrint(view === "archives" ? "archives" : "taches"); });
}

/* Installation PWA */
let deferredPrompt = null;
window.addEventListener("beforeinstallprompt", e => {
  e.preventDefault(); deferredPrompt = e;
  const b = $("#btn-install"); b.hidden = false;
  b.onclick = async () => {
    b.hidden = true;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
  };
});

/* ---------- Démarrage ---------- */
function boot() {
  if (checkShareMode()) return;
  if (migrated) save();
  purgeTombstones();
  migrateTasks();
  pruneEmptyTasks();
  document.body.classList.toggle("is-dense", data.settings.dense);
  /* Le Kanban n'existe plus : on revient à la liste. */
  if ("kanban" in data.settings) { delete data.settings.kanban; save(); }
  if (!["liste", "calendrier", "frise"].includes(data.settings.vue)) data.settings.vue = "liste";
  applyTheme();
  /* Refonte 2026 : la liste ne garde que l'essentiel, une seule fois.
     Le statut est porté par les groupes, la date de création s'affiche sous le sujet ;
     tout reste réaffichable depuis « Colonnes ». */
  if (!data.settings.design2026) {
    ["date", "statut", "commentaire", "score", "rex"].forEach(k => {
      const c = data.columns.find(x => x.key === k);
      if (c) c.visible = false;
    });
    data.settings.design2026 = true;
    touchMeta(); save();
  }
  wire();
  if (MAJIN) MAJIN.demarrer({
    data: () => data, filters, statuts:STATUTS, actives, filteredActives, daysUntil, todayISO, uid, esc, taskDefaults,
    addNote, openSheet, archiveTask, restoreTask, toast, setVue, renderView, applyTheme,
    enregistrer: () => { save(); queueSync(); renderAll(); },
    vueChangee: () => { majBoutonsVue(); renderView(); }
  });
  majBoutonsVue();
  renderAll();
  if (MAJIN) MAJIN.pret();
  setSyncState(data.sync.enabled ? "pending" : "off");

  if ("serviceWorker" in navigator && !MAJIN) {
    /* Un service worker déjà en place signifie que l'application tournait
       sur une version antérieure : quand la nouvelle prend la main, on
       recharge une fois pour que l'écran corresponde au code servi. */
    const avaitUnControleur = !!navigator.serviceWorker.controller;
    let dejaRecharge = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (avaitUnControleur && !dejaRecharge) {
        dejaRecharge = true;
        location.reload();
      }
    });
    navigator.serviceWorker.register("sw.js")
      .then(reg => {
        reg.update();                                  // au démarrage
        setInterval(() => reg.update(), 15 * 60000);   // puis toutes les 15 min
      })
      .catch(() => {});
  }

  const started = (!MAJIN && data.settings.intro !== false && window.PICIntro)
    ? window.PICIntro.play({ sound: data.settings.introSon !== false })
    : Promise.resolve();

  started.then(() => {
    if (data.sync.enabled) { writeSpaceForWorker(); syncNow(true); }
    configurerCaptures();
    checkReminders();
  });

  setInterval(checkReminders, 60000);
  setInterval(() => { if (data.sync.enabled && !document.hidden) syncNow(true); }, 300000);

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) { refreshCounters(); checkReminders(); if (data.sync.enabled) syncNow(true); }
  });
  window.addEventListener("online",  () => { if (data.sync.enabled) { syncNow(true); configurerCaptures(); } });
  window.addEventListener("offline", () => setSyncState("offline"));
}
boot();

})();
