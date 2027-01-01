// ─────────────────────────────────────────────────────────────────────────────
// MAJIN — En-têtes de protection des relais
//
// Un relais renvoie, sous l'adresse de MAJIN, un contenu écrit par quelqu'un
// d'autre. Ouvert directement dans un onglet, un flux ou une image SVG peut
// contenir du script, qui aurait alors accès au stockage de MAJIN.
//
// « sandbox » retire au document son origine et le droit d'exécuter quoi que ce
// soit. Une image affichée par <img> ou un texte lu par fetch n'en sont pas
// affectés. Le fichier _headers ne s'applique pas aux fonctions : ces en-têtes
// doivent partir d'ici.
// ─────────────────────────────────────────────────────────────────────────────

export const PROTECTION = {
  'Content-Security-Policy': "default-src 'none'; sandbox",
  'X-Content-Type-Options': 'nosniff',
};
