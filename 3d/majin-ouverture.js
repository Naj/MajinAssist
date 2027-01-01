/*!
 * MAJIN — ouvertures animées.
 *
 * Une courte scène 3D au lancement, puis les vignettes prennent leur place.
 * Scènes et sons sont des créations originales, calculées ici : ni image, ni
 * enregistrement, ni modèle extérieur.
 *
 * Réglages, propres à chaque machine (jamais synchronisés) :
 *   majin_ouverture        tour (défaut), orazhal, eveil, porte, traversee, lever, logo, aucune
 *   majin_ouverture_son    non pour couper les sons
 *   majin_ouverture_freq   jour pour une seule ouverture par jour
 * majin-assorti.js peut remplacer ce choix par l'ouverture du fond d'écran.
 * Le petit script posé sous #splashScreen, dans index.html, lit les mêmes clés
 * pour ne rien afficher du tout quand aucune ouverture n'est attendue.
 *
 * En Plat, sans carte graphique, ou si la scène échoue : le logo d'origine.
 * Clic, touche ou bouton « Passer » : MAJIN est là tout de suite.
 *
 * Ajouter une ouverture : une entrée dans SCENES et un aperçu dans ouvertures/.
 *   duree : secondes avant que les vignettes arrivent ; titre : [début, fin]
 *   entree : manière dont les vignettes arrivent (voir ENTREES)
 *   sons(s) : la partition ; construire(o) remplit o.g et rend anime(t, dt)
 */
(function () {
  'use strict';
  var M = window.MAJIN3D, ecran = document.getElementById('splashScreen');
  if (!M || !ecran) return;
  var PI2 = Math.PI * 2, calme = matchMedia('(prefers-reduced-motion:reduce)');
  function h(a, b) { return a + Math.random() * (b - a); }
  function pas(a, b, x) { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }
  function lire(c) { try { return localStorage.getItem(c); } catch (e) { return null; } }
  function ecrire(c, v) { try { localStorage.setItem(c, v); } catch (e) { /* indisponible */ } }

  /* ============================================================
     Les scènes
     ============================================================ */
  var ETOILES = 'vec3 e=floor(d*150.);float et=step(.996,h31(e))*(.5+.5*sin(uT*2.+h31(e+5.)*40.));c+=vec3(.85,.9,1.)*et*smoothstep(.7,.1,length(fract(d*150.)-.5));';
  // Carrelage de zelliges : étoiles à huit branches et croix, joints dorés.
  // Rend la distance au joint (x), l'intérieur de l'étoile (y) et un hasard (z).
  var ZELLIGE = `
    float huit(vec2 p,float r){p=abs(p);return min(max(p.x,p.y),(p.x+p.y)*.7071)-r;}
    vec3 zel(vec2 p){vec2 i=floor(p),f=fract(p)-.5;float e=huit(f,.34),b=abs(huit(f,.2));
      float j=min(abs(e),b);vec2 g=abs(f);j=min(j,max(abs(g.x-g.y)*.7071,.0)+step(e,0.)*9.);return vec3(j,step(e,0.)+step(huit(f,.2),0.),h31(vec3(i,2.)));}
    // Arc outrepassé : négatif à l'intérieur de la porte.
    float arc(vec2 p){float c=length(p-vec2(0.,1.5))-3.4;vec2 q=abs(p-vec2(0.,-3.))-vec2(2.75,4.);float r=length(max(q,0.))+min(max(q.x,q.y),0.);return min(c,r);}`;

  // Onde de choc : un anneau au bord doux. Le rayon suit l'échelle.
  function onde(o, c) {
    var m = o.a.shader('varying vec2 vU;void main(){vU=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      'varying vec2 vU;uniform vec3 uC;uniform float uO;void main(){float r=length(vU);gl_FragColor=vec4(uC*uO*(pow(smoothstep(.55,.93,r),3.)*.7+exp(-pow((r-.94)*60.,2.)))*smoothstep(1.,.95,r),1.);}', { uC: new o.T.Color(c), uO: 0 }, o.a.additif());
    return o.mesh(new o.T.PlaneGeometry(2, 2), m);
  }

  var SCENES = {
    /* Deux yeux d'ambre dans le noir, des ailes qui s'ouvrent, puis l'envol. */
    orazhal: {
      nom: 'L’envol d’Orazhal', duree: 4.5, titre: [2.5, 3.9], entree: 'souffle',
      sons: function (s) {
        s.nappe(0, 4.6, [49, 73.4, 98], .16, 220);
        s.souffle(1.2, 1.1, 180, 900, .22); s.souffle(2.05, .7, 240, 1100, .18);
        s.coup(2.4, 92, 34, 1.5, .55); s.grogne(2.4, 1.3, .2);
        [587.3, 880, 1174.7].forEach(function (f, i) { s.cloche(2.55 + i * .1, f, 2.2, .05); });
        s.souffle(3.55, 1.2, 160, 2400, .3);
      },
      construire: function (o) {
        var T = o.T, n = new T.Group(), decor = new T.Group(), dragon = null, echine = null; o.g.add(n, decor);
        var p = M.scenes.dragon.construire(T, n, decor, o.a, o.im);
        n.traverse(function (x) { if (!echine && x.material && x.material.uniforms && x.material.uniforms.uE) { echine = x.material.uniforms.uE.value; dragon = x.parent; } });
        var choc = onde(o, 0xffc864), T1 = new T.Vector3(), de = new T.Vector3(), vers = new T.Vector3();
        return function (t, dt) {
          var cri = pas(2.35, 2.6, t) * (1 - pas(3.3, 3.8, t)), plonge = pas(3.35, 4.9, t);
          p.anime(dt / .032 * (1 + pas(1.1, 1.6, t) * 1.3), t * 1000, cri * .55);
          n.position.set(0, plonge * 2.5, plonge * plonge * 19);
          dragon.updateWorldMatrix(true, false); T1.copy(echine[1]); dragon.localToWorld(T1);
          // Tout près de l'œil, puis le recul découvre les ailes.
          var k = pas(1, 2.4, t), X = dragon.position.x * .8;
          de.set(T1.x + 3.6 - t * .5, T1.y + .5 + t * .12, T1.z + 4.6); vers.set(T1.x + .25, T1.y + .25, T1.z + 1);
          o.cam.position.copy(de.lerp(T1.set(X, .4, 16), k)); vers.lerp(T1.set(X, .2, 0), k);
          o.cam.position.x += Math.sin(t * 60) * .07 * cri; o.cam.position.y += Math.cos(t * 47) * .06 * cri;
          o.cam.lookAt(vers);
          choc.position.set(X, 1.5, 1); choc.scale.setScalar(.5 + pas(2.4, 3.9, t) * 24); choc.material.uniforms.uO.value = t > 2.4 ? (1 - pas(2.4, 3.4, t)) * .7 : 0;
          o.lumiere(.1 + .55 * pas(0, 1, t) + .35 * k);
        };
      }
    },

    /* Une étincelle attire des milliers de braises, qui écrivent MAJIN. */
    eveil: {
      nom: 'L’éveil', duree: 4.3, entree: 'eclosion',
      sons: function (s) {
        s.nappe(0, 4.4, [110, 164.8, 220], .09, 500);
        for (var i = 0; i < 16; i++) s.cloche(.35 + i * .125, [440, 523.3, 659.3, 784, 880][(i * 3) % 5] * (i > 9 ? 2 : 1), .7, .022, (i % 2 ? .5 : -.5));
        s.souffle(.5, 2, 300, 2600, .1);
        s.coup(2.5, 130, 52, 1.1, .32); [440, 659.3, 880, 1318.5].forEach(function (f) { s.cloche(2.5, f, 2.6, .05); });
        s.souffle(3.5, 1, 400, 3600, .2);
      },
      construire: function (o) {
        var T = o.T, a = o.a, N = o.im ? 17000 : 6500, i;
        // Le mot est dessiné une fois, puis chaque braise y reçoit sa place.
        var L = 1024, H = 200, c = document.createElement('canvas'); c.width = L; c.height = H; var x = c.getContext('2d', { willReadFrequently: true });
        x.font = '900 150px Orbitron,"Arial Black",sans-serif'; x.textBaseline = 'middle'; x.fillStyle = '#fff';
        var mot = 'MAJIN', ec = 26, large = mot.split('').reduce(function (s, l) { return s + x.measureText(l).width + ec; }, -ec), X = (L - large) / 2, debutJ = 0, finJ = 0;
        mot.split('').forEach(function (l) { var w = x.measureText(l).width; if (l === 'J') { debutJ = X; finJ = X + w; } x.fillText(l, X, H / 2); X += w + ec; });
        var px = x.getImageData(0, 0, L, H).data, plein = [];
        for (i = 0; i < L * H; i++) if (px[i * 4 + 3] > 128) plein.push(i);
        var cible = new Float32Array(N * 3), depart = new Float32Array(N * 3), q = new Float32Array(N * 3);
        for (i = 0; i < N; i++) {
          var v = plein[Math.random() * plein.length | 0], u = v % L + Math.random(), w = (v / L | 0) + Math.random();
          cible.set([(u - L / 2) * .0205, (H / 2 - w) * .0205, h(-.25, .25)], i * 3);
          var t = h(0, PI2), r = 3 + Math.pow(Math.random(), .6) * 17; depart.set([Math.cos(t) * r, Math.sin(t) * r * .7, h(-9, 7)], i * 3);
          q.set([h(.035, .1), Math.random(), u > debutJ - 3 && u < finJ + 3 ? 1 : 0], i * 3);
        }
        var g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(cible, 3)); g.setAttribute('aD', new T.BufferAttribute(depart, 3)); g.setAttribute('aQ', new T.BufferAttribute(q, 3));
        var m = a.shader(`attribute vec3 aD,aQ;uniform float uT,uF,uX,uH,uB;varying vec4 vC;
          void main(){float h=aQ.y,k=smoothstep(h*.45,h*.45+.55,uF),l=1.-k;vec3 d=aD;
            float r=l*l*(2.6+h*2.)+uT*.35*l;d.xy*=.25+.75*l;
            vec3 p=mix(d,position,k*k*(3.-2.*k));p.xy=mat2(cos(r),sin(r),-sin(r),cos(r))*p.xy;
            p+=(vec3(bruit(aD+uT*.9),bruit(aD.yzx+uT*.9),bruit(aD.zxy+uT*.9))-.5)*(l*2.4+.07);
            p+=normalize(vec3(position.xy*.5,1.5+h*5.))*uX*uX*(8.+h*26.);
            vec3 braise=mix(vec3(1.,.2,.1),vec3(1.,.6,.25),h),lettre=mix(vec3(.95,.86,.84),vec3(1.,.2,.19),aQ.z);
            float eclat=exp(-pow((position.x-uB)*.7,2.));
            vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(aQ.x*uH*(1.+eclat*.5)/max(.5,-mv.z),0.,60.);
            vC=vec4(mix(braise,lettre,k)*(.55+eclat*.9+l*1.1),smoothstep(0.,.5,uT)*(.55+.45*sin(uT*5.+h*60.)*l+.1*k));}`,
          'varying vec4 vC;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vC.rgb*vC.a*pow(max(0.,1.-d),1.5),1.);}', { uF: 0, uX: 0, uB: -20, uH: innerHeight * 1.1 }, a.additif());
        var mots = new T.Points(g, m); mots.frustumCulled = false; o.g.add(mots);
        o.ciel('float n=fbm(d*2.4+uT*.05);c=vec3(.012,.008,.016)+vec3(.2,.03,.05)*smoothstep(.45,.9,n)*exp(-length(d.xy)*1.5)*1.6+vec3(.05,.03,.12)*smoothstep(.5,.9,fbm(d*3.+7.));' + ETOILES);
        var coeur = o.halo(6, 0xffb090, .9), aura = o.halo(20, 0xff3a2e, .0), anneau = onde(o, 0xff8a70); coeur.position.z = -.5; aura.position.z = -2;
        return function (t) {
          m.uniforms.uT.value = t; m.uniforms.uF.value = pas(.35, 2.75, t); m.uniforms.uX.value = pas(3.45, 5.1, t) * 1.3; m.uniforms.uB.value = -14 + pas(2.4, 3.6, t) * 30;
          var choc = t > 2.45 ? Math.exp(-(t - 2.45) * 3) : 0, e = pas(0, .7, t) * (1 - pas(1.5, 2.5, t));
          coeur.scale.setScalar(.2 + e * (.8 + Math.sin(t * 9) * .08) + choc * 2.2); coeur.material.opacity = e * .9 + choc * .8;
          aura.scale.set(1.5, .8, 1); aura.material.opacity = e * .25 + pas(2.1, 2.6, t) * .2 + choc * .3;
          anneau.scale.setScalar(1 + pas(2.45, 3.9, t) * 24); anneau.material.uniforms.uO.value = t > 2.45 ? (1 - pas(2.45, 3.4, t)) * .6 : 0;
          mots.scale.setScalar(Math.min(1, o.largeur(14) / 19) * 1.15); mots.rotation.y = Math.sin(t * .8 - 1) * .16;
          o.cam.position.set(0, .2, 16 - t * .55); o.cam.lookAt(0, 0, 0); o.lumiere(pas(0, .4, t));
        };
      }
    },

    /* Une grande porte de zellige s'éclaire, se déverrouille et s'ouvre. */
    porte: {
      nom: 'La porte de zellige', duree: 4.4, titre: [2.35, 3.75], entree: 'battants',
      sons: function (s) {
        s.nappe(0, 4.5, [73.4, 110, 146.8], .11, 340);
        [293.7, 311.1, 370, 392, 440, 466.2, 587.3].forEach(function (f, i) { s.corde(.25 + i * .17, f, .075, (i - 3) * .16); });
        s.coup(1.6, 150, 70, .25, .3); s.coup(1.85, 120, 55, .4, .35);
        s.souffle(1.9, 1.6, 110, 420, .28); s.coup(1.95, 70, 38, 1.6, .35);
        [587.3, 740, 880, 1174.7].forEach(function (f, i) { s.cloche(2.3 + i * .08, f, 2.4, .04); });
        s.souffle(3.4, 1.1, 300, 2800, .18);
      },
      construire: function (o) {
        var T = o.T, a = o.a, U = { uR: 0, uO: 0, uS: 0, uCh: 0 };
        var VS = 'varying vec2 vP;varying vec3 vW;void main(){vP=position.xy;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}';
        o.ciel('float r=length(d.xy-vec2(0.,.02));float n=fbm(vec3(d.xy*5.,uT*.3));c=mix(vec3(.8,.6,.34),vec3(.5,.22,.07),smoothstep(0.,.5,r+n*.2));c=mix(c,vec3(.2,.06,.06),smoothstep(.3,1.,r));');
        // Le mur : zelliges émeraude, cobalt et ivoire, percé d'un arc.
        var mur = a.shader(VS, ZELLIGE + `varying vec2 vP;varying vec3 vW;uniform float uT,uR,uO;
          void main(){float s=arc(vP);if(s<0.)discard;float r=length(vP-vec2(0.,-.5));vec3 z=zel(vP*.95+.5);
            vec3 c=z.y>1.5?vec3(.75,.68,.5):z.y>.5?(z.z>.55?vec3(.01,.19,.13):z.z>.22?vec3(.02,.08,.28):vec3(.3,.06,.04)):vec3(.5,.46,.37)*(.5+z.z*.2);
            float allume=smoothstep(uR+.8,uR-1.6,r),front=exp(-pow((r-uR)*.9,2.));
            float joint=smoothstep(.035,.012,z.x),brille=.5+.5*sin(z.z*40.+uT*1.5+vP.x*.6);
            float lum=.05+allume*(.28+.1*brille);lum+=uO*.7*exp(-s*.55);
            c=c*lum+vec3(1.,.72,.3)*joint*(allume*.3+front*2.2)+vec3(1.,.6,.2)*front*.12;
            // Encadrement doré, ciselé.
            float cadre=smoothstep(.62,.56,s),dent=.6+.4*sin(atan(vP.x,vP.y-1.5)*46.)*step(1.,vP.y)+.0;
            vec3 or=vec3(.72,.46,.15)*(.1+allume*.55*dent+uO*1.2);or+=vec3(1.,.8,.4)*smoothstep(.07,0.,abs(s-.3))*(allume*.7+front);
            c=mix(c,or,cadre);c*=smoothstep(17.,5.,length(vP*vec2(.8,1.)));gl_FragColor=vec4(c,1.);}`, U);
        o.mesh(new T.PlaneGeometry(56, 30), mur);
        // Les deux battants : même dessin des deux côtés de la fente.
        var bois = a.shader(VS, ZELLIGE + `varying vec2 vP;varying vec3 vW;uniform float uT,uR,uO,uS,uCh;
          void main(){vec2 p=vec2(vP.x+uCh*3.4,vP.y);float s=arc(p);if(s>.02)discard;
            vec2 m=p-vec2(0.,-.4);float r=length(m),R=.3+r*.0;mat2 ro=mat2(cos(uS),sin(uS),-sin(uS),cos(uS));vec2 q=ro*m;
            vec3 z=zel(p*1.9);float allume=smoothstep(uR+.6,uR-1.2,r),front=exp(-pow((r-uR)*1.3,2.));
            vec3 c=mix(vec3(.13,.055,.025),vec3(.24,.11,.04),z.y*.5+.25*fbm(vec3(p*vec2(9.,1.4),1.)));
            float lum=.1+allume*.75;c=c*lum+vec3(1.,.66,.25)*smoothstep(.05,.015,z.x)*(.03+allume*.42+front*1.6);
            // Médaillon : l'étoile à huit branches qui sert de serrure.
            float e1=huit(q,1.25),e2=huit(ro*q,.72),d=step(r,1.95);
            vec3 md=mix(vec3(.05,.03,.02),vec3(.01,.22,.15),step(e1,0.))*(.25+allume);md=mix(md,vec3(.62,.4,.13)*(.2+allume),step(e2,0.));
            float fil=smoothstep(.05,.01,abs(e1))+smoothstep(.05,.01,abs(e2))+smoothstep(.06,.02,abs(r-1.88));
            md+=vec3(1.,.76,.36)*fil*(.06+allume*.8+front)+vec3(1.,.85,.5)*exp(-r*r*6.)*smoothstep(0.,1.,uS);
            c=mix(c,md,d);float fente=abs(p.x);c*=smoothstep(.0,.05,fente)*.6+.4;
            c+=vec3(1.,.78,.4)*(exp(-fente*9.)*smoothstep(.0,.06,uO+uS*.03)*1.1);c+=vec3(.8,.45,.15)*smoothstep(-.3,0.,s)*allume*.5;
            gl_FragColor=vec4(c,1.);}`, U, { side: T.DoubleSide });
        var battants = [-1, 1].map(function (c) {
          var g = new T.Group(), geo = new T.PlaneGeometry(3.4, 12, 1, 1); geo.translate(-c * 1.7, -1, 0); g.position.set(c * 3.4, 0, -.15); o.g.add(g);
          var b = bois.clone(); b.uniforms.uCh.value = c; g.add(new T.Mesh(geo, b)); g.userData = { c: c, b: b }; return g;
        });
        // Le sol reçoit la lumière de l'ouverture.
        var sol = a.shader('varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', ZELLIGE + `varying vec3 vW;uniform float uT,uR,uO;
          void main(){vec3 z=zel(vW.xz*.55);float l=max(vW.z+.2,0.),bord=abs(vW.x)-(.15+uO*(2.6+l*.35));float rai=smoothstep(.9+l*.1,-.6,bord)*uO*exp(-l*.1);
            vec3 c=mix(vec3(.05,.045,.05),vec3(.02,.09,.08),z.y*.5)*(.15+smoothstep(0.,9.,uR)*.5);c+=vec3(1.,.66,.28)*rai*(.5+z.y*.22)+vec3(1.,.7,.3)*smoothstep(.04,.01,z.x)*(.05+rai*.5);
            gl_FragColor=vec4(c*smoothstep(20.,3.,length(vW.xz)),1.);}`, { uR: 0, uO: 0 });
        var gs = new T.PlaneGeometry(50, 30); gs.rotateX(-Math.PI / 2); o.mesh(gs, sol).position.set(0, -6, 12);
        var halo = o.halo(17, 0xffc870, 0), gloire = o.halo(7, 0xfff0c8, 0); halo.position.set(0, 0, .6); gloire.position.set(0, 0, .8);
        var poussiere = a.points(o.g, o.im ? 1300 : 450, function () { return [h(-5, 5), h(-6, 6), h(-6, 13), h(.03, .1)]; }, 'p+=(vec3(bruit(p+uT*.5),bruit(p.yzx+uT*.4),bruit(p.zxy))-.5)*2.;p.z=mod(p.z+uT*(.4+h)+6.,19.)-6.;o=.8*smoothstep(13.,8.,p.z);', 0xff9a3a, 0xffe6b0);
        var mats = [mur, sol, battants[0].userData.b, battants[1].userData.b];
        return function (t) {
          var ouvre = pas(1.9, 3.6, t), R = pas(.1, 1.7, t) * 15 - .5;
          mats.forEach(function (m) { m.uniforms.uT.value = t; m.uniforms.uR.value = R; m.uniforms.uO.value = ouvre; if (m.uniforms.uS) m.uniforms.uS.value = pas(1.25, 1.9, t) * Math.PI / 4; });
          battants.forEach(function (g) { g.rotation.y = g.userData.c * ouvre * 1.75; });
          o.cl.uniforms.uT.value = poussiere.uniforms.uT.value = t;
          halo.material.opacity = ouvre * .2; gloire.material.opacity = pas(2, 2.8, t) * .16; halo.scale.setScalar(.4 + ouvre * .7);
          var z = 14.5 - t * .5 - pas(2.6, 4.9, t) * 15; o.cam.position.set(Math.sin(t * .7) * .5 * (1 - ouvre), -.9 + t * .1, z); o.cam.lookAt(0, -.4, z - 10); o.lumiere(pas(0, .6, t));
        };
      }
    },

    /* Un couloir d'étoiles, de plus en plus vite, puis l'aube sur un monde. */
    traversee: {
      nom: 'La traversée', duree: 4.5, titre: [2.85, 4.1], entree: 'lointain',
      sons: function (s) {
        s.nappe(0, 2.6, [55, 82.4, 110], .12, 300); s.glisse(.1, 2.45, 70, 290, .07);
        s.souffle(.2, 2.5, 200, 4200, .24); s.coup(2.6, 110, 36, 1.8, .5);
        s.nappe(2.6, 2.4, [130.8, 196, 246.9, 329.6], .1, 900);
        [523.3, 659.3, 784, 987.8, 1318.5].forEach(function (f, i) { s.cloche(2.75 + i * .15, f, 2, .04, (i - 2) * .25); });
      },
      construire: function (o) {
        var T = o.T, a = o.a, N = o.im ? 2600 : 1000, B = [], K = [], ix = [], i;
        // Chaque étoile est un ruban, étiré par la vitesse.
        for (i = 0; i < N; i++) {
          var t0 = h(0, PI2), r = 1.6 + Math.pow(Math.random(), .7) * 26, q = [Math.cos(t0) * r, Math.sin(t0) * r, h(0, 140)], al = Math.random();
          [[0, -1], [0, 1], [1, 1], [1, -1]].forEach(function (k) { B.push(q[0], q[1], q[2]); K.push(k[0], k[1], al); });
          ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
        }
        var g = new T.BufferGeometry(); g.setIndex(ix); g.setAttribute('position', new T.Float32BufferAttribute(B, 3)); g.setAttribute('aK', new T.Float32BufferAttribute(K, 3));
        var filantes = a.shader(`attribute vec3 aK;uniform float uT,uV,uL;varying vec3 vC;varying vec2 vK;
          void main(){vec3 p=position;p.z=mod(p.z+uV*(.8+aK.z*.4),140.)-125.;float f=smoothstep(-125.,-85.,p.z);p.z-=aK.x*uL;p.xy+=normalize(vec2(-p.y,p.x))*aK.y*(.03+aK.z*.035);
            vC=mix(mix(vec3(.35,.6,1.),vec3(.95,.97,1.),aK.z),vec3(1.,.62,.3),step(.82,fract(aK.z*13.)))*f;vK=aK.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
          'varying vec3 vC;varying vec2 vK;uniform float uA;void main(){gl_FragColor=vec4(vC*(1.-vK.x)*(1.-vK.y*vK.y)*uA,1.);}', { uV: 0, uL: .1, uA: 1 }, a.additif());
        o.mesh(g, filantes).frustumCulled = false;
        var tube = a.shader('varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
          `varying vec3 vP;uniform float uT,uV,uA;void main(){vec2 d=normalize(vP.xy);float z=vP.z+uV*.6;float n=fbm(vec3(d*2.6,z*.03)),f=fbm(vec3(d*9.,z*.022+4.));
            vec3 c=mix(vec3(.05,.12,.5),vec3(.45,.12,.62),smoothstep(.3,.7,n))*smoothstep(.35,.85,f)*1.6+vec3(.4,.75,1.)*pow(f,5.)*3.;
            float l=smoothstep(-130.,-20.,vP.z);gl_FragColor=vec4(c*(.25+l)*uA,1.);}`, { uV: 0, uA: 0 }, a.additif({ side: T.BackSide }));
        var gt = new T.CylinderGeometry(15, 15, 150, 40, 1, true); gt.rotateX(Math.PI / 2); o.mesh(gt, tube).position.z = -55;
        o.ciel('float n=fbm(d*2.5+3.);c=vec3(.006,.008,.02)+vec3(.05,.03,.14)*smoothstep(.45,.85,n)+vec3(.3,.13,.05)*exp(-abs(d.y+.1)*7.)*exp(-abs(d.x)*1.5)*uA;' + ETOILES, { uA: 0 });
        // Le monde à l'arrivée : côté nuit, un fil d'atmosphère, le soleil derrière.
        var monde = new T.Group(); o.g.add(monde);
        var sol = a.shader('varying vec3 vN,vW,vO;void main(){vO=normalize(position);vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
          `varying vec3 vN,vW,vO;uniform float uT;void main(){vec3 n=normalize(vN),v=normalize(cameraPosition-vW);float fr=pow(1.-max(0.,dot(n,v)),3.2),terre=smoothstep(.48,.56,fbm(vO*7.)),nue=smoothstep(.5,.8,fbm(vO*13.+uT*.02));
            float aube=exp(-abs(vW.x)*.07);vec3 c=mix(vec3(.004,.012,.03),vec3(.012,.018,.016),terre)+vec3(.03,.04,.06)*nue;
            c+=terre*vec3(1.,.66,.28)*smoothstep(.72,.9,bruit(vO*210.))*smoothstep(.45,.65,fbm(vO*26.))*.9*(1.-fr);
            c+=mix(vec3(.12,.35,1.),vec3(1.,.62,.3),aube*fr)*fr*(.55+aube*1.1);gl_FragColor=vec4(c,1.);}`);
        var boule = a.mesh(monde, new T.SphereGeometry(40, 128, 96), sol); boule.position.set(0, -44.5, -34);
        var air = a.shader('varying vec3 vN,vW;void main(){vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
          'varying vec3 vN,vW;uniform float uT;void main(){float d=abs(dot(normalize(vN),normalize(cameraPosition-vW)));float aube=exp(-abs(vW.x)*.09);gl_FragColor=vec4(mix(vec3(.1,.35,1.),vec3(1.,.7,.4),aube)*pow(d,1.6)*(1.+aube*1.6)*1.5,1.);}', {}, a.additif({ side: T.BackSide }));
        a.mesh(monde, new T.SphereGeometry(41.6, 128, 96), air).position.copy(boule.position);
        var soleil = a.halo(monde, 26, 9, 0xffb060, .0), noyau = a.halo(monde, 7, 7, 0xfff2d8, 0), eclair = o.halo(60, 0xcfe4ff, 0); eclair.material.depthTest = false; eclair.renderOrder = 9;
        var V = 0;
        return function (t, dt) {
          var vite = Math.pow(pas(.1, 2.5, t), 1.5) * (1 - pas(2.58, 2.72, t)), la = t > 2.62;
          V += dt * (5 + vite * 210); filantes.uniforms.uV.value = tube.uniforms.uV.value = V; filantes.uniforms.uL.value = .12 + vite * 26; filantes.uniforms.uA.value = la ? .35 : 1;
          tube.uniforms.uA.value = pas(.6, 2.2, t) * (1 - pas(2.55, 2.68, t)) * .8; monde.visible = la;
          o.cl.uniforms.uT.value = sol.uniforms.uT.value = t; o.cl.uniforms.uA.value = la ? 1 : 0;
          var lever = pas(2.6, 4.9, t); soleil.position.set(0, -5.6 + lever * 2.4, -42); noyau.position.set(0, -5.9 + lever * 2.6, -41); soleil.material.opacity = la ? .5 + lever * .4 : 0; noyau.material.opacity = la ? .35 + lever * .6 : 0; boule.rotation.y = t * .03;
          eclair.position.z = -20; eclair.material.opacity = Math.max(0, pas(2.35, 2.62, t) - pas(2.64, 3.25, t)) * .95;
          o.angle(vite * 38); o.cam.position.set(Math.sin(t * 31) * .05 * vite, Math.cos(t * 37) * .05 * vite, 0); o.cam.rotation.set(la ? -.06 + lever * .03 : 0, 0, vite * .5); o.lumiere(pas(0, .4, t));
        };
      }
    },

    /* La nuit pâlit sur le lac du « Ciel vivant », puis le soleil passe la crête. */
    lever: {
      nom: 'Le lever du jour', duree: 4.6, titre: [2.5, 3.95], entree: 'aurore',
      sons: function (s) {
        s.nappe(0, 4.7, [98, 146.8, 196], .1, 380); s.nappe(1.9, 3, [293.7, 370, 440], .07, 1100);
        s.souffle(.2, 3.6, 260, 1300, .07);
        // Quelques oiseaux, de part et d'autre du lac
        [[.7, 2350, -.6], [.84, 2790, -.6], [1.5, 2640, .55], [1.62, 2350, .55], [1.74, 2960, .55], [2.9, 2480, -.3], [3.02, 2960, -.3]].forEach(function (c) { s.cloche(c[0], c[1], .16, .012, c[2]); });
        [587.3, 740, 880, 1174.7, 1480].forEach(function (f, i) { s.cloche(2.45 + i * .13, f, 2.4, .035, (i - 2) * .2); });
      },
      construire: function (o) {
        var T = o.T, d = new T.Group(); o.g.add(d);
        var p = M.scenes.ciel.construire(T, o.g, d, o.a, o.im);
        // Un vol d'oiseaux : deux ailes chacun, battues par la carte graphique.
        var P = [], Q = [], i;
        for (i = 0; i < 17; i++) {
          var r = Math.ceil(i / 2), c = i % 2 ? -1 : 1, x = r * (c < 0 ? -1 : .8) + h(-.25, .25), y = -r * .32 + h(-.15, .15), z = r * .9 + h(-.3, .3), ph = Math.random();
          [-1, 1].forEach(function (a) { [[0, .16], [0, -.2], [a, -.05]].forEach(function (v) { P.push(x, y, z); Q.push(v[0], v[1], ph); }); });
        }
        var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('aV', new T.Float32BufferAttribute(Q, 3));
        var vol = o.a.shader('attribute vec3 aV;uniform float uT;void main(){vec3 p=position;float b=sin(uT*(8.+aV.z*2.)+aV.z*6.);p.x+=aV.x*.62;p.z+=aV.y;p.y+=abs(aV.x)*b*.34-b*.05;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
          'uniform vec3 uC;void main(){gl_FragColor=vec4(uC,1.);}', { uC: new T.Color(0x0c0d16) }, { side: T.DoubleSide, depthTest: false });
        var oiseaux = o.mesh(g, vol); oiseaux.frustumCulled = false; oiseaux.renderOrder = 6;
        return function (t, dt) {
          var k = pas(.2, 4.4, t);
          p.montrer({ h: -13 + k * 19, x: -.3 + k * .08 }, { couv: .42, brume: .5 * (1 - pas(.6, 3.4, t)) }, dt, .05);
          vol.uniforms.uT.value = t; oiseaux.position.set(-17 + t * 5.6, 5.2 + t * .5, -16 - t * 1.4);
          // Au ras de l'eau, puis la caméra s'élève avec le soleil.
          o.cam.position.set(0, -5.2 + pas(.4, 4.8, t) * 6.4, 14 - t * 1.5); o.cam.lookAt(-2.5 * k, o.cam.position.y + 4.6, -20); o.lumiere(pas(0, .8, t));
        };
      }
    }
  };
  var TOUR = Object.keys(SCENES);
  var CHOIX = [['tour', 'Tour à tour', 'Une ouverture différente à chaque fois']]
    .concat(TOUR.map(function (k) { return [k, SCENES[k].nom, '']; }), [['logo', 'Logo MAJIN', 'L’ouverture d’origine, sans 3D'], ['aucune', 'Aucune', 'MAJIN s’affiche directement']]);

  /* ============================================================
     Les sons : tout est synthétisé, à faible volume. Les navigateurs les
     bloquent tant que la page n'a reçu ni clic ni touche : ils démarrent
     alors en cours de route, calés sur l'image.
     ============================================================ */
  function orchestre() {
    var C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
    var x; try { x = new C(); } catch (e) { return null; }
    var sortie = x.createGain(), frein = x.createDynamicsCompressor(), scene = x.createGain(), reverb = x.createConvolver(), humide = x.createGain();
    sortie.gain.value = .5; humide.gain.value = .35; scene.connect(sortie); sortie.connect(frein); frein.connect(x.destination);
    var n = x.sampleRate * 2.2 | 0, imp = x.createBuffer(2, n, x.sampleRate), br = x.createBuffer(1, x.sampleRate * 2, x.sampleRate), i, c, d;
    for (c = 0; c < 2; c++) { d = imp.getChannelData(c); for (i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3); }
    d = br.getChannelData(0); for (i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    reverb.buffer = imp; reverb.connect(humide); humide.connect(sortie);
    var zero = 0, deja = 0, bus = scene, ferme = false;
    // Enveloppe : monte en « att », s'éteint à la fin. Rend le nœud où brancher.
    function voix(t, dur, vol, att, pan, sec) {
      var g = x.createGain(), fin = g; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
      if (pan && x.createStereoPanner) { fin = x.createStereoPanner(); fin.pan.value = pan; g.connect(fin); }
      fin.connect(bus); if (!sec) fin.connect(reverb); return g;
    }
    function osc(type, f, t, dur, vers) { var o = x.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.connect(vers); o.start(t); o.stop(t + dur + .05); return o; }
    function vent(t, dur, vers) { var b = x.createBufferSource(); b.buffer = br; b.loop = true; b.connect(vers); b.start(t); b.stop(t + dur + .05); return b; }
    // Un son bref déjà passé est perdu ; un son tenu reprend là où il en est.
    function bref(f) { return function (t) { if (t < deja - .03) return; var l = [].slice.call(arguments); l[0] = Math.max(x.currentTime, zero + t); f.apply(null, l); }; }
    function tenu(f) { return function (t, dur) { var d0 = Math.max(t, deja), reste = t + dur - d0; if (reste < .25) return; var l = [].slice.call(arguments); l[0] = Math.max(x.currentTime, zero + d0); l[1] = reste; f.apply(null, l); }; }
    var s = {
      cloche: bref(function (t, f, dur, vol, pan) { [[1, 1], [2.01, .4], [3.98, .14]].forEach(function (p) { osc('sine', f * p[0], t, dur / p[0], voix(t, dur / Math.sqrt(p[0]), vol * p[1], .004, pan)); }); }),
      corde: bref(function (t, f, vol, pan) { var fl = x.createBiquadFilter(), g = voix(t, 1.3, vol, .004, pan); fl.type = 'lowpass'; fl.frequency.setValueAtTime(f * 9, t); fl.frequency.exponentialRampToValueAtTime(f * 1.5, t + .5); fl.connect(g); osc('sawtooth', f, t, 1.3, fl); osc('triangle', f * 1.003, t, 1.3, fl); }),
      coup: bref(function (t, f1, f2, dur, vol) { osc('sine', f1, t, dur, voix(t, dur, vol, .008)).frequency.exponentialRampToValueAtTime(f2, t + dur * .6); }),
      grogne: bref(function (t, dur, vol) { var fl = x.createBiquadFilter(); fl.type = 'bandpass'; fl.Q.value = 1.4; fl.frequency.setValueAtTime(190, t); fl.frequency.linearRampToValueAtTime(520, t + dur * .3); fl.frequency.linearRampToValueAtTime(130, t + dur); fl.connect(voix(t, dur, vol, .12)); [55, 58.5, 82].forEach(function (f) { osc('sawtooth', f, t, dur, fl).frequency.linearRampToValueAtTime(f * .6, t + dur); }); vent(t, dur, fl); }),
      souffle: tenu(function (t, dur, f1, f2, vol) { var fl = x.createBiquadFilter(); fl.type = 'bandpass'; fl.Q.value = .9; fl.frequency.setValueAtTime(f1, t); fl.frequency.exponentialRampToValueAtTime(f2, t + dur * .7); fl.connect(voix(t, dur, vol, dur * .6)); vent(t, dur, fl); }),
      glisse: tenu(function (t, dur, f1, f2, vol) { osc('triangle', f1, t, dur, voix(t, dur, vol, dur * .8)).frequency.exponentialRampToValueAtTime(f2, t + dur); }),
      nappe: tenu(function (t, dur, l, vol, coupe) { var fl = x.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = coupe; fl.connect(voix(t, dur, vol, Math.min(.8, dur * .4))); l.forEach(function (f) { osc('sawtooth', f * .998, t, dur, fl); osc('sawtooth', f * 1.003, t, dur, fl); }); })
    };
    var R = {
      x: x, joue: false,
      pret: function () { return !ferme && x.state === 'running'; },
      reprendre: function () { return ferme ? Promise.resolve() : x.resume().catch(function () { }); },
      jouer: function (part, depuis) { if (R.joue || ferme) return; R.joue = true; bus = scene; zero = x.currentTime + .03 - depuis; deja = depuis; part(s); },
      // Une note douce par vignette, placée à gauche ou à droite comme elle.
      arrivee: function (notes) {
        if (ferme) return; scene.gain.setTargetAtTime(0, x.currentTime + .5, .25); bus = sortie; zero = x.currentTime + .02; deja = 0;
        var g = [523.3, 587.3, 659.3, 784, 880, 1046.5]; notes.slice(0, 10).forEach(function (v, i) { s.cloche(v[0], g[i % 6], .7, .05, v[1]); });
        s.cloche((notes.length ? notes[notes.length - 1][0] : 0) + .25, 1046.5, 1.6, .05); s.cloche((notes.length ? notes[notes.length - 1][0] : 0) + .25, 783.9, 1.6, .04);
      },
      couper: function () { if (!ferme) { sortie.gain.cancelScheduledValues(0); sortie.gain.setTargetAtTime(0, x.currentTime, .05); } },
      rendre: function () { if (!ferme) { sortie.gain.cancelScheduledValues(0); sortie.gain.setTargetAtTime(.5, x.currentTime, .05); } },
      fermer: function () { if (ferme) return; ferme = true; x.close().catch(function () { }); }
    };
    return R;
  }

  /* ============================================================
     Les vignettes prennent leur place
     ============================================================ */
  // Chaque entrée rend la position de départ d'une vignette. x et y : place du
  // centre dans l'écran, de -1 à 1. f : force, selon Plat, Doux ou Immersif.
  var ENTREES = {
    souffle: function (x, y, f) { return 'translate3d(' + x * 90 * f + 'px,' + 150 * f + 'px,' + -380 * f + 'px) rotateX(' + -48 * f + 'deg) rotateZ(' + x * 5 * f + 'deg)'; },
    eclosion: function (x, y, f) { return 'translate3d(' + -x * 38 * f + 'vw,' + -y * 34 * f + 'vh,' + -500 * f + 'px) rotateZ(' + -x * 14 * f + 'deg)'; },
    battants: function (x, y, f) { return 'translate3d(' + (x < 0 ? -1 : 1) * 130 * f + 'px,0,' + -120 * f + 'px) rotateY(' + (x < 0 ? 1 : -1) * 72 * f + 'deg)'; },
    aurore: function (x, y, f) { return 'translate3d(0,' + 46 * f + 'vh,' + -260 * f + 'px) rotateX(' + 26 * f + 'deg)'; },
    lointain: function (x, y, f) { return 'translate3d(' + -x * 12 * f + 'vw,' + -y * 10 * f + 'vh,' + -1900 * f + 'px)'; },
    simple: function () { return 'translate3d(0,18px,0)'; }
  };
  function vignettes(entree, vite) {
    if (calme.matches || !ecran.animate) return [];
    var mode = M.etat().mode, f = mode === 'immersif' ? 1 : mode === 'doux' ? .45 : 0, notes = [];
    if (!f) entree = 'simple';
    var l = [].map.call(document.querySelectorAll('.dash-widget,#tab-cfg>.pan'), function (e) { var r = e.getBoundingClientRect(); return { e: e, r: r, x: (r.left + r.width / 2) / innerWidth * 2 - 1, y: (r.top + r.height / 2) / innerHeight * 2 - 1 }; })
      .filter(function (v) { return v.r.width && v.r.height && v.r.top < innerHeight && v.r.bottom > 0; })
      .sort(function (a, b) { return entree === 'eclosion' ? Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y) : a.r.top - b.r.top || a.r.left - b.r.left; });
    var ecart = Math.min(vite ? 35 : 85, (vite ? 220 : 650) / Math.max(1, l.length)), dur = vite ? 420 : 850, avant = vite ? 0 : 120;
    l.forEach(function (v, i) {
      // L'image d'arrivée n'est pas écrite : la vignette rejoint son propre style.
      v.e.animate([{ offset: 0, opacity: 0, transform: 'perspective(1200px) ' + ENTREES[entree](v.x, v.y, f) }, { offset: .55, opacity: 1 }], { duration: dur, delay: avant + i * ecart, easing: 'cubic-bezier(.16,.9,.26,1)', fill: 'backwards' });
      notes.push([(avant + i * ecart + dur * .35) / 1000, Math.max(-.7, Math.min(.7, v.x * .7))]);
    });
    [['.hdr', -36], ['.tabs', -24], ['.inp-bar', -12], ['.stbar', 0], ['#newsTicker', 0]].forEach(function (v) {
      var e = document.querySelector(v[0]); if (e && e.offsetParent !== null) e.animate([{ offset: 0, opacity: 0, translate: '0 ' + v[1] + 'px' }], { duration: dur, easing: 'ease-out', fill: 'backwards' });
    });
    return notes;
  }

  /* ============================================================
     Le rendu : créé pour l'ouverture, détruit aussitôt après
     ============================================================ */
  function monter(T, id) {
    var im = M.etat().mode === 'immersif', toile = document.createElement('canvas'); toile.className = 'ouverture-toile'; toile.setAttribute('aria-hidden', 'true');
    var R = new T.WebGLRenderer({ canvas: toile, antialias: im, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true });
    var dens = Math.min(devicePixelRatio || 1, im ? 1.5 : 1), sc = new T.Scene(), cam = new T.PerspectiveCamera(55, 1, .1, 200), a = M.atelier(T), G = new T.Group(), base = 55, plus = 0;
    R.setClearColor(0, 1); sc.add(G); var bave = im ? a.eclat(R, .6, .55) : null;
    function cadrer() { var v = base + plus; if (cam.fov !== v) { cam.fov = v; cam.updateProjectionMatrix(); } }
    function taille() {
      R.setPixelRatio(dens); R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; base = cam.aspect < 1 ? 78 : 55; cam.fov = 0; cadrer();
      if (bave) bave.taille(innerWidth * dens, innerHeight * dens);
    }
    var o = {
      T: T, a: a, g: G, cam: cam, im: im,
      mesh: function (geo, m) { return a.mesh(G, geo, m); },
      halo: function (l, c, op) { return a.halo(G, l, l, c, op); },
      ciel: function (s, u) { o.cl = a.ciel(G, s, u); o.cl.boite = G.children[G.children.length - 1]; },
      angle: function (v) { plus = v; cadrer(); },
      largeur: function (d) { return 2 * d * Math.tan(cam.fov * Math.PI / 360) * cam.aspect; },
      lumiere: function (k) { toile.style.opacity = k; }
    };
    var anime = null;
    function vider() {
      removeEventListener('resize', taille);
      sc.traverse(function (x) {
        if (x.geometry) x.geometry.dispose();
        [].concat(x.material || []).forEach(function (m) { if (m.alphaMap) m.alphaMap.dispose(); if (m.uniforms && m.uniforms.uTex) m.uniforms.uTex.value.dispose(); m.dispose(); });
      });
      if (bave) bave.vider(); R.dispose(); R.forceContextLoss(); toile.remove();
    }
    function image(t, dt) { anime(t, dt); if (o.cl) o.cl.boite.position.copy(cam.position); R.render(sc, cam); if (bave) bave.rendre(sc, cam); }
    try { anime = SCENES[id].construire(o); addEventListener('resize', taille); taille(); image(0, 0); } catch (e) { vider(); throw e; }
    return {
      toile: toile, image: image, vider: vider,
      // Machine trop juste : moins de finesse, sans la lumière qui bave.
      alleger: function () { dens = .6; if (bave) { bave.vider(); bave = null; } taille(); }
    };
  }

  /* ============================================================
     Le déroulé
     ============================================================ */
  var jeton = 0, masque = false, cours = null, son = lire('majin_ouverture_son') !== 'non', bouton = null;

  function attendre(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
  function visible() {
    if (!document.hidden) return Promise.resolve();
    return new Promise(function (ok) { document.addEventListener('visibilitychange', function f() { if (!document.hidden) { document.removeEventListener('visibilitychange', f); ok(); } }); });
  }
  function avantDernier(p, ms) { return Promise.race([p, attendre(ms).then(function () { throw new Error('délai dépassé'); })]); }

  function jouer(id, lancement) {
    if (cours) cours.vider();
    var moi = ++jeton, S = SCENES[id], rendu = null, raf = 0, t0 = 0, avant = 0, duree = 3, sortant = false, fini = false, vues = 0, lent = 0, orch = son ? orchestre() : null, minuterie = 0;
    masque = true; ecran.dataset.prise = '1';
    ecran.className = 'attente'; ecran.style.removeProperty('transition');
    ecran.innerHTML = ecran.innerHTML; // relance les animations du logo
    ecran.querySelectorAll('.ouverture-actions').forEach(function (x) { x.remove(); });
    var act = document.createElement('div'); act.className = 'ouverture-actions';
    act.innerHTML = '<button type="button" data-o="son"><i class="ti" aria-hidden="true"></i><span></span></button><button type="button" data-o="passer"><span>Passer</span><i class="ti ti-player-skip-forward" aria-hidden="true"></i></button>';
    ecran.appendChild(act); bouton = act.firstChild;

    function temps() { return t0 ? (performance.now() - t0) / 1000 : 0; }
    function sonner() { if (!fini && !sortant && t0 && S && son && orch && orch.pret()) orch.jouer(S.sons, temps()); }
    function libelle() {
      var e = !son ? ['volume-off', 'Son coupé'] : orch && orch.pret() ? ['volume', 'Son activé'] : ['volume-off', 'Activer le son'];
      bouton.firstChild.className = 'ti ti-' + e[0]; bouton.lastChild.textContent = e[1]; bouton.setAttribute('aria-pressed', e[1] === 'Son activé');
    }
    if (orch) { orch.x.onstatechange = function () { if (!fini) libelle(); sonner(); }; orch.reprendre(); }
    libelle();

    function clic(e) {
      var b = e.target.closest && e.target.closest('[data-o]');
      if (b && b.dataset.o === 'son') {
        if (!son || !orch) { regler('son', true); orch = orch || orchestre(); if (orch) { orch.x.onstatechange = function () { if (!fini) libelle(); sonner(); }; orch.rendre(); } }
        else if (orch.pret()) { regler('son', false); orch.couper(); libelle(); return; }
        if (orch) orch.reprendre().then(function () { if (!fini) libelle(); sonner(); });
        return;
      }
      passer();
    }
    function touche(e) {
      // Raccourcis du navigateur et de MAJIN, et touches seules : on les laisse passer.
      if (/^(Shift|Control|Alt|Meta|AltGraph|CapsLock|Tab|F\d+|Audio.*|Media.*)$/.test(e.key)) return;
      if (/^(Enter| )$/.test(e.key) && e.target.closest && e.target.closest('[data-o]')) return;
      if (e.ctrlKey || e.metaKey || e.altKey) { if (e.key.toLowerCase() === 'k') passer(); return; }
      e.preventDefault(); e.stopPropagation(); if (!e.repeat) passer(); // pas la touche encore enfoncée qui a lancé l'aperçu
    }
    function cachee() { if (document.hidden && t0) terminer(); }
    function passer() { if (orch && son) orch.reprendre(); sortir(true); }

    function sortir(vite) {
      if (sortant || fini) return; sortant = true; clearTimeout(minuterie); masque = false; // le fond 3D reprend sous le fondu
      detacher();
      var s = vite ? .28 : .75; ecran.style.transition = 'opacity ' + s + 's ease'; ecran.classList.add('sortie');
      var notes = vignettes(S && rendu ? S.entree : 'simple', vite);
      if (orch && son && !calme.matches) { var sons = function () { orch.arrivee(notes); }; if (orch.pret()) sons(); else if (vite) orch.reprendre().then(function () { if (orch.pret()) sons(); }); }
      setTimeout(terminer, s * 1000 + 60);
    }
    function detacher() { ecran.removeEventListener('click', clic); removeEventListener('keydown', touche, true); document.removeEventListener('visibilitychange', cachee); }
    function terminer() {
      if (fini) return; fini = true; masque = false; clearTimeout(minuterie); detacher(); cancelAnimationFrame(raf);
      if (rendu) { rendu.vider(); rendu = null; }
      if (orch) { var x = orch; x.x.onstatechange = null; setTimeout(x.fermer, sortant ? 3500 : 0); }
      act.remove(); if (moi === jeton) { ecran.className = 'splash-gone'; cours = null; }
    }
    function tour() {
      raf = requestAnimationFrame(tour); if (fini || !rendu) return;
      var ms = performance.now(), dt = (ms - avant) / 1000; if (M.etat().mode === 'doux' && dt < .03) return;
      avant = ms; var t = temps();
      if (!sortant && ++vues > 3) { lent += dt > .07 ? 1 : lent > 0 ? -1 : 0; if (lent === 10) { lent = 11; rendu.alleger(); } else if (lent > 24) return sortir(); }
      try { rendu.image(t, Math.min(.1, dt)); } catch (e) { console.warn('Ouverture interrompue :', e); return sortir(); }
      if (S.titre) ecran.classList.toggle('titre', t > S.titre[0] && t < S.titre[1]);
      if (t >= duree) sortir();
    }
    function logo() { S = null; t0 = performance.now(); ecran.className = calme.matches ? 'fixe' : 'classique'; minuterie = setTimeout(sortir, calme.matches ? 900 : 2800); }

    cours = { vider: terminer };
    ecran.addEventListener('click', clic); addEventListener('keydown', touche, true); document.addEventListener('visibilitychange', cachee);
    if (lancement) ecrire('majin_ouverture_jour', new Date().toDateString());

    visible().then(function () {
      if (fini || sortant) return;
      if (!S || calme.matches || M.etat().mode === 'plat' || M.etat().panne === 'gpu') return logo();
      // Le fond 3D se prépare d'abord, dans le noir : il ne saccadera pas la scène.
      return avantDernier(M.three(), 5000).then(function (T) {
        return avantDernier(Promise.all([M.amorcer(), document.fonts ? document.fonts.load('900 100px Orbitron').catch(function () { }) : 0]), 2500).catch(function () { }).then(function () {
          if (fini || sortant) return;
          rendu = monter(T, id); rendu.toile.style.opacity = 0; ecran.insertBefore(rendu.toile, ecran.firstChild); ecran.className = 'scene';
          rendu.toile.addEventListener('webglcontextlost', function () { if (!fini) sortir(true); });
          duree = S.duree; t0 = avant = performance.now(); minuterie = setTimeout(sortir, duree * 1000 + 1500); sonner(); raf = requestAnimationFrame(tour);
        });
      });
    }).catch(function (e) { console.warn('Ouverture 3D indisponible :', e); if (!fini && !sortant) logo(); });
  }

  /* ============================================================
     Les réglages
     ============================================================ */
  function choix() { var c = lire('majin_ouverture'); return CHOIX.some(function (x) { return x[0] === c; }) ? c : 'tour'; }
  function suivante() { var i = (parseInt(lire('majin_ouverture_tour'), 10) || 0) % TOUR.length; ecrire('majin_ouverture_tour', (i + 1) % TOUR.length); return TOUR[i]; }
  // Assortie au fond, sauf si « Aucune » est choisie : pas d'ouverture, c'est non.
  function assortie() { var x = M.assorti && choix() !== 'aucune' ? M.assorti.ouverture() : ''; return SCENES[x] ? x : ''; }
  function laquelle() { var c = assortie() || choix(); return c === 'tour' ? suivante() : c; }
  function regler(quoi, v) {
    if (quoi === 'choix') { ecrire('majin_ouverture', v); if (M.assorti) { if (v !== 'aucune') M.assorti.choisi('ouverture', v); M.assorti.maj(); } }
    if (quoi === 'son') { son = v; ecrire('majin_ouverture_son', v ? 'oui' : 'non'); }
    if (quoi === 'freq') ecrire('majin_ouverture_freq', v);
    afficher();
  }
  function afficher() {
    var z = document.getElementById('ouvertureReglages'); if (!z) return;
    var c = assortie() || choix(), jour = lire('majin_ouverture_freq') === 'jour', e = M.etat(), logo = c !== 'logo' && c !== 'aucune' && (calme.matches || e.mode === 'plat' || e.panne === 'gpu');
    z.innerHTML = '<div class="ouverture-cartes" role="group" aria-label="Ouverture de MAJIN">' + CHOIX.map(function (x) {
      return '<button type="button" data-ouv="' + x[0] + '" aria-pressed="' + (x[0] === c) + '"' + (x[2] ? ' title="' + x[2] + '"' : '') + '>' +
        (SCENES[x[0]] ? '<img src="/3d/ouvertures/' + x[0] + '.webp" alt="" loading="lazy"/>' : '<i class="ti ti-' + { tour: 'arrows-shuffle', logo: 'circle-dot', aucune: 'ban' }[x[0]] + '" aria-hidden="true"></i>') + '<span>' + x[1] + '</span></button>';
    }).join('') + '</div><div class="ouverture-suite"><label><input type="checkbox" data-ouv-son ' + (son ? 'checked' : '') + '/> Sons</label><label><input type="checkbox" data-ouv-jour ' + (jour ? 'checked' : '') + '/> Une fois par jour seulement</label>' +
      '<button type="button" class="btn-sm" data-ouv-voir ' + (c === 'aucune' ? 'disabled' : '') + '><i class="ti ti-player-play" aria-hidden="true"></i> Voir l’ouverture</button></div>' +
      '<div class="ouverture-note">' + (logo ? (calme.matches ? 'Votre système demande moins d’animations : le logo s’affiche à la place.' : e.mode === 'plat' ? 'En profondeur 3D « Plat », le logo s’affiche à la place.' : 'Cette machine n’a pas d’accélération graphique : le logo s’affiche à la place.') : (assortie() ? 'Assortie au fond d’écran. En choisir une autre arrête l’accord. ' : '') + 'Un clic ou une touche passe l’ouverture. Réglage propre à cette machine.') + '</div>';
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-ouv],[data-ouv-voir],[data-mode3d]'); if (!b) return;
    if (b.dataset.ouv) { var id = b.dataset.ouv; regler('choix', id); var n = document.querySelector('[data-ouv="' + id + '"]'); if (n) n.focus({ preventScroll: true }); }
    else if (b.dataset.mode3d) setTimeout(afficher, 0);
    else jouer(laquelle());
  });
  document.addEventListener('change', function (e) {
    if (e.target.matches('[data-ouv-son]')) regler('son', e.target.checked);
    else if (e.target.matches('[data-ouv-jour]')) regler('freq', e.target.checked ? 'jour' : 'toujours');
  });

  M.ouverture = {
    choix: CHOIX, masque: function () { return masque; },
    jouer: function (id) { jouer(id || (choix() === 'aucune' ? suivante() : laquelle())); },
    regler: regler, afficher: afficher, choisie: choix, son: function () { return son; }
  };
  addEventListener('load', function () { setTimeout(afficher, 0); });
  // Le script posé sous l'écran a déjà décidé s'il y a une ouverture à jouer.
  if (!ecran.classList.contains('splash-gone')) jouer(laquelle(), true);
})();
