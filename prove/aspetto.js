// Colore della copertina (lettore e testate), testate grandi, copertine delle playlist,
// avvisi che non coprono i tasti, scheda accesa nelle pagine interne.
// Uso: PORTA=8765 NODE_PATH=/tmp/pw/node_modules node prove/aspetto.js [cartella-schermate]
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium', args: ['--no-sandbox'] });
  let ok = true; const err = [], v = (n, c, x) => { console.log((c ? 'OK   ' : 'NO   ') + n + (!c && x !== undefined ? '  → ' + JSON.stringify(x) : '')); ok = ok && !!c; };
  for (const tema of ['chiaro', 'scuro']) {
    const pg = await (await b.newContext({ locale: 'it-IT', viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true })).newPage(); pg.on('pageerror', e => err.push(e.message));
    await pg.addInitScript(() => { localStorage.setItem('sintonia-avvio', '1'); window._musicaPermesso = true;
      window._cop = n => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect width="200" height="200" fill="hsl(${n * 67 % 360},70%,42%)"/></svg>`); });
    await pg.goto('http://127.0.0.1:' + (process.env.PORTA || 8765) + '/www/index.html');
    await pg.setInputFiles('#file', path.resolve(__dirname, 'dati/prova.opml')); await pg.waitForSelector('text=Importazione finita', { timeout: 20000 });
    await pg.evaluate(t => { nascondiFoglio(); STRATI = []; foglioAperto = false; S.imp.tema = t; document.documentElement.dataset.tema = t; plAssicura(); V.scheda = 'altro'; V.pila = [{ tipo: 'playlist' }]; render(); }, tema);
    const att = ms => pg.waitForTimeout(ms), foto = n => process.argv[2] ? pg.screenshot({ path: path.join(process.argv[2], 'asp-' + tema + '-' + n + '.png') }) : null;
    await att(500); await foto('playlist');
    v(tema + ': playlist con le copertine dei podcast', await pg.evaluate(() => !!document.querySelector('.riga[data-a="plApri"] .mosaico .cop') && !!mosaico(['a']) && mosaico([]) === ''));
    v(tema + ': pagina interna, resta accesa la scheda di partenza', await pg.evaluate(() => document.querySelector('#schede .on').dataset.v === 'altro'));
    const c = await pg.evaluate(() => { const L = s => lumT(s.match(/\d+/g).map(Number)), ink = document.documentElement.dataset.tema === 'scuro' ? 'rgb(241,234,221)' : 'rgb(31,28,24)', o = [];
      for (const r of [0, 90, 170, 255]) for (const g of [0, 90, 170, 255]) for (const b of [0, 90, 170, 255]) sfumaT([r, g, b].join(',')).forEach(x => { const a = L(x), t = L(ink); o.push((Math.max(a, t) + .05) / (Math.min(a, t) + .05)); }); return Math.min(...o); });
    v(tema + ': testo leggibile su ogni tinta (7:1)', c >= 6.9, c);
    await pg.evaluate(() => { V.pila = []; S.imp.sezione = 'musica'; vaiScheda('libreria'); }); await att(500);
    await pg.evaluate(() => { ['101', '102', '103'].forEach((k, i) => { M.cop[k] = _cop(i + 1); }); apriM('album', '101'); }); await att(900); await foto('album');
    const tinta = s => pg.evaluate(s => getComputedStyle(document.querySelector(s)).getPropertyValue('--ta'), s), base = tema === 'scuro' ? 'rgb(23, 21, 18)' : 'rgb(244, 239, 230)';
    const al = await pg.evaluate(() => ({ num: document.querySelectorAll('.riga .mus-n').length, nome: +getComputedStyle(document.querySelector('.testa-sotto h1')).opacity }));
    v(tema + ': album con testata grande e brani numerati', al.num === 5 && await pg.evaluate(() => !!document.querySelector('.hero .cop img')), al);
    const ta = await tinta('.pagina'); v(tema + ': testata col colore della copertina', ta !== base, ta);
    await pg.setViewportSize({ width: 390, height: 480 }); await pg.evaluate(() => { vista.scrollTop = 380; }); await att(400);
    v(tema + ': il nome passa nella barra in alto solo dopo la testata', al.nome === 0 && await pg.evaluate(() => +getComputedStyle(document.querySelector('.testa-sotto h1')).opacity === 1));
    await pg.setViewportSize({ width: 390, height: 800 });
    await pg.evaluate(() => apriM('artista', kArtista('Artista A'))); await att(900); await foto('artista');
    v(tema + ': artista con testata tonda', await pg.evaluate(() => !!document.querySelector('.hero.art .cop') && !document.querySelector('#vista').classList.contains('oltre')));
    await pg.evaluate(() => { document.querySelector('.riga.mus').click(); }); await att(400);
    await pg.evaluate(() => { AZ.apriLettore(); renderLettore(); }); await att(1000);
    const t1 = await tinta('#lettore'); await pg.evaluate(() => { suonaMusica(M.album['102'].brani, 0, {}); toast('Aggiunto a Mi piace'); renderLettore(); }); await att(180);
    const t2 = await tinta('#lettore'); await att(900); const t3 = await tinta('#lettore'); await foto('lettore');
    v(tema + ': lettore, il colore sfuma da un brano all\'altro', t1 !== base && t1 !== t3 && t2 !== t3 && t2 !== base, [t1, t2, t3]);
    v(tema + ': avviso nel lettore, nessun tasto coperto', await pg.evaluate(() => { const t = document.querySelector('#toast').getBoundingClientRect(); return document.querySelector('#toast').classList.contains('on') && [...document.querySelectorAll('#lettore button, #lt-barra')].every(b => { const r = b.getBoundingClientRect(); return r.bottom <= t.top || r.top >= t.bottom; }); }));
    await pg.context().close();
  }
  v('nessun errore', !err.length, err);
  console.log(ok ? 'TUTTO OK' : 'ERRORI'); await b.close(); process.exit(ok ? 0 : 1);
})();
