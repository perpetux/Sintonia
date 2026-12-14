// Copia della libreria musicale sul telefono: alla riapertura album e conteggi compaiono subito (prima che la lettura
// del telefono risponda), poi la nuova lettura li aggiorna solo se è cambiato qualcosa.
// Uso: NODE_PATH=/tmp/pw/node_modules node prove/cache-musica.js
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ locale: 'it-IT', viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const pg = await ctx.newPage();
  await pg.addInitScript(() => { localStorage.setItem('sintonia-avvio', '1'); });
  const err = []; pg.on('pageerror', e => err.push(e.message));
  let ok = true; const v = (n, c) => { console.log((c ? 'OK   ' : 'NO   ') + n); ok = ok && c; };
  const att = (ms = 250) => pg.waitForTimeout(ms);
  const album = () => pg.evaluate(() => document.querySelectorAll('.mus-alb .alb').length);
  await pg.goto('http://127.0.0.1:8765/www/index.html'); await att(800);
  await pg.evaluate(() => { S.imp.sezione = 'musica'; salvaStato(); render(); }); await att(800);
  v('prima apertura: 4 album', await album() === 4);
  await att(2200); // salvataggio della copia (1,5 s dopo la lettura)
  v('copia salvata in IndexedDB', await pg.evaluate(() => DB.leggi('musica-cache').then(c => !!(c && c.grezzi && c.grezzi.length === 20))));

  // riapertura con la lettura del telefono lenta (3 s): la libreria deve esserci già
  await pg.addInitScript(() => {
    var l = null;
    window._musicaFinta = { then: function (ok) { setTimeout(function () { ok(window._musicaDopo || l); }, 3000); } };
    Object.defineProperty(window, '_impostaLista', { value: function (x) { l = x; } });
  });
  await pg.reload(); await att(900);
  await pg.evaluate(() => { var art = ['Artista A', 'Artista B', 'Gruppo C'], alb = [['Primo album', 0], ['Secondo album', 0], ['Dal vivo', 1], ['Raccolta', 2]], l = [], id = 1; alb.forEach((al, ai) => { for (var t = 1; t <= 5; t++) l.push({ id: id, titolo: al[0] + ' ' + t, artista: art[al[1]], album: al[0], albumId: 100 + ai, dur: 4, traccia: t, anno: 2020 + ai, cartella: ai < 3 ? 'Music/' + art[al[1]] + '/' : 'Download/', aggiunto: id++ }); }); window._impostaLista(l); });
  v('riapertura: 4 album subito, lettura del telefono ancora in corso', await album() === 4 && await pg.evaluate(() => !!M.prom));
  const ver = await pg.evaluate(() => M.ver);
  await att(3500);
  v('stessa lettura: nessun nuovo indice', await pg.evaluate(v => M.ver === v && !M.prom, ver) && await album() === 4);

  // riapertura con un album in meno sul telefono: si aggiorna
  await pg.addInitScript(() => { window._musicaDopo = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15].map(function (id) { var ai = Math.floor((id - 1) / 5), n = [['Primo album', 'Artista A'], ['Secondo album', 'Artista A'], ['Dal vivo', 'Artista B']][ai]; return { id: id, titolo: n[0] + ' ' + id, artista: n[1], album: n[0], albumId: 100 + ai, dur: 4, traccia: (id - 1) % 5 + 1, anno: 2020, cartella: 'Music/' + n[1] + '/', aggiunto: id }; }); });
  await pg.reload(); await att(900);
  v('riapertura: ancora 4 album dalla copia', await album() === 4);
  await att(3500);
  v('dopo la lettura: 3 album', await album() === 3);
  v('nessun errore di pagina', !err.length); if (err.length) console.log(err);
  console.log(ok ? 'TUTTO OK' : 'CI SONO ERRORI');
  await b.close(); process.exit(ok ? 0 : 1);
})();
