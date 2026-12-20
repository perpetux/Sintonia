// Ricerca degli audiolibri senza scatti: 300 libri con copertine da un server lento; a ogni lettera le copertine già
// caricate restano (niente iniziali che lampeggiano), il campo resta lo stesso e col fuoco anche se la libreria si ridisegna.
// Uso: NODE_PATH=/tmp/pw/node_modules node prove/ricerca-libri.js [cartella-schermate]
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ locale: 'it-IT', viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const pg = await ctx.newPage(); await pg.addInitScript(() => localStorage.setItem('sintonia-avvio', '1'));
  const err = []; pg.on('pageerror', e => err.push(e.message));
  let ok = true; const v = (n, c, x) => { console.log((c ? 'OK   ' : 'NO   ') + n + (!c && x !== undefined ? '  → ' + JSON.stringify(x) : '')); ok = ok && c; };
  const foto = n => process.argv[2] ? pg.screenshot({ path: path.join(process.argv[2], 'ricl-' + n + '.png') }) : null;
  const att = (ms = 300) => pg.waitForTimeout(ms);
  // copertine da un server lento e senza cache (come Audiobookshelf via Tailscale)
  const png = fs.readFileSync(path.resolve(__dirname, '../assets/icon-only.png'));
  let richieste = 0;
  await pg.route('http://cop.prova/**', async r => { richieste++; await new Promise(x => setTimeout(x, 400)); r.fulfill({ status: 200, contentType: 'image/png', headers: { 'cache-control': 'no-store' }, body: png }); });
  await pg.goto('http://127.0.0.1:8765/www/index.html'); await att(800);
  await pg.evaluate(() => {
    const parole = ['Bosco', 'Fiume', 'Cielo', 'Monte', 'Lago', 'Vento', 'Stella', 'Mare'];
    S.libri = {};
    for (let i = 0; i < 300; i++) {
      const id = 'bq' + i, t = parole[i % 8] + ' ' + parole[(i * 3) % 8] + ' ' + i;
      S.libri[id] = { id, src: 'tel', titolo: t, autore: 'Autore ' + 'ABCDE'[i % 5], cop: 'http://cop.prova/' + i + '.png', file: [{ uri: 'x', nome: t + '.mp3', dur: 1000 }], pos: { i: 0, t: 0 }, gruppo: 'nuovo', aggiunto: i, ultimo: 0, segni: [] };
    }
    S.cartLibri = [{ uri: 'content://A', nome: 'Audiolibri', modo: 'cartelle' }];
    S.imp.libVista = 'griglia'; S.imp.sezione = 'libri'; S.imp.libSez = 'libreria'; vaiScheda('libreria');
  });
  await att(400);
  await pg.evaluate(() => { VL.f = 'cerca'; VL.q = ''; render(); const c = $('#campo-libri'); c.focus(); c.dataset.prova = '1'; });
  await pg.keyboard.type('Bo', { delay: 120 }); await att(1500); // prime copertine caricate
  const prima = await pg.evaluate(() => [...document.querySelectorAll('#ris-libri img')].filter(i => i.complete && i.naturalWidth).length);
  v('copertine caricate dopo "Bo"', prima > 0, prima);
  // cambia la ricerca in un'altra che contiene gli stessi libri visibili in cima
  const inizio = richieste;
  await pg.keyboard.type('s', { delay: 50 });
  await att(1400);
  const vuoteDopo = await pg.evaluate(() => [...document.querySelectorAll('#ris-libri img')].slice(0, 6).filter(i => !(i.complete && i.naturalWidth)).length);
  v('prime copertine dei risultati: tutte visibili subito', vuoteDopo === 0, vuoteDopo);
  await pg.keyboard.press('Backspace'); await att(600);
  const vuoteBack = await pg.evaluate(() => [...document.querySelectorAll('#ris-libri img')].slice(0, 6).filter(i => !(i.complete && i.naturalWidth)).length);
  v('lettera cancellata: copertine riprese da quelle già caricate', vuoteBack === 0, vuoteBack);
  v('poche richieste di copertine nuove', richieste - inizio < 30, richieste - inizio);
  // ridisegno chiesto da altro mentre si scrive (libreria aggiornata): campo identico e col fuoco
  await pg.evaluate(() => render()); await att(200);
  v('ridisegno durante la scrittura: campo identico e col fuoco', await pg.evaluate(() => { const c = $('#campo-libri'); return c && c.dataset.prova === '1' && document.activeElement === c && c.value === 'Bo'; }), await pg.evaluate(() => [$('#campo-libri') && $('#campo-libri').value, document.activeElement && document.activeElement.id]));
  await pg.keyboard.type('sco', { delay: 80 }); await att(600); await foto('1-ricerca');
  v('risultati giusti ("Bosco")', await pg.evaluate(() => [...document.querySelectorAll('#ris-libri .lib-c b')].every(x => /bosco/i.test(x.textContent)) && document.querySelectorAll('#ris-libri .lib-c').length > 0));
  // fuori dalla ricerca il ridisegno normale funziona ancora
  await pg.evaluate(() => { $('#campo-libri').blur(); VL.f = ''; VL.q = ''; render(); }); await att(300);
  v('fuori dalla ricerca: libreria completa (scorrendo, a pezzi)', await pg.evaluate(() => { espandiResto(1e9); return !$('#campo-libri') && document.querySelectorAll('#vista .lib-c').length >= 300; }), await pg.evaluate(() => document.querySelectorAll('#vista .lib-c').length));
  v('nessun errore di pagina', !err.length, err);
  console.log(ok ? 'TUTTO OK' : 'QUALCOSA NON VA');
  await b.close(); process.exit(ok ? 0 : 1);
})();
