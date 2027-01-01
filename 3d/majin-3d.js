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
 * Le fond du dragon est dans majin-dragon.js, le ciel vivant dans majin-ciel.js,
 * les écrans de veille en 3D dans majin-veilles.js, leur accord avec le fond dans
 * majin-assorti.js. Tous se servent des outils de l'atelier ci-dessous.
 */
(function () {
  'use strict';

  var CLE = 'majin_3d', MODES = ['plat', 'doux', 'immersif'];
  var calme = matchMedia('(prefers-reduced-motion:reduce)');
  var souris = matchMedia('(hover:hover) and (pointer:fine)').matches;
  var mode = lire(CLE), theme = choisi(), voix = false;
  if (MODES.indexOf(mode) === -1) mode = innerWidth < 760 ? 'doux' : 'immersif';
  var moteur = null, panne = '', chargement = null, mx = 0, my = 0;

  function lire(c) { try { return localStorage.getItem(c); } catch (e) { return null; } }
  // Rien de choisi : le dragon. Une image personnelle ou « aucun fond » est respectée.
  function choisi() { return lire('majin_wallpaper') ? '' : actuelle(lire('majin_wallpaper_fx') || 'dragon'); }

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
      },

      // Bruit doux et bruit en couches, à placer en tête d'un shader.
      GL: `
        float h31(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
        float bruit(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
          return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
                     mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
        float fbm(vec3 p){float s=0.,k=.5;for(int i=0;i<4;i++){s+=k*bruit(p);p=p*2.03+1.7;k*=.5;}return s;}
      `,
      // Matière écrite en shader. uT (temps, en secondes) est toujours fourni.
      shader: function (vs, fs, u, o) {
        var un = { uT: { value: 0 } };
        Object.keys(u || {}).forEach(function (k) { un[k] = { value: u[k] && u[k].isColor ? u[k] : typeof u[k] === 'string' ? new T.Color(u[k]) : u[k] }; });
        return new T.ShaderMaterial(Object.assign({ uniforms: un, vertexShader: a.GL + vs, fragmentShader: a.GL + fs }, o));
      },
      additif: function (o) { return Object.assign({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }, o); },
      // Ciel : une grande sphère. « corps » calcule la couleur c selon la direction d.
      ciel: function (g, corps, u) {
        var m = a.shader('varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
          'varying vec3 vD;uniform float uT;' + Object.keys(u || {}).map(function (k) { return 'uniform ' + (typeof u[k] === 'number' ? 'float ' : 'vec3 ') + k + ';'; }).join('') +
          'void main(){vec3 d=normalize(vD),c=vec3(0.);' + corps + 'gl_FragColor=vec4(c,1.);}', u, { side: T.BackSide, depthWrite: false });
        var o = a.mesh(g, new T.SphereGeometry(95, 32, 20), m); o.renderOrder = -10; o.frustumCulled = false; return m;
      },
      // Grains animés par la carte graphique. un(i) donne [x, y, z, taille, hasard] ;
      // « bouge » est un bout de GLSL qui modifie p (position), c (couleur) et o (opacité).
      points: function (g, nb, un, bouge, c1, c2) {
        var p = new Float32Array(nb * 3), q = new Float32Array(nb * 2);
        for (var i = 0; i < nb; i++) { var v = un(i, nb); p.set(v.slice(0, 3), i * 3); q[i * 2] = v[3] || .1; q[i * 2 + 1] = v[4] === undefined ? Math.random() : v[4]; }
        var geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(p, 3)); geo.setAttribute('aQ', new T.BufferAttribute(q, 2));
        var m = a.shader('attribute vec2 aQ;uniform float uT,uH;uniform vec3 uC1,uC2;varying vec4 vC;void main(){vec3 p=position,c=mix(uC1,uC2,aQ.y);float o=1.,h=aQ.y;' + bouge +
          'vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(aQ.x*uH/max(.5,-mv.z),0.,90.);vC=vec4(c,o);}',
          'varying vec4 vC;void main(){float d=length(gl_PointCoord-.5)*2.;float k=pow(max(0.,1.-d),1.8);gl_FragColor=vec4(vC.rgb*vC.a*k,1.);}',
          { uC1: new T.Color(c1), uC2: new T.Color(c2 === undefined ? c1 : c2), uH: innerHeight * 1.1 }, a.additif());
        var o = new T.Points(geo, m); o.frustumCulled = false; g.add(o); return m;
      },
      // Nuages en volume : des bouffées toujours tournées vers la caméra, éclairées
      // par le dessus et, à chaque éclair, de l'intérieur.
      nuages: function (g, nb, zone, taille, haut, bas) {
        var tex = a.toile(128, 128, function (x) {
          for (var i = 0; i < 60; i++) {
            var t = Math.random() * 6.283, r = Math.sqrt(Math.random()) * 36, X = 64 + Math.cos(t) * r, Y = 64 + Math.sin(t) * r * .8, R = 8 + Math.random() * 18;
            var f = x.createRadialGradient(X, Y, 0, X, Y, R); f.addColorStop(0, 'rgba(255,255,255,.3)'); f.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = f; x.fillRect(0, 0, 128, 128);
          }
        });
        var c = [], k = [], h = [], ix = [], l = [];
        for (var i = 0; i < nb; i++) l.push([(Math.random() - .5) * zone[0], (Math.random() - .5) * zone[1], (Math.random() - .5) * zone[2], Math.random()]);
        l.sort(function (x, y) { return x[2] - y[2]; }).forEach(function (v, i) {
          [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (q) { c.push(v[0], v[1], v[2]); k.push(q[0], q[1]); h.push(v[3]); });
          ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
        });
        var geo = new T.BufferGeometry(); geo.setIndex(ix);
        geo.setAttribute('position', new T.Float32BufferAttribute(c, 3)); geo.setAttribute('aK', new T.Float32BufferAttribute(k, 2)); geo.setAttribute('aH', new T.Float32BufferAttribute(h, 1));
        var m = a.shader(`attribute vec2 aK;attribute float aH;uniform float uT,uL,uS;varying vec2 vK,vR;varying float vH,vB;varying vec3 vP;
          void main(){vec3 p=position;p.x=mod(p.x+uT*(.25+aH*.35)+uL*.5,uL)-uL*.5;vB=smoothstep(.5,.4,abs(p.x/uL));
          float s=uS*(.6+aH*.8),t=aH*6.28+uT*.03*(aH-.5);vK=aK;vR=mat2(cos(t),sin(t),-sin(t),cos(t))*aK;vH=aH;
          vec4 mv=modelViewMatrix*vec4(p,1.);mv.xy+=aK*s*vec2(1.5,.85);vP=(modelMatrix*vec4(p,1.)).xyz+vec3(aK*s,0.);
          vB*=smoothstep(2.,9.,-mv.z);gl_Position=projectionMatrix*mv;}`,
          `uniform sampler2D uTex;uniform vec3 uHaut,uBas,uFeu;uniform vec4 uEcl;uniform float uO;varying vec2 vK,vR;varying float vH,vB;varying vec3 vP;
          void main(){float d=texture2D(uTex,vR*.5+.5).a;float al=smoothstep(.05,.9,d)*smoothstep(1.,.35,length(vK))*vB*uO;
          vec3 c=mix(uBas,uHaut,clamp(vK.y*.5+.45+(d-.5)*.5,0.,1.));
          c+=uFeu*uEcl.w*(.15+1.6/(1.+.05*dot(vP-uEcl.xyz,vP-uEcl.xyz)))*(.4+d*.6);gl_FragColor=vec4(c,al);}`,
          { uTex: tex, uL: zone[0], uS: taille, uHaut: new T.Color(haut), uBas: new T.Color(bas), uFeu: new T.Color(0xbcd4ff), uEcl: new T.Vector4(0, 0, 0, 0), uO: .6 }, { transparent: true, depthWrite: false });
        var o = a.mesh(g, geo, m); o.frustumCulled = false; o.maj = m; return o;
      },
      // Éclairs : quelques tracés ramifiés, tirés un par un. Un tir s'éteint en
      // douceur et ne se répète jamais vite : aucun clignotement.
      foudre: function (g, nb, c, ep) {
        var tirs = [];
        function trait(P, A, B, e, prof) {
          var pts = [A, B];
          for (var n = 0; n < 6; n++) {
            var q = [pts[0]];
            for (var i = 1; i < pts.length; i++) {
              var u = pts[i - 1], w = pts[i], j = u.distanceTo(w) * .17;
              q.push(new T.Vector3((u.x + w.x) / 2 + (Math.random() - .5) * j * 2, (u.y + w.y) / 2 + (Math.random() - .5) * j, (u.z + w.z) / 2 + (Math.random() - .5) * j), w);
            }
            pts = q;
          }
          for (i = 1; i < pts.length; i++) {
            var a0 = pts[i - 1], b0 = pts[i], dx = b0.x - a0.x, dy = b0.y - a0.y, L = Math.hypot(dx, dy) || 1, k0 = 1 - (i - 1) / pts.length * .7, k1 = 1 - i / pts.length * .7;
            var nx = -dy / L * e, ny = dx / L * e;
            P.push(a0.x - nx * k0, a0.y - ny * k0, a0.z, a0.x + nx * k0, a0.y + ny * k0, a0.z, b0.x + nx * k1, b0.y + ny * k1, b0.z, a0.x - nx * k0, a0.y - ny * k0, a0.z, b0.x + nx * k1, b0.y + ny * k1, b0.z, b0.x - nx * k1, b0.y - ny * k1, b0.z);
            if (prof && Math.random() < .09) trait(P, a0, new T.Vector3(a0.x + (Math.random() - .5) * 7, a0.y - 1.5 - Math.random() * 4, a0.z), e * .5, prof - 1);
          }
        }
        for (var i = 0; i < nb; i++) {
          var P = []; trait(P, new T.Vector3(0, 9, 0), new T.Vector3((Math.random() - .5) * 6, -9, 0), ep || .07, 1);
          var geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(P, 3));
          var o = a.mesh(g, geo, a.lueur(c, 0)); o.visible = false; o.frustumCulled = false; tirs.push(o);
        }
        var vif = 0, cours = null, pos = new T.Vector3();
        return {
          pos: pos,
          tirer: function (x, y, z, ech, rot) { if (vif > .05) return; cours = tirs[Math.random() * nb | 0]; cours.position.set(x, y, z); cours.scale.setScalar(ech || 1); cours.rotation.z = rot || 0; cours.visible = true; pos.copy(cours.position); vif = 1; },
          maj: function (dt) { vif = Math.max(0, vif - dt * 1.5); if (cours) { cours.material.opacity = Math.pow(vif, 1.4); if (!vif) { cours.visible = false; cours = null; } } return vif * vif; }
        };
      },
      // Lumière qui bave autour des zones vives. Calculée au quart de la taille.
      eclat: function (R, force, seuil) {
        var op = { depthBuffer: false }, src = new T.WebGLRenderTarget(4, 4), b1 = new T.WebGLRenderTarget(4, 4, op), b2 = new T.WebGLRenderTarget(4, 4, op);
        var vs = 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}', S = new T.Scene(), C = new T.Camera();
        var flou = a.shader(vs, 'varying vec2 vU;uniform sampler2D uS;uniform vec2 uD;uniform float uMin;void main(){vec3 s=vec3(0.);float k=0.;for(int i=-6;i<=6;i++){float f=float(i),w=exp(-f*f*.06);vec3 x=texture2D(uS,vU+uD*f).rgb;s+=max(vec3(0.),x-uMin)*w;k+=w;}gl_FragColor=vec4(s/k,1.);}', { uS: null, uD: new T.Vector2(), uMin: seuil }, { depthTest: false, depthWrite: false });
        var pose = a.shader(vs, 'varying vec2 vU;uniform sampler2D uS;uniform float uF;void main(){gl_FragColor=vec4(texture2D(uS,vU).rgb*uF,0.);}', { uS: null, uF: force }, { depthTest: false, depthWrite: false, transparent: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor });
        var q = a.mesh(S, new T.PlaneGeometry(2, 2), flou), L = 4, H = 4; q.frustumCulled = false;
        function passe(de, vers, x, y, min) { q.material = flou; flou.uniforms.uS.value = de.texture; flou.uniforms.uD.value.set(x / L, y / H); flou.uniforms.uMin.value = min; R.setRenderTarget(vers); R.render(S, C); }
        return {
          taille: function (l, h) { L = Math.max(2, l / 4 | 0); H = Math.max(2, h / 4 | 0); [src, b1, b2].forEach(function (r) { r.setSize(L, H); }); },
          rendre: function (sc, cam) {
            R.setRenderTarget(src); R.clear(); R.render(sc, cam);
            passe(src, b1, 1, 0, seuil); passe(b1, b2, 0, 1, 0); passe(b2, b1, 2.6, 0, 0); passe(b1, b2, 0, 2.6, 0);
            R.setRenderTarget(null); q.material = pose; pose.uniforms.uS.value = b2.texture;
            var ac = R.autoClear; R.autoClear = false; R.render(S, C); R.autoClear = ac;
          },
          vider: function () { [src, b1, b2, flou, pose, q.geometry].forEach(function (o) { o.dispose(); }); }
        };
      }
    };
    return a;
  }

  /* construire(T, noyau, decor, a, immersif) remplit deux groupes : « noyau » (suit la
     voix) et « decor ». Elle rend la matière du cœur, et anime(s, ts, v) où s
     est la vitesse voulue et v le niveau de voix, de 0 à 1. En option :
     clair(oui) pour le thème clair, eclat (force) pour la lumière qui bave, fige()
     si la scène doit suivre l'heure même quand les mouvements sont réduits.
     Une scène sans « grains » n'en a pas ; « vise » relève le regard. */
  var SCENES = {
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
    var S = null, actuel = '', raf = 0, dernier = 0, lents = 0, vus = 0, niveau = 0, nette = false, v1 = new T.Color(), v2 = new T.Color(), bave = null;

    function taille() {
      R.setPixelRatio(dens); R.setSize(innerWidth, innerHeight, false);
      cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix();
      if (bave) bave.taille(innerWidth * dens, innerHeight * dens);
    }
    function vider(g) {
      g.traverse(function (o) {
        if (o.geometry) o.geometry.dispose();
        [].concat(o.material || []).forEach(function (m) { if (m.alphaMap) m.alphaMap.dispose(); if (m.uniforms && m.uniforms.uTex) m.uniforms.uTex.value.dispose(); m.dispose(); });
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
      S.p = d.construire(T, S.noyau, S.decor, a, mode === 'immersif');
      if (bave) { bave.vider(); bave = null; }
      if (S.p.eclat && mode === 'immersif') bave = a.eclat(R, S.p.eclat, .5);
      if (d.grains) { S.grains = grains(d.grains, mode === 'immersif'); S.decor.add(S.grains); }
      if (d.sol) { S.sol = new T.GridHelper(120, 60, d.sol[0], d.sol[1]); S.sol.position.y = -7; S.decor.add(S.sol); }
      actuel = theme + mode; eclairer();
    }
    function eclairer() {
      // Sur le thème clair, des grains pâles disparaîtraient.
      var clair = document.documentElement.classList.contains('light');
      if (S) { if (S.grains) S.grains.material.color.setHex(clair ? 0x8a4a5a : S.d.grains.c); sc.fog.color.setHex(clair ? 0xeceaf3 : S.d.fond); if (S.p.clair) S.p.clair(clair); nette = clair; }
    }
    function bouger(s, ts) {
      S.p.anime(s, ts, niveau);
      if (!S.grains) return;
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
      if (!fige) bouger(s, ts); else if (S.p.fige) S.p.fige();
      S.noyau.scale.setScalar(1 + niveau * (.13 + (fige ? 0 : Math.sin(ts * .012) * .05)));
      S.p.coeur.material.color.copy(v1.setHex(S.d.coeur)).lerp(v2.setHex(S.d.voix), niveau);
      var amp = fige ? 0 : im ? 6 : 2;
      cam.position.x += (mx * amp - cam.position.x) * .05;
      cam.position.y += (1 - my * amp * .6 - cam.position.y) * .05;
      cam.position.z += ((zen ? 12 : 15) - cam.position.z) * (fige ? 1 : .06);
      cam.lookAt(0, S.d.vise || 0, 0); R.render(sc, cam);
      // Sur fond clair, tout baverait : on s'en passe.
      if (bave && !nette) bave.rendre(sc, cam);
    }
    function utile() {
      // Inutile de peindre sous une ouverture (majin-ouverture.js) ou une veille.
      return !document.hidden && !(window.MAJIN3D.ouverture && window.MAJIN3D.ouverture.masque()) && !(typeof standbyActive !== 'undefined' && standbyActive) &&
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
      arreter: arreter, eclairer: eclairer, peindre: function () { peindre(performance.now(), true); }
    };
  }

  var biblio = null;
  function three() {
    if (!biblio) biblio = new Promise(function (ok, non) {
      if (window.THREE) return ok(window.THREE);
      var s = document.createElement('script'); s.src = '/3d/three.min.js'; s.onload = function () { ok(window.THREE); }; s.onerror = function () { biblio = null; non(); }; document.head.appendChild(s);
    });
    return biblio;
  }
  function charger() {
    if (!chargement) chargement = three().then(function (T) { moteur = creer(T); });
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
    }).catch(function () { panne = window.THREE ? 'gpu' : 'fichier'; b.classList.remove('scene3d'); afficher(); if (window.renderStandbyThemes) window.renderStandbyThemes(); });
  }
  function afficher() {
    if (window.MAJINCIEL) window.MAJINCIEL.maj();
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

  // Nexus a laissé la place au dragon : les machines qui l'avaient choisi, ou qui
  // le reçoivent encore par la synchronisation, suivent sans rien régler.
  function actuelle(t) { return t === 'nexus' ? 'dragon' : t || ''; }

  window.MAJIN3D = {
    regler: function (m) { if (MODES.indexOf(m) === -1) return; mode = m; try { localStorage.setItem(CLE, m); } catch (e) { /* indisponible */ } reposer(); appliquer(); if (window.renderStandbyThemes) window.renderStandbyThemes(); },
    theme: function (t) { theme = actuelle(t); appliquer(); if (window.MAJIN3D.assorti) window.MAJIN3D.assorti.maj(); },
    parle: function (v) { voix = !!v; },
    couleurs: function () { if (moteur) moteur.eclairer(); if (window.MAJIN3D.assorti) window.MAJIN3D.assorti.teindre(); },
    etat: function () { return { mode: mode, theme: theme, panne: panne }; },
    // Prépare le fond sans attendre la fin du chargement de la page, et peint une
    // image : l'ouverture se joue ensuite sans à-coup.
    amorcer: function () { demarrer(); return chargement ? chargement.then(function () { if (moteur && document.body.classList.contains('scene3d')) moteur.peindre(); }) : Promise.resolve(); },
    // Pour majin-dragon.js, majin-veilles.js et majin-ouverture.js.
    scenes: SCENES, three: three, atelier: atelier
  };

  var demarre = false;
  function demarrer() {
    if (demarre) return; demarre = true;
    theme = choisi();
    addEventListener('pointermove', pencher, { passive: true });
    document.documentElement.addEventListener('pointerleave', reposer);
    document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-mode3d]'); if (b) window.MAJIN3D.regler(b.dataset.mode3d); });
    appliquer();
    if (window.renderStandbyThemes) window.renderStandbyThemes(); // aperçus des veilles en 3D
  }
  addEventListener('load', demarrer);
})();
