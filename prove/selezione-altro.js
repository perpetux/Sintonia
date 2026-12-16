// Menu "Altro" della selezione delle puntate: solo le voci che valgono per le puntate scelte (Salvo, 2026-12-16:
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
  v('niente da fare: nessun menu', !r.aperto && /altra azione/.test(r.toast), r);
  r = await voci('arch');
  v('archiviata: solo Togli dall\'archivio', r.t.join() === 'selEpDisarchivia', r);
  r = await voci('asc');
  v('ascoltata: solo Segna da ascoltare', r.t.join() === 'selEpDaAscoltare', r);
  r = await voci('file');
  v('scaricata: solo Elimina file', r.t.join() === 'selEpElimina', r);
  v('nessun errore di pagina', !err.length, err);
  console.log(ok ? 'TUTTO OK' : 'QUALCOSA NON VA');
  await b.close(); process.exit(ok ? 0 : 1);
})();
