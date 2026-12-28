const $ = s => document.querySelector(s);
const scena = $('#scena'), form = $('form'), pole = $('#haslo');
const spokojnie = matchMedia('(prefers-reduced-motion: reduce)');

/* Skrytka z treścią i zdjęciami, otwierana hasłem */
const pobierz = () => fetch('skrytka.bin?v=33f44abf').then(r => {
  if (!r.ok) throw Error('Nie udało się pobrać skrytki: ' + r.status);
  return r.arrayBuffer();
});
let skrytka = pobierz();
skrytka.catch(() => {});

async function otworz(haslo) {
  const dane = await skrytka.catch(() => (skrytka = pobierz()));
  const raw = await crypto.subtle.importKey('raw', new TextEncoder().encode(haslo), 'PBKDF2', false, ['deriveKey']);
  const klucz = await crypto.subtle.deriveKey({name: 'PBKDF2', salt: dane.slice(0, 16), iterations: 600000, hash: 'SHA-256'}, raw, {name: 'AES-GCM', length: 256}, false, ['decrypt']);
  const jawne = await crypto.subtle.decrypt({name: 'AES-GCM', iv: dane.slice(16, 28)}, klucz, dane.slice(28));
  const dlugosc = new DataView(jawne).getUint32(0);
  const tresc = JSON.parse(new TextDecoder().decode(jawne.slice(4, 4 + dlugosc)));
  let od = 4 + dlugosc;
  const obrazy = Object.fromEntries(tresc.pliki.map(({nazwa, rozmiar}) => {
    const url = URL.createObjectURL(new Blob([jawne.slice(od, od += rozmiar)], {type: 'image/webp'}));
    return [nazwa, url];
  }));
  return {...tresc, obrazy};
}

/* Dźwięk */
if (navigator.audioSession) navigator.audioSession.type = 'playback'; // iPhone z wyciszonym dzwonkiem
const audio = new (window.AudioContext || window.webkitAudioContext)();
const glosnosc = audio.createGain();
const limiter = audio.createDynamicsCompressor(); // głośniej na telefonie, bez przesteru
glosnosc.connect(limiter).connect(audio.destination);
const nagrania = {};
for (const nazwa of ['miau', 'chorek', 'mruczenie']) {
  fetch(nazwa + '.mp3?v=33f44abf').then(r => r.arrayBuffer()).then(b => audio.decodeAudioData(b))
    .then(b => { nagrania[nazwa] = b; }).catch(e => console.warn('Brak dźwięku', nazwa, e));
}
function graj(bufor, {petla = false, moc = 1, za = 0} = {}) {
  if (!bufor) return null;
  const zrodlo = audio.createBufferSource(), wzm = audio.createGain();
  zrodlo.buffer = bufor;
  zrodlo.loop = petla;
  wzm.gain.value = moc;
  zrodlo.connect(wzm).connect(glosnosc);
  zrodlo.start(audio.currentTime + za);
  return {stop() {
    wzm.gain.setTargetAtTime(0, audio.currentTime, .12);
    zrodlo.stop(audio.currentTime + .6);
  }};
}
let ktore = 0;
const miau = (moc = 1) => graj(nagrania[ktore++ % 2 ? 'chorek' : 'miau'], {moc});
const odezwijSie = moc => { miau(moc); Kotek.miaucz(); }; // miauknięcie z otwartym pyszczkiem
// Psst otwieranej puszki: krótki, gasnący szum
const syk = (() => {
  const b = audio.createBuffer(1, audio.sampleRate * .5, audio.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / d.length * 6);
  return b;
})();
function siorb(za) {
  const osc = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + za;
  osc.frequency.setValueAtTime(260, t);
  osc.frequency.exponentialRampToValueAtTime(620, t + .11);
  g.gain.setValueAtTime(.0001, t);
  g.gain.exponentialRampToValueAtTime(.22, t + .03);
  g.gain.exponentialRampToValueAtTime(.0001, t + .15);
  osc.connect(g).connect(glosnosc);
  osc.start(t); osc.stop(t + .16);
}
$('#dzwiek').onclick = function () {
  const cicho = this.getAttribute('aria-pressed') !== 'true';
  this.setAttribute('aria-pressed', cicho);
  glosnosc.gain.value = cicho ? 0 : 1;
  if (!cicho) miau();
};

let tresc;

const KSZTALTY = {
  serce: '<path d="M16 28C-2 17 6 4 16 11 26 4 34 17 16 28Z"/>',
  babelek: '<circle cx="16" cy="16" r="12"/>',
};
function czastki(ksztalt, x, y, ile) {
  for (let i = 0; i < ile; i++) {
    const c = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    c.setAttribute('viewBox', '0 0 32 32');
    c.setAttribute('class', 'czastka');
    c.setAttribute('aria-hidden', 'true');
    c.innerHTML = KSZTALTY[ksztalt];
    const los = (a, b) => a + Math.random() * (b - a);
    c.style.cssText = `left:${x + los(-14, 14)}px;top:${y}px;--w:${ksztalt === 'serce' ? los(18, 34) : los(8, 18)}px;--x:${los(-80, 80)}px;--y:${los(-170, -70)}px;--r:${los(-35, 35)}deg;animation-delay:${i * 45}ms;animation-fill-mode:both`;
    document.body.append(c);
    setTimeout(() => c.remove(), 1500 + i * 45);
  }
}
// Położenie pyszczka na zdjęciach
function pyszczek() {
  const r = scena.getBoundingClientRect(), z = scena.classList.contains('pimpi');
  return [r.left + r.width * (z ? .69 : .583), r.top + r.height * (z ? .49 : .355)];
}

/* Głaskanie */
const NA_ZACHWYT = 420; // px głaskania na jedno miauknięcie z serduszkami
let droga = NA_ZACHWYT * .6, ostatni = null, mruczenie = null, cisza;
function mrucz(ile = 900) {
  clearTimeout(cisza);
  if (!mruczenie) mruczenie = graj(nagrania.mruczenie, {petla: true, moc: 1.5});
  scena.classList.add('mruczy');
  cisza = setTimeout(() => {
    mruczenie?.stop();
    mruczenie = null;
    scena.classList.remove('mruczy');
  }, ile);
}
function zachwyt(x, y) {
  $('#wskazowka').classList.add('zbedna');
  miau(.6);
  czastki('serce', x, y, 7);
}
const naZdjeciu = e => {
  const r = scena.getBoundingClientRect();
  return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
};
let przeciagniete = 0;
scena.onpointerdown = e => {
  audio.resume();
  ostatni = [e.clientX, e.clientY];
  przeciagniete = 0;
  scena.setPointerCapture(e.pointerId);
};
// kotek wodzi wzrokiem za palcem albo kursorem
addEventListener('pointermove', e => { if (tresc && !pije && !glaskany) Kotek.patrz(...naZdjeciu(e)); });
scena.onpointermove = e => {
  if (!ostatni) return;
  const dx = e.clientX - ostatni[0], dy = e.clientY - ostatni[1], bok = scena.clientWidth;
  droga += Math.hypot(dx, dy);
  przeciagniete += Math.hypot(dx, dy);
  ostatni = [e.clientX, e.clientY];
  if (przeciagniete < 10) return;
  Kotek.glaszcz(...naZdjeciu(e), dx / bok, dy / bok);
  mrucz();
  if (droga < NA_ZACHWYT) return;
  droga = 0;
  zachwyt(e.clientX, e.clientY);
};
scena.onpointerup = scena.onpointercancel = () => { ostatni = null; };
scena.onclick = e => { // samo stuknięcie, bez głaskania
  if (przeciagniete >= 10) return;
  const [x, y] = naZdjeciu(e), co = Kotek.czesc(x, y);
  Kotek.patrz(x, y);
  $('#wskazowka').classList.add('zbedna');
  czastki('serce', e.clientX, e.clientY, 3);
  if (co) {
    Kotek.trac(co);
    odezwijSie(.6);
    return;
  }
  Kotek.blogosc(1);
  mrucz();
  droga += NA_ZACHWYT / 2;
  if (droga < NA_ZACHWYT) return;
  droga = 0;
  zachwyt(e.clientX, e.clientY);
};
scena.onkeydown = e => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  e.preventDefault();
  Kotek.blogosc(1.2);
  mrucz();
  zachwyt(...pyszczek());
};

/* Menu */
let pije = false, glaskany = false;
$('#b-glaszcz').onclick = () => {
  if (pije || glaskany) return;
  glaskany = true;
  mrucz(3600);
  Kotek.blogosc(3.2);
  if (!spokojnie.matches) scena.classList.add('glaskany');
  setTimeout(() => zachwyt(...pyszczek()), 700);
  setTimeout(() => czastki('serce', ...pyszczek(), 6), 1900);
  setTimeout(() => { scena.classList.remove('glaskany'); glaskany = false; }, 2650);
};
$('#b-karmienie').onclick = () => {
  if (pije || glaskany) return;
  pije = true;

  graj(syk, {moc: .35, za: .35});
  [1.45, 1.7, 1.95].forEach(siorb);
  if (!spokojnie.matches) scena.classList.add('pije');
  Kotek.zrenice(1); // cola! oczy jak spodki
  Kotek.patrz(.8, .75, .8);
  setTimeout(() => { Kotek.patrz(.62, .1, 1.3); Kotek.miaucz(1.05, .5); Kotek.blogosc(.9); }, 1250);
  setTimeout(() => czastki('babelek', ...pyszczek(), 12), 1500);
  setTimeout(() => {
    czastki('serce', ...pyszczek(), 5);
    odezwijSie();
    Kotek.zrenice(0);
  }, 2150);
  setTimeout(() => { scena.classList.remove('pije'); pije = false; }, 2650);
};
$('#b-pimpi').onclick = function () {
  if (pije) return;
  const ma = scena.classList.toggle('pimpi');
  Kotek.poza(ma ? 'pimpi' : 'kuba');
  this.querySelector('span').textContent = ma ? 'Odłóż Pimpi Pampi' : 'Daj Pimpi Pampi';
  odezwijSie();
  if (ma) setTimeout(() => czastki('serce', ...pyszczek(), 10), 500);
};
$('#b-gorszy').onclick = () => {
  // długie przytulanie: mruczenie i fala serduszek
  Kotek.blogosc(3.5);
  mrucz(4500);
  [0, 900, 1800, 2700].forEach(t => setTimeout(() => czastki('serce', ...pyszczek(), 9), t));
};
const list = $('#list');
$('#b-list').onclick = () => { miau(); list.showModal(); list.scrollTop = 0; };
list.querySelector('button').onclick = () => list.close();
list.onclick = e => { if (e.target === list) list.close(); };

/* Wejście */
function pokaz() {
  $('#kuba').src = tresc.obrazy.kuba;
  $('#pimpi').src = tresc.obrazy.pimpi;
  $('#cola').src = tresc.obrazy.cola;
  document.title = 'Kotek ' + tresc.imie;
  $('#imie').textContent = tresc.imie;
  $('#list-tytul').textContent = tresc.list.tytul;
  $('#list div').replaceChildren(...tresc.list.akapity.map(a => Object.assign(document.createElement('p'), {textContent: a})));
  $('#list .podpis').textContent = tresc.list.podpis;
  Kotek.start($('#scena canvas'), {kuba: $('#kuba'), pimpi: $('#pimpi')}).then(ok => {
    if (ok) setTimeout(() => Kotek.miaucz(.7, .9), 150);
  });
  $('#wejscie').hidden = true;
  $('#pokoj').hidden = false;
  $('#imie').focus({preventScroll: true});
}
function blad(tekst) {
  $('#blad').textContent = tekst;
  form.classList.remove('nie');
  void form.offsetWidth;
  form.classList.add('nie');
  pole.focus();
  pole.select();
}
pole.oninput = () => { $('#blad').textContent = ''; };
form.onsubmit = async e => {
  e.preventDefault();
  audio.resume();
  const guzik = form.querySelector('button'), haslo = pole.value.trim().toLowerCase();
  if (guzik.disabled) return;
  if (!haslo) return blad('Najpierw wpisz hasło.');
  guzik.disabled = true;
  try {
    tresc = await otworz(haslo);
    pole.value = '';
    pole.blur();
    pokaz();
    miau();
  } catch (err) {
    if (err.name !== 'OperationError') console.error(err);
    blad(err.name === 'OperationError' ? 'To nie to hasło. Spróbuj jeszcze raz.' : 'Kotek się nie wczytał. Sprawdź internet i spróbuj ponownie.');
  } finally {
    guzik.disabled = false;
  }
};
