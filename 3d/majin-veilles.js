/*!
 * MAJIN — écrans de veille en 3D.
 *
 * Une scène originale par thème de veille, sans image ni modèle extérieur.
 * index.html n'appelle que MAJIN3D.veille.lancer(theme, ecran, repli) et
 * MAJIN3D.veille.arreter(). En mode Plat, ou sans carte graphique, lancer()
 * laisse la main au « repli » : l'animation d'origine du thème.
 *
 * Ajouter une veille : une entrée dans VEILLES. construire(o) remplit o.g et
 * rend anime(t, dt). o.im vaut vrai en Immersif, o.cam est la caméra.
 */
(function () {
  'use strict';
  var M = window.MAJIN3D;
  if (!M) return;
  var PI2 = 6.28318;
  function h(a, b) { return a + Math.random() * (b - a); }

  var ETOILES = 'vec3 e=floor(d*140.);float et=step(.9965,h31(e))*(.4+.6*sin(uT*(1.+h31(e+9.)*2.)+h31(e+5.)*40.));c+=vec3(.8,.87,1.)*max(0.,et)*smoothstep(.75,.1,length(fract(d*140.)-.5));';

  /* Sphère dont la surface est un feu de filaments : cœurs, soleils, plasmas. */
  function plasma(o, r, c1, c2, c3, relief) {
    var m = o.a.shader(`varying vec3 vO,vN,vP;uniform float uT,uR;void main(){vO=normalize(position);float n=fbm(vO*2.2+uT*.22);vec3 p=position*(1.+(n-.45)*uR);vN=normalize(mat3(modelMatrix)*vO);vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
      `varying vec3 vO,vN,vP;uniform float uT;uniform vec3 uA,uB,uC;void main(){float n=fbm(vO*3.+uT*.16),f=fbm(vO*6.5+n*3.-uT*.24);float k=pow(1.-abs(f*2.-.95),7.);float b=pow(1.-max(0.,dot(normalize(vN),normalize(cameraPosition-vP))),2.2);
       vec3 c=mix(uA*.35,uB,smoothstep(.25,.75,n))*(.45+f*.7)+uC*k*.8+uB*b*.9;gl_FragColor=vec4(c,1.);}`, { uA: new o.T.Color(c1), uB: new o.T.Color(c2), uC: new o.T.Color(c3), uR: relief || 0 });
    return o.mesh(new o.T.SphereGeometry(r, 72, 48), m);
  }
  /* Montagnes : un plan dont la hauteur et la couleur viennent du même bruit. */
  function terrain(o, l, p, haut, pied, cime, lueur, plat) {
    var m = o.a.shader(`varying vec3 vP;varying float vH;uniform float uT,uH,uV;void main(){vec3 p=position;float v=smoothstep(uV,uV+14.,abs(p.x)+max(0.,-p.z-22.)*.9)*smoothstep(22.,11.,p.z);float n=fbm(vec3(p.xz*.13,1.));float r=1.-abs(fbm(vec3(p.xz*.09,7.))*2.-1.);p.y+=(n*.5+r*r*r)*uH*v;vH=(n*.5+r*r*r)*v;vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
      `varying vec3 vP;varying float vH;uniform float uT;uniform vec3 uP,uS,uL;void main(){vec3 n=normalize(cross(dFdx(vP),dFdy(vP)));if(n.y<0.)n=-n;float d=max(0.,dot(n,normalize(vec3(-.4,.6,.55))));vec3 c=mix(uP,uS,smoothstep(.55,1.,vH)*smoothstep(.3,.8,n.y))*(.25+d);c+=uL*pow(1.-abs(n.z),2.)*.25;float z=length(vP-cameraPosition);c=mix(c,uL*.22,1.-exp(-z*z*.0005));gl_FragColor=vec4(c,1.);}`,
      { uP: new o.T.Color(pied), uS: new o.T.Color(cime), uL: new o.T.Color(lueur), uH: haut, uV: plat === undefined ? 7 : plat }, { side: o.T.DoubleSide, extensions: { derivatives: true } });
    var g = new o.T.PlaneGeometry(l, p, o.im ? 150 : 90, o.im ? 90 : 54); g.rotateX(-Math.PI / 2);
    return o.mesh(g, m);
  }
  /* Une même forme répétée : place(i) donne [x, y, z, échelle, rx, ry, rz]. */
  function semis(o, geo, mat, nb) {
    var s = new o.T.InstancedMesh(geo, mat, nb), b = new o.T.Object3D(); s.frustumCulled = false; o.g.add(s);
    s.poser = function (place) { for (var i = 0; i < nb; i++) { var v = place(i); b.position.set(v[0], v[1], v[2]); b.rotation.set(v[4] || 0, v[5] || 0, v[6] || 0); if (v[3].length) b.scale.set(v[3][0], v[3][1], v[3][2]); else b.scale.setScalar(v[3]); b.updateMatrix(); s.setMatrixAt(i, b.matrix); } s.instanceMatrix.needsUpdate = true; };
    return s;
  }
  // Roche irrégulière : les sommets confondus bougent ensemble.
  function caillou(T) { var g = new T.IcosahedronGeometry(1, 1), p = g.attributes.position; for (var i = 0; i < p.count; i++) { var x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = .78 + .3 * Math.sin(x * 4.1 + y * 2.3) * Math.cos(z * 3.7 - y * 2.9) + .16 * Math.sin(z * 7 + x * 5); p.setXYZ(i, x * k, y * k * .85, z * k); } return g; }
  function lumiere(o, c, f, x, y, z) { var l = new o.T.PointLight(c, f, 70); l.position.set(x, y, z); o.g.add(l); return l; }
  // Octogramme : l'étoile à huit branches des zelliges.
  function huit(x, cx, cy, r, c) { x.fillStyle = c; for (var k = 0; k < 2; k++) { x.save(); x.translate(cx, cy); x.rotate(k * Math.PI / 4); x.fillRect(-r * .7, -r * .7, r * 1.4, r * 1.4); x.restore(); } }

  var VEILLES = {
    /* Orazhal plane dans son aura ; la caméra passe lentement d'un plan à l'autre. */
    orazhal: function (o) {
      var T = o.T, n = new T.Group(), d = new T.Group(); o.g.add(n, d);
      var p = M.scenes.dragon.construire(T, n, d, o.a, o.im), tete = new T.Vector3(), de = new T.Vector3(), vers = new T.Vector3(), A = new T.Vector3(), B = new T.Vector3(), debut = null;
      // Chaque plan pose la caméra (a) et ce qu'elle regarde (b). X suit le dragon.
      var PLANS = [
        function (a, b, X) { a.set(X, 1.2, 17.5); b.set(X, -2, 0); },
        function (a, b, X) { a.set(tete.x + 3.6, tete.y + .9, tete.z + 7); b.set(tete.x - .2, tete.y - 1.3, tete.z); },
        function (a, b, X) { a.set(X - 11, -1.8, 12.5); b.set(X, -1.2, -1); },
        function (a, b, X) { a.set(X + 9.5, 6, 13.5); b.set(X, -2, -1); }
      ], TENUE = 20, PASSE = 7;
      return function (t, dt) {
        if (debut === null) debut = t;
        // Il souffle plus fort de temps en temps, sans qu'on l'appelle.
        p.anime(dt / .032 * .75, t * 1000, .3 * Math.pow(.5 + .5 * Math.sin(t * .23), 6));
        p.dragon.updateWorldMatrix(true, false); tete.copy(p.echine[1]); p.dragon.localToWorld(tete);
        var u = (t - debut) / TENUE, i = Math.floor(u) % 4, k = Math.max(0, (u % 1) * TENUE - TENUE + PASSE) / PASSE, X = p.dragon.position.x * .8; k = k * k * k * (k * (k * 6 - 15) + 10);
        PLANS[i](de, vers, X); PLANS[(i + 1) % 4](A, B, X);
        o.cam.position.copy(de.lerp(A, k)); o.cam.position.x += Math.sin(t * .11) * .7; o.cam.position.y += Math.sin(t * .17) * .4; o.cam.lookAt(vers.lerp(B, k));
        // L'aura reste derrière lui, vue d'où que l'on soit.
        var D = p.dragon.position; A.set(D.x, D.y + 1, D.z); B.copy(A).sub(o.cam.position).normalize(); p.coeur.position.copy(A).addScaledVector(B, 8); p.coeur.lookAt(o.cam.position);
      };
    },

    /* Le lac du fond « Ciel vivant », à l'heure et au temps qu'il fait dans la ville. */
    ciel: function (o) {
      var d = new o.T.Group(); o.g.add(d);
      var p = M.scenes.ciel.construire(o.T, o.g, d, o.a, o.im);
      return function (t, dt) {
        if (dt) p.anime(dt / .032, t * 1000, 0); else p.fige();
        o.cam.position.set(Math.sin(t * .05) * 4, .6 + Math.sin(t * .07) * .9, 15); o.cam.lookAt(Math.sin(t * .031) * 3.5, 3.4, 0);
      };
    },

    /* MAJIN : un cœur de plasma au centre d'un réseau de neurones. */
    majin: function (o) {
      var T = o.T, a = o.a, t0 = [], i;
      o.ciel('float n=fbm(d*2.6+uT*.02);c=mix(vec3(.015,.008,.02),vec3(.17,.03,.07),smoothstep(.4,.85,n))+vec3(.1,.05,.2)*smoothstep(.5,.9,fbm(d*3.+9.));' + ETOILES);
      var coeur = plasma(o, 1.9, 0xff2a24, 0xff5a46, 0xffe0c8, .5);
      o.halo(13, 0xff3a2e, .45).position.z = -1;
      // Nœuds répartis sur trois coquilles, reliés à leurs voisins
      var N = []; for (i = 0; i < (o.im ? 120 : 70); i++) { var y = 1 - (i + .5) / (o.im ? 60 : 35), r = Math.sqrt(1 - y * y), q = i * 2.39996, R = 4.2 + (i % 3) * 1.15; N.push(new T.Vector3(Math.cos(q) * r * R, y * R * .86, Math.sin(q) * r * R)); }
      var P = [], K = [];
      function fil(A, B, C) { var ph = Math.random() * 9, L = null; for (var s = 0; s <= 14; s++) { var u = s / 14, v = new T.Vector3().addScaledVector(A, (1 - u) * (1 - u)).addScaledVector(C, 2 * u * (1 - u)).addScaledVector(B, u * u); if (L) { P.push(L.x, L.y, L.z, v.x, v.y, v.z); K.push((s - 1) / 14, ph, u, ph); } L = v; } }
      N.forEach(function (A, i) {
        N.map(function (B, j) { return [A.distanceTo(B), j]; }).sort(function (x, y) { return x[0] - y[0]; }).slice(1, 4).forEach(function (v) { if (v[1] > i) fil(A, N[v[1]], A.clone().add(N[v[1]]).multiplyScalar(.56)); });
        if (i % 2) fil(A.clone().normalize().multiplyScalar(1.9), A, A.clone().multiplyScalar(.6).add(new T.Vector3(h(-1, 1), h(-1, 1), h(-1, 1))));
      });
      var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('aK', new T.Float32BufferAttribute(K, 2));
      var synapse = a.shader('attribute vec2 aK;varying vec2 vK;void main(){vK=aK;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        'varying vec2 vK;uniform float uT;void main(){float p=fract(uT*.28+vK.y*.37),k=exp(-abs(vK.x-p*1.3)*16.);gl_FragColor=vec4(mix(vec3(.35,.1,.2),vec3(.3,.2,.6),fract(vK.y))*.55+mix(vec3(1.,.5,.4),vec3(.8,.65,1.),fract(vK.y))*k*1.5,1.);}', {}, a.additif());
      var reseau = new T.Group(); o.g.add(reseau); reseau.add(new T.LineSegments(g, synapse));
      var nds = a.points(reseau, N.length, function (i) { return [N[i].x, N[i].y, N[i].z, .55]; }, 'o=.65+.35*sin(uT*2.+h*50.);', 0xff6a5a, 0xb79bff);
      var anneaux = [5.9, 7.2, 8.6].map(function (r, i) {
        var G = new T.Group(); o.g.add(G); var m = a.mat([0xe24b4a, 0xa78bfa, 0xe24b4a][i], [0x6a1214, 0x35246b, 0x4a0e12][i]);
        for (var k = 0; k < 3; k++) { var b = new T.Mesh(new T.TorusGeometry(r, .045, 6, 60, 1.6), m); b.rotation.z = k * PI2 / 3; G.add(b); }
        for (k = 0; k < 36 + i * 12; k++) { var z = k / (36 + i * 12) * PI2, d = new T.Mesh(new T.BoxGeometry(k % 6 ? .1 : .34, .04, .04), m); d.position.set(Math.cos(z) * (r + .25), Math.sin(z) * (r + .25), 0); d.rotation.z = z; G.add(d); }
        return G;
      });
      // Mer de données : des ondes qui partent du cœur
      var cote = o.im ? 130 : 80;
      var mer = a.points(o.g, cote * cote, function (i) { return [(i % cote / cote - .5) * 60, -6, ((i / cote | 0) / cote - .5) * 50 - 6, .12]; }, 'float r=length(p.xz);p.y+=sin(r*.9-uT*2.)*.55*exp(-r*.05)+bruit(vec3(p.xz*.3,uT*.3))*.9;o=exp(-r*.07)*(.35+.65*pow(.5+.5*sin(r*.9-uT*2.),3.));', 0xff4a40, 0x9a6cff);
      lumiere(o, 0xff5a4a, 1.6, 0, 0, 0);
      return function (t) {
        o.t([coeur.material, synapse, nds, mer], t); reseau.rotation.set(Math.sin(t * .11) * .25, t * .09, 0); coeur.rotation.y = -t * .12;
        anneaux.forEach(function (G, i) { G.rotation.set(1.25 + Math.sin(t * .17 + i) * .5, Math.cos(t * .13 + i * 2) * .6, t * (.1 - i * .07)); });
        o.cam.position.set(Math.sin(t * .09) * 5, 2.2 + Math.sin(t * .13) * 1.6, 14.5 + Math.sin(t * .07) * 1.5); o.cam.lookAt(0, -.4, 0);
      };
    },

    /* Maroc : une enfilade d'arcs outrepassés, sol de zellige et lanternes. */
    maroc: function (o) {
      var T = o.T, a = o.a, PAS = 9, NB = 8;
      var zel = a.toile(512, 512, function (x, w) {
        x.fillStyle = '#e9dcc0'; x.fillRect(0, 0, w, w); var c = ['#0c6b3f', '#a3121c', '#0c6b3f', '#173a66'];
        for (var i = 0; i <= 4; i++) for (var j = 0; j <= 4; j++) { var X = i * 128, Y = j * 128; huit(x, X, Y, 58, '#2a0d0c'); huit(x, X, Y, 53, c[((i % 4) + (j % 4)) % 2]); huit(x, X, Y, 30, '#e7b548'); huit(x, X, Y, 24, c[((i % 4) + (j % 4)) % 2 + 2]); huit(x, X, Y, 9, '#f6ecd6'); huit(x, X + 64, Y + 64, 21, '#2a0d0c'); huit(x, X + 64, Y + 64, 17, '#c98a2a'); }
      });
      zel.wrapS = zel.wrapT = T.RepeatWrapping; zel.repeat.set(.28, .28); zel.anisotropy = 4;
      o.ciel('float y=d.y;c=mix(vec3(.3,.03,.04),vec3(.03,.01,.05),smoothstep(-.02,.55,y));c+=vec3(1.,.42,.16)*exp(-abs(y)*7.)*.55;' + ETOILES);
      function arc(l, H, r, y0, ep) {
        var s = new T.Shape(); s.moveTo(-l, 0); s.lineTo(-l, H); s.lineTo(l, H); s.lineTo(l, 0);
        var x0 = r * Math.cos(.45), yb = y0 - r * Math.sin(.45); s.lineTo(x0 + .0, 0); s.lineTo(x0, yb); s.absarc(0, y0, r, -.45, Math.PI + .45, false); s.lineTo(-x0, 0); s.lineTo(-l, 0);
        return new T.ExtrudeGeometry(s, { depth: ep, bevelEnabled: false, curveSegments: 40 });
      }
      var mur = a.mat(0x9a8c80, 0x0a0303, { map: zel, metalness: .1, roughness: .45 }), or = a.mat(0xc8902e, 0x3a2004, { metalness: .8, roughness: .3 });
      var stuc = a.mat(0x7a2019, 0x180303, { metalness: 0, roughness: .85 });
      var gA = arc(11, 9.5, 3.5, 4.3, .7), gB = arc(4.9, 8.6, 3.62, 4.3, .5), liser = new T.TorusGeometry(3.56, .09, 8, 60, Math.PI + .9);
      var cuivre = a.mat(0xd99a3a, 0x8a4a0a, { metalness: .8 }), pr = [[.05, .95], [.12, .8], [.5, .45], [.56, 0], [.42, -.5], [.1, -.75], [.02, -.95]].map(function (p) { return new T.Vector2(p[0], p[1]); });
      var verre = [0xff5a2a, 0x2fd08a, 0xffc04a].map(function (c) { return a.mat(c, new T.Color(c).multiplyScalar(.55).getHex(), { metalness: 0, transparent: true, opacity: .85 }); });
      function scene(g) {
        var L = []; for (var i = 0; i < NB; i++) {
          var G = new T.Group(); g.add(G); G.userData.i = i;
          a.mesh(G, gA, stuc); a.mesh(G, gB, mur).position.z = .35; var t = a.mesh(G, liser, or); t.position.set(0, 4.3, .88); t.rotation.z = -.45;
          [-1, 1].forEach(function (c) { var f = a.mesh(G, new T.CylinderGeometry(.3, .3, 2.8, 16), or); f.position.set(c * 3.5, 1.4, .8); var l = new T.Group(); G.add(l); l.position.set(c * 2.5, 8.2, PAS / 2); l.scale.setScalar(.8); l.userData = { c: c, i: i };
            a.mesh(l, new T.LatheGeometry(pr, 8), verre[(i + (c > 0 ? 1 : 0)) % 3]).position.y = -1.6; var ar = a.mesh(l, new T.LatheGeometry(pr, 8), new T.MeshBasicMaterial({ color: 0xb9822e, wireframe: true })); ar.position.y = -1.6; ar.scale.setScalar(1.06);
            a.mesh(l, new T.CylinderGeometry(.02, .02, 1, 4), cuivre).position.y = -.2; var b = a.halo(l, 4.2, 4.2, [0xff6a30, 0x3ae09a, 0xffc04a][(i + (c > 0 ? 1 : 0)) % 3], .42); b.position.y = -1.6; G.userData['l' + c] = l; });
          L.push(G);
        }
        return L;
      }
      var haut = new T.Group(), bas = new T.Group(); o.g.add(haut, bas); var A = scene(haut).concat(scene(bas)); bas.scale.y = -1;
      // Sol verni : le reflet est une seconde enfilade, vue à travers le sol
      var sol = zel.clone(); sol.needsUpdate = true; sol.repeat.set(10, 34);
      var dalle = o.mesh(new T.PlaneGeometry(24, 82), new T.MeshStandardMaterial({ map: sol, transparent: true, opacity: .8, roughness: .55, metalness: .1, color: 0x6a5c54 })); dalle.rotation.x = -Math.PI / 2; dalle.position.z = -26;
      // Au bout : l'étoile verte à cinq branches
      var etoile = new T.Group(); o.g.add(etoile); etoile.position.set(0, 4.5, -62); var me = a.mat(0x0b7a44, 0x085c32, { metalness: .3 });
      for (var k = 0; k < 5; k++) { var A1 = Math.PI / 2 + k * PI2 / 5, B1 = A1 + PI2 * 2 / 5, p = [Math.cos(A1) * 6, Math.sin(A1) * 6], q = [Math.cos(B1) * 6, Math.sin(B1) * 6], b = a.mesh(etoile, new T.BoxGeometry(Math.hypot(q[0] - p[0], q[1] - p[1]) + .5, .7, .7), me); b.position.set((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 0); b.rotation.z = Math.atan2(q[1] - p[1], q[0] - p[0]); }
      a.halo(etoile, 34, 34, 0xff4a2a, .55).position.z = -2;
      var l1 = lumiere(o, 0xffb070, .55, 0, 5, 5), l2 = lumiere(o, 0xff7040, .5, 0, 5, -18);
      var braises = a.points(o.g, o.im ? 700 : 250, function () { return [h(-10, 10), h(0, 10), h(-50, 8), h(.04, .14)]; }, 'p.y=mod(p.y+uT*(.25+h*.5),10.);p.x+=sin(uT*.5+h*30.)*.7;o=sin(p.y/10.*3.14)*.9;', 0xff5a20, 0xffd890);
      return function (t) {
        var v = t * 1.1; o.t([braises], t);
        A.forEach(function (G) { var i = G.userData.i, z = ((i * PAS - v) % (NB * PAS) + NB * PAS) % (NB * PAS); G.position.z = 10 - (NB * PAS - z); [-1, 1].forEach(function (c) { G.userData['l' + c].rotation.set(Math.sin(t * .9 + i) * .05, t * .3 + i, Math.sin(t * .7 + i * 2 + c) * .07); }); });
        sol.offset.y = v / 82 * 34; etoile.rotation.y = Math.sin(t * .2) * .35; l1.intensity = .55 + Math.sin(t * 2.3) * .08; l2.intensity = .5 + Math.sin(t * 1.9 + 1) * .1;
        o.cam.position.set(Math.sin(t * .13) * 1.3, 3.5 + Math.sin(t * .19) * .45, 9); o.cam.lookAt(Math.sin(t * .11 + 1) * .9, 4, -24);
      };
    },

    /* Lune & Lanterne : un croissant au relief de cratères sur une mer de nuages. */
    lune: function (o) {
      var T = o.T, a = o.a;
      o.ciel('c=mix(vec3(.1,.07,.17),vec3(.012,.014,.05),smoothstep(-.25,.5,d.y));c+=vec3(.9,.62,.2)*exp(-length(d.xy-uF.xy)*4.5)*.2*step(d.z,0.);c+=vec3(.14,.1,.3)*smoothstep(.5,.85,fbm(d*3.+uT*.01));' + ETOILES, new T.Vector3(0, 3.4, -9));
      var lune = o.mesh(new T.SphereGeometry(4.1, 96, 64), a.shader('varying vec3 vO,vN,vP;void main(){vO=position;vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
        `varying vec3 vO,vN,vP;uniform float uT;
         float cr(vec3 p){vec3 i=floor(p),f=fract(p);float s=0.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 g=vec3(float(x),float(y),float(z)),q=i+g;float r=.18+.28*h31(q+3.);float d=length(f-g-vec3(h31(q),h31(q+7.),h31(q+13.)));s+=smoothstep(r,r*.75,d)*-.5+smoothstep(r*.28,0.,abs(d-r))*.55;}return s;}
         float rel(vec3 p){return cr(p*.75)+cr(p*1.7+5.)*.4+fbm(p*2.2)*.5;}
         void main(){vec3 n=normalize(vN);float k=rel(vO),e=.05;vec3 b=vec3(rel(vO+vec3(e,0.,0.)),rel(vO+vec3(0.,e,0.)),rel(vO+vec3(0.,0.,e)))-k;b-=n*dot(b,n);n=normalize(n-b*.9);
         float l=dot(n,normalize(vec3(-.9,.2,-.12))),L=smoothstep(.0,.6,l),br=pow(1.-max(0.,dot(normalize(vN),normalize(cameraPosition-vP))),3.);
         vec3 or=mix(vec3(.86,.5,.12),vec3(1.,.9,.58),fbm(vO*1.3)+k*.25);gl_FragColor=vec4(or*L*1.25+vec3(.05,.045,.1)*(.6+k*.5)+vec3(.9,.65,.25)*br*(.12+L*.5),1.);}`));
      lune.position.set(0, 3.4, -9); var hl = o.halo(26, 0xe0a040, .42); hl.position.set(-1, 3.4, -11);
      // Lanternes ajourées : la lumière passe par les découpes
      var tr = a.toile(256, 256, function (x) { x.fillStyle = '#000'; x.fillRect(0, 0, 256, 256); for (var i = 0; i < 8; i++) for (var j = 0; j < 6; j++) { huit(x, i * 32 + 16, j * 42 + 22, 12, '#fff'); huit(x, i * 32, j * 42 + 43, 5, '#fff'); } });
      var pr = [[.02, 1.25], [.1, 1.05], [.16, .98], [.62, .55], [.8, .1], [.72, -.4], [.42, -.8], [.12, -.95], [.02, -1.3]].map(function (p) { return new T.Vector2(p[0], p[1]); }), lathe = new T.LatheGeometry(pr, 24), L = [];
      var laiton = new T.MeshStandardMaterial({ color: 0xb07a2a, emissive: 0xffa53a, emissiveMap: tr, emissiveIntensity: 1.5, metalness: .8, roughness: .35 }), noir = new T.MeshBasicMaterial({ color: 0x5a3c14 });
      for (var i = 0; i < (o.im ? 13 : 8); i++) {
        var G = new T.Group(), c = i % 2 ? 1 : -1, r = Math.floor(i / 2); G.position.set(c * (4.6 + r * 1.7 + h(0, .8)), 12, h(-7, 3.5) - r * .4); o.g.add(G);
        var l = h(5.5, 11.5), e = h(.6, 1.05), b = a.mesh(G, lathe, laiton); b.position.y = -l; b.scale.setScalar(e); a.mesh(G, new T.CylinderGeometry(.015, .015, l - e, 4), noir).position.y = -(l - e) / 2;
        var w = a.halo(G, 5 * e, 5 * e, 0xffa040, .4); w.position.y = -l; L.push([G, h(0, 9), b, w]);
      }
      var mer = [[-14, 9, [70, 2, 26], 0xa08a8a, 0x141430], [-4, 5.5, [50, 1.6, 16], 0xc9a06a, 0x1c1a3c]].map(function (v) { var n = a.nuages(o.g, o.im ? 54 : 26, v[2], v[1], v[3], v[4]); n.material.uniforms.uHaut.value.multiplyScalar(.62); n.position.set(0, v[0] === -4 ? -7.2 : -6.4, v[0]); n.material.uniforms.uO.value = .62; return n.material; });
      var lucioles = a.points(o.g, o.im ? 260 : 120, function () { return [h(-14, 14), h(-6, 8), h(-10, 6), h(.06, .2)]; }, 'p+=vec3(sin(uT*.4+h*30.),sin(uT*.3+h*50.),cos(uT*.35+h*20.))*1.1;o=.4+.6*sin(uT*1.2+h*60.);o*=o;', 0xffb040, 0xfff0c0);
      lumiere(o, 0xffd9a0, 1, -6, 6, 8); lumiere(o, 0x8090ff, .6, 8, -2, 6);
      return function (t) {
        o.t(mer.concat(lucioles), t); lune.rotation.y = t * .02; hl.material.opacity = .42 + Math.sin(t * .5) * .05;
        L.forEach(function (l) { l[0].rotation.z = Math.sin(t * .55 + l[1]) * .05; l[0].rotation.x = Math.cos(t * .45 + l[1]) * .04; l[2].rotation.y = t * .25 + l[1]; l[3].material.opacity = .36 + Math.sin(t * 1.7 + l[1] * 3) * .06; });
        o.cam.position.set(Math.sin(t * .08) * 2.6, .6 + Math.sin(t * .11) * .7, 13); o.cam.lookAt(0, .6, -4);
      };
    },

    /* Arabesque : on traverse des rosaces d'or qui tournent en sens contraires. */
    arabesque: function (o) {
      var T = o.T, a = o.a, NB = o.im ? 12 : 8, PAS = 4.6;
      o.ciel('float r=length(d.xy);c=mix(vec3(.95,.3,.12),vec3(.2,.01,.02),smoothstep(0.,.28,r))*step(d.z,0.);c=mix(c,vec3(.03,.002,.006),smoothstep(.15,.9,r));');
      // Entrelacs : des rubans droits posés entre les points d'étoiles {n/k}
      function rosace(n) {
        var P = [], N = [], I = [];
        function ruban(A, B, l, z) {
          var dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy), x = -dy / L * l, y = dx / L * l, b = P.length / 3, e = .12;
          [[A[0] - x, A[1] - y, z - e], [A[0], A[1], z + e], [A[0] + x, A[1] + y, z - e], [B[0] - x, B[1] - y, z - e], [B[0], B[1], z + e], [B[0] + x, B[1] + y, z - e]].forEach(function (p) { P.push(p[0], p[1], p[2]); });
          I.push(b, b + 3, b + 1, b + 1, b + 3, b + 4, b + 1, b + 4, b + 2, b + 2, b + 4, b + 5);
        }
        function pt(r, k) { var t = k / n * PI2; return [Math.cos(t) * r, Math.sin(t) * r]; }
        for (var k = 0; k < n; k++) {
          ruban(pt(3.3, k), pt(5, k + .5), .1, 0); ruban(pt(5, k + .5), pt(3.3, k + 1), .1, .1);
          ruban(pt(5, k + .5), pt(6.6, k), .1, 0); ruban(pt(5, k + .5), pt(6.6, k + 1), .1, .1); ruban(pt(6.6, k), pt(8.3, k + .5), .12, 0); ruban(pt(6.6, k + 1), pt(8.3, k + .5), .12, .1);
          ruban(pt(4.1, k), pt(6.6, k), .07, .05); ruban(pt(8.3, k + .5), pt(11, k), .14, 0); ruban(pt(8.3, k + .5), pt(11, k + 1), .14, .1); ruban(pt(4.1, k), pt(8.3, k + 1.5), .06, -.1); ruban(pt(4.1, k), pt(8.3, k - 1.5), .06, .15);
          ruban(pt(11, k), pt(14, k + .5), .16, 0); ruban(pt(11, k), pt(14, k - .5), .16, 0);
        }
        var g = new T.BufferGeometry(); g.setIndex(I); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g = g.toNonIndexed(); g.computeVertexNormals(); return g;
      }
      var m = a.shader('varying vec3 vN,vP,vO;void main(){vO=position;vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
        `varying vec3 vN,vP,vO;uniform float uT;void main(){vec3 n=normalize(vN),v=normalize(cameraPosition-vP);if(dot(n,v)<0.)n=-n;float z=-vP.z,r=length(vO.xy),o=pow(.5+.5*sin(r*.9-uT*1.6-vP.z*.12),8.);
         float s=pow(max(0.,dot(reflect(-v,n),normalize(vec3(.3,.6,.7)))),14.),s2=pow(max(0.,dot(reflect(-v,n),normalize(vec3(-.5,-.3,.6)))),8.);
         vec3 c=mix(vec3(.5,.07,.05),vec3(.95,.62,.2),.35+.5*n.y)*(.3+.5*max(0.,n.z))+vec3(1.,.85,.5)*s*1.3+vec3(1.,.25,.15)*s2*.8+vec3(1.,.5,.2)*o*.9;
         float f=exp(-max(0.,z)*.045)*smoothstep(-11.5,-6.,-vP.z*-1.*-1.);gl_FragColor=vec4(mix(vec3(.35,.05,.03),c,exp(-max(0.,z)*.04)),1.);}`, {}, { side: T.DoubleSide });
      var G = [rosace(8), rosace(12), rosace(16), rosace(10)], R = []; for (var i = 0; i < NB; i++) R.push(o.mesh(G[i % 4], m));
      var coeur = o.halo(20, 0xffa040, .8); coeur.position.z = -NB * PAS - 2;
      var poudre = a.points(o.g, o.im ? 900 : 350, function () { var t = h(0, PI2), r = h(1, 9); return [Math.cos(t) * r, Math.sin(t) * r, h(-50, 10), h(.05, .15)]; }, 'p.z=mod(p.z+uT*1.6+50.,60.)-50.;float q=uT*.1*(h-.5);p.xy=mat2(cos(q),sin(q),-sin(q),cos(q))*p.xy;o=smoothstep(-50.,-30.,p.z)*(.5+.5*sin(uT*2.+h*40.));', 0xff7a30, 0xffe0a0);
      return function (t) {
        o.t([m, poudre], t);
        R.forEach(function (r, i) { var z = (i * PAS + t * .85) % (NB * PAS); r.position.z = z - NB * PAS + 11; var k = Math.round((i * PAS + t * .85 - z) / (NB * PAS)) + i; r.rotation.z = t * (.05 + (i % 3) * .02) * (i % 2 ? -1 : 1) + k; r.scale.setScalar(1 + Math.sin(t * .4 + i) * .04); });
        o.cam.position.set(Math.sin(t * .17) * .7, Math.cos(t * .14) * .7, 12); o.cam.rotation.set(0, 0, 0); o.cam.lookAt(0, 0, -30); o.cam.rotation.z = Math.sin(t * .06) * .5;
      };
    },

    /* Nuit étoilée : galaxie, aurores et étoiles filantes au-dessus d'un lac. */
    nuit: function (o) {
      var T = o.T, a = o.a;
      o.ciel('c=mix(vec3(.03,.07,.15),vec3(.006,.01,.035),smoothstep(0.,.5,abs(d.y)));float b=dot(d,normalize(vec3(.5,.75,.1)));c+=vec3(.2,.2,.42)*exp(-b*b*14.)*fbm(d*5.)*.6;' + ETOILES);
      function galaxie(p) {
        return a.points(p, o.im ? 16000 : 6000, function (i, n) { var k = Math.pow(Math.random(), .6), br = i % 4, t = k * 5.6 + br * PI2 / 4 + h(-1, 1) * h(0, 1) * (.75 - k * .3), r = .3 + k * 9.5; return [Math.cos(t) * r, h(-1, 1) * (1.2 - k) * .5, Math.sin(t) * r, h(.05, .15) + (Math.random() < .01 ? .25 : 0), k]; },
          'float r=length(p.xz),q=uT*.16/(.6+r*.22);p.xz=mat2(cos(q),sin(q),-sin(q),cos(q))*p.xz;c=mix(vec3(1.,.82,.6),mix(vec3(.45,.6,1.),vec3(.85,.45,.9),bruit(position*1.5)),smoothstep(0.,.5,h));o=.62*(1.1-h*.7);', 0xffffff);
      }
      var monde = new T.Group(), reflet = new T.Group(); o.g.add(monde, reflet); reflet.scale.y = -1; reflet.position.y = -9.4;
      var U = [], gal = [monde, reflet].map(function (M) {
        var G = new T.Group(); M.add(G); G.position.set(0, 8.4, -24); G.rotation.set(.62, 0, -.32); G.scale.setScalar(1.35); U.push(galaxie(G)); a.halo(G, 9, 9, 0xffc890, .5).rotation.x = -.62;
        for (var i = 0; i < 3; i++) { // rideaux d'aurore
          var m = a.shader('varying vec2 vU;uniform float uT,uN;void main(){vU=uv;vec3 p=position;p.z+=sin(p.x*.14+uT*.18+uN)*5.+sin(p.x*.31-uT*.13)*1.8;p.y+=sin(p.x*.1+uT*.15+uN)*1.6;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
            'varying vec2 vU;uniform float uT,uN;void main(){float r=fbm(vec3(vU.x*26.+uN*5.,uT*.16,vU.y*.7)),f=pow(r,1.7)*1.9;float y=vU.y;vec3 c=mix(vec3(.1,1.,.55),vec3(.55,.25,1.),smoothstep(.15,.85,y));gl_FragColor=vec4(c*f*smoothstep(0.,.1,y)*pow(1.-y,1.6)*smoothstep(0.,.2,vU.x)*smoothstep(1.,.8,vU.x)*1.1,1.);}', { uN: i * 2.1 }, a.additif());
          var p = a.mesh(M, new T.PlaneGeometry(90, 15, 120, 1), m); p.position.set(0, 9 + i * 2.5, -52 - i * 4); p.scale.set(1.5, 1.35, 1); U.push(m);
        }
        return G;
      });
      var t1 = terrain(o, 150, 44, 10, 0x0a1424, 0xb8cdf0, 0x2a4a7a, -10); o.g.remove(t1); t1.position.set(0, -6.6, -40); monde.add(t1); var t2 = t1.clone(); reflet.add(t2);
      // Eau : sombre, ridée, elle laisse voir le reflet
      var eau = a.shader('varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', 'varying vec3 vP;uniform float uT;void main(){float n=fbm(vec3(vP.x*.35,vP.y*1.4,uT*.35)),l=pow(1.-abs(n*2.-1.),9.);gl_FragColor=vec4(vec3(.02,.05,.1)+vec3(.35,.55,.75)*l*.25,.5+l*.2);}', {}, { transparent: true, depthWrite: false });
      var ea = o.mesh(new T.PlaneGeometry(140, 60), eau); ea.rotation.x = -Math.PI / 2; ea.position.set(0, -4.7, -8); ea.renderOrder = 5;
      var F = []; for (var i = 0; i < 4; i++) { var f = o.mesh(new T.PlaneGeometry(7, .07), a.shader('varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', 'varying vec2 vU;uniform float uO;void main(){gl_FragColor=vec4(vec3(.85,.93,1.)*pow(vU.x,3.)*uO*(1.-abs(vU.y-.5)*2.)*1.6,1.);}', { uO: 0 }, a.additif())); F.push({ o: f, d: h(1, 8) + i * 4, t: 0 }); }
      return function (t, dt) {
        o.t(U.concat(eau), t); gal.forEach(function (G) { G.rotation.y = t * .012; });
        F.forEach(function (f) { f.t += dt; if (f.t > f.d) { f.t = 0; f.d = h(6, 16); f.x = h(-16, 10); f.y = h(5, 12); f.r = h(-.7, -.25); } var k = f.t / 1.1, v = f.x !== undefined && k < 1; f.o.material.uniforms.uO.value = v ? Math.sin(k * 3.1416) : 0; if (v) { f.o.rotation.z = f.r; f.o.position.set(f.x + Math.cos(f.r) * k * 15, f.y + Math.sin(f.r) * k * 15, -16); } });
        o.cam.position.set(Math.sin(t * .06) * 3, -2 + Math.sin(t * .1) * .5, 12); o.cam.lookAt(Math.sin(t * .05) * 1.5, 1.4, -14);
      };
    },

    /* Énergie dorée : la naissance d'un soleil, roches soulevées de terre. */
    dbz: function (o) {
      var T = o.T, a = o.a;
      o.ciel('float y=d.y,t=atan(d.x-uF.x,y-uF.y);c=mix(vec3(.34,.11,.03),vec3(.05,.015,.03),smoothstep(-.05,.6,y));float r=pow(.5+.5*sin(t*15.+fbm(d*3.+uT*.1)*5.),3.);c+=vec3(1.,.6,.16)*r*exp(-length(d.xy-uF.xy)*2.6)*.4*step(d.z,0.);c+=vec3(.5,.2,.06)*fbm(d*4.+uT*.03)*smoothstep(.5,0.,abs(y));', new T.Vector3(0, 2.6, -4));
      var S = plasma(o, 2.5, 0xff7a10, 0xffb52e, 0xfff6d0, .22); S.position.set(0, 2.6, -4); var H = [[17, 0xff8a1a, .4], [8, 0xffc050, .28]].map(function (v) { var x = o.halo(v[0], v[1], v[2]); x.position.set(0, 2.6, -5); return x; });
      // Protubérances : des arches de feu autour du soleil
      var arche = a.shader('varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', 'varying vec2 vU;uniform float uT;void main(){float n=fbm(vec3(vU.x*9.-uT*.9,vU.y*6.,uT*.4));gl_FragColor=vec4(mix(vec3(1.,.35,.05),vec3(1.,.9,.5),n)*smoothstep(.35,.75,n)*sin(vU.x*3.1416)*1.1,1.);}', {}, a.additif());
      var arches = []; for (var i = 0; i < 9; i++) { var A = new T.Group(); A.position.copy(S.position); o.g.add(A); var q = a.mesh(A, new T.TorusGeometry(h(.7, 1.5), h(.07, .16), 8, 40, Math.PI), arche); q.position.y = 2.35; A.rotation.set(h(0, 6), h(0, 6), h(0, 6)); arches.push(A); }
      // Colonne montante
      var fl = a.shader('varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', 'varying vec2 vU;uniform float uT,uN;void main(){vec2 u=vec2(vU.x*PI2,vU.y);float n=fbm(vec3(cos(u.x)*2.,sin(u.x)*2.,u.y*4.-uT*(1.1+uN*.3))+uN*4.);gl_FragColor=vec4(mix(vec3(1.,.3,.04),vec3(1.,.7,.25),n)*pow(n,2.6)*1.15*pow(1.-vU.y,1.3)*smoothstep(0.,.08,vU.y),1.);}'.replace('PI2', '6.28318'), { uN: 0 }, a.additif());
      var fls = [0, 1, 2].map(function (i) { var m = fl.clone(); m.uniforms.uN.value = i; var c = o.mesh(new T.CylinderGeometry(2.2 + i * 1.3, 1.2 + i * 1.1, 11, 40, 1, true), m); c.position.set(0, -.8, -4); return m; });
      var sol = terrain(o, 110, 70, 11, 0x6a2c10, 0xc8702a, 0xc85a14, 9); sol.position.set(0, -6.5, -14);
      var ondes = [0, 1, 2].map(function () { var r = o.mesh(new T.RingGeometry(.86, 1, 80), a.lueur(0xffb040, .5)); r.rotation.x = -Math.PI / 2; r.position.set(0, -5.6, -4); return r; });
      var nb = o.im ? 90 : 45, D = []; for (i = 0; i < nb; i++) D.push([h(0, PI2), h(3.6, 12), h(-6, 9), h(.1, .5) * (Math.random() < .12 ? 2 : 1), h(.2, 1)]);
      var roc = semis(o, caillou(T), a.mat(0x5a3420, 0x0c0300, { metalness: .05, roughness: .9, flatShading: true }), nb);
      lumiere(o, 0xffb050, 1.3, 0, 2.6, -1); lumiere(o, 0xff8a40, .25, 0, 6, 12);
      var et = a.points(o.g, o.im ? 1400 : 500, function () { var t = h(0, PI2), r = h(1, 13); return [Math.cos(t) * r, h(0, 18), Math.sin(t) * r - 4, h(.05, .17)]; }, 'p.y=mod(p.y+uT*(1.+h*3.),18.);float k=p.y/18.;p.xz=(p.xz-vec2(0.,-4.))*(1.-k*.6)+vec2(0.,-4.);p.y-=6.;o=sin(k*3.14);', 0xff8a20, 0xfff0b0);
      return function (t) {
        o.t([S.material, arche, et].concat(fls), t); S.rotation.y = t * .1; H.forEach(function (x, i) { x.scale.setScalar(1 + Math.sin(t * 1.1 + i * 2) * .06); });
        arches.forEach(function (A, i) { A.rotation.z += .0012; A.rotation.y += .002; A.scale.setScalar(1 + Math.sin(t * .6 + i * 2) * .06); });
        ondes.forEach(function (r, i) { var k = (t * .16 + i / 3) % 1; r.scale.setScalar(1 + k * 17); r.material.opacity = (1 - k) * (1 - k) * .55; });
        roc.poser(function (i) { var d = D[i], A = d[0] + t * .1 * d[4], y = ((d[2] + 6 + t * .32 * d[4]) % 15) - 6, e = Math.sin((y + 6) / 15 * 3.1416); return [Math.cos(A) * d[1], y, Math.sin(A) * d[1] * .8 - 4, d[3] * Math.min(1, e * 2.4), t * d[4] * .4, t * .3 * d[4] + i, i]; });
        o.cam.position.set(Math.sin(t * .1) * 4.5, .4 + Math.sin(t * .14) * 1.1, 13.5); o.cam.lookAt(0, .5, -4);
      };
    },

    /* Cosmos : une planète de nuit derrière son bouclier, sept comètes en garde. */
    avengers: function (o) {
      var T = o.T, a = o.a;
      o.ciel('c=vec3(.006,.008,.022)+vec3(.05,.09,.25)*smoothstep(.45,.85,fbm(d*2.4))+vec3(.24,.03,.06)*smoothstep(.5,.9,fbm(d*2.1+4.));' + ETOILES);
      var C = new T.Vector3(0, .9, -3), vs = 'varying vec3 vO,vN,vP;void main(){vO=normalize(position);vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}';
      var pl = o.mesh(new T.SphereGeometry(3.6, 96, 64), a.shader(vs, `varying vec3 vO,vN,vP;uniform float uT;void main(){vec3 n=normalize(vN),v=normalize(cameraPosition-vP);float h=fbm(vO*2.3+3.),l=dot(n,normalize(vec3(-.8,.35,.3))),j=smoothstep(-.08,.35,l),te=smoothstep(.5,.54,h);
        vec3 m=mix(vec3(.02,.09,.24),mix(vec3(.1,.22,.12),vec3(.34,.27,.17),smoothstep(.56,.7,h)),te);float s=pow(max(0.,dot(reflect(-normalize(vec3(-.8,.35,.3)),n),v)),30.)*(1.-te);float nu=smoothstep(.5,.72,fbm(vO*3.6+vec3(uT*.02,0.,uT*.01)));
        vec3 c=mix(m,vec3(.85,.9,1.),nu*.8)*j*1.2+vec3(1.,.9,.7)*s*.6;float vi=pow(bruit(vO*26.),5.)*te*smoothstep(.5,.58,bruit(vO*6.))*(1.-nu);c+=vec3(1.,.72,.34)*vi*(1.-j)*3.5;
        float f=pow(1.-max(0.,dot(n,v)),3.);c+=vec3(.3,.6,1.)*f*(.35+j);gl_FragColor=vec4(c,1.);}`)); pl.position.copy(C);
      o.halo(15, 0x2a6aff, .5).position.set(C.x, C.y, C.z - 1);
      // Bouclier : un pavage d'hexagones qui s'illumine là où il est touché
      var im = [0, 1, 2, 3].map(function () { return new T.Vector4(0, 0, 1, 9); });
      var bo = a.shader(vs, `varying vec3 vO,vN,vP;uniform float uT;uniform vec4 uI[4];
        float hex(vec2 p){p*=vec2(1.,1.1547);p.y+=.5*mod(floor(p.x),2.)*0.;vec2 s=vec2(1.,1.732),q=vec2(p.x,p.y/1.1547);vec2 A=mod(q,s)-s*.5,B=mod(q-s*.5,s)-s*.5;vec2 g=dot(A,A)<dot(B,B)?A:B;g=abs(g);return .5-max(g.x,dot(g,vec2(.5,.866)));}
        void main(){vec3 o=vO;vec3 b=pow(abs(o),vec3(6.));b/=b.x+b.y+b.z;float e=hex(o.yz*7.)*b.x+hex(o.xz*7.)*b.y+hex(o.xy*7.)*b.z;float l=smoothstep(.07,.0,e),f=pow(1.-abs(dot(normalize(vN),normalize(cameraPosition-vP))),2.5),k=0.;
        for(int i=0;i<4;i++){float d=acos(clamp(dot(o,uI[i].xyz),-1.,1.)),t=uI[i].w;k+=exp(-pow((d-t*.75)*5.,2.))*exp(-t*1.1)*1.6+exp(-d*7.)*exp(-t*2.2)*2.;}
        vec3 c=vec3(.25,.55,1.)*(f*.42+l*(.05+f*.3))+mix(vec3(.3,.7,1.),vec3(1.,.45,.35),clamp(k*.4,0.,1.))*k*(.16+l*.95);gl_FragColor=vec4(c,1.);}`, { uI: im }, a.additif());
      var bm = o.mesh(new T.SphereGeometry(4.9, 72, 48), bo); bm.position.copy(C);
      // Comètes : tête vive et traîne qui suit l'orbite
      var COUL = [0xff4038, 0x4a90ff, 0xffc04a, 0xf2f6ff, 0x46e0a0, 0xb47aff, 0xff8a3a], com = COUL.map(function (c, i) {
        var P = [], k, n = 90; for (k = 0; k <= n; k++) P.push(k / n, -1, 0, k / n, 1, 0); var I = []; for (k = 0; k < n; k++) I.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
        var g = new T.BufferGeometry(); g.setIndex(I); g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
        var m = a.shader('varying vec2 vU;uniform float uA,uR;void main(){vU=position.xy;float t=uA-position.x*2.3,r=uR+.25*sin(t*3.);vec3 p=vec3(cos(t)*r,0.,sin(t)*r);p.y+=position.y*.17*pow(1.-position.x,1.4);vec4 w=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*w;}',
          'varying vec2 vU;uniform vec3 uC;void main(){float e=1.-abs(vU.y),k=pow(1.-vU.x,2.);gl_FragColor=vec4((uC*k*e+vec3(1.)*pow(k,5.)*e*e)*1.3,1.);}', { uA: 0, uR: 6 + i * .32, uC: new T.Color(c) }, a.additif());
        var G = new T.Group(); G.position.copy(C); o.g.add(G); a.mesh(G, g, m).frustumCulled = false; G.rotation.set(h(-.5, .5) + (i - 3) * .32, 0, (i - 3) * .36); var t = a.halo(G, 1.7, 1.7, c, .9); return { m: m, t: t, G: G, v: .42 + i * .035, p: i * .9 };
      });
      var ast = semis(o, caillou(T), a.mat(0x5a6074, 0x080a14, { roughness: .9, metalness: .1, flatShading: true }), o.im ? 110 : 50), D = []; for (var i = 0; i < 110; i++) D.push([h(0, PI2), h(10, 20), h(-1.6, 1.6), h(.05, .3), h(.3, 1)]);
      lumiere(o, 0xdfe8ff, 1.5, -14, 7, 8); var tir = 1.5, n = 0;
      return function (t, dt) {
        o.t([pl.material, bo], t); pl.rotation.y = t * .035; im.forEach(function (v) { v.w += dt; });
        tir -= dt; if (tir < 0) { tir = h(1.6, 4); var z = h(.2, 1), q = h(0, PI2), r = Math.sqrt(1 - z * z); im[n++ % 4].set(Math.cos(q) * r, Math.sin(q) * r, z, 0); }
        com.forEach(function (c) { var A = t * c.v + c.p, R = c.m.uniforms.uR.value + .25 * Math.sin(A * 3); c.m.uniforms.uA.value = A; c.t.position.set(Math.cos(A) * R, 0, Math.sin(A) * R); c.t.quaternion.copy(c.G.quaternion).invert().multiply(o.cam.quaternion); });
        ast.poser(function (i) { var d = D[i], A = d[0] + t * .03 * d[4]; return [Math.cos(A) * d[1], d[2] + Math.cos(A) * 2.5, Math.sin(A) * d[1] * .7 - 5, d[3], t * .2 * d[4], i, t * .15]; });
        o.cam.position.set(Math.sin(t * .08) * 5, 1.6 + Math.sin(t * .11) * 1.8, 13.5); o.cam.lookAt(0, -.3, -3);
      };
    },

    /* Forge volcanique : un nœud de métal en fusion au-dessus des coulées. */
    sda: function (o) {
      var T = o.T, a = o.a;
      o.ciel('float y=d.y,n=fbm(d*3.2+vec3(uT*.02,-uT*.04,0.));c=mix(vec3(.3,.07,.015),vec3(.02,.01,.012),smoothstep(-.05,.5,y))*(.5+n);c+=vec3(1.,.36,.06)*pow(n,3.)*exp(-abs(y)*5.)*1.2;');
      var metal = a.shader('varying vec3 vO,vN,vP;void main(){vO=position;vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
        `varying vec3 vO,vN,vP;uniform float uT;void main(){vec3 n=normalize(vN),v=normalize(cameraPosition-vP);float k=fbm(vO*1.1+uT*.12),f=fbm(vO*3.2-uT*.2+k*2.);float ch=smoothstep(.34,.66,k+.14*sin(uT*.5));n=normalize(n+(f-.45)*.5);
         vec3 r=reflect(-v,n);float s=pow(max(0.,dot(r,normalize(vec3(.3,.8,.5)))),22.),s2=pow(max(0.,-r.y),2.);vec3 fr=vec3(.32,.2,.08)*(.35+.5*max(0.,n.y))+vec3(1.,.85,.55)*s*1.2+vec3(1.,.4,.08)*s2*.7;
         vec3 cd=mix(vec3(1.,.22,.02),vec3(1.,.86,.42),f*1.2)*(.65+f*.7);gl_FragColor=vec4(mix(fr,cd,ch),1.);}`);
      var noeud = o.mesh(new T.TorusKnotGeometry(2, .3, o.im ? 300 : 170, 24, 2, 5), metal); noeud.position.set(0, 2.5, -3); var hl = o.halo(13, 0xff7a1a, .5); hl.position.set(0, 2.5, -5);
      // Coulées entre les plaques de basalte
      var lave = a.shader('varying vec3 vP;varying float vH;uniform float uT;void main(){vec3 p=position;float n=fbm(vec3(p.xz*.24,3.));vH=n;p.y+=smoothstep(.42,.7,n)*1.5+max(0.,abs(p.x)-13.)*.35*n;vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
        `varying vec3 vP;varying float vH;uniform float uT;void main(){vec3 n=normalize(cross(dFdx(vP),dFdy(vP)));if(n.y<0.)n=-n;vec2 q=vP.xz*.55;float f=fbm(vec3(q+vec2(0.,-uT*.18),uT*.06)),g=fbm(vec3(q*2.3+f*2.,uT*.12)),c=pow(1.-abs(g*2.-1.),5.);float l=smoothstep(.5,.4,vH);
         vec3 feu=mix(vec3(.75,.07,.0),vec3(1.,.74,.24),smoothstep(.35,.75,f+c*.3))*(.5+c*.9);float fi=smoothstep(.035,0.,abs(fbm(vec3(q*1.5,9.))-.47));vec3 r=vec3(.05,.038,.036)*(.4+max(0.,dot(n,normalize(vec3(.1,.6,.6)))))+vec3(1.,.3,.05)*(pow(1.-n.y,2.)*.14+fi*.9*(.5+.5*sin(uT*.7+vP.x)));
         vec3 k=mix(r,feu,l);float z=length(vP-cameraPosition);gl_FragColor=vec4(mix(k,vec3(.28,.07,.015),1.-exp(-z*z*.0006)),1.);}`, {}, { extensions: { derivatives: true } });
      var g = new T.PlaneGeometry(90, 60, o.im ? 160 : 90, o.im ? 110 : 60); g.rotateX(-Math.PI / 2); o.mesh(g, lave).position.set(0, -5.6, -14);
      var volcan = o.mesh(new T.ConeGeometry(15, 13, 64, 24, true), a.shader('varying vec3 vP;varying vec2 vU;void main(){vU=uv;vec3 p=position;float k=1.-uv.y;p*=vec3(1.)+vec3(.35,0.,.35)*(fbm(p*.45)-.4)*k;if(uv.y>.84)p.y=mix(p.y,position.y*0.+4.4,.95);vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
        'varying vec3 vP;varying vec2 vU;uniform float uT;void main(){vec3 n=normalize(cross(dFdx(vP),dFdy(vP)));float a=vU.x*40.,s=fbm(vec3(a*.5,vU.y*3.,2.)),r=smoothstep(.06,.0,abs(s-.5))*smoothstep(.15,.85,vU.y);float p=.6+.4*sin(vU.y*18.+uT*1.4);gl_FragColor=vec4(vec3(.075,.045,.04)*(.5+abs(n.x))+vec3(1.,.34,.05)*r*p+vec3(1.,.5,.1)*smoothstep(.8,.86,vU.y)*.9,1.);}', {}, { side: T.DoubleSide, extensions: { derivatives: true } })); volcan.position.set(0, -.5, -36);
      var erup = a.points(o.g, o.im ? 2200 : 800, function () { return [h(-1, 1), h(0, 1), h(-1, 1), h(.12, .5)]; }, 'float k=fract(uT*.16*(.6+h)+position.y),t=k*3.6;vec3 v=vec3(position.x*3.4,8.5+h*5.5,position.z*3.);p=vec3(0.,3.9,-36.)+v*t-vec3(0.,3.1*t*t,0.);o=(1.-k)*1.1;c=mix(vec3(1.,.9,.5),vec3(1.,.22,.03),k*1.2);', 0xffffff);
      var esc = a.points(o.g, o.im ? 1200 : 450, function () { return [h(-16, 16), h(0, 16), h(-22, 9), h(.04, .15)]; }, 'p.y=mod(p.y+uT*(.5+h*1.3),16.);p.x+=sin(uT*.7+h*40.+p.y*.6)*.9;o=sin(p.y/16.*3.14)*(.6+.4*sin(uT*5.+h*90.));p.y-=6.;', 0xff4a10, 0xffc860);
      // Gerbes d'étincelles, comme sous le marteau
      var gerbe = a.points(o.g, o.im ? 500 : 200, function () { var t = h(0, PI2), y = h(-.4, 1), r = Math.sqrt(Math.max(0, 1 - y * y)); return [Math.cos(t) * r, y, Math.sin(t) * r, h(.05, .13)]; }, 'float k=min(1.,fract(uT*.22)*2.4*(.7+h*.5));p=vec3(0.,2.5,-3.)+position*(1.4+k*(3.+h*6.))-vec3(0.,k*k*5.,0.);o=pow(1.-k,1.3)*1.3;', 0xff9a30, 0xfff2c0);
      var fumee = a.nuages(o.g, o.im ? 40 : 18, [80, 10, 16], 8, 0x4a1c0e, 0x080404); fumee.position.set(0, 11, -32);
      return function (t) {
        o.t([metal, lave, volcan.material, erup, esc, gerbe, fumee.material], t); noeud.rotation.set(t * .13, t * .21, 0); hl.material.opacity = .45 + .25 * Math.exp(-((t * .22) % 1) * 7);
        o.cam.position.set(Math.sin(t * .09) * 4.5, 1 + Math.sin(t * .13) * .9, 12.5); o.cam.lookAt(0, .8, -6);
      };
    },

    /* Orage bleu : un vol dans l'œil d'un tourbillon électrique. */
    saiyan: function (o) {
      var T = o.T, a = o.a;
      o.ciel('c=vec3(.005,.012,.04);');
      var tun = [[9, .9, 0], [6.6, 1.5, 3]].map(function (v, i) {
        var m = a.shader('varying vec2 vU;varying float vZ;uniform float uT;void main(){vU=uv;vec3 p=position;float z=p.y;p.x+=sin(z*.08+uT*.25)*max(0.,-z)*.05;p.z+=cos(z*.07+uT*.2)*max(0.,-z)*.04;vec4 w=modelViewMatrix*vec4(p,1.);vZ=-w.z;gl_Position=projectionMatrix*w;}',
          `varying vec2 vU;varying float vZ;uniform float uT,uV,uN,uE;void main(){float t=vU.x*6.28318,z=vU.y*16.;float s=t+z*.55+uT*.22*uV;vec3 q=vec3(cos(s)*1.8,sin(s)*1.8,z*.8+uT*uV*.9)+uN;float n=fbm(q),f=fbm(q*2.1+n*2.);
           float e=pow(1.-abs(f*2.-.95),8.);vec3 c=mix(vec3(.01,.04,.16),vec3(.06,.28,.85),smoothstep(.3,.8,n))*(.35+f)+vec3(.55,.85,1.)*e*(.55+uE);c*=exp(-vZ*.021)*smoothstep(1.,6.,vZ);c+=vec3(.25,.5,1.)*smoothstep(38.,70.,vZ)*.3;gl_FragColor=vec4(c,${i ? '.0' : '1.'});}`, { uV: v[1], uN: v[2], uE: 0 }, i ? a.additif({ side: T.BackSide }) : { side: T.BackSide });
        var c = o.mesh(new T.CylinderGeometry(v[0], v[0], 80, 64, 60, true), m); c.rotation.x = Math.PI / 2; c.position.z = -26; return m;
      });
      var etoile = plasma(o, 1.5, 0x1a5aff, 0x6ac0ff, 0xffffff, .5); etoile.position.set(0, 1.6, -13); var H = [[16, 0x2a7aff, .6], [7, 0xa8dcff, .6]].map(function (v) { var x = o.halo(v[0], v[1], v[2]); x.position.set(0, 1.6, -14); return x; });
      var foudre = a.foudre(o.g, 8, 0xbfe4ff, .06), anneaux = []; for (var i = 0; i < 7; i++) anneaux.push(o.mesh(new T.TorusGeometry(1, .012, 5, 90), a.lueur(0x7cc4ff, .5)));
      // Traits de vitesse
      var nb = o.im ? 420 : 160, P = [], K = []; for (i = 0; i < nb; i++) { var t = h(0, PI2), r = h(2.2, 7.5), z = h(0, 70), p = [Math.cos(t) * r, Math.sin(t) * r, z]; P.push.apply(P, p.concat(p)); K.push(0, 1); }
      var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('aK', new T.Float32BufferAttribute(K, 1));
      var vit = a.shader('attribute float aK;varying float vK;uniform float uT;void main(){vec3 p=position;float q=p.z*.05+uT*.2;p.xy=mat2(cos(q),sin(q),-sin(q),cos(q))*p.xy;p.z=mod(p.z+uT*13.,70.)-58.-aK*1.8;vK=(1.-aK)*smoothstep(-58.,-25.,p.z);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}', 'varying float vK;void main(){gl_FragColor=vec4(vec3(.45,.75,1.)*vK*.8,1.);}', {}, a.additif()), ls = new T.LineSegments(g, vit); ls.frustumCulled = false; o.g.add(ls);
      var tir = 1.5;
      return function (t, dt) {
        tir -= dt; if (tir < 0) { var A = h(0, PI2), R = h(3, 5); foudre.tirer(Math.cos(A) * R, 1 + Math.sin(A) * R * .6, h(-16, -4), h(.45, .8), A); tir = h(2.2, 4.5); }
        var e = foudre.maj(dt); tun.forEach(function (m) { m.uniforms.uT.value = t; m.uniforms.uE.value = e; }); o.t([etoile.material, vit], t);
        H.forEach(function (x, i) { x.scale.setScalar(1 + Math.sin(t * 1.3 + i) * .05 + e * .12); }); etoile.rotation.y = t * .3;
        anneaux.forEach(function (r, i) { var k = (t * .13 + i / 7) % 1; r.position.set(0, 1.6 * (1 - k), -45 + k * 56); r.scale.setScalar(3.6 + Math.sin(i * 3) * .8 + k * 2); r.material.opacity = Math.sin(k * 3.1416) * .5; r.rotation.set(Math.sin(t * .3 + i) * .2, Math.cos(t * .25 + i) * .2, 0); });
        o.cam.position.set(Math.sin(t * .21) * 1.2, Math.cos(t * .17) * .8, 11); o.cam.lookAt(0, .9, -13); o.cam.rotation.z += Math.sin(t * .1) * .3;
      };
    },

    /* Cosmos violet : un trou noir, son disque et la lumière qu'il courbe. */
    thanos: function (o) {
      var T = o.T, a = o.a, C = new T.Vector3(0, 1.8, -4);
      o.ciel('vec2 q=d.xy-uF.xy;float r=length(q);vec3 w=normalize(vec3(d.xy-q*.035/(r*r+.012),d.z));c=vec3(.012,.005,.028)+vec3(.26,.06,.42)*smoothstep(.42,.85,fbm(w*2.3+uT*.004))+vec3(.45,.1,.3)*smoothstep(.55,.9,fbm(w*3.1+6.));d=w;' + ETOILES, C);
      var noir = o.mesh(new T.SphereGeometry(1.7, 48, 32), new T.MeshBasicMaterial({ color: 0 })); noir.position.copy(C);
      var FS = `varying vec2 vP;uniform float uT,uI,uO,uM;void main(){float r=length(vP),t=atan(vP.y,vP.x),k=(r-uI)/(uO-uI);if(k<0.||k>1.)discard;float s=t+uT*1.5/pow(r*.42,1.5);
        float n=fbm(vec3(cos(s)*r*.9,sin(s)*r*.9,r*1.6)),f=fbm(vec3(cos(s)*2.5,sin(s)*2.5,r*5.5));vec3 c=mix(vec3(1.,.9,.82),mix(vec3(1.,.42,.72),vec3(.35,.12,.85),smoothstep(.25,.9,k)),smoothstep(0.,.35,k));
        float i=pow(1.-k,1.5)*smoothstep(0.,.05,k)*(.25+1.5*n*f*2.2);i*=uM>.5?smoothstep(-.35,.9,sin(t))*.8+.14:1.+.55*cos(t+.4);gl_FragColor=vec4(c*i*1.5,1.);}`, VS = 'varying vec2 vP;void main(){vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
      var disque = a.shader(VS, FS, { uI: 2.3, uO: 8.6, uM: 0 }, a.additif()), dq = o.mesh(new T.RingGeometry(2.2, 8.7, 128, 4), disque); dq.position.copy(C);
      // Image du disque passée par-dessus l'astre : toujours face à la caméra
      var arc = a.shader(VS, FS, { uI: 1.72, uO: 3.5, uM: 1 }, a.additif()), ar = o.mesh(new T.RingGeometry(1.65, 3.6, 128, 3), arc); ar.position.copy(C);
      var ph = o.mesh(new T.TorusGeometry(1.78, .03, 8, 128), a.lueur(0xfff0e8, .95)); ph.position.copy(C);
      var hl = o.halo(19, 0x8a35e0, .42); hl.position.set(C.x, C.y, C.z - 3);
      var jets = [-1, 1].map(function (s) { var m = a.shader('varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', 'varying vec2 vU;uniform float uT;void main(){float y=vU.y,n=fbm(vec3(vU.x*12.,y*7.-uT*1.4,1.));gl_FragColor=vec4(mix(vec3(.9,.75,1.),vec3(.4,.2,1.),y)*n*pow(1.-y,2.2)*.75,1.);}', {}, a.additif()), c = new T.CylinderGeometry(1.1, .12, 11, 24, 1, true); c.translate(0, 5.5, 0); var j = o.mesh(c, m); j.position.copy(C); j.userData.s = s; return j; });
      var nb = o.im ? 130 : 60, D = []; for (var i = 0; i < nb; i++) D.push([h(0, PI2), h(0, 1), h(-.5, .5), h(.05, .26)]);
      var roc = semis(o, caillou(T), a.mat(0x5a4678, 0x1a0630, { roughness: .85, metalness: .1, flatShading: true }), nb), incl = new T.Group(); o.g.remove(roc); o.g.add(incl); incl.add(roc); incl.position.copy(C);
      var gaz = a.points(incl, o.im ? 3500 : 1200, function () { var t = h(0, PI2), r = 2.6 + Math.pow(Math.random(), .8) * 11; return [Math.cos(t) * r, h(-1, 1) * .12 * r * .3, Math.sin(t) * r, h(.04, .12)]; }, 'float r=length(p.xz),q=-uT*1.5/pow(r*.42,1.5);p.xz=mat2(cos(q),sin(q),-sin(q),cos(q))*p.xz;o=.7*smoothstep(14.,5.,r);', 0xa050ff, 0xffb0d0);
      lumiere(o, 0xffb0e0, 1.8, 0, 3, -2); lumiere(o, 0x7a50ff, .8, 6, 8, 10);
      return function (t) {
        o.t([disque, arc, gaz].concat(jets.map(function (j) { return j.material; })), t);
        var ix = .2 + Math.sin(t * .07) * .09, iz = -.2 + Math.sin(t * .05) * .08; o.cam.position.set(Math.sin(t * .06) * 3, 1.6 + Math.sin(t * .09) * .9, 13); o.cam.lookAt(0, .3, -4);
        dq.rotation.set(-Math.PI / 2 + ix, iz, 0); incl.rotation.set(ix, 0, iz); [ar, ph].forEach(function (x) { x.quaternion.copy(o.cam.quaternion); }); ar.rotateZ(iz);
        jets.forEach(function (j) { j.rotation.set(ix + (j.userData.s < 0 ? Math.PI : 0), 0, j.userData.s < 0 ? -iz : iz); });
        roc.poser(function (i) { var d = D[i], k = (d[1] + t * .018) % 1, r = 14 - k * 11.6, A = d[0] + t * .12 + k * k * 9, e = d[3] * Math.min(1, k * 8) * (1 - k * .75), f = 1 + k * k * 5; return [Math.cos(A) * r, d[2] * r * .18, Math.sin(A) * r, [e / Math.sqrt(f), e / Math.sqrt(f), e * f], t * .3 * (1 - k), -A, 0]; });
      };
    },

    /* Glace et feu : deux mondes qui se heurtent et montent en spirale. */
    got: function (o) {
      var T = o.T, a = o.a, i;
      o.ciel('float s=smoothstep(-.35,.35,d.x+(fbm(d*3.+uT*.03)-.5)*.5),n=fbm(d*3.+vec3(uT*.03,0.,0.));vec3 f=mix(vec3(.06,.17,.32),vec3(.01,.03,.08),smoothstep(0.,.6,d.y))+vec3(.1,.5,.55)*pow(n,2.5)*smoothstep(.0,.25,d.y)*1.1;vec3 g=mix(vec3(.42,.1,.02),vec3(.05,.012,.01),smoothstep(0.,.5,d.y))*(.5+n);c=mix(f,g,s);');
      var sol = a.shader('varying vec3 vP;varying float vS;uniform float uT;void main(){vec3 p=position;float n=fbm(vec3(p.xz*.22,5.));p.y+=n*2.+max(0.,abs(p.x)-9.)*(.25+n*.5);vS=p.x+(fbm(vec3(p.xz*.35,2.))-.5)*5.;vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
        `varying vec3 vP;varying float vS;uniform float uT;void main(){vec3 n=normalize(cross(dFdx(vP),dFdy(vP)));if(n.y<0.)n=-n;vec3 v=normalize(cameraPosition-vP);float s=smoothstep(-.5,.5,vS),d=max(0.,dot(n,normalize(vec3(-.3,.7,.5)))),f=abs(fbm(vec3(vP.xz*.55,8.))-.47);
         vec3 g=mix(vec3(.12,.3,.48),vec3(.8,.93,1.),d*d)*.75+vec3(.2,.7,1.)*smoothstep(.03,0.,f)*.6+vec3(.6,.85,1.)*pow(max(0.,dot(reflect(-v,n),normalize(vec3(-.3,.5,-.6)))),16.)*.6;
         float p=.65+.35*sin(uT*.8+vP.x*.8+vP.z*.5);vec3 l=vec3(.06,.04,.038)*(.4+d)+mix(vec3(1.,.2,.02),vec3(1.,.8,.3),smoothstep(.03,0.,f))*smoothstep(.085,.01,f)*p*1.1;vec3 c=mix(g,l,s);c+=mix(vec3(.3,.7,1.),vec3(1.,.5,.1),s)*smoothstep(1.1,0.,abs(vS))*.5;
         float z=length(vP-cameraPosition);gl_FragColor=vec4(mix(c,mix(vec3(.05,.14,.25),vec3(.26,.06,.02),s),1.-exp(-z*z*.0008)),1.);}`, {}, { extensions: { derivatives: true } });
      var g = new T.PlaneGeometry(80, 56, o.im ? 150 : 90, o.im ? 100 : 60); g.rotateX(-Math.PI / 2); o.mesh(g, sol).position.set(0, -6.6, -12);
      // À gauche, des aiguilles de glace ; à droite, des orgues de basalte
      var glace = a.mat(0x5a9ccc, 0x0a2a4a, { transparent: true, opacity: .82, metalness: .1, roughness: .08, flatShading: true }), nb = o.im ? 90 : 45;
      var cg = new T.ConeGeometry(.5, 1, 6); cg.translate(0, .5, 0); semis(o, cg, glace, nb).poser(function () { var x = h(4, 21), z = h(-26, 1); return [-x, -5.8, z, [h(.5, 1.5), h(1.5, 6) * (.5 + x * .05), h(.5, 1.5)], h(-.3, .3), h(0, 6), h(-.35, .25)]; });
      var cb = new T.CylinderGeometry(.5, .55, 1, 6); cb.translate(0, .5, 0); semis(o, cb, a.mat(0x2a2220, 0x120300, { metalness: .1, roughness: .8, flatShading: true }), nb).poser(function () { var x = h(4.5, 21), z = h(-26, 1); return [x, -6.2, z, [h(.8, 1.7), h(1, 5.5) * (.5 + x * .05), h(.8, 1.7)], 0, h(0, 6), 0]; });
      // Deux flux enroulés l'un autour de l'autre
      function flux(c1, c2, ph) {
        return a.points(o.g, o.im ? 4200 : 1500, function () { return [h(-1, 1), h(0, 1), h(-1, 1), h(.06, .22)]; }, 'float k=fract(position.y+uT*.07*(.7+h*.6)),y=k*15.-5.5,w=.5+2.1*pow(abs(k-.35)*1.5,1.4);float q=y*.62-uT*.9+' + ph + ';p=vec3(cos(q)*w,y,sin(q)*w-4.)+position*vec3(.55,.0,.55)*(.5+k)+vec3(bruit(vec3(position.xz*9.,uT*.5))-.5,0.,0.)*1.1;o=sin(k*3.1416)*.24;', c1, c2);
      }
      var fx = [flux(0x3aa8ff, 0xe8f8ff, '0.'), flux(0xff3a08, 0xffc850, '3.1416')];
      var choc = plasma(o, .9, 0x6a6aff, 0xffb080, 0xffffff, .6); choc.position.set(0, 1.9, -4); var hl = [o.halo(11, 0x3a9aff, .5), o.halo(11, 0xff6a20, .5)]; hl[0].position.set(-1.6, 1.9, -5); hl[1].position.set(1.6, 1.9, -5);
      var neige = a.points(o.g, o.im ? 1100 : 400, function () { return [h(-20, 1), h(0, 20), h(-22, 9), h(.05, .15)]; }, 'p.y=mod(p.y-uT*(.6+h*.9),20.);p.x+=sin(uT*.6+h*40.)*.8;o=.85*smoothstep(2.,-3.,p.x);p.y-=7.;', 0xd8eeff, 0xffffff);
      var braise = a.points(o.g, o.im ? 1100 : 400, function () { return [h(-1, 20), h(0, 20), h(-22, 9), h(.05, .16)]; }, 'p.y=mod(p.y+uT*(.6+h*1.3),20.);p.x+=sin(uT*.8+h*40.+p.y*.4)*.9;o=smoothstep(-2.,3.,p.x)*sin(p.y/20.*3.14);p.y-=7.;', 0xff3a08, 0xffc050);
      lumiere(o, 0x6ab8ff, .5, -4, 5, 4); lumiere(o, 0xff6a20, .75, 3, 1, -3);
      return function (t) {
        o.t([sol, choc.material, neige, braise].concat(fx), t); choc.rotation.y = t * .3; glace.emissiveIntensity = 1 + Math.sin(t * .7) * .3; hl.forEach(function (x, i) { x.scale.setScalar(1 + Math.sin(t * .9 + i * 3) * .1); });
        o.cam.position.set(Math.sin(t * .09) * 4.5, .8 + Math.sin(t * .12) * 1, 13); o.cam.lookAt(0, .5, -6);
      };
    }
  };

  /* ============================================================
     Le moteur : créé à l'entrée en veille, détruit à la sortie
     ============================================================ */
  var jeton = 0, cours = null, hs = false;
  var calme = matchMedia('(prefers-reduced-motion:reduce)');

  function monter(T, theme, ecran) {
    var im = M.etat().mode === 'immersif', toile = document.createElement('canvas'); toile.className = 'veille3d-toile'; toile.setAttribute('aria-hidden', 'true');
    var R = new T.WebGLRenderer({ canvas: toile, antialias: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true });
    var dens = Math.min(devicePixelRatio || 1, im ? 1.5 : 1), sc = new T.Scene(), cam = new T.PerspectiveCamera(55, 1, .1, 200), a = M.atelier(T), G = new T.Group();
    R.setClearColor(0, 1); sc.add(G, new T.AmbientLight(0xffffff, .45));
    var bave = im ? a.eclat(R, .55, .6) : null;
    var o = {
      T: T, a: a, g: G, cam: cam, im: im, mats: [],
      mesh: function (geo, m) { return a.mesh(G, geo, m); },
      ciel: function (s, sujet) { o.cl = a.ciel(G, s, { uF: new T.Vector3() }); o.cl.boite = G.children[G.children.length - 1]; o.sujet = sujet; },
      halo: function (l, c, op) { return a.halo(G, l, l, c, op); },
      t: function (l, t) { o.cl.uniforms.uT.value = t; l.forEach(function (m) { m.uniforms.uT.value = t; }); }
    };
    var anime = VEILLES[theme](o), raf = 0, avant = 0, t = h(4, 40), lents = 0, vus = 0;
    function taille() {
      R.setPixelRatio(dens); R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight;
      // En portrait, on ouvre l'angle : le sujet doit tenir en largeur.
      cam.fov = cam.aspect < 1 ? 78 : 55; cam.updateProjectionMatrix(); if (bave) bave.taille(innerWidth * dens, innerHeight * dens);
    }
    function tour(ts) {
      raf = requestAnimationFrame(tour);
      var pas = ts - avant; if (pas < (calme.matches ? 1000 : 31) || document.hidden) return;
      avant = ts;
      // Machine trop juste : d'abord moins de finesse, puis plus de lumière qui bave.
      if (!calme.matches && ++vus > 20) { lents += pas > 55 ? 1 : lents > 0 ? -1 : 0; if (lents > 24) { lents = vus = 0; if (dens > .6) dens = dens > 1 ? 1 : .6; else if (bave) { bave.vider(); bave = null; } taille(); } }
      var dt = calme.matches ? 0 : Math.min(.08, pas / 1000) * (im ? 1 : .6); t += dt; anime(t, dt);
      if (o.cl) o.cl.boite.position.copy(cam.position); if (o.sujet) o.cl.uniforms.uF.value.copy(o.sujet).sub(cam.position).normalize();
      R.render(sc, cam); if (bave) bave.rendre(sc, cam);
    }
    function perdue(e) { e.preventDefault(); arreter(); }
    toile.addEventListener('webglcontextlost', perdue); addEventListener('resize', taille);
    taille(); ecran.insertBefore(toile, ecran.firstChild); ecran.classList.add('veille3d'); raf = requestAnimationFrame(tour);
    return function () {
      cancelAnimationFrame(raf); removeEventListener('resize', taille); toile.removeEventListener('webglcontextlost', perdue);
      sc.traverse(function (x) {
        if (x.geometry) x.geometry.dispose();
        [].concat(x.material || []).forEach(function (m) { ['map', 'alphaMap', 'emissiveMap'].forEach(function (k) { if (m[k]) m[k].dispose(); }); if (m.uniforms && m.uniforms.uTex) m.uniforms.uTex.value.dispose(); m.dispose(); });
      });
      if (bave) bave.vider(); R.dispose(); R.forceContextLoss(); toile.remove(); ecran.classList.remove('veille3d');
    };
  }
  function arreter() { jeton++; if (cours) { var f = cours; cours = null; f(); } }

  M.veille = {
    lancer: function (theme, ecran, repli) {
      var e = M.etat();
      if (e.mode === 'plat' || e.panne === 'gpu' || hs || !VEILLES[theme]) return false;
      arreter(); var moi = jeton;
      M.three().then(function (T) { if (moi === jeton) cours = monter(T, theme, ecran); })
        .catch(function (x) { if (window.THREE) hs = true; if (x) console.warn('Veille 3D indisponible :', x); ecran.classList.remove('veille3d'); if (moi === jeton) repli(); });
      return true;
    },
    arreter: arreter,
    themes: Object.keys(VEILLES)
  };
})();
