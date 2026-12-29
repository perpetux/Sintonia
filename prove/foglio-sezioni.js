// Foglio Sezioni: quattro riquadri con le copertine vere a ventaglio, sezione aperta segnata, ripieghi quando mancano.
// Uso: PORTA=8765 NODE_PATH=/tmp/pw/node_modules node prove/foglio-sezioni.js [cartella-schermate]
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium', args: ['--no-sandbox'] });
  let ok = true; const v = (n, c, x) => { console.log((c ? 'OK   ' : 'NO   ') + n + (!c && x !== undefined ? '  → ' + JSON.stringify(x) : '')); ok = ok && !!c; };
  const err = [];
  const ctx = await b.newContext({ locale: 'it-IT', viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), pg = await ctx.newPage(), att = ms => pg.waitForTimeout(ms);
  pg.on('pageerror', e => err.push(e.message));
  await pg.addInitScript(() => {
    localStorage.setItem('sintonia-avvio', '1');
    window._musicaFinta = [1, 1, 2, 3, 4].map((a, i) => ({ id: i + 1, titolo: 'Brano ' + (i + 1), artista: 'Artista A', album: 'Disco ' + a, albumId: a, durata: 200000, n: i + 1, url: '/prove/dati/a1.wav', cartella: 'Music/' }));
  });
  await pg.goto('http://127.0.0.1:' + (process.env.PORTA || 8765) + '/www/index.html');
  await att(500);
  const leggi = () => pg.evaluate(() => { const o = {}; document.querySelectorAll('#foglio .sezioni button').forEach(q => { const r = q.getBoundingClientRect(); o[q.dataset.v] = { n: q.querySelectorAll('.vent .cop').length, img: q.querySelectorAll('.vent img:not(.rotta)').length, on: q.classList.contains('on'), t: q.querySelector('small').textContent, w: Math.round(r.width), h: Math.round(r.height), dentro: r.right <= innerWidth && r.bottom <= innerHeight, tagliato: [...q.querySelectorAll('b,small')].some(x => x.scrollWidth > x.clientWidth + 1) }; }); return o; });
  const foto = n => process.argv[2] ? pg.screenshot({ path: path.join(process.argv[2], 'foglio-' + n + '.png') }) : null;

  await att(700); const acc = await pg.evaluate(() => document.getAnimations().filter(a => a.effect.target.parentNode && a.effect.target.parentNode.className === 'sez-q').length);
  v('all\'apertura i quadratini si accendono', acc === 4, acc); await foto('accende');
  await pg.evaluate(() => AZ.sezioni()); await att(1200);
  let s = await leggi(); await foto('vuoto');
  v('senza contenuti: quattro riquadri, nessuna copertina finta', Object.keys(s).length === 4 && !s.podcast.n && !s.libri.n && !s.radio.n, s);
  v('musica mai aperta: copertine e numero arrivano da soli', s.musica.n === 3 && s.musica.t === '5 brani', s.musica);
  await pg.evaluate(() => chiudiFoglio()); await att(400);

  await pg.setInputFiles('#file', path.resolve(__dirname, 'dati/prova.opml'));
  await pg.waitForSelector('text=Importazione finita', { timeout: 20000 });
  await pg.evaluate(() => {
    nascondiFoglio(); STRATI = []; foglioAperto = false;
    const q = (c, t) => 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="' + c + '"/><circle cx="5" cy="5" r="3" fill="' + t + '"/></svg>');
    ['Libro A', 'Libro B', 'Libro C', 'Libro D'].forEach((t, i) => { S.libri['l' + i] = { id: 'l' + i, src: 'tel', titolo: t, autore: 'Autore A', file: [], pos: { i: 0, t: 0 }, gruppo: 'nuovo', aggiunto: i, ultimo: i, segni: [], cop: i === 1 ? '' : q(['#345', '', '#a63', '#584'][i], '#eed') }; });
    S.radio.r1 = { id: 'r1', titolo: 'Radio Uno', url: 'x', img: q('#fff', '#a33') }; S.radio.r2 = { id: 'r2', titolo: 'Radio Due', url: 'y', img: '' };
    S.ordineR = [{ t: 'p', id: 'r2', dim: '1' }, { t: 'p', id: 'r1', dim: '1' }];
    render(); AZ.sezioni();
  });
  await att(900); s = await leggi(); await foto('chiaro');
  v('podcast: copertine della libreria', s.podcast.n >= 1 && s.podcast.n <= 3, s.podcast);
  v('libri: tre, prima quelli con l\'immagine', s.libri.n === 3 && s.libri.img === 3 && s.libri.t === '4 libri', s.libri);
  v('l\'ultimo libro ascoltato sta davanti', await pg.evaluate(() => document.querySelector('#foglio [data-v="libri"] .vent i:last-child img').dataset.lid === 'l3'));
  v('radio: due, anche senza logo', s.radio.n === 2 && s.radio.t === '2 preferite', s.radio);
  v('musica: una copertina per album', s.musica.n === 3, s.musica);
  v('segnata solo la sezione aperta', s.podcast.on && !s.libri.on && !s.radio.on && !s.musica.on, s);
  v('riquadri uguali, dentro lo schermo, scritte intere', Object.values(s).every(x => x.dentro && !x.tagliato && x.w === s.podcast.w && x.h === 124), s);
  await pg.evaluate(() => document.documentElement.setAttribute('data-tema', 'scuro')); await att(200); await foto('scuro');
  // il passaggio è rallentato per guardarlo a metà
  await pg.evaluate(() => { const o = Element.prototype.animate; window._mosse = []; Element.prototype.animate = function (k, x) { if (x && /view-transition/.test(x.pseudoElement || '')) { _mosse.push(x.pseudoElement); x.duration *= 5; } return o.call(this, k, x); }; });
  await pg.tap('#foglio [data-v="libri"]');
  for (let i = 0; i < 5; i++) { await att(i ? 260 : 200); await foto('scopre-' + i); }
  v('il riquadro si allarga sulla sezione nuova', await pg.evaluate(() => _mosse.length === 2 && S.imp.sezione === 'libri'), await pg.evaluate(() => _mosse));
  await att(1700);
  v('quadratini: acceso quello degli audiolibri', await pg.evaluate(() => [...document.querySelectorAll('#schede .sez-q i')].findIndex(x => x.className === 'acc') === 1 && document.querySelectorAll('#schede .sez-q .acc').length === 1));
  v('finito il passaggio non resta niente', await pg.evaluate(() => !document.documentElement.classList.contains('scopre') && getComputedStyle(document.querySelector('#foglio')).transitionDuration !== '0s'));
  v('tocco: passa agli audiolibri', await pg.evaluate(() => S.imp.sezione === 'libri' && !foglioAperto));
  await pg.setViewportSize({ width: 320, height: 640 }); await pg.evaluate(() => AZ.sezioni()); await att(700); s = await leggi(); await foto('stretto');
  v('schermo di 320: ci sta, segnata Audiolibri', s.libri.on && Object.values(s).every(x => x.dentro && !x.tagliato), s);
  await pg.emulateMedia({ reducedMotion: 'reduce' }); await pg.evaluate(() => { _mosse = []; }); await pg.tap('#foglio [data-v="radio"]'); await att(400);
  v('animazioni tolte: cambia e basta', await pg.evaluate(() => S.imp.sezione === 'radio' && !foglioAperto && !_mosse.length));
  v('nessun errore', !err.length, err);
  console.log(ok ? 'TUTTO OK' : 'CI SONO ERRORI'); await b.close(); process.exit(ok ? 0 : 1);
})();
