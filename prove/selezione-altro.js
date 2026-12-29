// Menu "Altro" della selezione delle puntate: solo le voci che valgono per le puntate scelte (2026-12-16:
// "Togli dall'archivio" compariva anche su puntate non archiviate).
// Uso: NODE_PATH=/tmp/pw/node_modules node prove/selezione-altro.js
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ locale: 'it-IT', viewport: { width: 390, height: 844 } });
  const pg = await ctx.newPage(); await pg.addInitScript(() => localStorage.setItem('sintonia-avvio', '1'));
  const err = []; pg.on('pageerror', e => err.push(e.message));
  let ok = true; const v = (n, c, x) => { console.log((c ? 'OK   ' : 'NO   ') + n + (!c && x !== undefined ? '  → ' + JSON.stringify(x) : '')); ok = ok && c; };
  await pg.goto('http://127.0.0.1:8765/www/index.html');
  await pg.setInputFiles('#file', path.resolve(__dirname, 'dati/prova.opml'));
  await pg.waitForSelector('text=Importazione finita', { timeout: 20000 });
  const voci = (prep) => pg.evaluate(async (prep) => {
    nascondiFoglio(); STRATI = []; foglioAperto = false;
    const p = Object.keys(S.podcast)[0], l = S.ep[p];
    l.forEach(e => { e.ascoltata = false; e.archiviata = false; e.file = ''; delete S.dl[e.id]; });
    if (prep === 'arch') l[0].archiviata = true;
    if (prep === 'asc') l[0].ascoltata = true;
    if (prep === 'file') l[0].file = '/dati/a.mp3';
    V.selEp = { ids: {}, ultimo: null }; V.selEp.ids[l[0].id] = 1; V.selEp.ids[l[1].id] = 1;
    AZ.selEpAltro();
    await new Promise(r => setTimeout(r, 350));
    const f = document.querySelector('#foglio');
    const aperto = foglioAperto;
    const t = aperto ? [...f.querySelectorAll('.menu-v button')].map(x => x.dataset.a) : [];
    return { aperto, t, toast: (document.querySelector('#toast') || {}).textContent || '' };
  }, prep);
  let r = await voci('');
  v('puntate qualsiasi: Dopo questa e playlist', r.t.join() === 'selEpDopo,selEpPlaylist', r);
  r = await voci('arch');
  v('archiviata: anche Togli dall\'archivio', r.t.join() === 'selEpDopo,selEpPlaylist,selEpDisarchivia', r);
  r = await voci('asc');
  v('ascoltata: anche Segna da ascoltare', r.t.join() === 'selEpDopo,selEpPlaylist,selEpDaAscoltare', r);
  r = await voci('file');
  v('scaricata: anche Elimina file', r.t.join() === 'selEpDopo,selEpPlaylist,selEpElimina', r);
  // solo la puntata in ascolto (schermata del 2026-12-27: "Nessun'altra azione")
  let x = await pg.evaluate(async () => {
    const att = ms => new Promise(r => setTimeout(r, ms)), l = S.ep[Object.keys(S.podcast)[0]], scegli = a => { V.selEp = { ids: {}, ultimo: null }; a.forEach(e => { V.selEp.ids[e.id] = 1; }); };
    const voci = () => [...document.querySelectorAll('#foglio .menu-v button')].map(b => b.dataset.a), o = {};
    if (foglioAperto) { await chiudiFoglio(); await att(350); }
    l.forEach(e => { e.file = ''; }); S.corrente = l[0].id; S.coda = [l[3].id];
    scegli([l[0]]); AZ.selEpAltro(); await att(350); o.corrente = voci(); await chiudiFoglio(); await att(350);
    scegli([l[0], l[1], l[2]]); const ord = puntateSel().map(e => e.id).filter(i => i !== S.corrente);
    AZ.selEpAltro(); await att(350); AZ.selEpDopo(); await att(500); o.coda = S.coda.join() === ord.concat(l[3].id).join(); o.fine = !V.selEp;
    plAssicura(); const id = plCrea('Lista A', 'manuale'); S.plP[id].eps = [l[1].id];
    scegli([l[1], l[2]]); AZ.selEpAltro(); await att(350); AZ.selEpPlaylist(); await att(700); o.pl = voci();
    document.querySelector('[data-a="selEpPlaylistV"][data-id="' + id + '"]').click(); await att(600); o.n = S.plP[id].eps.length; o.fine2 = !V.selEp;
    scegli([l[1], l[2]]); AZ.selEpAltro(); await att(350); AZ.selEpPlaylist(); await att(700); AZ.selEpPlaylistN(); await att(700);
    return o;
  });
  v('puntata in ascolto: resta la playlist', x.corrente.join() === 'selEpPlaylist', x);
  v('Dopo questa: in ordine, davanti alla coda', x.coda && x.fine, x);
  v('playlist: aggiunte senza doppioni', x.pl.join().indexOf('selEpPlaylistV') === 0 && x.n === 2 && x.fine2, x);
  await pg.fill('#foglio input', 'Lista B'); await pg.click('#foglio .btn:not(.l)'); await pg.waitForTimeout(700);
  x = await pg.evaluate(() => { const id = S.plOrd.find(i => S.plP[i].nome === 'Lista B'); return { n: id && S.plP[id].eps.length, sel: !!V.selEp }; });
  v('playlist nuova con tutte le puntate scelte', x.n === 2 && !x.sel, x);
  v('nessun errore di pagina', !err.length, err);
  console.log(ok ? 'TUTTO OK' : 'QUALCOSA NON VA');
  await b.close(); process.exit(ok ? 0 : 1);
})();
