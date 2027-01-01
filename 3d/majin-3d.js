/*!
 * MAJIN — fond 3D et vignettes en relief.
 *
 * Chargé par index.html. Utilise three.min.js (r128), hébergé dans ce dossier
 * et chargé seulement si la 3D sert. Le reste de MAJIN n'en connaît que
 * window.MAJIN3D : regler(mode), theme(id), parle(oui), etat().
 *
 * Modes : plat (fonds d'origine, rien ne change), doux, immersif. Le choix est
 * propre à chaque machine : localStorage majin_3d, jamais synchronisé.
 *
 * Ajouter un thème : une entrée dans SCENES (couleurs + construire).
 */
(function () {
  'use strict';

  var CLE = 'majin_3d', MODES = ['plat', 'doux', 'immersif'];
  var calme = matchMedia('(prefers-reduced-motion:reduce)');
  var souris = matchMedia('(hover:hover) and (pointer:fine)').matches;
  var mode = lire(CLE), theme = 'nexus', voix = false;
  if (MODES.indexOf(mode) === -1) mode = innerWidth < 760 ? 'doux' : 'immersif';
  var moteur = null, panne = '', chargement = null, mx = 0, my = 0;

  function lire(c) { try { return localStorage.getItem(c); } catch (e) { return null; } }

  /* ============================================================
     Les scènes
     ============================================================ */
  // Petits raccourcis de construction, partagés par toutes les scènes.
  function atelier(T) {
    var a = {
      mat: function (c, e, o) { return new T.MeshStandardMaterial(Object.assign({ color: c, emissive: e || 0, metalness: .6, roughness: .3 }, o)); },
      fil: function (c, o) { return new T.MeshBasicMaterial({ color: c, wireframe: true, transparent: true, opacity: o }); },
      // Matière lumineuse qui s'additionne au fond : halos, flammes, auras.
      lueur: function (c, o) { return new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }); },
      mesh: function (g, geo, m) { var o = new T.Mesh(geo, m); g.add(o); return o; },
      toile: function (w, h, dessin) {
        var c = document.createElement('canvas'); c.width = w; c.height = h;
        dessin(c.getContext('2d'), w, h);
        return new T.CanvasTexture(c);
      },
      // Halo sans bord net : un plan dont l'opacité s'efface vers l'extérieur.
      halo: function (g, l, h, c, o) {
        var t = a.toile(128, 128, function (x) { var f = x.createRadialGradient(64, 64, 0, 64, 64, 64); f.addColorStop(0, '#fff'); f.addColorStop(.4, '#777'); f.addColorStop(1, '#000'); x.fillStyle = f; x.fillRect(0, 0, 128, 128); });
        var m = a.lueur(c, o); m.alphaMap = t; return a.mesh(g, new T.PlaneGeometry(l, h), m);
      },
      // Étoile à cinq branches, en relief.
      etoile: function (r, ep) {
        var f = new T.Shape();
        for (var i = 0; i < 10; i++) {
          var k = i % 2 ? r * .42 : r, t = Math.PI / 2 + i * Math.PI / 5;
          f[i ? 'lineTo' : 'moveTo'](Math.cos(t) * k, Math.sin(t) * k);
        }
        return new T.ExtrudeGeometry(f, { depth: ep, bevelEnabled: false });
      },
      // Relief lointain : un plan dont les sommets montent loin du centre.
      relief: function (g, c, arete, haut) {
        var geo = new T.PlaneGeometry(130, 70, 52, 26), p = geo.attributes.position;
        for (var i = 0; i < p.count; i++) {
          var x = p.getX(i), y = p.getY(i), loin = Math.max(0, (y + 8) / 43);
          p.setZ(i, (Math.abs(Math.sin(x * .31) + Math.sin(x * .13 + y * .2)) * .55 + Math.random() * .45) * haut * loin * loin);
        }
        geo.rotateX(-Math.PI / 2); geo.computeVertexNormals();
        var m = a.mesh(g, geo, new T.MeshStandardMaterial({ color: c, roughness: 1, metalness: 0, flatShading: true }));
        var f = a.mesh(g, geo, a.fil(arete, .13));
        m.position.set(0, -7.2, -18); f.position.copy(m.position); f.position.y += .03;
      }
    };
    return a;
  }

  /* construire(T, noyau, decor, a) remplit deux groupes : « noyau » (suit la
     voix) et « decor ». Elle rend la matière du cœur, et anime(s, ts, v) où s
     est la vitesse voulue et v le niveau de voix, de 0 à 1. */
  var SCENES = {
    nexus: {
      fond: 0x060509, cle: 0xffe0d8, coeur: 0xe24b4a, voix: 0xa78bfa,
      grains: { c: 0xffc9c0, sens: 0, taille: .09 }, sol: [0xe24b4a, 0x5a2230],
      construire: function (T, n, d, a) {
        var c = a.mesh(n, new T.IcosahedronGeometry(1.5, 1), a.mat(0xe24b4a, 0x7a1518, { flatShading: true, metalness: .5, roughness: .25 }));
        var cage = a.mesh(n, new T.IcosahedronGeometry(2.5, 1), a.fil(0xa78bfa, .4));
        var an = [3.5, 4.4, 5.5].map(function (r, i) {
          var o = a.mesh(n, new T.TorusGeometry(r, .05 + i * .015, 8, i === 1 ? 6 : 120), a.mat([0xe24b4a, 0xa78bfa, 0xff7900][i], [0x5c1214, 0x35246b, 0x5a2500][i]));
          o.rotation.set(1.1 + i * .5, i * .9, 0); return o;
        });
        return { coeur: c, anime: function (s) {
          c.rotation.y += .006 * s; c.rotation.x += .003 * s; cage.rotation.y -= .004 * s;
          an.forEach(function (o, i) { o.rotation.z += .004 * s; o.rotation.x += .002 * s * (i % 2 ? 1 : -1); });
        } };
      }
    },

    // Sphère d'ambre à quatre étoiles, six sphères en orbite, aura qui monte.
    dbz: {
      fond: 0x0b0501, cle: 0xfff0c8, coeur: 0xff8a1a, voix: 0xffe14a,
      grains: { c: 0xffc23d, sens: 1, taille: .13 }, sol: [0xff8c00, 0x5a3000],
      construire: function (T, n, d, a) {
        var etoile = a.etoile(.36, .08), rouge = a.mat(0xc81e10, 0x8a1206, { metalness: .1 });
        var verre = function (r) { return a.mat(0xff8a1a, 0xa34700, { transparent: true, opacity: .64, metalness: .15, roughness: .08 }); };
        var c = a.mesh(n, new T.SphereGeometry(2, 48, 32), verre());
        var dedans = new T.Group(); n.add(dedans);
        [[-.62, .55], [.62, .55], [-.62, -.6], [.62, -.6]].forEach(function (p) {
          var e = a.mesh(dedans, etoile, rouge); e.position.set(p[0], p[1], 1.25); e.renderOrder = -1;
        });
        var orbite = new T.Group(); n.add(orbite);
        var petites = [1, 2, 3, 5, 6, 7].map(function (nb, i) {
          var g = new T.Group(), b = a.mesh(g, new T.SphereGeometry(.52, 24, 16), verre());
          for (var k = 0; k < nb; k++) {
            var e = a.mesh(g, etoile, rouge), t = k / nb * 6.283, r = nb === 1 ? 0 : .26;
            e.scale.setScalar(.34); e.position.set(Math.cos(t) * r, Math.sin(t) * r, .34); e.renderOrder = -1;
          }
          b.material.opacity = .7; g.userData.t = i / 6 * 6.283; orbite.add(g); return g;
        });
        orbite.rotation.x = .38;
        var aura = [0, 1, 2].map(function (i) {
          var o = a.halo(n, 9 + i * 4, 13 + i * 4, [0xffe14a, 0xff9a1a, 0xff5a00][i], .2); o.position.set(0, 1 + i * .5, -2 - i * .4); return o;
        });
        var ondes = [0, 1].map(function () { var o = a.mesh(d, new T.TorusGeometry(1, .03, 6, 90), a.lueur(0xffc23d, .5)); o.rotation.x = Math.PI / 2; o.position.y = -6.6; return o; });
        var t = 0;
        return { coeur: c, anime: function (s, ts, v) {
          t += .01 * s; dedans.rotation.y = Math.sin(t * .8) * .5;
          petites.forEach(function (g) { g.position.set(Math.cos(g.userData.t + t) * 5.2, 0, Math.sin(g.userData.t + t) * 5.2); });
          aura.forEach(function (o, i) { o.scale.set(1 + Math.sin(ts * .006 + i) * .05, 1 + v * .25 + Math.sin(ts * .009 + i * 2) * .07, 1); o.material.opacity = .28 + v * .35; });
          ondes.forEach(function (o, i) { var k = (t * .5 + i * .5) % 1; o.scale.setScalar(2 + k * 16); o.material.opacity = (1 - k) * .45; });
        } };
      }
    },

    // Réacteur bleu à dix bobines, armature hexagonale rouge, éclats en vol.
    avengers: {
      fond: 0x03040c, cle: 0xdfeaff, coeur: 0xa8e4ff, voix: 0xffffff,
      grains: { c: 0x9fd0ff, sens: 0, taille: .08 }, sol: [0x3d6fd6, 0x1a2a5c],
      construire: function (T, n, d, a) {
        var c = a.mesh(n, new T.CylinderGeometry(.85, .85, .5, 48), a.mat(0xa8e4ff, 0x4fb4ff, { metalness: 0 })); c.rotation.x = Math.PI / 2;
        var halo = a.halo(n, 9, 9, 0x3f9dff, .4); halo.position.z = -.3;
        var acier = a.mat(0xaab4c6, 0x161c28, { metalness: .85 }), bleu = a.mat(0x6cc8ff, 0x1f7fd6);
        [1.35, 2.75].forEach(function (r, i) { a.mesh(n, new T.TorusGeometry(r, .12 + i * .08, 12, 80), acier); });
        var bob = new T.Group(); n.add(bob);
        for (var i = 0; i < 10; i++) {
          var t = i / 10 * 6.283, b = a.mesh(bob, new T.BoxGeometry(.95, .62, .42), i % 2 ? bleu : acier);
          b.position.set(Math.cos(t) * 2.05, Math.sin(t) * 2.05, 0); b.rotation.z = t;
        }
        var hex = [3.9, 5.1].map(function (r, i) { return a.mesh(n, new T.TorusGeometry(r, .1 + i * .04, 8, 6), a.mat([0xc41e3a, 0xd8a441][i], [0x5a0a18, 0x4a3208][i])); });
        var eclats = []; for (i = 0; i < 26; i++) {
          var e = a.mesh(d, new T.TetrahedronGeometry(.16 + Math.random() * .3), i % 3 ? acier : a.mat(0xc41e3a, 0x4a0812));
          e.userData = { t: Math.random() * 6.283, r: 7 + Math.random() * 6, y: (Math.random() - .5) * 9, v: .3 + Math.random() * .7 }; eclats.push(e);
        }
        var tp = 0;
        return { coeur: c, anime: function (s, ts, v) {
          tp += .004 * s; bob.rotation.z -= .006 * s; hex[0].rotation.z += .004 * s; hex[1].rotation.z -= .0025 * s;
          hex[1].rotation.x = Math.sin(tp) * .5; hex[0].rotation.y = Math.cos(tp * .8) * .35;
          halo.material.opacity = .45 + v * .5 + Math.sin(ts * .004) * .03;
          eclats.forEach(function (e) { var u = e.userData, t = u.t + tp * u.v; e.position.set(Math.cos(t) * u.r, u.y, Math.sin(t) * u.r - 3); e.rotation.x += .01 * s; e.rotation.y += .013 * s; });
        } };
      }
    },

    // Anneau d'or gravé, braises montantes, montagnes et lueur à l'horizon.
    sda: {
      fond: 0x080502, cle: 0xffdf9a, coeur: 0xe0b03a, voix: 0xff8a2a,
      grains: { c: 0xff9a3d, sens: 1, taille: .1 },
      construire: function (T, n, d, a) {
        var runes = 'ᚨᚾᚾᚢᛗᛁᚾᚨ᛫ᛖᛚᛞᚨᚱ᛫ᛗᛁᚦᚱᛁᚾ᛫';
        var grave = a.toile(2048, 128, function (x, w, h) {
          x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.font = 'bold 112px "Segoe UI Historic","Noto Sans Runic",serif'; x.textBaseline = 'middle';
          // Chaque signe est posé à pas fixe : la gravure se referme sans couture.
          var s = Array.from(runes), p = w / s.length; x.textAlign = 'center'; s.forEach(function (r, i) { x.fillText(r, (i + .5) * p, h / 2); });
        });
        // Profil d'une alliance : plate au-dehors, bombée au-dedans.
        var pr = [[2.75, -.75], [3.02, -.72], [3.12, -.5], [3.12, .5], [3.02, .72], [2.75, .75], [2.6, .4], [2.56, 0], [2.6, -.4], [2.75, -.75]].map(function (p) { return new T.Vector2(p[0], p[1]); });
        var anneau = new T.Group(); n.add(anneau);
        var c = a.mesh(anneau, new T.LatheGeometry(pr, 128), a.mat(0xe0b03a, 0x5c3c04, { metalness: .6, roughness: .24, side: T.DoubleSide }));
        var bande = function (r, cote) { return a.mesh(anneau, new T.CylinderGeometry(r, r, .8, 128, 1, true), new T.MeshBasicMaterial({ alphaMap: grave, color: 0xffc46a, transparent: true, side: cote, blending: T.AdditiveBlending, depthWrite: false })); };
        var dehors = bande(3.14, T.FrontSide), dedans = bande(2.54, T.BackSide);
        anneau.rotation.set(1.05, 0, .28);
        var cercle = a.mesh(n, new T.TorusGeometry(5.2, .025, 6, 140), a.mat(0xd4af37, 0x6a5010)); cercle.rotation.x = 1.35;
        a.relief(d, 0x1d1409, 0xd4af37, 15);
        var feu = a.halo(d, 44, 30, 0xff5a14, .5); feu.position.set(9, 1, -42);
        return { coeur: c, anime: function (s, ts, v) {
          c.rotation.y += .004 * s; dehors.rotation.y += .004 * s; dedans.rotation.y += .004 * s;
          anneau.rotation.x = 1.05 + Math.sin(ts * .00035) * .25; cercle.rotation.z += .002 * s; cercle.rotation.y = Math.sin(ts * .0003) * .3;
          dehors.material.opacity = dedans.material.opacity = .75 + v * .25 + Math.sin(ts * .002) * .2;
          feu.material.opacity = .55 + Math.sin(ts * .003) * .12 + v * .3;
        } };
      }
    },

    // Éclat de glace, braise au cœur, sphère armillaire, neige et cimes.
    got: {
      fond: 0x030912, cle: 0xd8ecff, coeur: 0xff7a3d, voix: 0xffd08a,
      grains: { c: 0xe6f4ff, sens: -1, taille: .1 },
      construire: function (T, n, d, a) {
        var c = a.mesh(n, new T.IcosahedronGeometry(.95, 1), a.mat(0xff7a3d, 0xd8400c, { metalness: 0, flatShading: true }));
        var glace = a.mat(0xa9dcff, 0x14406a, { transparent: true, opacity: .62, metalness: .1, roughness: .1, flatShading: true });
        var cristal = new T.Group(); n.add(cristal);
        var geo = new T.ConeGeometry(.42, 2.3, 5); geo.translate(0, 1.15, 0);
        // Directions bien réparties sur la sphère (spirale de Fibonacci).
        for (var i = 0; i < 22; i++) {
          var y = 1 - (i + .5) / 11, r = Math.sqrt(1 - y * y), t = i * 2.39996, v = new T.Vector3(Math.cos(t) * r, y, Math.sin(t) * r);
          var p = a.mesh(cristal, geo, glace); p.position.copy(v).multiplyScalar(1.05); p.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v); p.scale.set(1, .55 + (i * 7 % 5) * .16, 1);
        }
        var bronze = a.mat(0xc08a4a, 0x3a2208, { metalness: .85 });
        var cercles = [4.1, 4.7, 5.4].map(function (r, i) {
          var g = new T.Group(); n.add(g); a.mesh(g, new T.TorusGeometry(r, .09, 4, 90), bronze);
          for (var k = 0; k < 12 + i * 4; k++) { var q = k / (12 + i * 4) * 6.283, m = a.mesh(g, new T.BoxGeometry(.28, .07, .22), bronze); m.position.set(Math.cos(q) * r, Math.sin(q) * r, 0); m.rotation.z = q; }
          g.rotation.set(.5 + i * .8, i * .7, 0); return g;
        });
        a.relief(d, 0x24425f, 0xa9dcff, 17);
        return { coeur: c, anime: function (s, ts, v) {
          cristal.rotation.y += .003 * s; cristal.rotation.x += .0012 * s; c.rotation.y -= .01 * s;
          cercles.forEach(function (g, i) { g.rotation.x += .0022 * s * (i % 2 ? -1 : 1); g.rotation.z += .0035 * s; });
          glace.emissiveIntensity = 1 + v * 2;
        } };
      }
    }
  };

  /* ============================================================
     Le moteur : un seul rendu, la scène du thème est remplacée à chaud
     ============================================================ */
  function creer(T) {
    var toile = document.getElementById('maj3d');
    // Sans vraie carte graphique, la 3D occuperait le processeur en continu :
    // mieux vaut alors garder le fond d'origine.
    var R = new T.WebGLRenderer({ canvas: toile, antialias: true, alpha: true, failIfMajorPerformanceCaveat: true });
    var sc = new T.Scene(), cam = new T.PerspectiveCamera(55, 1, .1, 120), a = atelier(T);
    var lum = new T.PointLight(0xffffff, 1.6, 60), dens = Math.min(devicePixelRatio || 1, 1.5);
    lum.position.set(6, 8, 10); sc.add(lum, new T.AmbientLight(0x8a7a86, .75));
    R.setClearColor(0, 0); cam.position.set(0, 1, 15);
    var S = null, actuel = '', raf = 0, dernier = 0, lents = 0, vus = 0, niveau = 0, v1 = new T.Color(), v2 = new T.Color();

    function taille() {
      R.setPixelRatio(dens); R.setSize(innerWidth, innerHeight, false);
      cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix();
    }
    function vider(g) {
      g.traverse(function (o) {
        if (o.geometry) o.geometry.dispose();
        [].concat(o.material || []).forEach(function (m) { if (m.alphaMap) m.alphaMap.dispose(); m.dispose(); });
      });
      sc.remove(g);
    }
    function grains(d, tout) {
      var nb = tout ? 1500 : 700, pos = new Float32Array(nb * 3);
      for (var i = 0; i < pos.length; i++) pos[i] = (Math.random() - .5) * (i % 3 === 1 ? 34 : 60);
      var g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3));
      // Un point rond et flou : le carré par défaut se voit de près.
      var rond = a.toile(32, 32, function (x) { var f = x.createRadialGradient(16, 16, 0, 16, 16, 16); f.addColorStop(0, '#fff'); f.addColorStop(.45, '#999'); f.addColorStop(1, '#000'); x.fillStyle = f; x.fillRect(0, 0, 32, 32); });
      var o = new T.Points(g, new T.PointsMaterial({ color: d.c, size: d.taille * 2, alphaMap: rond, transparent: true, opacity: .9, depthWrite: false }));
      o.userData.sens = d.sens; return o;
    }
    function monter() {
      if (S) { vider(S.noyau); vider(S.decor); }
      var d = SCENES[theme];
      S = { d: d, noyau: new T.Group(), decor: new T.Group(), k: 1 };
      sc.add(S.noyau, S.decor); sc.fog = new T.FogExp2(d.fond, d.sol ? .035 : .022); lum.color.setHex(d.cle);
      S.p = d.construire(T, S.noyau, S.decor, a);
      S.grains = grains(d.grains, mode === 'immersif'); S.decor.add(S.grains);
      if (d.sol) { S.sol = new T.GridHelper(120, 60, d.sol[0], d.sol[1]); S.sol.position.y = -7; S.decor.add(S.sol); }
      actuel = theme + mode; eclairer();
    }
    function eclairer() {
      // Sur le thème clair, des grains pâles disparaîtraient.
      var clair = document.documentElement.classList.contains('light');
      if (S) { S.grains.material.color.setHex(clair ? 0x8a4a5a : S.d.grains.c); sc.fog.color.setHex(clair ? 0xeceaf3 : S.d.fond); }
    }
    function bouger(s, ts) {
      S.p.anime(s, ts, niveau);
      var g = S.grains, sens = g.userData.sens, p = g.geometry.attributes.position;
      if (!sens) g.rotation.y += .0004 * s;
      else {
        for (var i = 0; i < p.count; i++) {
          var y = p.getY(i) + sens * (.02 + (i % 7) * .006) * s * .7;
          p.setY(i, y > 17 ? -17 : y < -17 ? 17 : y);
        }
        p.needsUpdate = true;
      }
      if (S.sol) S.sol.position.z = (S.sol.position.z + .02 * s) % 2;
    }
    function peindre(ts, fige) {
      var im = mode === 'immersif', zen = document.body.classList.contains('zen');
      niveau += ((voix ? 1 : 0) - niveau) * .1;
      var s = (1 + niveau * 2.2) * (im ? 1 : .45);
      if (!fige) bouger(s, ts);
      S.noyau.scale.setScalar(1 + niveau * (.13 + (fige ? 0 : Math.sin(ts * .012) * .05)));
      S.p.coeur.material.color.copy(v1.setHex(S.d.coeur)).lerp(v2.setHex(S.d.voix), niveau);
      var amp = fige ? 0 : im ? 6 : 2;
      cam.position.x += (mx * amp - cam.position.x) * .05;
      cam.position.y += (1 - my * amp * .6 - cam.position.y) * .05;
      cam.position.z += ((zen ? 12 : 15) - cam.position.z) * (fige ? 1 : .06);
      cam.lookAt(0, 0, 0); R.render(sc, cam);
    }
    function utile() {
      return !document.hidden && !(typeof standbyActive !== 'undefined' && standbyActive) &&
        document.getElementById('tafOverlay').style.display !== 'flex';
    }
    function tour(ts) {
      raf = requestAnimationFrame(tour);
      var fige = calme.matches, pas = ts - dernier;
      if (pas < (fige ? 400 : 31)) return;
      dernier = ts;
      if (!utile()) { vus = 0; return; }
      // Trop lent sur cette machine : on réduit d'abord la finesse de l'image.
      if (!fige && ++vus > 30) { lents += pas > 60 ? 1 : lents > 0 ? -1 : 0; if (lents > 40 && dens > .6) { dens = dens > 1 ? 1 : .6; lents = vus = 0; taille(); } }
      peindre(ts, fige);
    }
    addEventListener('resize', function () { if (raf) taille(); });
    toile.addEventListener('webglcontextlost', function (e) { e.preventDefault(); arreter(); panne = 'perdue'; appliquer(); });
    function arreter() { cancelAnimationFrame(raf); raf = 0; }
    return {
      lancer: function () { if (actuel !== theme + mode) monter(); taille(); eclairer(); if (!raf) { vus = 0; raf = requestAnimationFrame(tour); } },
      arreter: arreter, eclairer: eclairer
    };
  }

  function charger() {
    if (!chargement) chargement = new Promise(function (ok, non) {
      if (window.THREE) return ok();
      var s = document.createElement('script'); s.src = '/3d/three.min.js'; s.onload = ok; s.onerror = non; document.head.appendChild(s);
    }).then(function () { moteur = creer(window.THREE); });
    return chargement;
  }

  /* ============================================================
     État : qui s'affiche, le fond 3D ou les fonds d'origine
     ============================================================ */
  function appliquer() {
    var b = document.body, veut = mode !== 'plat' && !!SCENES[theme] && !panne;
    b.classList.toggle('relief', mode !== 'plat');
    b.classList.toggle('relief-fort', mode === 'immersif');
    if (!veut) { if (moteur) moteur.arreter(); b.classList.remove('scene3d'); afficher(); return; }
    charger().then(function () {
      if (mode === 'plat' || !SCENES[theme] || panne) return;
      moteur.lancer(); b.classList.add('scene3d'); afficher();
    }).catch(function () { panne = window.THREE ? 'gpu' : 'fichier'; b.classList.remove('scene3d'); afficher(); });
  }
  function afficher() {
    document.querySelectorAll('[data-mode3d]').forEach(function (x) { x.setAttribute('aria-pressed', x.dataset.mode3d === mode); });
    var n = document.getElementById('etat3d');
    if (n) n.textContent = mode === 'plat' ? 'Fonds d\'origine, sans relief.'
      : panne === 'gpu' ? 'Cette machine n\'a pas d\'accélération graphique : le fond d\'origine est gardé, les vignettes restent en relief.'
      : panne ? 'Le fond 3D n\'a pas pu se charger. Rechargez la page pour réessayer.'
      : !SCENES[theme] ? 'Une image ou aucun fond est choisi : seules les vignettes sont en relief.'
      : mode === 'doux' ? 'Mouvements lents, relief léger.' : 'Scène complète, qui suit la souris.';
  }

  /* ============================================================
     Vignettes : inclinaison légère vers le pointeur
     ============================================================ */
  var tuile = null;
  function reposer() {
    if (!tuile) return;
    tuile.classList.remove('incline');
    ['--rx', '--ry', '--lx', '--ly'].forEach(function (v) { tuile.style.removeProperty(v); }); tuile = null;
  }
  function pencher(e) {
    mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5;
    if (mode === 'plat' || calme.matches || !souris) return;
    var t = e.target.closest ? e.target.closest('.dash-widget') : null;
    if (t !== tuile) reposer();
    // Rien ne bouge pendant qu'on range les vignettes, ni pendant un appui.
    if (!t || e.buttons || /dash-editing/.test(document.body.className)) return reposer();
    var r = t.getBoundingClientRect(), k = (mode === 'immersif' ? 7 : 3) * Math.min(1, 520 / Math.max(r.width, r.height));
    var x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    tuile = t; t.classList.add('incline');
    // Un cadre embarqué (TAF, lecteur) garde la souris pour lui : il reste droit.
    if (t.querySelector('iframe')) k = 0;
    t.style.setProperty('--ry', ((x - .5) * k).toFixed(2) + 'deg'); t.style.setProperty('--rx', ((.5 - y) * k).toFixed(2) + 'deg');
    t.style.setProperty('--lx', (x * 100).toFixed(0) + '%'); t.style.setProperty('--ly', (y * 100).toFixed(0) + '%');
  }

  window.MAJIN3D = {
    regler: function (m) { if (MODES.indexOf(m) === -1) return; mode = m; try { localStorage.setItem(CLE, m); } catch (e) { /* indisponible */ } reposer(); appliquer(); },
    theme: function (t) { theme = t || ''; appliquer(); },
    parle: function (v) { voix = !!v; },
    couleurs: function () { if (moteur) moteur.eclairer(); },
    etat: function () { return { mode: mode, theme: theme, panne: panne }; }
  };

  addEventListener('load', function () {
    // Rien de choisi : Nexus. Une image personnelle ou « aucun fond » est respectée.
    theme = lire('majin_wallpaper') ? '' : lire('majin_wallpaper_fx') || 'nexus';
    addEventListener('pointermove', pencher, { passive: true });
    document.documentElement.addEventListener('pointerleave', reposer);
    document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-mode3d]'); if (b) window.MAJIN3D.regler(b.dataset.mode3d); });
    appliquer();
  });
})();
