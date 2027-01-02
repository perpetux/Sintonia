// "Finito" in ritardo: un evento di un libro, di una radio o di un'altra puntata non segna come ascoltata quella in ascolto.
// Uso: NODE_PATH=/tmp/pw/node_modules node prove/fine.js
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium', args: ['--no-sandbox'] });
  const pg = await (await b.newContext({ locale: 'it-IT' })).newPage(); await pg.addInitScript(() => localStorage.setItem('sintonia-avvio', '1'));
  const err = []; pg.on('pageerror', e => err.push(e.message));
  let ok = true; const v = (n, c, x) => { console.log((c ? 'OK   ' : 'NO   ') + n + (!c && x !== undefined ? '  → ' + JSON.stringify(x) : '')); ok = ok && c; };
  await pg.goto('http://127.0.0.1:8765/www/index.html');
  await pg.setInputFiles('#file', path.resolve(__dirname, 'dati/prova.opml'));
  await pg.waitForSelector('text=Importazione finita', { timeout: 20000 });
  const id = await pg.evaluate(() => { nascondiFoglio(); STRATI = []; foglioAperto = false; Lettore.carica = () => Promise.resolve(); const e = S.ep[Object.keys(S.ep)[0]][1]; ascolta(e.id); return e.id; });
  for (const x of ['bA:1', 'rA', 'm12', 'eAltra']) {
    await pg.evaluate(x => Lettore._emetti('fine', { id: x }), x); await pg.waitForTimeout(150);
    v('"finito" di ' + x + ': la puntata in ascolto resta', await pg.evaluate(id => S.corrente === id && !puntata(id).ascoltata, id));
  }
  await pg.evaluate(id => { const e = puntata(id); e.dur = 1200; e.pos = 0; Lettore._emetti('fine', { id }); }, id); await pg.waitForTimeout(200);
  v('"finito" spurio a 0:00 di 20 minuti: ignorato', await pg.evaluate(id => S.corrente === id && !puntata(id).ascoltata, id));
  await pg.evaluate(id => { const e = puntata(id); e.pos = 1190; Lettore._emetti('fine', { id }); }, id); await pg.waitForTimeout(300);
  v('"finito" della puntata in ascolto: segnata come ascoltata', await pg.evaluate(id => puntata(id).ascoltata, id));
  // durata stimata troppo lunga (streaming): conta la fine vera del lettore
  const altra = await pg.evaluate(() => { S.coda = []; S.imp.fineCoda = 'ferma'; const e = S.ep[Object.keys(S.ep)[0]].find(x => !x.ascoltata); ascolta(e.id); e.dur = 1200; e.pos = 1000; window._st = Lettore.stato; Lettore.stato = () => Promise.resolve({ pronto: true, id: e.id, pos: 1000, finito: true }); Lettore._emetti('fine', { id: e.id }); return e.id; }); await pg.waitForTimeout(200);
  v('fine vera a 200 s dalla durata stimata: ascoltata', await pg.evaluate(id => puntata(id).ascoltata, altra));
  const r = await pg.evaluate(async () => {
    const l = S.ep[Object.keys(S.ep)[0]], a = l[0], b = l[1]; [a, b].forEach(e => { e.ascoltata = false; e.pos = 0; });
    ascolta(a.id); a.dur = 1200; a.durV = true; a.pos = 1180; ascolta(b.id); const quasi = a.ascoltata && !S.coda.includes(a.id);
    a.ascoltata = false; a.pos = 600; a.durV = true; b.pos = 0; ascolta(a.id); a.pos = 600; ascolta(b.id); const meta = !a.ascoltata && S.coda[0] === a.id;
    // il servizio passa da solo da b ad a
    S.coda = []; window._finiteNative = [b.id]; const st = { pronto: true, id: a.id, pos: 605, dur: 1200, playing: true, vuole: true };
    Lettore.stato = () => Promise.resolve(st); Lettore._emetti('stato', st); const subito = S.corrente === b.id;
    await new Promise(f => setTimeout(f, 3400)); return { quasi, meta, subito, corrente: S.corrente === a.id, finita: b.ascoltata };
  });
  v('lasciata a 20 s dalla fine: ascoltata e fuori dalla coda', r.quasi, r);
  v('lasciata a metà: resta da ascoltare, in cima alla coda', r.meta, r);
  v('il servizio passa alla seguente: l\'app lo segue e segna la finita', r.subito && r.corrente && r.finita, r);
  v('nessun errore di pagina', !err.length, err);
  console.log(ok ? 'TUTTO OK' : 'QUALCOSA NON VA');
  await b.close(); process.exit(ok ? 0 : 1);
})();
