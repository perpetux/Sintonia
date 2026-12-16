// Durata nella pagina del libro (Salvo, 2026-12-16: "non è definito quanto dura un audiolibro"): somma dei file solo se
// le durate sono tutte note, altrimenti la durata del catalogo di Audible con "circa".
// Uso: NODE_PATH=/tmp/pw/node_modules node prove/durata-libro.js
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ locale: 'it-IT', viewport: { width: 390, height: 844 } });
  const pg = await ctx.newPage(); await pg.addInitScript(() => localStorage.setItem('sintonia-avvio', '1'));
  const err = []; pg.on('pageerror', e => err.push(e.message));
  let ok = true; const v = (n, c, x) => { console.log((c ? 'OK   ' : 'NO   ') + n + (!c && x !== undefined ? '  → ' + JSON.stringify(x) : '')); ok = ok && c; };
  await pg.route(/api\.audible\./, r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ products: [{ asin: 'B0TEST', title: 'Libro A', authors: [{ name: 'Autore A' }], runtime_length_min: 754, publisher_summary: 'Trama' }] }) }));
  await pg.goto('http://127.0.0.1:8765/www/index.html');
  await pg.waitForTimeout(800);
  const dati = () => pg.evaluate(() => (document.querySelector('.pl-dati') || {}).textContent || '');
  await pg.evaluate(() => {
    S.imp.sezione = 'libri';
    S.libri.bA = { id: 'bA', src: 'tg', titolo: 'Libro A', autore: 'Autore A', file: [{ uri: 'tg://1/1', nome: 'Uno', dur: 0 }, { uri: 'tg://1/2', nome: 'Due', dur: 0 }], pos: { i: 0, t: 0 }, gruppo: 'nuovo', segni: [], descr: 'Già nota' };
    S.libri.bB = { id: 'bB', src: 'tel', titolo: 'Libro B', autore: 'Autore B', file: [{ uri: 'c://1', nome: 'Uno', dur: 3600, capL: true }, { uri: 'c://2', nome: 'Due', dur: 1800, capL: true }], pos: { i: 0, t: 0 }, gruppo: 'nuovo', segni: [], descr: 'x' };
    apri({ tipo: 'libroL', id: 'bA' });
  });
  await pg.waitForTimeout(1500);
  let t = await dati();
  v('file senza durata: durata del catalogo con "circa"', /circa 12 h 34/.test(t) || /circa 12h ?34/.test(t), t);
  v('sinossi già presente non sostituita', await pg.evaluate(() => S.libri.bA.descr === 'Già nota'));
  await pg.evaluate(() => apri({ tipo: 'libroL', id: 'bB' })); await pg.waitForTimeout(600);
  t = await dati();
  v('durate dei file note: somma senza "circa"', /1 h 30/.test(t) && !/circa/.test(t), t);
  v('nessun errore di pagina', !err.length, err);
  console.log(ok ? 'TUTTO OK' : 'QUALCOSA NON VA');
  await b.close(); process.exit(ok ? 0 : 1);
})();
