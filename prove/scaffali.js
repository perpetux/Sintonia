// Audiolibri a sezioni (Home a scaffali, Libreria, Serie, Autori) e pagine di libro, serie e autore.
// Uso: NODE_PATH=/tmp/pw/node_modules node prove/scaffali.js [cartella-schermate]
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium', args: ['--no-sandbox'] });
  const pg = await (await b.newContext({ locale: 'it-IT', viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })).newPage();
  await pg.addInitScript(() => localStorage.setItem('sintonia-avvio', '1'));
  const err = []; pg.on('pageerror', e => err.push(e.message));
  let ok = true; const v = (n, c, x) => { console.log((c ? 'OK   ' : 'NO   ') + n + (!c && x !== undefined ? '  → ' + JSON.stringify(x) : '')); ok = ok && c; };
  const foto = n => process.argv[2] ? pg.screenshot({ path: path.join(process.argv[2], 'scaff-' + n + '.png') }) : null;
  const att = (ms = 300) => pg.waitForTimeout(ms);
  const clic = sel => pg.evaluate(s => { const e = document.querySelector(s); if (!e) throw new Error('manca ' + s); e.click(); }, sel);
  const testi = sel => pg.evaluate(s => [...document.querySelectorAll(s)].map(x => x.textContent.trim()), sel);
  // catalogo di Audible finto: sinossi per "Un inverno a Lisbona", niente per gli altri (poi Google Books, anche finto)
  const chieste = [];
  await pg.route(/api\.audible\.|googleapis\.com/, r => {
    const u = r.request().url(); chieste.push(u);
    const j = o => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(o) });
    if (/audible/.test(u)) return j({ products: /inverno/i.test(decodeURIComponent(u)) ? [{ asin: 'B0TEST0001', title: 'Un inverno a Lisbona', authors: [{ name: 'Autore C' }], narrators: [{ name: 'Voce N' }], release_date: '2021-03-01', language: 'italian', publisher_summary: '<p><b>Un inverno</b> sul fiume.<br/>Seconda riga.</p>' }] : [] });
    return j({ items: /mappe/i.test(decodeURIComponent(u)) ? [{ volumeInfo: { title: 'Le mappe di vetro', description: 'Sinossi da Google.' } }] : [] });
  });
  await pg.goto('http://127.0.0.1:8765/www/index.html'); await att(800);
  await pg.evaluate(() => {
    const L = (id, t, a, serie, parte, g, extra) => Object.assign({ id, src: 'tel', titolo: t, autore: a, serie, parte, file: [{ uri: 'x' + id, nome: t + '.mp3', dur: 3600, cap: [{ t: 0, n: 'Inizio' }, { t: 1800, n: 'Secondo' }] }], pos: { i: 0, t: g === 'corrente' ? 1900 : 0 }, gruppo: g || 'nuovo', aggiunto: 0, ultimo: 0, segni: [] }, extra);
    S.cartLibri = [{ uri: 'content://A', nome: 'Audiolibri', modo: 'cartelle' }];
    S.libri = {
      b1: L('b1', 'Il faro di Nebbia', 'Autore A', 'Saga del Nord', '1', 'finito', { ultimo: 50, aggiunto: 1 }),
      b2: L('b2', 'Le mappe di vetro', 'Autore A', 'Saga del Nord', '2', 'nuovo', { aggiunto: 2 }),
      b3: L('b3', 'La notte dei corvi', 'Autore A', 'Saga del Nord', '3', 'nuovo', { aggiunto: 3 }),
      b4: L('b4', 'Un inverno a Lisbona', 'Autore C', '', '', 'corrente', { ultimo: 99, aggiunto: 4 }),
      b5: L('b5', 'Le voci del pozzo', 'Autore A', '', '', 'nuovo', { aggiunto: 9 }),
      b6: L('b6', 'Mappe di vetro 4', 'Autore B', '', '', 'nuovo', { aggiunto: 5 })
    };
    S.imp.sezione = 'libri'; S.imp.libSez = null; vaiScheda('libreria');
  });
  await att(500); await foto('1-home');
  v('sezioni: Home, Libreria, Serie, Autori (Home all\'inizio)', JSON.stringify(await testi('.sez-l button')) === '["Home","Libreria","Serie","Autori"]' && (await testi('.sez-l .on'))[0] === 'Home', await testi('.sez-l button'));
  v('Home: continua ad ascoltare col libro in ascolto', /Un inverno a Lisbona/.test((await testi('.lib-eroe b'))[0] || ''));
  const scaffali = await testi('.scaff h3');
  v('scaffali: Continua la serie, Aggiunti di recente, Serie, Ascolta di nuovo', ['Continua la serie', 'Aggiunti di recente', 'Serie', 'Ascolta di nuovo'].every(x => scaffali.some(y => y.indexOf(x) === 0)), scaffali);
  v('continua la serie: il libro 2 dopo il primo finito, col numero', await pg.evaluate(() => { const s = [...document.querySelectorAll('.scaff')].find(x => /^Continua la serie/.test(x.querySelector('h3').textContent)); return s && /Le mappe di vetro/.test(s.textContent) && s.querySelector('.num-s').textContent === '2'; }));
  v('aggiunti di recente: dal più nuovo', (await pg.evaluate(() => { const s = [...document.querySelectorAll('.scaff')].find(x => /^Aggiunti/.test(x.querySelector('h3').textContent)); return [...s.querySelectorAll('.sc-l b')].map(x => x.textContent); }))[0] === 'Le voci del pozzo');
  // Serie
  await clic('.sez-l [data-v="serie"]'); await att(300); await foto('2-serie');
  v('sezione Serie: la serie con le copertine impilate', await pg.evaluate(() => document.querySelectorAll('.gr-s .sc-s').length === 1 && document.querySelectorAll('.gr-s .pila-s .p').length === 3));
  await clic('.gr-s .sc-s'); await att(400); await foto('3-una-serie');
  v('pagina della serie: libri in ordine di numero', JSON.stringify(await testi('.pag-serie .lib-griglia .sc-l b')) === JSON.stringify(['Il faro di Nebbia', 'Le mappe di vetro', 'La notte dei corvi']), await testi('.pag-serie .lib-griglia .sc-l b'));
  const cons = await testi('.pag-serie .lista .voce .t');
  v('consigliati: stesso autore e titolo simile col numero', cons.some(x => /Le voci del pozzo.*stesso autore/.test(x)) && cons.some(x => /Mappe di vetro 4.*titolo simile.*numero 4/.test(x)), cons);
  await clic('[data-a="serieAggiungi"][data-id="b6"]'); await att(300);
  v('aggiunto dai consigliati: numero 4 nella serie', await pg.evaluate(() => S.libri.b6.serie === 'Saga del Nord' && S.libri.b6.parte === '4' && document.querySelectorAll('.pag-serie .lib-griglia .sc-l').length === 4));
  await clic('[data-a="serieModifica"]'); await att(300);
  await clic('[data-a="serieTogli"][data-id="b3"]'); await att(300);
  v('modifica: libro tolto dalla serie e non più consigliato', await pg.evaluate(() => !S.libri.b3.serie && ![...document.querySelectorAll('[data-a="serieAggiungi"]')].some(x => x.dataset.id === 'b3')));
  await clic('[data-a="serieNumero"][data-id="b6"]'); await att(300);
  await pg.evaluate(() => { $('#campo-t').value = '3'; }); await clic('[data-a="testoOk"]').catch(() => pg.evaluate(() => AZ.testoOk && AZ.testoOk())); await att(400);
  v('modifica: numero cambiato', await pg.evaluate(() => S.libri.b6.parte === '3'), await pg.evaluate(() => S.libri.b6.parte));
  await pg.evaluate(() => history.back()); await att(400);
  // Autori
  await clic('.sez-l [data-v="autori"]'); await att(300);
  v('sezione Autori: un cerchio per autore', JSON.stringify(await testi('.gr-a .sc-a b')) === JSON.stringify(['Autore A', 'Autore B', 'Autore C']), await testi('.gr-a .sc-a b'));
  await clic('.gr-a .sc-a'); await att(400); await foto('4-autore');
  v('pagina dell\'autore: serie e libri', await pg.evaluate(() => /Autore A/.test(document.querySelector('.pa-testa h2').textContent) && document.querySelectorAll('.pag-autore .lib-griglia .sc-l').length === 4));
  await pg.evaluate(() => history.back()); await att(400);
  // Libreria e pagina del libro
  await clic('.sez-l [data-v="libreria"]'); await att(300);
  v('sezione Libreria: la griglia di sempre', await pg.evaluate(() => document.querySelectorAll('#vista .lib-c').length >= 5 && !!document.querySelector('#vista .lib-eroe')));
  await clic('#vista .lib-c[data-id="b2"]'); await att(400);
  v('carta → pagina del libro, non iniziato: Ascolta', await pg.evaluate(() => /Le mappe di vetro/.test($('.pl-testa h2').textContent) && /Ascolta/.test($('.pl-tasti .btn').textContent)));
  await pg.evaluate(() => history.back()); await att(300);
  await pg.evaluate(() => apri({ tipo: 'libroL', id: 'b4' })); await att(400); await foto('5-libro');
  v('carta → pagina del libro (non il lettore)', await pg.evaluate(() => !!document.querySelector('.pag-libro') && !lettoreAperto()));
  v('pagina del libro: titolo, autore, Continua col capitolo, capitoli con quello in ascolto', await pg.evaluate(() => /Un inverno a Lisbona/.test($('.pl-testa h2').textContent) && /Continua · Secondo/.test($('.pl-tasti .btn').textContent) && document.querySelector('.pl-cap.ora') && /Secondo/.test($('.pl-cap.ora').textContent)), await pg.evaluate(() => $('.pl-tasti .btn').textContent));
  await att(500);
  v('sinossi da Audible (testo senza html) con voce, anno e fonte', await pg.evaluate(() => { const l = S.libri.b4; return /Un inverno sul fiume\.\nSeconda riga\./.test(l.descr) && l.narr === 'Voce N' && l.anno === '2021' && /Audible/.test(($('.pl-fonte') || {}).textContent || ''); }), await pg.evaluate(() => [S.libri.b4.descr, S.libri.b4.narr]));
  v('il tasto ⋯ sta a destra', await pg.evaluate(() => { const a = $('.pl-su .indietro').getBoundingClientRect(), m = $('.pl-su .tb').getBoundingClientRect(); return m.left - a.right > 150; }));
  await clic('.pl-cap[data-t="0"]'); await att(500);
  v('tocco su un capitolo: ascolto da lì', await pg.evaluate(() => S.libroOra === 'b4' && S.libri.b4.pos.t === 0));
  await clic('.lnk[data-a="autoreApri"]'); await att(400);
  v('autore nella pagina del libro → pagina dell\'autore', await pg.evaluate(() => /Autore C/.test(($('.pa-testa h2') || {}).textContent || '')));
  // fonti: menu nella testata
  await pg.evaluate(() => { history.back(); }); await att(300); await pg.evaluate(() => { history.back(); }); await att(300);
  await pg.evaluate(() => { S.tg = { attivo: true, canali: {} }; S.libri.t1 = { id: 't1', src: 'tg', tg: { chat: '1' }, titolo: 'Libro T', autore: 'Autore T', file: [{ uri: 'tg://1/1', nome: 'a.mp3', dur: 10 }], pos: { i: 0, t: 0 }, gruppo: 'nuovo', aggiunto: 10, ultimo: 0, segni: [] }; render(); }); await att(300);
  v('due fonti: menu nella testata', await pg.evaluate(() => !!document.querySelector('.fonte-l') && !document.querySelector('.lib-fonti')));
  v('uscita da Telegram: i suoi libri spariscono dalla libreria', await pg.evaluate(() => { S.tg.attivo = false; var ok = fontiLibri().indexOf('tg') < 0 && libriVisibili().every(l => l.src !== 'tg'); S.tg.attivo = true; return ok; }));
  await clic('.fonte-l'); await att(400); await clic('#foglio [data-a="libFonteV"][data-v="tg"]'); await att(500);
  v('fonte Telegram: solo i suoi libri', await pg.evaluate(() => /Telegram/.test($('.fonte-l').textContent) && [...document.querySelectorAll('#vista .lib-c b')].map(x => x.textContent).join() === 'Libro T'), await testi('#vista .lib-c b'));
  await pg.evaluate(() => { S.libri.b2.autore = 'Autore A, Utente B - traduttore'; }); await att(100);
  await pg.evaluate(() => apri({ tipo: 'libroL', id: 'b2' })); await att(700);
  v('autore senza il traduttore', await pg.evaluate(() => $('.pl-testa .lnk').textContent === 'Autore A'));
  const cat = await pg.evaluate(async () => {
    window._male = 0; const t = testoDaHtml('<p>Uno<br>due &amp; tre</p><img src="http://127.0.0.1:1/x.png" onerror="_male++"><svg onload="_male++"></svg><p>fine</p>');
    await new Promise(r => setTimeout(r, 400)); return { t, male: window._male, v: testoDaHtml(null) };
  });
  v('testo dei cataloghi: solo testo, niente comandi eseguiti', cat.t === 'Uno\ndue & tre\n\nfine' && cat.male === 0 && cat.v === '', cat);
  v('Audible senza risultato: sinossi da Google Books', await pg.evaluate(() => S.libri.b2.descr === 'Sinossi da Google.' && S.libri.b2.descrDa === 'Google Books'));
  // ritorno dalla pagina del libro: la libreria si rimette com'era (stesso elemento, stessa posizione), senza ridisegnarla
  await pg.evaluate(() => { while (V.pila.length) { V.pila.pop(); } STRATI.length = 0; S.imp.libSez = 'libreria'; S.imp.libFonte = 'tel'; render(); });
  await att(300);
  await pg.evaluate(() => { vista.scrollTop = 120; window._nodoLib = vista.firstElementChild; });
  await clic('#vista .lib-c[data-id="b5"]'); await att(400);
  v('pagina del libro aperta', await pg.evaluate(() => !!document.querySelector('.pag-libro')));
  await pg.evaluate(() => history.back()); await att(400);
  v('indietro: libreria rimessa senza ridisegno, stessa posizione', await pg.evaluate(() => vista.firstElementChild === window._nodoLib && Math.abs(vista.scrollTop - 120) < 2), await pg.evaluate(() => [vista.firstElementChild === window._nodoLib, vista.scrollTop]));
  await clic('#vista .lib-c[data-id="b5"]'); await att(400);
  await pg.evaluate(() => { S.libri.b5.gruppo = 'finito'; history.back(); }); await att(400);
  v('cambiato qualcosa nel frattempo: libreria ridisegnata', await pg.evaluate(() => vista.firstElementChild !== window._nodoLib && !!document.querySelector('#vista .lib-c')));
  v('nessun errore di pagina', !err.length, err);
  console.log(ok ? 'TUTTO OK' : 'QUALCOSA NON VA');
  await b.close(); process.exit(ok ? 0 : 1);
})();
