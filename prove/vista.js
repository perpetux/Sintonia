// Ordine e vista: un foglio uguale in ogni sezione (ordine, colonne per sezione, aspetto), tasto della sezione in basso.
// Uso: NODE_PATH=/tmp/pw/node_modules node prove/vista.js
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium', args: ['--no-sandbox'] });
  const pg = await (await b.newContext({ locale: 'it-IT', viewport: { width: 390, height: 844 } })).newPage();
  await pg.addInitScript(() => localStorage.setItem('sintonia-avvio', '1'));
  const err = []; pg.on('pageerror', e => err.push(e.message));
  let ok = true; const v = (n, c, x) => { console.log((c ? 'OK   ' : 'NO   ') + n + (!c && x !== undefined ? '  → ' + JSON.stringify(x) : '')); ok = ok && c; };
  const att = (ms = 300) => pg.waitForTimeout(ms);
  await pg.goto('http://127.0.0.1:8765/www/index.html');
  await pg.setInputFiles('#file', path.resolve(__dirname, 'dati/prova.opml'));
  await pg.waitForSelector('text=Importazione finita', { timeout: 20000 });
  await pg.evaluate(() => { nascondiFoglio(); STRATI = []; foglioAperto = false; render(); }); await att(400);
  // tasto in basso: nome della sezione con la freccia
  v('scheda della libreria col nome della sezione', await pg.evaluate(() => { const b = document.querySelector('#schede [data-v="libreria"]'); return b.textContent.trim() === 'Podcast' && b.querySelectorAll('.sez-q i').length === 4 && b.querySelector('.sez-q i').className === 'acc'; }));
  await pg.click('#schede [data-v="libreria"]'); await att(500);
  v('tocco sulla scheda già aperta (in cima): scelta della sezione', await pg.evaluate(() => !!document.querySelector('#foglio.aperto [data-a="vaiSezione"]')));
  await pg.evaluate(() => chiudiFoglio()); await att(400);
  // podcast
  await pg.click('.testa [data-a="vista"]'); await att(400);
  v('foglio dalla testata: ordine, colonne, numero sulle copertine', await pg.evaluate(() => document.querySelectorAll('#foglio [data-a="vistaOrd"]').length === 5 && !!document.querySelector('#foglio [data-a="vistaCol"]') && document.querySelectorAll('#foglio [data-a="vistaBadge"]').length === 4));
  await pg.click('#foglio [data-a="vistaOrd"][data-k="nome"]'); await att(400);
  const nomi = await pg.evaluate(() => S.ordine.filter(o => o.t === 'p').map(o => S.podcast[o.id].titolo));
  v('ordine per nome applicato alla griglia', nomi.join('|') === nomi.slice().sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base', numeric: true })).join('|'), nomi);
  v('foglio ancora aperto con la scelta segnata', await pg.evaluate(() => !!document.querySelector('#foglio.aperto [data-a="vistaOrd"][data-k="nome"].on')));
  await pg.click('#foglio [data-a="vistaCol"][data-v="5"]'); await att(300);
  v('colonne: 5 nei podcast', await pg.evaluate(() => misure().n === 5 && /repeat\(5/.test(document.querySelector('#griglia').style.gridTemplateColumns)));
  await pg.click('#foglio [data-a="vistaBadge"][data-v="nessuno"]'); await att(300);
  v('numero sulle copertine scelto', await pg.evaluate(() => S.imp.badge === 'nessuno'));
  await pg.evaluate(() => chiudiFoglio()); await att(400);
  await pg.evaluate(() => TRASC.libreria.fine()); await att(200);
  v('spostato col dito: si torna all\'ordine manuale', await pg.evaluate(() => ordGriglia('podcast') === 'manuale'));
  await pg.evaluate(() => { S.imp.ordGriglia.podcast = 'recente'; render(); });
  const rec = await pg.evaluate(() => S.ordine.filter(o => o.t === 'p').map(o => valPodcast(o.id, 'recente')));
  v('ordine per ultima puntata (prima le più recenti)', rec.every((x, i) => !i || rec[i - 1] >= x), rec);
  // Altro: riga in cima e impostazioni generali
  await pg.click('#schede [data-v="altro"]'); await att(400);
  v('Altro: prima riga "Ordine e vista" e titolo delle impostazioni generali', await pg.evaluate(() => { const r = document.querySelector('#vista .lista .voce'); return r && r.dataset.a === 'vista' && /Recenti|Ultima puntata/.test(r.textContent) && !!document.querySelector('.titolo-gen'); }));
  v('Altro: niente più colonne e numero sulle copertine sparsi', await pg.evaluate(() => !document.querySelector('#vista [data-a="colonne"], #vista [data-a="sceltaBadge"]')));
  // radio
  await pg.evaluate(() => { S.imp.sezione = 'radio'; vaiScheda('libreria'); }); await att(400);
  await pg.click('.testa [data-a="vista"]'); await att(400);
  v('radio: tre ordini e colonne proprie', await pg.evaluate(() => document.querySelectorAll('#foglio [data-a="vistaOrd"]').length === 3 && colonneDi('radio') === 3));
  await pg.evaluate(() => chiudiFoglio()); await att(300);
  v('scheda in basso: Radio', await pg.evaluate(() => document.querySelector('#schede [data-v="libreria"]').textContent.trim() === 'Radio'));
  // audiolibri
  await pg.evaluate(() => { S.libri.bA = { id: 'bA', src: 'tel', titolo: 'Libro A', autore: 'Autore A', file: [{ uri: 'content://x/1.mp3', nome: 'Uno' }], pos: { i: 0, t: 0 }, gruppo: 'nuovo', segni: [] }; S.imp.sezione = 'libri'; vaiScheda('libreria'); }); await att(500);
  await pg.evaluate(() => AZ.vista()); await att(400);
  v('audiolibri: ordini, vista, colonne, raggruppa', await pg.evaluate(() => document.querySelectorAll('#foglio [data-a="vistaOrdL"]').length === ORD_L.length && !!document.querySelector('#foglio [data-a="vistaLib"]') && !!document.querySelector('#foglio [data-a="vistaCol"]') && !!document.querySelector('#foglio [data-a="vistaRagg"]')));
  await pg.click('#foglio [data-a="vistaCol"][data-v="4"]'); await att(300);
  v('colonne dei libri a parte (4) e podcast ancora a 5', await pg.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--col-libri').trim() === '4' && colonneDi('podcast') === 5));
  await pg.click('#foglio [data-a="vistaLib"][data-v="elenco"]'); await att(300);
  v('in elenco la riga delle colonne sparisce', await pg.evaluate(() => S.imp.libVista === 'elenco' && !document.querySelector('#foglio [data-a="vistaCol"]')));
  await pg.click('#foglio [data-a="vistaOrdL"][data-k="titolo"]'); await att(300);
  v('ordine dei libri e direzione', await pg.evaluate(() => S.imp.libOrd.k === 'titolo' && !!document.querySelector('#foglio [data-a="vistaDirL"]')));
  await pg.evaluate(() => chiudiFoglio()); await att(300);
  // musica
  await pg.evaluate(() => { S.imp.sezione = 'musica'; M.brani = M.brani || []; vaiScheda('libreria'); }); await att(500);
  await pg.evaluate(() => AZ.vista()); await att(400);
  v('musica: colonne e schede della libreria', await pg.evaluate(() => !!document.querySelector('#foglio [data-a="vistaCol"]') && !!document.querySelector('#foglio [data-a="musSchede"]')));
  await pg.evaluate(() => chiudiFoglio()); await att(300);
  v('nessun errore di pagina', !err.length, err);
  console.log(ok ? 'TUTTO OK' : 'QUALCOSA NON VA');
  await b.close(); process.exit(ok ? 0 : 1);
})();
