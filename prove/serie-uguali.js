// Serie scritte in modi diversi (maiuscole, accenti, spazi) diventano una sola: filtro, raggruppamento, nome scelto.
// Uso: NODE_PATH=/tmp/pw/node_modules node prove/serie-uguali.js
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium', args: ['--no-sandbox'] });
  const pg = await (await b.newContext({ locale: 'it-IT', viewport: { width: 390, height: 844 } })).newPage();
  await pg.addInitScript(() => localStorage.setItem('sintonia-avvio', '1'));
  const err = []; pg.on('pageerror', e => err.push(e.message));
  let ok = true; const v = (n, c, x) => { console.log((c ? 'OK   ' : 'NO   ') + n + (!c && x !== undefined ? '  → ' + JSON.stringify(x) : '')); ok = ok && c; };
  await pg.goto('http://127.0.0.1:8765/www/index.html'); await pg.waitForTimeout(800);
  await pg.evaluate(() => {
    const L = (id, t, serie, parte, extra) => Object.assign({ id, src: 'tel', titolo: t, autore: 'Autore A', serie, parte, file: [{ uri: 'x', nome: t + '.mp3', dur: 100 }], pos: { i: 0, t: 0 }, gruppo: 'nuovo', aggiunto: 0, ultimo: 0, segni: [] }, extra);
    S.cartLibri = [{ uri: 'content://A', nome: 'Audiolibri', modo: 'cartelle' }];
    S.libri = { b1: L('b1', 'Uno', 'Saga dei Venti', '1'), b2: L('b2', 'Due', 'saga dei venti', '2'), b3: L('b3', 'Tre', 'Saga  dei Venti', '3'),
      b4: L('b4', 'Quattro', 'Città Nascosta', '1'), b5: L('b5', 'Cinque', 'citta nascosta', '2', { serieMan: true }), b6: L('b6', 'Sei', 'Altra', '') };
    S.imp.sezione = 'libri'; S.imp.libSez = 'libreria'; S.imp.libRagg = 'serie'; vaiScheda('libreria');
  });
  await pg.waitForTimeout(400);
  const sez = await pg.evaluate(() => [...document.querySelectorAll('#vista h3.sez')].map(h => h.textContent));
  v('raggruppando per serie: tre serie, niente doppioni', sez.filter(x => /Saga|Citt|citta|Altra/i.test(x)).length === 3, sez);
  v('vince la grafia più usata', sez.some(x => /^Saga dei Venti · 3$/.test(x)), sez);
  v('vince la grafia scelta a mano', sez.some(x => /^citta nascosta · 2$/.test(x)), sez);
  v('filtro Serie: valori senza doppioni', await pg.evaluate(() => Object.keys(conteggiL(libriVisibili(), 'serie')).sort().join('|') === 'Altra|Saga dei Venti|citta nascosta'), await pg.evaluate(() => Object.keys(conteggiL(libriVisibili(), 'serie'))));
  v('nessun errore di pagina', !err.length, err);
  console.log(ok ? 'TUTTO OK' : 'QUALCOSA NON VA');
  await b.close(); process.exit(ok ? 0 : 1);
})();
