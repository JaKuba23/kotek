/* Ruchomy kotek: shader wygina zdjęcie (głowa, oczy, powieki, pyszczek, uszy, ogon, łapka), a sprężyny nadają ruchom miękkość.
   Wszystkie współrzędne to ułamki szerokości zdjęcia, y w dół. */
const Kotek = (() => {
  const POZY = {
    kuba: {
      glowa: [.63, .275], szyja: [.64, .43], nos: [.587, .322], pysk: [.6, .3625, .031, .05],
      okoL: [.5427, .2677, .0215, .0148], okoP: [.6618, .256, .0265, .0165], katy: [.12, -.2],
      uchoL: [.51, .2, .45, .1], uchoP: [.735, .17, .755, .06],
      ogon: [.36, .845, .15, .82], lapka: [.73, .92], cialo: [.36, .6], krolik: [0, 0, 0],
    },
    pimpi: {
      glowa: [.655, .385], szyja: [.68, .55], nos: [.6885, .4649], pysk: [.701, .4925, .026, -.14],
      okoL: [.5932, .4169, .0305, .0158], okoP: [.7276, .3696, .0265, .0185], katy: [.1, -.56],
      uchoL: [.485, .345, .415, .235], uchoP: [.72, .235, .725, .12],
      ogon: [.48, .9, .25, .86], lapka: [.585, .755], cialo: [.27, .58], krolik: [.71, .63, 1],
    },
  };
  const VERT = 'attribute vec2 a; varying vec2 v; void main(){ v = vec2(a.x, 1. - a.y); gl_Position = vec4(a * 2. - 1., 0., 1.); }';
  const FRAG = `precision highp float;
varying vec2 v;
uniform sampler2D foto;
uniform float alfa, przechyl, powieki, otwarcie, zrenica, ogonR, lapkaR, oddech, uscisk;
uniform vec2 wzrok, uszy, glowa, szyja, nos, katy, lapka, cialo, dotyk, pociag;
uniform vec4 pysk, okoL, okoP, uchoL, uchoP, ogon;
uniform vec3 krolik;

mat2 obrot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float plama(vec2 p, vec2 c, float r) { vec2 d = (p - c) / r; return exp(-dot(d, d)); }
// obrót fragmentu zdjęcia wokół zawiasu, wygaszany z odległością od środka
vec2 zegnij(vec2 p, vec2 zawias, float kat, float waga) { return mix(p, zawias + obrot(kat) * (p - zawias), waga); }

vec3 oko(vec3 kolor, vec2 q, vec4 o, float kat) {
  mat2 r = obrot(kat), wr = obrot(-kat);
  vec2 e = r * (q - o.xy) / o.zw;
  if (dot(e, e) > 2.6) return kolor;
  float d = length(e);
  // źrenica: przesunięcie za wzrokiem i rozszerzenie
  float srodek = 1. - smoothstep(.35, .95, d);
  vec2 g = e * (1. - .42 * zrenica * (1. - smoothstep(0., .75, d)));
  vec2 z = o.xy + wr * (g * o.zw) - wzrok * .0045 * srodek;
  if (d < 1.) kolor = texture2D(foto, z).rgb;
  if (powieki < .02) return kolor;
  const float S = 1.45;
  float x = e.x / S;
  if (abs(x) >= 1.) return kolor;
  float luk = S * sqrt(1. - x * x), zamek = .42 * (1. - x * x);
  float gora = mix(-luk, zamek, powieki), dol = mix(luk, zamek, powieki * powieki);
  float mieko = .1;
  float nad = (1. - smoothstep(gora - mieko, gora + mieko, e.y)) * smoothstep(-luk, -luk + .14, e.y);
  float pod = smoothstep(dol - mieko, dol + mieko, e.y) * (1. - smoothstep(luk - .14, luk, e.y));
  // futro powieki pochodzi znad i spod oka
  vec3 fg = texture2D(foto, o.xy + wr * (vec2(e.x, -luk * 1.12 - (gora - e.y) * .8) * o.zw)).rgb;
  vec3 fd = texture2D(foto, o.xy + wr * (vec2(e.x, luk * 1.12 + (e.y - dol) * .8) * o.zw)).rgb;
  kolor = mix(kolor, fg * (.93 + .07 * smoothstep(0., 1., gora - e.y)), nad);
  kolor = mix(kolor, fd, pod);
  float kreska = 1. - smoothstep(.05, .2, abs(e.y - gora));
  return mix(kolor, vec3(.15, .115, .105), kreska * smoothstep(.1, .5, powieki) * (1. - x * x) * .9);
}

void main() {
  vec2 p = v;
  float brzeg = smoothstep(0., .045, min(min(p.x, p.y), min(1. - p.x, 1. - p.y)));
  float naKocie = max(1. - smoothstep(.2, .3, distance(p, glowa)), 1. - smoothstep(.26, .42, distance(p, cialo * .7 + vec2(.5, .65) * .3)));
  // futro ciągnięte palcem
  p -= pociag * plama(p, dotyk, .085) * naKocie * brzeg;
  // oddech
  p -= (p - cialo) * oddech * plama(p, cialo, .23) * brzeg;
  if (krolik.z > 0.) p += (p - krolik.xy) * uscisk * plama(p, krolik.xy, .14);
  // ogon i łapka
  vec2 os = ogon.xy - ogon.zw;
  float wzdluz = clamp(dot(p - ogon.zw, os) / dot(os, os), 0., 2.4);
  p.y += ogonR * smoothstep(0., 1.1, wzdluz) * (1. - smoothstep(1.25, 2.4, wzdluz)) * exp(-pow((p.y - ogon.y) / .1, 2.)) * brzeg;
  p.y += lapkaR * plama(p, lapka, .085) * brzeg;
  // głowa: przechył, obrót za wzrokiem i głębia (nos wędruje dalej niż uszy)
  float wg = (1. - smoothstep(.17, .33, distance(p, glowa))) * brzeg;
  p = zegnij(p, szyja, przechyl, wg);
  p -= wzrok * vec2(.012, .009) * wg;
  p -= wzrok * vec2(.017, .014) * plama(p, nos, .1);
  // uszy
  p = zegnij(p, uchoL.xy, uszy.x, plama(p, uchoL.zw, .075) * brzeg);
  p = zegnij(p, uchoP.xy, uszy.y, plama(p, uchoP.zw, .075) * brzeg);
  // pyszczek: żuchwa zjeżdża w dół i odsłania wnętrze
  vec2 m = obrot(pysk.w) * (p - pysk.xy);
  float mx = m.x / pysk.z, szer = max(0., 1. - mx * mx);
  m.y -= otwarcie * .16 * sin(min(abs(mx), 1.) * 3.1416); // górna warga w kształcie kociego „w”
  float szpara = otwarcie * pow(szer, .8);
  float zuchwa = otwarcie * exp(-mx * mx * .8);
  vec3 kolor;
  float wnetrze = 0.;
  if (m.y > 0.) {
    wnetrze = szer > 0. ? 1. - smoothstep(szpara - .0025, szpara, m.y) : 0.;
    float y = m.y - min(zuchwa, m.y) * (1. - smoothstep(.02, .11, m.y - zuchwa));
    p = pysk.xy + obrot(-pysk.w) * vec2(m.x, y);
  }
  kolor = texture2D(foto, p).rgb;
  kolor = oko(kolor, p, okoL, katy.x);
  kolor = oko(kolor, p, okoP, katy.y);
  if (wnetrze > 0. && otwarcie > .001) {
    float jezyk = 1. - smoothstep(.75, 1., length(vec2(mx * 1.5, (m.y - szpara) / (otwarcie * .62))));
    vec3 w = mix(vec3(.27, .075, .085), vec3(.86, .47, .49), jezyk);
    float kiel = 1. - smoothstep(.0, .09, abs(abs(mx) - .55) + m.y / .013 * .16 - .07);
    w = mix(w, vec3(.97, .95, .91), kiel * smoothstep(.006, .016, otwarcie));
    kolor = mix(kolor, w, wnetrze * smoothstep(.001, .006, otwarcie));
  }
  gl_FragColor = vec4(kolor, alfa);
}`;

  /* Sprężyny */
  const sprezyna = (sztywnosc, tlumienie) => ({x: 0, v: 0, cel: 0, sztywnosc, tlumienie});
  const S = {
    wzrokX: sprezyna(55, 11), wzrokY: sprezyna(55, 11), przechyl: sprezyna(38, 8), powieki: sprezyna(420, 38),
    otwarcie: sprezyna(260, 24), zrenica: sprezyna(50, 12), uchoL: sprezyna(320, 13), uchoP: sprezyna(320, 13),
    ogon: sprezyna(60, 7), lapka: sprezyna(130, 12), uscisk: sprezyna(150, 11), pociagX: sprezyna(150, 13), pociagY: sprezyna(150, 13),
  };
  const krok = dt => Object.values(S).forEach(s => {
    s.v += ((s.cel - s.x) * s.sztywnosc - s.v * s.tlumienie) * dt;
    s.x += s.v * dt;
  });
  const ogranicz = (x, a, b) => Math.min(b, Math.max(a, x));
  const los = (a, b) => a + Math.random() * (b - a);
  const malo = matchMedia('(prefers-reduced-motion: reduce)');

  let gl, prog, plotno, tekstury = {}, u = {}, poza = 'kuba', mieszanie = 0, poprzedni = 0, klatki = 0;
  let cel = null, celDo = 0, blogi = 0, dotyk = [.5, .5], teraz = 0;
  const pora = {mrug: 1.5, ucho: 2, rozgladanie: 1, ogon: 0};
  let mrugDo = 0, ziewDo = 0, ziewMoc = 0, lapkaDo = 0;

  function program() {
    const p = gl.createProgram();
    [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]].forEach(([typ, kod]) => {
      const s = gl.createShader(typ);
      gl.shaderSource(s, kod); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    });
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    gl.useProgram(p);
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const {name} = gl.getActiveUniform(p, i);
      u[name] = gl.getUniformLocation(p, name);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(p, 'a');
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    return p;
  }
  function tekstura(img) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    return t;
  }
  function rysuj(nazwa, alfa) {
    const P = POZY[nazwa], f = (n, x) => gl.uniform1f(u[n], x);
    gl.bindTexture(gl.TEXTURE_2D, tekstury[nazwa]);
    for (const [n, w] of Object.entries(P)) gl[`uniform${w.length}fv`](u[n], w);
    f('alfa', alfa);
    f('przechyl', S.przechyl.x); f('powieki', ogranicz(S.powieki.x, 0, 1));
    f('otwarcie', ogranicz(S.otwarcie.x, 0, 1) * .036); f('zrenica', ogranicz(S.zrenica.x, 0, 1));
    f('ogonR', ogranicz(S.ogon.x, -.034, .034)); f('lapkaR', S.lapka.x); f('uscisk', S.uscisk.x);
    f('oddech', malo.matches ? 0 : .018 * Math.sin(teraz * 1.7) + (blogi > .3 ? .004 * Math.sin(teraz * 75) : 0));
    gl.uniform2f(u.wzrok, S.wzrokX.x, S.wzrokY.x);
    gl.uniform2f(u.uszy, S.uchoL.x, S.uchoP.x);
    gl.uniform2fv(u.dotyk, dotyk);
    gl.uniform2f(u.pociag, S.pociagX.x, S.pociagY.x);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  /* Zachowanie: z czego wynikają cele sprężyn w danej chwili */
  function zachowanie(dt) {
    const zywy = !malo.matches;
    blogi = Math.max(0, blogi - dt * .9);
    if (teraz > pora.mrug) { mrugDo = teraz + .13; pora.mrug = teraz + (Math.random() < .2 ? .35 : los(2, 5)); }
    if (zywy && teraz > pora.ucho) { S[Math.random() < .5 ? 'uchoL' : 'uchoP'].v += los(3, 5.5) * (Math.random() < .5 ? 1 : -1); pora.ucho = teraz + los(1.5, 4.5); }
    if (teraz > celDo) {
      cel = null;
      if (zywy && teraz > pora.rozgladanie) {
        S.wzrokX.cel = los(-.9, .9); S.wzrokY.cel = los(-.5, .6); S.przechyl.cel = los(-.05, .05);
        pora.rozgladanie = teraz + los(1.4, 3.5);
      }
    }
    if (cel) {
      const [gx, gy] = POZY[poza].nos;
      S.wzrokX.cel = ogranicz((cel[0] - gx) * 3.4, -1.25, 1.25);
      S.wzrokY.cel = ogranicz((cel[1] - gy) * 3, -1.1, 1.1);
      S.przechyl.cel = ogranicz((cel[0] - gx) * -.16, -.07, .07) + (blogi > .3 ? .035 * Math.sin(teraz * 2.6) : 0);
    }
    const blogo = ogranicz(blogi * 1.6, 0, 1);
    S.powieki.cel = teraz < mrugDo ? 1 : Math.max(blogo * .93, ziewDo > teraz && ziewMoc > .8 ? .55 : 0);
    S.otwarcie.cel = teraz < ziewDo ? ziewMoc : 0;
    S.uchoL.cel = -.12 * blogo; S.uchoP.cel = .12 * blogo;
    S.ogon.cel = zywy ? Math.sin(teraz * 1.25) * .02 + Math.sin(teraz * .53) * .009 : 0;
    S.lapka.cel = teraz < lapkaDo ? .042 : blogo > .5 && zywy ? .008 + .008 * Math.sin(teraz * 5) : 0;
    S.pociagX.cel = S.pociagY.cel = 0;
  }

  function klatka(t) {
    requestAnimationFrame(klatka);
    const dt = Math.min(.05, (t - poprzedni) / 1000 || .016);
    poprzedni = t;
    teraz += dt;
    zachowanie(dt);
    for (let i = 0; i < 6; i++) krok(dt / 6);
    mieszanie = ogranicz(mieszanie + (poza === 'pimpi' ? dt : -dt) / .6, 0, 1);
    if (mieszanie < 1) rysuj('kuba', 1);
    if (mieszanie > 0) rysuj('pimpi', mieszanie);
    klatki++;
  }
  function rozmiar() {
    const n = Math.round(Math.min(1200, plotno.clientWidth * Math.min(2, devicePixelRatio || 1)));
    if (!n || plotno.width === n) return;
    plotno.width = plotno.height = n;
    gl.viewport(0, 0, n, n);
  }

  return {
    S, POZY,
    get klatki() { return klatki; },
    /* Zwraca false, gdy telefon nie ma WebGL: zostają wtedy zwykłe zdjęcia. */
    async start(canvas, zdjecia) {
      try {
        plotno = canvas;
        gl = canvas.getContext('webgl', {alpha: false, antialias: false});
        if (!gl) return false;
        await Promise.all(Object.values(zdjecia).map(i => i.decode()));
        prog = program();
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        tekstury = Object.fromEntries(Object.entries(zdjecia).map(([n, i]) => [n, tekstura(i)]));
        canvas.addEventListener('webglcontextlost', () => { canvas.hidden = true; });
        canvas.hidden = false;
        new ResizeObserver(rozmiar).observe(canvas);
        rozmiar();
        requestAnimationFrame(klatka);
        return true;
      } catch (e) {
        console.error('Kotek zostaje zdjęciem:', e);
        canvas.hidden = true;
        return false;
      }
    },
    poza(nazwa) { poza = nazwa; S.uscisk.v += 1.2; },
    patrz(x, y, ile = 2.5) { cel = [x, y]; celDo = teraz + ile; },
    /* Palec na futrze: dx, dy to przesunięcie od ostatniego zdarzenia */
    glaszcz(x, y, dx, dy) {
      blogi = Math.min(1.5, blogi + .02 + Math.hypot(dx, dy) * 1.6);
      dotyk = [x, y];
      S.pociagX.x = ogranicz(S.pociagX.x + dx * .3, -.03, .03);
      S.pociagY.x = ogranicz(S.pociagY.x + dy * .3, -.03, .03);
    },
    blogosc(ile) { blogi = Math.max(blogi, ile); },
    miaucz(ile = .55, moc = .75) { ziewDo = teraz + ile; ziewMoc = moc; },
    zrenice(x) { S.zrenica.cel = x; },
    /* Co jest pod palcem */
    czesc(x, y) {
      const P = POZY[poza], blisko = ([a, b], r) => Math.hypot(x - a, y - b) < r;
      if (blisko(P.nos, .04)) return 'nos';
      if (blisko(P.lapka, .085)) return 'lapka';
      if (P.krolik[2] && blisko(P.krolik, .13)) return 'krolik';
      if (y > P.ogon[1] - .06 && y < P.ogon[1] + .06 && x > P.ogon[2] - .1 && x < P.ogon[0] + .1) return 'ogon';
      return null;
    },
    trac(co) {
      if (co === 'nos') { mrugDo = teraz + .3; S.wzrokY.v -= 9; S.przechyl.v += .7; }
      if (co === 'ogon') { S.ogon.v += .45; S.uchoL.v += 4; S.uchoP.v -= 4; }
      if (co === 'lapka') lapkaDo = teraz + 1;
      if (co === 'krolik') { S.uscisk.v += 2.2; blogi = Math.max(blogi, .8); }
    },
  };
})();
