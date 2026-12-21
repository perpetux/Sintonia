// Preferiti dei podcast: cuore nella pagina, elenco di scelta, feed in Novità, regola delle playlist, Android Auto, riavvio.
// Uso: NODE_PATH=/tmp/pw/node_modules node prove/feed.js
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ locale: 'it-IT', viewport: { width: 360, height: 800 } });
  const pg = await ctx.newPage(); await pg.addInitScript(() => localStorage.setItem('sintonia-avvio', '1'));
  const err = []; pg.on('pageerror', e => err.push(e.message));
  let ok = true; const v = (n, c, x) => { console.log((c ? 'OK   ' : 'NO   ') + n + (!c && x !== undefined ? '  → ' + JSON.stringify(x) : '')); ok = ok && c; };
  const foto = n => process.env.FOTO ? pg.screenshot({ path: process.env.FOTO + '/' + n + '.png' }) : null;
  await pg.goto('http://127.0.0.1:8765/www/index.html');
  await pg.setInputFiles('#file', path.resolve(__dirname, 'dati/prova.opml'));
  await pg.waitForSelector('text=Importazione finita', { timeout: 20000 });
  const ps = await pg.evaluate(() => {
    nascondiFoglio(); STRATI = []; foglioAperto = false; Lettore.carica = () => Promise.resolve();
    const ps = ordinePodcast();
    ps.slice(0, 3).forEach((p, i) => [0, 1].forEach(k => Object.assign(S.ep[p][k], { nuova: true, ascoltata: false, data: Date.now() - (i * 2 + k + 1) * 36e5 })));
    vaiScheda('novita'); render(); return ps;
  });
  await pg.click('[data-a="filtroNov"][data-v="pref"]'); await pg.waitForTimeout(200); await foto('feed-vuoto');
  v('senza preferiti: un tasto per sceglierli', await pg.isVisible('#vista [data-a="prefScegli"]') && !(await pg.locator('#vista [data-a="ep"]').count()));
  await pg.click('#vista [data-a="prefScegli"]'); await pg.waitForTimeout(400);
  await pg.click(`[data-a="prefV"][data-id="${ps[1]}"]`); await pg.waitForTimeout(150); await foto('feed-scelta');
  v('scelto dall\'elenco', await pg.evaluate(p => podPref(p) && pidsPref().length === 1, ps[1]));
  await pg.evaluate(() => { V.pila = []; STRATI = []; render(); apri({ tipo: 'podcast', id: ordinePodcast()[2] }); }); await pg.waitForTimeout(400);
  await pg.click('[data-a="prefCuore"]'); await pg.waitForTimeout(200); await foto('feed-podcast');
  v('cuore nella pagina del podcast', await pg.evaluate(p => podPref(p), ps[2]) && await pg.isVisible('.cuore-p.on'));
  v('niente fuori dallo schermo a 360 px', await pg.evaluate(() => document.querySelector('#vista').scrollWidth <= document.querySelector('#vista').clientWidth));
  await pg.evaluate(() => { V.pila = []; STRATI = []; vaiScheda('novita'); }); await pg.waitForTimeout(400); await foto('feed');
  const f = await pg.evaluate(() => ({ on: filtroNov(), ids: puntateNov('pref').map(e => e.pid), date: puntateNov('pref').map(e => e.data), righe: document.querySelectorAll('#vista .riga').length }));
  v('feed: solo i preferiti, dalla più recente', f.on === 'pref' && f.ids.length === 4 && f.ids.every(p => p === ps[1] || p === ps[2]) && f.date.every((d, i) => !i || d <= f.date[i - 1]) && f.righe === 4, f);
  // esce una puntata nuova: entra da sola
  const n = await pg.evaluate(p => { const e = { ...S.ep[p][0], guid: 'uscita', titolo: 'Appena uscita', data: Date.now(), dur: 900 }; const a = unisciPuntate(p, S.ep[p].concat([e]).map(x => ({ ...x })), false); render(); return [a.length, puntateNov('pref')[0].titolo]; }, ps[1]);
  v('la puntata appena uscita entra da sola in cima', n[0] === 1 && n[1] === 'Appena uscita', n);
  const pl = await pg.evaluate(() => { plAssicura(); const id = plCrea('Dei preferiti', 'regole', { pref: true }); apri({ tipo: 'plPod', id }); return plPuntate(id).every(e => podPref(e.pid)) && plPuntate(id).length > 0 && plRiassunto(S.plP[id].r)[0] === 'Preferiti'; });
  await pg.waitForTimeout(400); await foto('feed-playlist');
  v('playlist intelligente dei preferiti', pl && await pg.isVisible('[data-a="plPref"] .int.on') && !(await pg.locator('[data-a="plPodV"]').count()));
  const au = await pg.evaluate(() => { autoUltimo = ''; scriviAutoOra(); return window._auto; });
  v('Android Auto: preferite e in evidenza', au.preferite.length === 5 && au.preferiti.length === 2 && au.preferite.every(i => au.evidenza.includes(i) && au.ep[i]) && !au.avvisate.length, [au.preferite.length, au.evidenza.length]);
  await pg.evaluate(() => { V.pila = []; STRATI = []; vaiScheda('novita'); render(); }); await pg.waitForTimeout(300);
  await pg.click('[data-a="prefSuona"]');
  v('Riproduci: la prima suona, le altre in coda', await pg.evaluate(() => puntata(S.corrente).titolo === 'Appena uscita' && S.coda.length === 4));
  await pg.evaluate(() => { archiviaLista(puntateNov('pref')); });
  v('archiviate: escono dal feed, gli altri podcast restano', await pg.evaluate(() => !nuovePref().length && tutteNuove().length === 2), await pg.evaluate(() => tutteNuove().length));
  await pg.waitForTimeout(1500); await pg.reload(); await pg.waitForTimeout(1500);
  v('dopo il riavvio restano preferiti e filtro', await pg.evaluate(() => pidsPref().length === 2 && filtroNov() === 'pref'));
  v('nessun errore di pagina', !err.length, err);
  console.log(ok ? 'TUTTO OK' : 'QUALCOSA NON VA');
  await b.close(); process.exit(ok ? 0 : 1);
})();
