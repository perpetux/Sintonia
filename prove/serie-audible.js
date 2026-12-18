// Serie dei libri di Telegram (Salvo, 2026-12-18: "le serie non vengono tutte riconosciute"): la riga 🔅/📚 della didascalia
// vince, altrimenti la serie del catalogo di Audible, altrimenti quella letta dal nome del file. Scelte a mano e Audiobookshelf mai toccate.
// Uso: NODE_PATH=/tmp/pw/node_modules node prove/serie-audible.js
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ locale: 'it-IT', viewport: { width: 390, height: 844 } });
  const pg = await ctx.newPage(); await pg.addInitScript(() => localStorage.setItem('sintonia-avvio', '1'));
  const err = []; pg.on('pageerror', e => err.push(e.message));
  let ok = true; const v = (n, c, x) => { console.log((c ? 'OK   ' : 'NO   ') + n + (!c && x !== undefined ? '  → ' + JSON.stringify(x) : '')); ok = ok && c; };
  let richieste = 0;
  await pg.route(/api\.audible\./, r => { richieste++; r.fulfill({ contentType: 'application/json', body: JSON.stringify({ products: [{ asin: 'B0TEST0001', title: 'Libro A', authors: [{ name: 'Autore A' }], runtime_length_min: 600, product_images: { '500': 'https://m.media-amazon.com/images/I/test500.jpg', '1024': 'https://m.media-amazon.com/images/I/test1024.jpg' }, series: [{ asin: 'B0SERIE001', title: 'Saga Audible', sequence: '4' }] }] }) }); });
  await pg.goto('http://127.0.0.1:8765/www/index.html');
  await pg.waitForTimeout(800);

  // parser: formati della didascalia
  const p = await pg.evaluate(() => ({
    vol: tgSerieDidascalia('🔅 Volume 2 - Saga B'),
    virg: tgSerieDidascalia('🔅 Saga B, vol 3'),
    dida: tgDidascalia('Libro A\nAutore A\n🔅 Saga B, vol 3'),
    tutte: tgSerieDide(['Libro A\nAutore A', '🔅 Saga C, vol 5'])
  }));
  v('"Volume 2 - Saga B": nome e numero', p.vol && p.vol.n === 'Saga B' && p.vol.p === '2', p.vol);
  v('"Saga B, vol 3"', p.virg && p.virg.n === 'Saga B' && p.virg.p === '3', p.virg);
  v('riga 🔅 non presa come autore', p.dida && p.dida.titolo === 'Libro A' && p.dida.autore === 'Autore A', p.dida);
  v('riga di serie cercata in tutte le didascalie del libro', p.tutte && p.tutte.n === 'Saga C' && p.tutte.p === '5', p.tutte);

  await pg.evaluate(() => {
    S.imp.sezione = 'libri';
    const lib = (id, x) => Object.assign({ id, src: 'tg', titolo: 'Libro A', autore: 'Autore A', file: [{ uri: 'tg://1/' + id, nome: 'Uno', dur: 0 }], pos: { i: 0, t: 0 }, gruppo: 'nuovo', segni: [], descr: 'x', durCat: 1 }, x);
    S.libri.bA = lib('bA', { serieDa: '' });                                  // nessuna serie: Audible
    S.libri.bB = lib('bB', { serie: 'Saga B', parte: '1', serieDa: 'dida', cop: 'tg-foto.jpg' }); // didascalia: resta
    S.libri.bC = lib('bC', { serie: 'Nome file', parte: '', serieDa: 'nome' }); // dal nome del file: Audible vince
    S.libri.bD = lib('bD', { serie: 'Mia', parte: '9', serieMan: true });     // scelta a mano: resta
    S.libri.bE = lib('bE', { src: 'abs', serie: 'Server', parte: '2' });      // Audiobookshelf: resta
    S.libri.bF = lib('bF', { src: 'tel', serie: 'Cartella', parte: '', cop: 'mia.jpg' });     // telefono con serie: resta
    S.libri.bG = lib('bG', { src: 'tel' });                                   // telefono senza serie: Audible
    window.tgLibriAttivi = () => true; // come con l'accesso a Telegram fatto
    VL.durGiro = 0; durateAudible();
  });
  await pg.waitForTimeout(24000);
  const s = await pg.evaluate(() => Object.fromEntries(Object.values(S.libri).map(l => [l.id, (l.serie || '') + '#' + (l.parte || '')])));
  v('senza serie: serie di Audible', s.bA === 'Saga Audible#4', s.bA);
  v('riga della didascalia: non cambia', s.bB === 'Saga B#1', s.bB);
  v('serie dal nome del file: vince Audible', s.bC === 'Saga Audible#4', s.bC);
  v('scelta a mano: non cambia', s.bD === 'Mia#9', s.bD);
  v('Audiobookshelf: non cambia', s.bE === 'Server#2', s.bE);
  v('telefono con serie: non cambia', s.bF === 'Cartella#', s.bF);
  v('telefono senza serie: serie di Audible', s.bG === 'Saga Audible#4', s.bG);
  const c = await pg.evaluate(() => ({ a: S.libri.bA.cop, b: S.libri.bB.cop, f: S.libri.bF.cop }));
  v('libro senza copertina: copertina grande di Audible', c.a === 'https://m.media-amazon.com/images/I/test1024.jpg', c.a);
  v('copertina già presente o foto nel canale: non toccata', c.b === 'tg-foto.jpg' && c.f === 'mia.jpg', c);
  const prima = richieste;
  await pg.evaluate(() => { VL.durGiro = 0; durateAudible(); }); await pg.waitForTimeout(4000);
  v('niente ricerche ripetute', richieste === prima, richieste - prima);
  // la rilettura del canale tiene la serie di Audible se la didascalia non ne ha una
  const r = await pg.evaluate(() => { tgUnisciLibri('1', [{ chiave: 'k', titolo: 'Libro A', autore: 'Autore A', serie: 'Altro nome', parte: '', serieDa: 'nome', file: [], data: 1 }]);
    const l = Object.values(S.libri).find(x => x.tg && x.titolo === 'Libro A' && x.src === 'tg' && !x.descr); l.serieAud = { n: 'Saga Audible', p: '4' };
    tgUnisciLibri('1', [{ chiave: 'k', titolo: 'Libro A', autore: 'Autore A', serie: 'Altro nome', parte: '', serieDa: 'nome', file: [], data: 1 }]); return l.serie + '#' + l.parte; });
  v('rilettura del canale: resta la serie di Audible', r === 'Saga Audible#4', r);
  v('nessun errore di pagina', !err.length, err);
  console.log(ok ? 'TUTTO OK' : 'QUALCOSA NON VA');
  await b.close(); process.exit(ok ? 0 : 1);
})();
