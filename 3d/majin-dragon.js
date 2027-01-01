/*!
 * MAJIN — fond « Orazhal, dragon d'obsidienne ».
 *
 * Création originale pour MAJIN : tout est modélisé ici, sans image ni modèle
 * extérieur. Un dragon ailé aux écailles noires veinées d'émeraude, aux yeux
 * d'ambre et à la crête de cristal, qui bat des ailes dans une aura dorée.
 *
 * Principe : chaque sommet connaît sa place le long de l'échine (aU) et son
 * écart à celle-ci. Le processeur ne calcule que neuf points d'échine par
 * image ; la carte graphique y accroche le corps, les pattes et les ailes.
 */
(function () {
  'use strict';
  if (!window.MAJIN3D) return;

  var ECHINE = `
    uniform vec3 uE[11];uniform float uT,uGueule,uAile;
    void repere(float u,out vec3 P,out vec3 R,out vec3 U,out vec3 D){
      float s=clamp(u,0.,.9999)*8.;int i=int(s);float f=s-float(i);
      vec3 a=uE[i],b=uE[i+1],c=uE[i+2],d=uE[i+3];
      P=.5*(2.*b+(c-a)*f+(2.*a-5.*b+4.*c-d)*f*f+(3.*b-a-3.*c+d)*f*f*f);
      D=-normalize((c-a)+2.*(2.*a-5.*b+4.*c-d)*f+3.*(3.*b-a-3.*c+d)*f*f);
      U=normalize(cross(D,vec3(1.,0.,0.)));R=cross(U,D);
    }`;
  // Repos : x, y, z, de la tête (vers l'avant) à la queue.
  var POSE = [[0, 3.3, 6.5], [0, 3.6, 4.7], [0, 3.75, 2.9], [0, 2.3, 1.5], [0, .6, .5], [0, -1, -.7], [0, -2.2, -2.5], [0, -2.9, -4.8], [0, -2.6, -7.2], [0, -1.3, -9.3], [0, .6, -10.8]];

  // Épaisseur du corps le long de l'échine.
  var EP = [.66, .6, .66, 1.12, 1.5, 1.32, .84, .46, .05];
  function rayon(u) { var s = Math.min(.9999, Math.max(0, u)) * 8, i = s | 0, f = s - i; f = f * f * (3 - 2 * f); return EP[i] + (EP[i + 1] - EP[i]) * f; }

  /* Un « tas » accumule des morceaux, puis devient une seule géométrie. */
  function tas() { return { p: [], n: [], u: [], t: [], x: [], i: [] }; }
  function sommet(k, p, u, t, x) { k.p.push(p[0], p[1], p[2]); k.u.push(u); k.t.push(t); k.x.push(x[0], x[1]); return k.u.length - 1; }
  function grille(k, na, nb, f) {
    var base = k.u.length;
    for (var i = 0; i <= na; i++) for (var j = 0; j <= nb; j++) { var v = f(i / na, j / nb); sommet(k, v[0], v[1], v[2], v[3] || [i / na, j / nb]); }
    for (i = 0; i < na; i++) for (j = 0; j < nb; j++) { var a = base + i * (nb + 1) + j, b = a + nb + 1; k.i.push(a, b, a + 1, b, b + 1, a + 1); }
  }
  function geometrie(T, k, pas) {
    var g = new T.BufferGeometry(); g.setIndex(k.i);
    // Les écarts seuls ne disent pas où l'on est le long du corps : on déplie
    // l'échine en ligne droite, le temps de calculer les normales.
    var d = k.p.slice(); for (var i = 0; i < k.u.length; i++) d[i * 3 + 2] -= k.u[i] * pas;
    g.setAttribute('position', new T.Float32BufferAttribute(d, 3)); g.computeVertexNormals();
    g.setAttribute('position', new T.Float32BufferAttribute(k.p, 3));
    g.setAttribute('aU', new T.Float32BufferAttribute(k.u, 1)); g.setAttribute('aT', new T.Float32BufferAttribute(k.t, 1)); g.setAttribute('aX', new T.Float32BufferAttribute(k.x, 2));
    return g;
  }

  /* Types de matière (aT) : 0 corps, 1 tête, 2 cristal, 3 œil, 4 mâchoire, 5 et
     6 crocs, 7 peau des membres, 8 os d'aile, 9 griffe d'aile. */
  var W = [4.9, 1.9, 2.5], EPAULE = .36;
  var DOIGTS = [[10.6, 1.2, 2.6], [10, .5, -1], [7.8, .2, -3.9], [5, .1, -5], [1, .5, -3.7]];
  function modeler(T, fin) {
    var k = tas(), e = 1.12;
    grille(k, fin ? 190 : 110, fin ? 32 : 20, function (s, c) {
      var u = .004 + s * .994, a = c * 6.28318, r = rayon(u);
      return [[Math.cos(a) * r * .9, Math.sin(a) * r * 1.08, 0], u, 0, [u, c]];
    });
    // Tête et mâchoire : des coupes reliées entre elles. [avant, demi-largeur, haut, bas]
    function coupes(l, t, puiss) {
      var n = l.length - 1;
      grille(k, n * 4, 24, function (s, c) {
        var q = s * n, i = Math.min(n - 1, q | 0), f = q - i; f = f * f * (3 - 2 * f);
        var v = l[i].map(function (x, j) { return x + (l[i + 1][j] - x) * f; }), a = c * 6.28318, C = Math.cos(a), S = Math.sin(a);
        C = Math.sign(C) * Math.pow(Math.abs(C), puiss); var m = (v[2] + v[3]) / 2, h = (v[2] - v[3]) / 2;
        return [[C * v[1] * e, (m + S * h) * e, v[0] * e], 0, t, [s, c]];
      });
    }
    coupes([[-1.2, .5, .5, -.55], [-.7, .92, .8, -.58], [-.1, 1.08, .84, -.32], [.45, .84, .66, -.18], [1, .6, .42, -.14], [1.6, .54, .36, -.14], [2.05, .5, .42, -.2], [2.4, .26, .18, -.16], [2.48, .02, .02, -.02]], 1, .72);
    coupes([[-.6, .76, -.2, -.66], [0, .86, -.28, -.78], [.8, .6, -.26, -.62], [1.5, .46, -.22, -.52], [2, .36, -.18, -.5], [2.28, .04, -.22, -.3]], 4, .75);

    // Fuseau ou membre : un tube le long d'une courbe. r(s) donne son épaisseur.
    function tube(pts, r, plat, t, u, ech, na) {
      var c = new T.CatmullRomCurve3(pts.map(function (p) { return new T.Vector3(p[0] * ech, p[1] * ech, p[2] * ech); }));
      grille(k, na || 12, 8, function (s, q) {
        var p = c.getPoint(s), d = c.getTangent(s), a = q * 6.28318, w = r(s) * ech;
        var x = new T.Vector3().crossVectors(d, Math.abs(d.y) > .9 ? new T.Vector3(0, 0, 1) : new T.Vector3(0, 1, 0)).normalize(), y = new T.Vector3().crossVectors(x, d);
        p.addScaledVector(x, Math.cos(a) * w * plat).addScaledVector(y, Math.sin(a) * w);
        return [[p.x, p.y, p.z], u, t, [s, q]];
      });
    }
    function corne(pts, r, plat, t, u, ech) { tube(pts, function (s) { return r * Math.pow(1 - s, .8); }, plat, t, u || 0, ech || (u ? 1 : e)); }
    function membre(pts, eps, t, u) { tube(pts, function (s) { var q = s * (eps.length - 1), i = Math.min(eps.length - 2, q | 0); return eps[i] + (eps[i + 1] - eps[i]) * (q - i); }, 1, t, u, 1, 16); }

    [-1, 1].forEach(function (c) {
      // Crête de cristal : cinq lames par côté, en éventail.
      corne([[c * .2, .7, .2], [c * .36, 1.5, -.3], [c * .46, 2.5, -1.2], [c * .4, 3.3, -2.5]], .24, .5, 2);
      corne([[c * .5, .66, 0], [c * .95, 1.35, -.6], [c * 1.35, 2, -1.5], [c * 1.5, 2.3, -2.7]], .23, .55, 2);
      corne([[c * .8, .45, -.2], [c * 1.45, .85, -.7], [c * 2.05, 1.1, -1.5], [c * 2.3, 1.05, -2.5]], .2, .55, 2);
      corne([[c * .95, .1, -.3], [c * 1.55, .15, -.7], [c * 2.1, .05, -1.3], [c * 2.3, -.25, -2]], .16, .6, 2);
      corne([[c * .85, -.3, -.3], [c * 1.25, -.6, -.6], [c * 1.5, -1, -1.1], [c * 1.5, -1.4, -1.6]], .12, .6, 2);
      // Arcade et naseau
      corne([[c * .4, .42, 1.35], [c * .68, .68, .85], [c * .98, .86, .2], [c * 1.15, 1.1, -.5]], .17, 1, 1);
      corne([[c * .3, .34, 2.15], [c * .42, .62, 1.85], [c * .4, .8, 1.35]], .1, 1, 2);
      // Œil
      grille(k, 10, 12, function (s, q) { var a = s * 3.1416, b = q * 6.28318; return [[(c * .74 + Math.sin(a) * Math.cos(b) * .15) * e, (.42 + Math.cos(a) * .13) * e, (.78 + Math.sin(a) * Math.sin(b) * .23) * e], 0, 3, [s, q]]; });
      // Crocs, du haut (type 5) et du bas (type 6, ils suivent la mâchoire)
      for (var i = 0; i < 7; i++) {
        var z = 2.2 - i * .25, w = .36 + i * .04, L = [.34, .5, .24, .28, .34, .2, .17][i];
        corne([[c * w, -.1, z], [c * w, -.1 - L * .6, z - .01], [c * w * .96, -.1 - L, z - .07]], .06, 1, 5);
        if (i) corne([[c * (w - .08), -.24, z - .12], [c * (w - .08), -.24 + L * .5, z - .13], [c * (w - .08), -.24 + L * .8, z - .17]], .05, 1, 6);
      }
      // Pattes avant, repliées sous le poitrail
      var A = .37, B = .6;
      membre([[c * 1, -.5, .2], [c * 1.7, -1.5, -.5], [c * 1.5, -2, .7], [c * 1.35, -2.6, 1.3]], [.55, .42, .26, .2], 7, A);
      [-1, 0, 1].forEach(function (d) { corne([[c * 1.35 + d * .16, -2.55, 1.25], [c * 1.35 + d * .34, -2.95, 1.75], [c * 1.35 + d * .36, -3.4, 1.7]], .14, 1, 2, A); });
      // Pattes arrière
      membre([[c * .8, -.1, .3], [c * 1.85, -1, .9], [c * 1.75, -2.3, -.2], [c * 1.7, -3, -1.2], [c * 1.7, -3.5, -1]], [.85, .85, .45, .27, .24], 7, B);
      [-1, 0, 1].forEach(function (d) { corne([[c * 1.7 + d * .18, -3.4, -1], [c * 1.7 + d * .42, -3.95, -.75], [c * 1.7 + d * .46, -4.3, -1.05]], .17, 1, 2, B); });
      // Ailes : le bras, puis quatre doigts
      var m = function (p) { return [c * p[0], p[1], p[2]]; };
      membre([m([.7, .6, .2]), m([1.8, 1.5, .7]), m([2.9, 1.9, 1]), m([4, 1.9, 1.7]), m(W)], [.62, .5, .34, .3, .22], 8, EPAULE);
      DOIGTS.slice(0, 4).forEach(function (f, i) {
        corne([m(W), m([(W[0] + f[0]) / 2 + .25, (W[1] + f[1]) / 2 + .5, (W[2] + f[2]) / 2 + (i ? .1 : .7)]), m(f)], .2 - i * .02, 1, 8, EPAULE);
      });
      corne([m(W), m([5.1, 2.3, 3.2]), m([4.8, 2.5, 3.9])], .2, .7, 9, EPAULE);
    });
    corne([[0, .4, 1.8], [0, .85, 1.5], [0, 1.25, .8]], .13, .5, 2);
    corne([[0, -.55, 1.9], [0, -.95, 1.75], [0, -1.35, 1.3]], .12, .6, 4);

    // Cristaux le long du dos, puis bouquet au bout de la queue
    for (var i = 0, nl = fin ? 26 : 18; i < nl; i++) {
      var u = .05 + i / nl * .88, r = rayon(u), h = .45 + 1.1 * Math.exp(-Math.pow((u - .4) / .2, 2));
      corne([[0, r * .95, .15], [0, r + h * .7, -.2 * h], [0, r + h * 1.3, -.9 * h]], .2 + h * .07, .45, 2, u);
      if (u > .2 && u < .6) [-1, 1].forEach(function (c) { corne([[c * r * .5, r * .85, 0], [c * r * .8, r + h * .3, -.3 * h], [c * r * 1, r + h * .55, -.9 * h]], .16, .5, 2, u); });
    }
    [[0, .5, 2.6], [.55, .2, 2], [-.55, .2, 2], [.35, -.35, 1.5], [-.35, -.35, 1.5], [0, 0, 3.2]].forEach(function (q) { corne([[0, 0, .6], [q[0] * 1.2, q[1] * 1.2, -q[2] * .4], [q[0], q[1], -q[2]]], .24, .5, 2, .985); });
    return geometrie(T, k, 19);
  }

  /* Membrane des ailes : des panneaux tendus entre les doigts. */
  function voiler(T, fin) {
    var k = tas();
    [-1, 1].forEach(function (c) {
      for (var i = 0; i < 4; i++) (function (i) {
        var A = DOIGTS[i], B = DOIGTS[i + 1];
        grille(k, fin ? 16 : 9, 10, function (s, q) {
          var creux = 1 - Math.sin(q * 3.1416) * .2, l = s * creux, p = [0, 1, 2].map(function (j) {
            // Chaque doigt est courbe : la membrane épouse la même courbe.
            var d = function (F, n) { var m = (W[j] + F[j]) / 2 + (j === 0 ? .25 : j === 1 ? .5 : n ? .1 : .7), t = l; return n > 3 ? W[j] + (F[j] - W[j]) * t : 2 * (t - .5) * (t - 1) * W[j] + 4 * t * (1 - t) * m + 2 * t * (t - .5) * F[j]; };
            return d(A, i) * (1 - q) + d(B, i + 1) * q;
          });
          return [[c * p[0], p[1] - Math.sin(q * 3.1416) * .35 * s, p[2]], EPAULE, 1, [s, (i + q) / 4]];
        });
      })(i);
      // Entre le bras et le flanc
      grille(k, 12, 8, function (s, q) {
        var b = [.7 + s * 4.2, .6 + Math.sin(s * 2.2) * 1.45, .2 + s * 2.3], f = [.7 + s * 4.2, .5 + s * 1.4, -3.7 + s * 6.2];
        return [[c * (b[0] * (1 - q) + f[0] * q), b[1] * (1 - q) + f[1] * q, b[2] * (1 - q) + f[2] * q], EPAULE, 2, [q, s]];
      });
    });
    return geometrie(T, k, 19);
  }

  window.MAJIN3D.scenes.dragon = {
    fond: 0x050403, cle: 0xffe6b0, coeur: 0xffb53d, voix: 0xfff0c0,
    grains: { c: 0xffc864, sens: 1, taille: .08 },
    construire: function (T, n, d, a, im) {
      var E = POSE.map(function (p) { return new T.Vector3(p[0], p[1], p[2]); });
      var U = { uGueule: .3, uAile: 0, uEclair: 0, uVie: 0, uClair: 0 };
      function communs() { return Object.assign({ uE: E, uFoudre: new T.Vector3() }, U); }

      var ciel = a.ciel(d, `
        float r=length(d.xy*vec2(.75,1.1)-vec2(0.,.03)),t=atan(d.y,d.x);
        float f=fbm(vec3(d.xy*3.2+vec2(0.,-uT*.05),uT*.04));
        c=vec3(.008,.007,.006)+vec3(.16,.1,.03)*smoothstep(.45,.85,f)*exp(-r*1.6);
        c+=vec3(1.,.66,.2)*exp(-r*4.6)*(.2+f*.35);
        c+=vec3(.9,.7,.35)*uEclair*.25*f*exp(-r*.9);
        vec3 j=mix(vec3(.97,.95,.9),vec3(.9,.84,.72),f);j=mix(j,vec3(1.,.85,.5),exp(-r*3.4)*.8);
        c=mix(c,j,uClair);`, { uEclair: 0, uClair: 0 });

      // L'aura : des langues d'énergie dorée qui montent derrière le dragon.
      var aura = a.shader('varying vec2 vU;void main(){vU=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', `
        varying vec2 vU;uniform float uT,uVie,uClair;uniform vec3 uCoul;
        void main(){vec2 p=vU;float r=length(p*vec2(1.,.92)),t=atan(p.x,p.y+.35);vec2 w=normalize(p+vec2(0.,.35)+1e-4);
          float l=fbm(vec3(w*3.,r*2.6-uT*.75)),m=bruit(vec3(w*9.,r*3.-uT*1.5));
          float bord=.52+l*.42+uVie*.12;float k=smoothstep(bord,bord-.5,r);
          float fil=pow(1.-abs(l*2.-1.),5.)*smoothstep(1.,.3,r);
          float ray=pow(.5+.5*sin(t*14.+l*6.),4.)*smoothstep(1.,.2,r);
          vec3 c=mix(vec3(.55,.2,.02),uCoul,k)*k*(.35+m*.35)+vec3(1.,.82,.42)*(fil*.5+ray*.16);
          c*=smoothstep(1.,.62,r)*(1.+uVie*.7);
          gl_FragColor=vec4(c*mix(1.,.35,uClair),1.);}`, { uVie: 0, uClair: 0, uCoul: new T.Color(0xffb53d) }, a.additif());
      aura.color = aura.uniforms.uCoul.value; // le moteur y mêle la couleur de la voix
      var feu = a.mesh(n, new T.PlaneGeometry(34, 27), aura); feu.position.set(0, .5, -11);

      var loin = a.nuages(d, im ? 34 : 16, [92, 16, 18], 8, 0x4a3820, 0x080604); loin.position.set(0, -8, -30);
      var bas = a.nuages(d, im ? 38 : 18, [64, 3, 24], 5, 0x6b4f24, 0x0a0705); bas.position.set(0, -9.4, -7); bas.material.uniforms.uO.value = .5;
      [loin, bas].forEach(function (o) { o.material.uniforms.uFeu.value.setHex(0xffd68a); });
      var foudre = a.foudre(d, 6, 0xffd98a, .08);

      var VS = ECHINE + `
        attribute float aU,aT;attribute vec2 aX;
        varying vec3 vN,vP,vD,vB;varying vec2 vX;varying float vT,vU;
        void main(){
          vec3 P,R,U,D,l=position,m=normal;vX=aX;vT=aT;vU=aU;bool aile=aT>7.5;
          #ifdef VOILE
            aile=true;float gonfle=sin(uT*5.+aX.y*9.-aX.x*4.)*.09*aX.x;l.y+=gonfle;
          #endif
          if(aile){
            // Battement : l'aile plie du dos vers la pointe, qui suit avec retard.
            float w=max(0.,abs(l.x)-.7),c=sign(l.x),g=(.3+.5*sin(uAile-w*.16))*smoothstep(0.,2.5,w)+.1;
            float X=abs(l.x)-.7,Y=l.y-.6;l.x=c*(.7+X*cos(g)-Y*sin(g));l.y=.6+X*sin(g)+Y*cos(g);l.z-=w*w*.012*(1.+cos(uAile-w*.16));
            m=vec3(m.x*cos(g)-c*m.y*sin(g),c*m.x*sin(g)+m.y*cos(g),m.z);
          }
          #ifndef VOILE
            if((aT>3.5&&aT<4.5)||(aT>5.5&&aT<6.5)){float g=uGueule,y=l.y+.3,z=l.z+.2;l.y=-.3+y*cos(g)-max(z,0.)*sin(g);l.z=-.2+z*cos(g)+y*sin(g);}
          #endif
          repere(aU,P,R,U,D);mat3 M=mat3(modelMatrix);
          #ifdef HALO
            l+=m*(.16+.2*bruit(vec3(aX*9.,uT*1.6)))*(aT>7.5?pow(1.-aX.x,.5):1.);
          #endif
          vec3 p=P+R*l.x+U*l.y+D*l.z;vN=normalize(M*(R*m.x+U*m.y+D*m.z));vD=normalize(M*D);vB=normalize(cross(vD,vN)+1e-4);
          vec4 w=modelMatrix*vec4(p,1.);
          #ifdef HALO
            w.y+=.25*bruit(vec3(p.xz*1.3,uT*1.2));
          #endif
          vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;
        }`;
      var COMMUN = `
        uniform float uT,uEclair,uVie,uClair;uniform vec3 uFoudre;
        varying vec3 vN,vP,vD,vB;varying vec2 vX;varying float vT,vU;
        const vec3 EMER=vec3(.08,1.,.52),OR=vec3(1.,.7,.26);
        float onde(float u){return pow(.5+.5*sin(u*16.-uT*2.1),5.)*(.6+uVie);}
        // Réseau de veines, comme des fissures dans la pierre.
        float veine(vec3 p,float l){float f=abs(fbm(p)-.47);return smoothstep(l,0.,f);}`;

      var peau = a.shader(VS, COMMUN + `
        void main(){
          vec3 n=normalize(vN),v=normalize(cameraPosition-vP);if(dot(n,v)<0.)n=-n;
          float pres=smoothstep(34.,9.,length(vP-cameraPosition)),e=onde(vU);
          vec3 base=vec3(.05,.052,.06),feu=vec3(0.);float brillant=46.,spec=.95,fr;
          bool cristal=(vT>1.5&&vT<2.5)||vT>8.5,oeil=vT>2.5&&vT<3.5,croc=vT>4.5&&vT<6.5;
          if(cristal){
            // Facettes taillées
            vec3 g=normalize(cross(dFdx(vP),dFdy(vP)));n=normalize(n*.35+(dot(g,v)<0.?-g:g));
            float fa=floor(vX.y*8.)/8.;base=mix(vec3(.06,.07,.13),vec3(.62,.66,.86),pow(vX.x,.8))*(.55+.5*h31(vec3(fa*7.,1.,2.)));
            feu=mix(vec3(.01,.4,.24),vec3(.6,.6,1.),vX.x)*(.07+vX.x*.2+e*.25);brillant=110.;spec=1.6;
          }else if(oeil){
            base=vec3(.05);float fente=smoothstep(.02,.055,abs(vX.y-(vX.y<.5?.0:1.)));
            feu=mix(vec3(1.,.5,.06),vec3(1.,.8,.3),vX.x)*(1.5+uVie)*fente;
          }else if(croc){base=vec3(.72,.7,.64);spec=.8;}
          else{
            bool corps=vT<.5,membre=vT>6.5;
            vec2 q=corps?vec2(vU*74.,vX.y*30.):membre?vX*vec2(13.,11.):vX*vec2(24.,24.);
            q.y+=.5*mod(floor(q.x),2.);vec2 f=fract(q)-.5;float bord=smoothstep(.33,.53,length(f*vec2(1.,.95)));
            n=normalize(n+(vD*-f.x+vB*f.y)*.9*pres*(1.-bord*.4));
            float id=h31(vec3(floor(q),3.));base*=.6+id*.9;base*=1.-bord*.5*pres;
            float dos=sin(vX.y*6.2832),ventre=corps?smoothstep(-.5,-.8,dos):0.;
            // Ventre : plaques d'obsidienne lisses, un filet d'émeraude entre elles.
            base=mix(base,vec3(.035,.045,.05),ventre);float pl=abs(fract(vU*38.)-.5)*2.;
            vec3 pos=corps?vec3(vU*22.,dos*1.6,cos(vX.y*6.2832)*1.6):vec3(vX*vec2(7.,5.),vT+vU*3.);
            float ve=veine(pos,.02),vl=veine(pos,.08);
            feu+=EMER*(ve*(.9+e*2.)+vl*.16)*(1.-ventre);
            feu+=EMER*ventre*smoothstep(.8,1.,pl)*(.3+e*1.2);
            feu+=EMER*bord*e*.22*pres;
          }
          vec3 L=normalize(vec3(.35,.9,.55)),L2=normalize(vec3(0.,1.5,-12.)-vP);
          float dif=max(0.,dot(n,L)),h=pow(max(0.,dot(n,normalize(L+v))),brillant),h2=pow(max(0.,dot(n,normalize(vec3(-.7,.3,.6)+v))),brillant*.5);
          fr=pow(1.-max(0.,dot(n,v)),2.4);
          vec3 c=base*(.6+dif*2.3)+base*OR*max(0.,dot(n,L2))*3.;
          c+=(vec3(1.,.93,.78)*h+vec3(.35,.55,.6)*h2*.5)*spec;
          c+=OR*fr*(.42+.3*max(0.,dot(n,L2))+uVie*.3);
          c+=vec3(1.,.85,.55)*uEclair*(fr+max(0.,dot(n,normalize(uFoudre-vP)))*.35)*.8;
          c+=feu;gl_FragColor=vec4(c,1.);
        }`, communs(), { side: T.DoubleSide, extensions: { derivatives: true } });

      var toile = a.shader('#define VOILE\n' + VS, COMMUN + `
        void main(){
          vec3 n=normalize(vN),v=normalize(cameraPosition-vP);float fr=pow(1.-abs(dot(n,v)),1.8),s=vX.x;
          float q=vT<1.5?abs(fract(vX.y*4.+.5)-.5)*2.:1.,m=fbm(vec3(vX*vec2(4.,16.),3.));
          // Veinules qui partent des doigts ; l'aura passe à travers la membrane.
          float ve=veine(vec3(s*5.,vX.y*22.,vT*9.),.022),e=pow(.5+.5*sin(s*7.-uT*2.6),4.);
          vec3 c=mix(vec3(.014,.016,.018),vec3(.018,.03,.03),s)*(.6+m);
          c+=OR*(.05+.13*s*s)*(.2+m)*(1.+uVie);
          c+=EMER*ve*(.2+e*(.7+uVie))*(1.-s*.3);
          float ourlet=vT<1.5?smoothstep(.955,1.,s):0.;
          c+=mix(EMER,OR,.35)*ourlet*.9+OR*fr*.22+vec3(1.,.85,.55)*uEclair*.14;
          gl_FragColor=vec4(c,.93-.12*s);
        }`, communs(), { side: T.DoubleSide, transparent: true });

      var dragon = new T.Group(), corps = modeler(T, im), o; n.add(dragon); dragon.rotation.order = 'YXZ'; dragon.scale.setScalar(.9);
      o = a.mesh(dragon, corps, peau); o.frustumCulled = false;
      o = a.mesh(dragon, voiler(T, im), toile); o.frustumCulled = false; o.renderOrder = 2;
      var mats = [ciel, aura, peau, toile], nues = [loin.material, bas.material];
      if (im) {
        // Liseré d'aura : la silhouette, un peu gonflée, vue par l'intérieur.
        var halo = a.shader('#define HALO\n' + VS, COMMUN + 'void main(){if(vT>1.5&&vT<7.)discard;float k=pow(abs(dot(normalize(vN),normalize(cameraPosition-vP))),1.5);gl_FragColor=vec4(OR*k*(.22+uVie*.3)*(1.-uClair*.6),1.);}', communs(), { side: T.DoubleSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending });
        o = a.mesh(dragon, corps, halo); o.frustumCulled = false; o.renderOrder = -1; mats.push(halo);
      }
      // Étincelles d'or aspirées vers le haut, autour de lui
      var etinc = a.points(n, im ? 900 : 300, function () { var t = Math.random() * 6.283, r = 2 + Math.pow(Math.random(), .7) * 10; return [Math.cos(t) * r, Math.random() * 20, Math.sin(t) * r * .5 - 5, .05 + Math.random() * .13]; },
        'p.y=mod(p.y+uT*(.8+h*2.6),20.);float k=p.y/20.;p.xz*=1.-k*.45;p.x+=sin(uT*.8+h*40.+p.y*.5)*.5;p.y-=9.;o=sin(k*3.1416)*.9;', 0xff8a1e, 0xffe6a0);
      mats.push(etinc);

      var t = 0, bat = 0, prochain = 3;
      function poser(nom, v) { mats.forEach(function (m) { if (m.uniforms[nom]) m.uniforms[nom].value = v; }); }
      function avancer(s, v) {
        var dt = .032 * s; t += dt;
        // Il bat plus fort quand il monte, plane quand il redescend.
        bat += dt * (1.75 + .5 * Math.sin(t * .31) + v * .8);
        var P = t * .16 + .55, souffle = Math.sin(bat - 1.1);
        POSE.forEach(function (p, i) {
          var q = Math.max(0, i - 5) / 5, c = Math.max(0, 4 - i) / 4;
          E[i].set(p[0] + Math.sin(t * .9 - i * .55) * q * q * 2.6 + Math.sin(t * .42) * c * c * 1.5,
            p[1] + Math.cos(t * .8 - i * .6) * q * 1.1 + Math.sin(t * .6 + .5) * c * .5 + souffle * (c * .12 - q * .2), p[2] + Math.sin(t * .6) * c * .35);
        });
        dragon.position.set(Math.sin(P) * 4.2, -.5 - souffle * .38 + Math.sin(t * .27) * .7, -3.2 + Math.cos(P * 1.3) * 1.9);
        dragon.rotation.set(.1 + Math.sin(t * .33) * .07, .15 - Math.cos(P) * .85, -Math.cos(P) * .12);
        feu.position.x = dragon.position.x * .75;
        prochain -= dt;
        if (prochain < 0) { foudre.tirer((Math.random() < .5 ? -1 : 1) * (9 + Math.random() * 10), 2, -18 - Math.random() * 8, 1 + Math.random() * .4, (Math.random() - .5) * .5); prochain = (im ? 5 : 9) + Math.random() * 6 - v * 2; }
        var f = foudre.maj(.032);
        poser('uT', t); poser('uAile', bat); poser('uEclair', f); poser('uVie', v);
        // Il ouvre la gueule de temps en temps, et davantage quand MAJIN parle.
        poser('uGueule', .16 + .36 * Math.pow(.5 + .5 * Math.sin(t * .45), 3) + v * (.18 + .1 * Math.sin(t * 9)));
        mats.forEach(function (m) { if (m.uniforms.uFoudre) m.uniforms.uFoudre.value.copy(foudre.pos); });
        nues.forEach(function (m) { m.uniforms.uT.value = t; m.uniforms.uEcl.value.set(foudre.pos.x, foudre.pos.y, foudre.pos.z, f); });
      }
      avancer(0, 0);
      return {
        coeur: feu, eclat: .75, dragon: dragon, echine: E,
        anime: function (s, ts, v) { avancer(s, v); },
        clair: function (oui) {
          poser('uClair', oui ? 1 : 0);
          [[loin, 0x4a3820, 0x080604], [bas, 0x6b4f24, 0x0a0705]].forEach(function (x) { x[0].material.uniforms.uHaut.value.setHex(oui ? 0xffffff : x[1]); x[0].material.uniforms.uBas.value.setHex(oui ? 0xd9c9a4 : x[2]); });
        }
      };
    }
  };
})();
