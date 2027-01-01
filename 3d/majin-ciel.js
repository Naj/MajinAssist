/*!
 * MAJIN — fond « Ciel vivant » : un lac de montagne sous le vrai ciel.
 *
 * Décor original, calculé ici sans image ni modèle extérieur. Il suit :
 *  - l'heure : la hauteur du soleil et de la lune, et la phase de la lune, sont
 *    calculées pour la ville de la vignette météo, sans aucune requête ;
 *  - la météo : index.html transmet ce que loadWeather() vient de recevoir.
 *    Rien n'est demandé en plus à Open-Meteo.
 *
 * window.MAJINCIEL : lieu(lat, lon), meteo(code, vent), essayer(heure, temps),
 * direct(), legende(), image(prefixe) pour la veille en mode Plat. Un aperçu n'est jamais enregistré et s'arrête seul.
 * Mode Plat : le même ciel, en image fixe redessinée chaque minute.
 */
(function () {
  'use strict';
  var M = window.MAJIN3D;
  if (!M) return;

  var RAD = Math.PI / 180, APERCU = 5 * 60000;
  var $ = function (id) { return document.getElementById(id); };
  function borne(x, a, b) { return Math.min(b, Math.max(a, x)); }
  function doux(a, b, x) { x = borne((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }

  /* ============================================================
     L'heure : soleil et lune vus de la ville
     ============================================================ */
  function astres(ms, lat, lon) {
    var j = ms / 864e5 - 10957.5, e = 23.4397 * RAD, s = Math.sin, c = Math.cos;
    function vu(l, b) {
      var dec = Math.asin(s(b) * c(e) + c(b) * s(e) * s(l)), ra = Math.atan2(s(l) * c(e) - Math.tan(b) * s(e), c(l));
      var H = (280.16 + 360.9856235 * j + lon) * RAD - ra, f = lat * RAD;
      H = Math.atan2(s(H), c(H));
      // Demi-durée de présence dans le ciel : place l'astre entre lever (-1) et coucher (1).
      var demi = Math.acos(borne(-Math.tan(f) * Math.tan(dec), -1, 1)) || .01;
      return { h: Math.asin(s(f) * s(dec) + c(f) * c(dec) * c(H)) / RAD, x: borne(H / Math.max(demi, .3), -1.5, 1.5) * (lat < 0 ? -1 : 1) };
    }
    var m = (357.5291 + .98560028 * j) * RAD;
    var ls = m + (1.9148 * s(m) + .02 * s(2 * m) + 282.9372) * RAD;
    var ll = (218.316 + 13.176396 * j + 6.289 * s((134.963 + 13.064993 * j) * RAD)) * RAD;
    var phase = (ll - ls) % (2 * Math.PI);
    return { soleil: vu(ls, 0), lune: vu(ll, 5.128 * RAD * s((93.272 + 13.22935 * j) * RAD)), phase: phase < 0 ? phase + 2 * Math.PI : phase, sud: lat < 0 };
  }

  /* ============================================================
     La météo : codes WMO d'Open-Meteo vers le décor, de 0 à 1
     ============================================================ */
  function temps(code) {
    var t = { couv: 0, pluie: 0, neige: 0, orage: 0, brume: 0 }, c = code;
    if (c === 1) t.couv = .25; else if (c === 2) t.couv = .55; else if (c === 3) t.couv = .95;
    else if (c === 45 || c === 48) { t.couv = .6; t.brume = 1; }
    else if (c >= 51 && c <= 57) { t.couv = .9; t.brume = .3; t.pluie = { 51: .2, 53: .3, 55: .4, 56: .25, 57: .4 }[c] || .3; }
    else if (c >= 61 && c <= 67) { t.couv = 1; t.brume = .15; t.pluie = { 61: .45, 63: .7, 65: 1, 66: .5, 67: .9 }[c] || .6; }
    else if (c >= 71 && c <= 77) { t.couv = .95; t.brume = .25; t.neige = { 71: .4, 73: .7, 75: 1, 77: .4 }[c] || .6; }
    else if (c >= 80 && c <= 82) { t.couv = .8; t.pluie = { 80: .45, 81: .7, 82: 1 }[c]; }
    else if (c === 85 || c === 86) { t.couv = .85; t.brume = .15; t.neige = c === 85 ? .6 : 1; }
    else if (c >= 95) { t.couv = 1; t.orage = 1; t.pluie = c === 95 ? .75 : 1; }
    return t;
  }

  var HEURES = {
    aube: { n: 'Lever du soleil', h: 1.5, x: -.8 }, jour: { n: 'Plein jour', h: 42, x: .25 },
    soir: { n: 'Coucher du soleil', h: .8, x: .8 }, nuit: { n: 'Nuit', h: -35, x: 1.5 }
  };
  var TEMPS = { clair: ['Clair', 0], nuages: ['Nuageux', 2], couvert: ['Couvert', 3], pluie: ['Pluie', 63], orage: ['Orage', 95], neige: ['Neige', 75], brume: ['Brouillard', 45] };

  /* ============================================================
     Les couleurs, selon la hauteur du soleil en degrés
     ============================================================ */
  var CLES = ['zen', 'hor', 'lueur', 'sol', 'nuH', 'nuB', 'mont'];
  var PALETTE = [
    [-16, 0x040816, 0x0d1a33, 0x000000, 0x000000, 0x2a3654, 0x10182a, 0x060a13],
    [-8, 0x0a1636, 0x2a3560, 0x4a2a4c, 0x000000, 0x39405f, 0x141a2e, 0x080c16],
    [-2, 0x1b2f62, 0x94577a, 0xff6a35, 0xff7a3a, 0xd9745f, 0x3a3250, 0x10131f],
    [3, 0x2f5a94, 0xe0a07c, 0xff9a45, 0xffc27a, 0xffbf92, 0x65587a, 0x1d2430],
    [12, 0x2767ab, 0xa4c2da, 0x8a6a40, 0xfff0cc, 0xfff1de, 0x8797b0, 0x263a42],
    [45, 0x1f66b8, 0x9cc6e4, 0x2a2a20, 0xfffaf0, 0xffffff, 0x8fa2b8, 0x2f4a40]
  ];
  function rvb(h) { return [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255]; }
  function mele(a, b, k) { return a.map(function (v, i) { return v + (b[i] - v) * k; }); }
  function gris(a) { var l = a[0] * .3 + a[1] * .59 + a[2] * .11; return [l * .94, l, l * 1.08]; }

  // L'état complet du décor, en nombres : c'est lui qui glisse d'un ciel à l'autre.
  // « impose » : un autre soleil et un autre temps que les vrais (l'ouverture).
  function decrire(ms, impose) {
    var a = astres(ms, ville.lat, ville.lon), s = a.soleil, l = a.lune, ph = a.phase, t = temps(ville.code), vent = ville.vent;
    if (impose) { s = impose.soleil; l = { h: -20, x: 1.5 }; t = Object.assign(temps(0), impose.temps); vent = impose.vent; }
    else if (essai) {
      if (HEURES[essai.heure]) {
        s = HEURES[essai.heure]; l = { h: essai.heure === 'nuit' ? 38 : -20, x: -.35 };
        // Une nouvelle lune ne montrerait rien : l'aperçu garde au moins un croissant.
        if (Math.cos(ph) > .6) ph = 1;
      }
      if (TEMPS[essai.temps]) { t = temps(TEMPS[essai.temps][1]); vent = essai.temps === 'orage' ? 45 : 12; }
    }
    var i = 0; while (i < PALETTE.length - 2 && s.h > PALETTE[i + 1][0]) i++;
    var A = PALETTE[i], B = PALETTE[i + 1], k = doux(A[0], B[0], s.h), e = {};
    CLES.forEach(function (c, n) { e[c] = mele(rvb(A[n + 1]), rvb(B[n + 1]), k); });
    // Ciel chargé : les couleurs s'éteignent, l'orage assombrit tout.
    var g = t.couv * t.couv, noir = 1 - (.22 * t.pluie + .3 * t.orage) * (.25 + .75 * doux(-9, 8, s.h)), clarte = function (c, f) { return c.map(function (v) { return v * f; }); };
    ['zen', 'hor', 'nuH', 'nuB'].forEach(function (c) { e[c] = clarte(mele(e[c], gris(e[c]), g * .8), 1 - (1 - noir) * (c === 'hor' ? .7 : 1)); });
    e.zen = mele(e.zen, e.nuB, g * .7); e.nuH = clarte(e.nuH, 1 - .22 * g);
    e.lueur = clarte(e.lueur, 1 - .8 * g); e.sol = clarte(e.sol, 1 - .9 * g); e.mont = clarte(e.mont, .6 + .4 * noir);
    // À hauteur nulle, l'astre touche la crête des montagnes.
    var haut = function (h) { return h < 0 ? 8 + h * 1.3 : 8 + 25 * (1 - Math.exp(-h / 20)); };
    return Object.assign(e, t, {
      jour: doux(-9, 8, s.h), nuit: doux(-5, -14, s.h), sx: s.x * 31, sy: haut(s.h), lx: l.x * 31, ly: haut(l.h),
      phase: ph, cote: a.sud ? -1 : 1, vent: borne((vent || 0) / 50, .06, 1.4)
    });
  }

  /* ============================================================
     Les reliefs : quatre crêtes, rangées dans une petite image
     ============================================================ */
  var L = 2048, HAUTS = [112, 44, 17, 10], crete = null;
  function cretes() {
    if (crete) return crete;
    var gr = 7; function alea() { gr = (gr * 16807) % 2147483647; return gr / 2147483647; }
    // Bruit en couches, qui se referme sur lui-même : la crête n'a pas de couture.
    function couches(n, oct, rude, vif) {
      var h = new Float32Array(L), amp = 1, som = 0;
      for (var o = 0; o < oct; o++, n *= 2, amp *= rude) {
        var v = []; for (var i = 0; i < n; i++) v.push(alea());
        for (i = 0; i < L; i++) { var x = i / L * n, a = x | 0, f = x - a, w = vif ? f : f * f * (3 - 2 * f), y = v[a % n] + (v[(a + 1) % n] - v[a % n]) * w; h[i] += y * amp; }
        som += amp;
      }
      return h.map(function (y) { return y / som; });
    }
    var h = [couches(13, 7, .46, true), couches(9, 6, .47, true), couches(8, 5, .42), couches(7, 4, .4)], i;
    for (i = 0; i < L; i++) { h[0][i] = Math.pow(h[0][i], 1.9); h[1][i] = .2 + h[1][i] * .75; h[2][i] = .2 + h[2][i] * .45; h[3][i] = .05 + h[3][i] * .2; }
    // La plus haute cime touche tout juste le bord de l'image.
    var cime = Math.max.apply(null, h[0]); for (i = 0; i < L; i++) h[0][i] = .12 + h[0][i] / cime * .87;
    // Sapins : des triangles à étages, posés sur les deux rives.
    function sapins(k, nb, hMin, hMax, l) {
      var sol = h[k].slice();
      for (var n = 0; n < nb; n++) {
        var x = alea() * L, ht = hMin + alea() * (hMax - hMin), w = l * (.7 + ht / hMax * .6);
        if (alea() > .35 + Math.sin(x / L * 6.283 * 5 + k) * .6) continue;
        for (var q = -Math.ceil(w); q <= w; q++) {
          var c = (Math.round(x) + q + L) % L, u = Math.abs(q) / w; if (u > 1) continue;
          var d = 1 - u, et = d + .1 * (1 - Math.abs((d * 4.5) % 1 - .5) * 2) * (1 - d);
          h[k][c] = Math.max(h[k][c], sol[c] + ht * Math.min(1, et));
        }
      }
    }
    sapins(2, 900, .08, .2, 2.4); sapins(3, 620, .18, .66, 6.5);
    return (crete = h);
  }

  /* ============================================================
     La scène
     ============================================================ */
  var FS = `
    varying vec3 vW;
    uniform sampler2D uTex;uniform float uT,uN,uCouv,uPluie,uNeige,uBrume,uNuit,uJour,uClair,uVie,uPhase,uEcl,uEX,uEG,uCote;
    uniform vec3 zen,hor,lueur,sol,nuH,nuB,mont,uS,uLu;
    float couches(vec3 p){float s=0.,k=.5;for(int i=0;i<OCT;i++){s+=k*bruit(p);p=p*2.07+vec3(1.7,9.2,3.1);k*=.5;}return s;}
    vec2 plan(vec3 d){return d.xz/(max(d.y,0.)+.16);}

    vec3 voute(vec3 d,float miroir){
      float y=max(d.y,0.),m=max(0.,dot(d,uS));
      vec3 c=mix(hor,zen,pow(clamp(y*1.75,0.,1.),.62));
      float cote=max(0.,dot(normalize(d.xz+1e-5),normalize(uS.xz)));
      c+=lueur*exp(-y*5.5)*(.12+.75*pow(cote,7.));
      // Étoiles : une par case au plus, qui scintille doucement.
      if(uNuit>.01&&miroir<.5){
        vec3 g=d*150.,e=floor(g);float q=h31(e);
        float et=step(.9935,q)*smoothstep(.55,.05,length(fract(g)-.5))*(.55+.45*sin(uT*(.6+q*60.-59.)+h31(e+5.)*40.));
        float voie=exp(-pow(dot(d,normalize(vec3(.62,.5,.42)))*4.2,2.));
        c+=(vec3(.85,.9,1.)*et*(.5+h31(e+2.)*.9)+vec3(.10,.11,.17)*voie*couches(d*7.)*1.1)*uNuit;
      }
      // Lune, avec sa vraie phase
      vec3 mr=normalize(cross(vec3(0.,1.,0.),-uLu)),mu=cross(-uLu,mr);
      vec2 p=vec2(dot(d,mr),dot(d,mu))/.034;float r=length(p),face=step(0.,dot(d,uLu)),vis=mix(.3,1.,1.-uJour);
      float plein=.5-.5*cos(uPhase);
      if(r<1.2&&face>.5){
        vec3 n=vec3(p,sqrt(max(0.,1.-r*r)));
        float l=smoothstep(-.06,.22,dot(n,vec3(sin(uPhase)*-uCote,0.,-cos(uPhase)))),tache=.72+.4*couches(vec3(p*1.7,4.));
        float bord=smoothstep(1.02,.95,r);
        c=mix(c,mix(c*.6+vec3(.012,.016,.028)*uNuit,vec3(1.,.97,.9)*tache,l),bord*vis);
      }
      c+=vec3(.55,.65,.9)*face*plein*vis*(.34*exp(-r*.42)+.1*exp(-r*.09))*(1.-uJour*.85);
      // Soleil
      c+=sol*(smoothstep(.99962,.9998,m)*1.3+pow(m,900.)*.6+pow(m,90.)*.24+pow(m,9.)*.13);
      // Nuages : plus le ciel est couvert, plus le seuil baisse.
      vec2 q=plan(d)*1.15+vec2(-uN,uN*.25);float n=couches(vec3(q,uN*.35)),seuil=mix(.74,.2,pow(uCouv,.8));
      float dens=smoothstep(seuil,seuil+.2,n)*smoothstep(0.,.03,uCouv);
      if(dens>.002){
        #ifdef FIN
          float n2=couches(vec3(q+normalize(uS.xz-d.xz*.6+1e-4)*.16,uN*.35+.05));
        #else
          float n2=bruit(vec3(q*1.3,uN))*.35+.3;
        #endif
        float l=clamp(.56+(n-n2)*3.2-(n-seuil)*.75,0.,1.);
        vec3 nu=mix(nuB,nuH,l)+sol*pow(m,7.)*(1.-dens*.75)*.42+vec3(.3,.36,.5)*plein*uNuit*(1.-dens*.7)*exp(-r*.1)*face*.5;
        float ex=atan(d.x,-d.z)-uEX;
        c-=sol*smoothstep(.99962,.9998,m)*1.2*dens;
        nu+=vec3(.62,.7,1.)*uEcl*(.12+.9*exp(-ex*ex*9.))*(.3+n);
        c=mix(c,nu,dens*(.35+(.58+.07*uCouv)*smoothstep(.0,.16,y)));
      }
      // Éclair : un tracé principal et une branche
      if(uEcl>.01){
        float el=d.y,az=atan(d.x,-d.z)-uEX,z=(bruit(vec3(el*14.,uEG,1.))-.5)*.15+(bruit(vec3(el*55.,uEG,4.))-.5)*.035+(bruit(vec3(el*190.,uEG,8.))-.5)*.009;
        float w=abs(az-z),br=abs(az-z-(.36-el)*(.35+.3*sin(uEG))*step(el,.36)-(bruit(vec3(el*70.,uEG,6.))-.5)*.03);
        c+=vec3(.85,.9,1.)*uEcl*(smoothstep(.0035,.0008,w)*1.6+.0016/(w+.004)+(smoothstep(.002,.0004,br)*.8+.0005/(br+.004))*smoothstep(.1,.2,el));
      }
      return c;
    }

    const vec4 ZL=vec4(-600.,-330.,-190.,-108.),HL=vec4(112.,44.,17.,10.),PL=vec4(1500.,1000.,560.,300.);
    vec4 canal(int i){return i==0?vec4(1,0,0,0):i==1?vec4(0,1,0,0):i==2?vec4(0,0,1,0):vec4(0,0,0,1);}
    vec3 monde(vec3 o,vec3 d,float deja){
      vec3 c=vec3(0.),bru=mix(hor,mix(nuB,nuH,.55),.35+.5*uBrume);float reste=1.;
      // De la rive vers le ciel : ce qui est caché n'est jamais calculé.
      for(int n=0;n<4;n++){
        int i=3-n;vec4 k=canal(i);float z=dot(ZL,k),H=dot(HL,k),per=dot(PL,k),t=(z-o.z)/min(d.z,-.001);vec3 P=o+d*t;
        float u=P.x/per+.5+float(i)*.137,h=dot(texture2D(uTex,vec2(u,.5)),k)*H-6.,e=t*.0011;
        float a=smoothstep(h+e,h-e,P.y);if(a<.002)continue;
        float f=float(i)/3.,bas=clamp((h-P.y)/H,0.,1.),q;
        vec3 m=mont*(1.-.45*f);
        if(i<2){
          // Versants : une face éclairée, une face dans l'ombre
          vec3 g=vec3(P.x*5./H,P.y*4.2/H,float(i)*7.);g.x+=(bruit(g*.8)-.5)*1.6;
          q=1.-abs(couches(g)*2.-.94);float q2=1.-abs(couches(g+vec3(sign(uS.x+.01)*.1,.07,0.))*2.-.94);
          float l=smoothstep(-.11,.11,q-q2);
          m*=.55+.95*l*uJour+.15*q;m+=sol*.09*l*uJour;
          float cap=i==0?smoothstep(.34,.2,bas+(q-.7)*.55):0.;
          float blanc=max(cap*.9,uNeige*(.35+.5*q));
          m=mix(m,(nuH*.72+hor*.22)*(.42+.58*l)+vec3(.05,.065,.1)*uNuit,blanc);
        }else{
          q=bruit(vec3(P.x*1.7,P.y*2.4,float(i)));m*=.65+.7*q;
          m=mix(m,nuH*.55+hor*.2,uNeige*(.25+.4*smoothstep(.35,.7,q)));
        }
        // Liseré de lumière sur la crête, du côté du soleil
        m+=(sol*.5+lueur*.4)*exp(-(h-P.y)/(H*.035))*pow(max(0.,dot(normalize(d.xz),normalize(uS.xz))),24.)*(.25+.4*f);
        // L'air bleuit le lointain ; le brouillard avale d'abord les montagnes.
        float air=1.-exp(-(t+deja)*(.0011+.00075*uPluie+.0016*uNeige+.0115*uBrume));
        float pied=exp(-(P.y+6.)/(H*.13))*(.34-.09*f)*(1.-.5*f);
        m=mix(m,bru,clamp(air+pied,0.,.97));
        // Quelques fenêtres allumées sur la rive, la nuit
        if(i==3&&uNuit+uBrume*.3>.05){
          for(int j=0;j<5;j++){
            float J=float(j);vec2 w=P.xy-vec2(-58.+J*9.+step(1.5,J)*52.+sin(J*3.7)*3.,-5.05+sin(J*5.)*.35);
            m+=vec3(1.,.62,.26)*(smoothstep(.34,.14,max(abs(w.x)*.9,abs(w.y)))*1.1+.13*exp(-dot(w,w)*.5))*max(uNuit,.0);
          }
        }
        c+=m*a*reste;reste*=1.-a;if(reste<.01)break;
      }
      if(reste>.01){vec3 v=voute(d,deja>0.?1.:0.);c+=mix(v,bru,uBrume*.9*exp(-max(d.y,0.)*2.6))*reste;}
      return c;
    }

    void main(){
      vec3 o=cameraPosition,d=normalize(vW-o),c;
      float tw=d.y<-.0005?(-6.-o.y)/d.y:1e5;
      if(tw<(-108.-o.z)/min(d.z,-.001)){
        // Le lac : il renvoie le même monde, froissé par le vent.
        vec3 P=o+d*tw;float loin=exp(-tw*.012),v=.35+.65*min(1.,uVent)+uPluie*.35;
        vec3 w=vec3(P.x*.42,P.z*1.15,uT*.55);
        float n0=bruit(w)+.5*bruit(w*2.3+uT*.3),nx=bruit(w+vec3(.25,0.,0.))+.5*bruit((w+vec3(.25,0.,0.))*2.3+uT*.3),nz=bruit(w+vec3(0.,.25,0.))+.5*bruit((w+vec3(0.,.25,0.))*2.3+uT*.3);
        vec2 pente=vec2(n0-nx,n0-nz)*v*(.05+.13*loin);
        float rond=0.;
        #ifdef FIN
          if(uPluie>.01&&tw<70.){
            // Ronds de pluie : une goutte par case, à contretemps
            vec2 g=P.xz*.8,id=floor(g);float s=h31(vec3(id,3.)),a=fract(uT*.9+s),q=length(fract(g)-.5-(vec2(h31(vec3(id,floor(uT*.9+s))),s)-.5)*.5);
            rond=smoothstep(.05,0.,abs(q-a*.3))*(1.-a)*step(s,uPluie)*smoothstep(70.,15.,tw);
          }
        #endif
        // Quand MAJIN parle, des ondes de lumière traversent le lac.
        float R=length(P.xz-vec2(0.,-22.)),onde=uVie*pow(.5+.5*sin(R*.75-uT*4.),6.)*exp(-R*.035);
        vec3 r=normalize(vec3(d.x+pente.x,-d.y+abs(pente.y)*.55,d.z));
        float F=mix(.34,.93,pow(1.-min(1.,-d.y*1.6),3.));
        vec3 eau=mix(mont*.5,zen*.32,.5);
        c=mix(eau,monde(vec3(P.x,-6.,P.z),r,tw),F);
        c+=(hor*.5+.05)*rond*.55+mix(hor,vec3(.55,.75,1.),.5)*onde*.5;
        c=mix(c,mix(hor,nuH,.35),uBrume*(1.-exp(-tw*.016))*.8);
      }else c=monde(o,d,0.);
      c+=vec3(.5,.58,.8)*uEcl*.045;
      // Un peu de grain : sans lui, les dégradés de nuit font des marches.
      c+=(h31(vec3(gl_FragCoord.xy,fract(uT)*50.))-.5)*.014;
      // Thème sombre : les textes sont blancs, le plein jour est donc retenu.
      c*=mix(1.-.2*uJour,1.,uClair);
      // Thème clair : les textes sont foncés, tout s'éclaircit, surtout la nuit.
      c=mix(c,vec3(.93,.935,.965),uClair*mix(.66,.34,uJour));
      gl_FragColor=vec4(c,1.);
    }`;

  M.scenes.ciel = {
    fond: 0x0b1630, cle: 0xffffff, coeur: 0xffffff, voix: 0xffffff, vise: 4,
    construire: function (T, n, d, a, im) {
      var h = cretes(), px = new Uint8Array(L * 4), i;
      for (i = 0; i < L * 4; i++) px[i] = borne(h[i % 4][i >> 2], 0, 1) * 255;
      var tex = new T.DataTexture(px, L, 1, T.RGBAFormat); tex.wrapS = T.RepeatWrapping; tex.magFilter = tex.minFilter = T.LinearFilter; tex.needsUpdate = true;
      var u = { uTex: tex, uS: new T.Vector3(0, 1, 0), uLu: new T.Vector3(0, 1, 0) };
      CLES.forEach(function (c) { u[c] = new T.Vector3(); });
      'uN uCouv uPluie uNeige uBrume uNuit uJour uClair uVie uPhase uEcl uEX uEG uVent uCote'.split(' ').forEach(function (c) { u[c] = 0; });
      var mat = a.shader('varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
        '#define OCT ' + (im ? 5 : 3) + '\n' + (im ? '#define FIN\n' : '') + 'uniform float uVent;' + FS, u, { side: T.BackSide, depthWrite: false, depthTest: false });
      var fond = a.mesh(d, new T.SphereGeometry(95, 24, 16), mat), U = mat.uniforms; fond.renderOrder = -10; fond.frustumCulled = false;

      // Pluie : des traits penchés par le vent. Chaque goutte a son rang : une
      // petite pluie n'en montre qu'une partie.
      var nb = im ? 4200 : 1400, P = new Float32Array(nb * 6), Q = new Float32Array(nb * 4);
      for (i = 0; i < nb; i++) {
        var x = (Math.random() - .5) * 62, y = Math.random() * 30, z = -26 + Math.sqrt(Math.random()) * 33, r = i / nb;
        P.set([x, y, z, x, y, z], i * 6); Q.set([r, 0, r, 1], i * 4);
      }
      var geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(P, 3)); geo.setAttribute('aR', new T.BufferAttribute(Q, 2));
      var pluie = a.shader(`attribute vec2 aR;uniform float uT,uForce,uPenche;varying float vO;
        void main(){vec3 p=position;float v=20.+fract(aR.x*97.)*9.,y=mod(p.y-uT*v,30.);p.y=y-14.;p.x+=(y-15.)*uPenche;
        float l=.9+.7*uForce;p.y+=aR.y*l;p.x+=aR.y*l*uPenche;vO=step(aR.x,uForce)*(1.-aR.y*.85);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
        'varying float vO;uniform vec3 uC;uniform float uO;void main(){if(vO<.01)discard;gl_FragColor=vec4(uC,vO*uO);}',
        { uForce: 0, uPenche: 0, uO: .4, uC: new T.Vector3(1, 1, 1) }, { transparent: true, depthWrite: false, depthTest: false });
      var gouttes = new T.LineSegments(geo, pluie); gouttes.frustumCulled = false; gouttes.renderOrder = 5; d.add(gouttes);

      // Neige : deux profondeurs de flocons
      var neige = a.points(d, im ? 2200 : 700, function () { var z = Math.random() * .86; return [(Math.random() - .5) * 52, Math.random() * 28, -20 + z * 31, .08 + Math.random() * .12]; },
        'p.y=mod(p.y-uT*(1.1+h*1.5),28.)-14.;p.x+=sin(uT*.7+h*40.)*.8+sin(p.y*.35+h*9.)*.9;p.z+=cos(uT*.5+h*30.)*.5;', 0xffffff, 0xdfe8ff);
      var flocons = d.children[d.children.length - 1]; flocons.renderOrder = 5; neige.depthTest = false;

      var E = null, cible = null, vu = 0, avant = 0, t = 0, chute = 0, prochain = 3, vif = 0, clair = 0;
      function direction(v, az, el) { az *= RAD; el *= RAD; v.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)); }
      function glisser(ts) {
        if (!cible || change || ts - vu > 15000) { cible = decrire(Date.now()); vu = ts; change = false; }
        var k = 1 - Math.exp(-Math.min(.5, Math.max(0, ts - avant) / 1000) * 1.5); avant = ts;
        if (!E) { E = JSON.parse(JSON.stringify(cible)); return; }
        Object.keys(cible).forEach(function (c) {
          var b = cible[c]; if (Array.isArray(b)) for (var i = 0; i < 3; i++) E[c][i] += (b[i] - E[c][i]) * k;
          else if (c === 'phase' || c === 'cote') E[c] = b; else E[c] += (b - E[c]) * k;
        });
      }
      function poser(v) {
        CLES.forEach(function (c) { U[c].value.fromArray(E[c]); });
        direction(U.uS.value, E.sx, E.sy); direction(U.uLu.value, E.lx, E.ly);
        U.uCouv.value = E.couv; U.uPluie.value = E.pluie; U.uNeige.value = E.neige; U.uBrume.value = E.brume; U.uNuit.value = E.nuit; U.uJour.value = E.jour;
        U.uPhase.value = E.phase; U.uCote.value = E.cote; U.uVent.value = E.vent; U.uVie.value = v; U.uClair.value = clair; U.uT.value = t;
        var l = .3 + .5 * E.jour;
        gouttes.visible = E.pluie > .01; pluie.uniforms.uT.value = chute; pluie.uniforms.uForce.value = E.pluie; pluie.uniforms.uPenche.value = Math.min(.45, E.vent * .32);
        pluie.uniforms.uC.value.set(l + .1, l + .17, l + .25).multiplyScalar(clair ? .55 : 1); pluie.uniforms.uO.value = .17 + .14 * E.jour;
        flocons.visible = E.neige > .01; neige.uniforms.uT.value = t;
        var f = E.neige * (.45 + .4 * E.jour); neige.uniforms.uC1.value.setRGB(f, f, f); neige.uniforms.uC2.value.setRGB(f * .85, f * .92, f);
      }
      glisser(performance.now()); poser(0);
      return {
        coeur: { material: { color: new T.Color() } },
        clair: function (oui) { clair = oui ? 1 : 0; U.uClair.value = clair; },
        anime: function (s, ts, v) {
          var dt = .032 * s / (1 + v * 2.2); t += dt; chute = (chute + dt * (im ? 1 : 2)) % 600;
          glisser(performance.now()); U.uN.value += dt * .012 * (.5 + E.vent * 2.4);
          // Un éclair à la fois, qui s'éteint en douceur, jamais deux de suite :
          // rien ne clignote.
          vif = Math.max(0, vif - dt * (im ? 1.5 : 3)); prochain -= dt;
          if (E.orage > .6 && prochain < 0) { vif = 1; U.uEX.value = (Math.random() - .5) * 1.25; U.uEG.value = Math.random() * 60; prochain = (im ? 5 : 3) + Math.random() * 6; }
          U.uEcl.value = vif * vif * E.orage; poser(v);
        },
        // Un ciel décidé image par image. « file » : vitesse des nuages.
        montrer: function (soleil, tps, dt, file) { t += dt; U.uN.value += dt * file; E = decrire(0, { soleil: soleil, temps: tps, vent: 6 }); poser(0); },
        // Mouvements réduits : le ciel suit l'heure et le temps, sans rien d'animé.
        fige: function () { glisser(performance.now()); U.uEcl.value = 0; poser(0); gouttes.visible = flocons.visible = false; }
      };
    }
  };

  /* ============================================================
     Mode Plat : le même ciel, dessiné une fois par minute
     ============================================================ */
  function plat() {
    var el = $('cielPlat'); if (!el || !actif() || document.body.classList.contains('scene3d')) return;
    el.innerHTML = image('cp');
  }
  // « p » : début des identifiants du dessin, à garder unique dans la page.
  function image(p) {
    var e = decrire(Date.now()), c = function (v, o) { return 'rgba(' + v.map(function (x) { return Math.round(borne(x, 0, 1) * 255); }).join(',') + ',' + (o === undefined ? 1 : o) + ')'; };
    var h = cretes(), nuit = e.jour < .3, ax = nuit ? e.lx : e.sx, ay = nuit ? e.ly : e.sy, X = 800 + ax * 17, Y = 620 - ay * 15.5;
    var bru = mele(e.hor, e.nuB, .3);
    function bande(k, ech, teinte) {
      var d = 'M0 900'; for (var i = 0; i <= 320; i++) d += 'L' + i * 5 + ' ' + (640 - h[k][(i * 3 + k * 400) % L] * ech).toFixed(1);
      return '<path d="' + d + 'L1600 900Z" fill="' + c(teinte) + '"/>';
    }
    var s = '<defs><linearGradient id="' + p + 'A" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + c(e.zen) + '"/><stop offset=".7" stop-color="' + c(e.hor) + '"/></linearGradient>'
      + '<radialGradient id="' + p + 'B"><stop offset="0" stop-color="' + (nuit ? '#dfe6ff' : c(mele(e.sol, e.lueur, .3))) + '" stop-opacity="' + (nuit ? .3 : .75) + '"/><stop offset="1" stop-opacity="0" stop-color="' + c(e.lueur) + '"/></radialGradient>'
      + '<linearGradient id="' + p + 'C" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + c(mele(e.hor, e.mont, .45)) + '"/><stop offset="1" stop-color="' + c(mele(e.zen, e.mont, .6)) + '"/></linearGradient><filter id="' + p + 'F"><feGaussianBlur stdDeviation="26"/></filter></defs>'
      + '<rect width="1600" height="900" fill="url(#' + p + 'A)"/><circle cx="' + X + '" cy="' + Y + '" r="' + (nuit ? 220 : 420) + '" fill="url(#' + p + 'B)"/>';
    if (e.couv < .9 && (nuit ? e.ly > 6 : true)) s += '<circle cx="' + X + '" cy="' + Y + '" r="' + (nuit ? 17 : 24) + '" fill="' + (nuit ? '#f2eee2' : c(mele(e.sol, [1, 1, 1], .4))) + '" opacity="' + (1 - e.couv * .8) + '"/>';
    for (var i = 0; i < 90 * e.nuit * (1 - e.couv); i++) s += '<circle cx="' + (i * 617 % 1600) + '" cy="' + (i * 271 % 470) + '" r="' + (.7 + i % 3 * .4) + '" fill="#dfe8ff" opacity="' + (.35 + i % 5 * .12) + '"/>';
    if (e.couv > .1) { s += '<g filter="url(#' + p + 'F)" opacity="' + Math.min(.9, e.couv) + '">'; for (i = 0; i < 6 + e.couv * 16; i++) s += '<ellipse cx="' + (i * 433 % 1700 - 50) + '" cy="' + (60 + i * 97 % 300) + '" rx="' + (150 + i % 4 * 50) + '" ry="' + (34 + i % 3 * 16) + '" fill="' + c(mele(e.nuB, e.nuH, i % 3 * .35)) + '"/>'; s += '</g>'; }
    s += bande(0, 250, mele(e.mont, bru, .55 + .35 * e.brume)) + bande(1, 130, mele(e.mont, bru, .32 + .45 * e.brume)) + bande(3, 120, mele(e.mont, bru, .05 + .4 * e.brume))
      + '<rect y="640" width="1600" height="260" fill="url(#' + p + 'C)"/>';
    return '<svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" width="100%" height="100%">' + s + '</svg>';
  }

  /* ============================================================
     La ville, l'aperçu et les réglages
     ============================================================ */
  var ville = { lat: 43.6047, lon: 1.4442, code: 0, vent: 8, recu: false }, essai = null, fin = 0, change = true;
  function actif() { return M.etat().theme === 'ciel'; }
  function maj() {
    change = true; plat(); if (M.assorti) M.assorti.teindre();
    var z = $('cielReglages'); if (!z) return; z.style.display = actif() ? '' : 'none'; if (!actif()) return;
    z.querySelectorAll('[data-ciel-heure]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.cielHeure === (essai && essai.heure || '')); });
    z.querySelectorAll('[data-ciel-temps]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.cielTemps === (essai && essai.temps || '')); });
    $('cielEtat').textContent = essai ? 'Aperçu en cours. Le vrai ciel revient tout seul au bout de 5 minutes.'
      : ville.recu ? 'Le fond suit l\'heure et la météo de ' + ville.nom + '.' : 'Le fond suit l\'heure. La météo n\'a pas encore répondu.';
  }
  // Ce que montre le ciel, en clair, sous l'heure de la veille.
  function legende() {
    if (essai) return 'Aperçu du ciel'; if (!ville.nom) return '';
    var c = ville.code, t = temps(c);
    return ville.nom + (!ville.recu ? '' : ' · ' + (t.orage ? 'Orage' : t.neige ? 'Neige' : c >= 51 && c <= 57 ? 'Bruine' : c >= 80 ? 'Averses' : t.pluie ? 'Pluie' : t.brume ? 'Brouillard' : t.couv > .9 ? 'Couvert' : t.couv > .5 ? 'Nuageux' : t.couv ? 'Peu nuageux' : 'Ciel dégagé'));
  }
  window.MAJINCIEL = {
    HEURES: HEURES, TEMPS: TEMPS,
    lieu: function (lat, lon, nom) { if (ville.nom !== nom) { ville.recu = false; ville.code = 0; } ville.lat = +lat; ville.lon = +lon; ville.nom = nom; maj(); },
    meteo: function (code, vent) { ville.code = +code || 0; ville.vent = +vent || 0; ville.recu = true; maj(); },
    // heure : clé de HEURES, temps : clé de TEMPS. '' : la vraie valeur.
    essayer: function (heure, tps) {
      essai = heure || tps ? { heure: heure || '', temps: tps || '' } : null; clearTimeout(fin);
      if (essai) fin = setTimeout(window.MAJINCIEL.direct, APERCU); maj();
    },
    direct: function () { window.MAJINCIEL.essayer('', ''); },
    // Hauteur du soleil en degrés et moment du jour (x < 0 : matin), aperçu compris.
    soleil: function () { return essai && HEURES[essai.heure] || astres(Date.now(), ville.lat, ville.lon).soleil; },
    actif: actif, maj: maj, image: image, legende: legende, astres: astres, temps: temps
  };
  if (window.majinLieu) window.MAJINCIEL.lieu.apply(null, window.majinLieu);
  if (window.majinMeteo) window.MAJINCIEL.meteo.apply(null, window.majinMeteo);

  addEventListener('load', function () {
    var z = $('cielReglages');
    if (z) {
      var bouton = function (sorte, id, nom) { return '<button type="button" data-ciel-' + sorte + '="' + id + '">' + nom + '</button>'; };
      $('cielHeures').innerHTML = bouton('heure', '', 'Heure réelle') + Object.keys(HEURES).map(function (k) { return bouton('heure', k, HEURES[k].n); }).join('');
      $('cielTemps').innerHTML = bouton('temps', '', 'Météo réelle') + Object.keys(TEMPS).map(function (k) { return bouton('temps', k, TEMPS[k][0]); }).join('');
      z.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return; var x = essai || { heure: '', temps: '' };
        if (b.dataset.cielHeure !== undefined) window.MAJINCIEL.essayer(b.dataset.cielHeure, x.temps);
        else if (b.dataset.cielTemps !== undefined) window.MAJINCIEL.essayer(x.heure, b.dataset.cielTemps);
      });
    }
    maj(); setInterval(function () { if (!document.hidden) plat(); }, 60000);
  });
})();
