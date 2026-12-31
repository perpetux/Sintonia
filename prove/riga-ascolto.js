// La riga della puntata nella lista segue il lettore: tempo che manca, barra, durata vera, puntata finita e riascoltata.
// Uso: NODE_PATH=/tmp/pw/node_modules node prove/riga-ascolto.js
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium', args: ['--no-sandbox'] });
  const pg = await (await b.newContext({ locale: 'it-IT' })).newPage(); await pg.addInitScript(() => localStorage.setItem('sintonia-avvio', '1'));
  const err = []; pg.on('pageerror', e => err.push(e.message));
  let ok = true; const v = (n, c, x) => { console.log((c ? 'OK   ' : 'NO   ') + n + (!c && x !== undefined ? '  → ' + JSON.stringify(x) : '')); ok = ok && c; };
  await pg.goto('http://127.0.0.1:' + (process.env.PORTA || 8765) + '/www/index.html');
  await pg.setInputFiles('#file', path.resolve(__dirname, 'dati/prova.opml'));
  await pg.waitForSelector('text=Importazione finita', { timeout: 20000 });
  const id = await pg.evaluate(() => {
    nascondiFoglio(); STRATI = []; foglioAperto = false;
    window._car = []; Lettore.carica = o => { window._car.push(o.pos); return Promise.resolve(); };
    Lettore.play = () => { window._play = (window._play || 0) + 1; return Promise.resolve(); };
    const e = S.ep[Object.keys(S.ep)[0]][1]; e.dur = 660; e.pos = 655; V.filtroEp = 'tutte'; apri({ tipo: 'podcast', id: e.pid }); ascolta(e.id); return e.id;
  });
  await pg.waitForTimeout(400);
  const riga = () => pg.evaluate(id => { const r = document.querySelector('#vista .riga[data-ek="' + id + '"]'), p = r.querySelector('.prog i'); return { t: r.querySelector('.t > span').textContent, w: p ? parseFloat(p.style.width) : null }; }, id);
  const stato = (pos, o) => pg.evaluate(([id, pos, o]) => Lettore._emetti('stato', Object.assign({ pronto: true, id, pos, dur: 761, playing: true, vuole: true }, o)), [id, pos, o || {}]);
  let r = await riga(); v('partenza: barra quasi piena', r.w > 99, r);
  await stato(14); r = await riga(); v('riportata a 0:14: barra al 2% e -12 min', Math.abs(r.w - 14 / 761 * 100) < .1 && /−12 min/.test(r.t), r);
  await stato(380); r = await riga(); v('a metà: barra al 50%', Math.abs(r.w - 380 / 761 * 100) < .1, r);
  await stato(2); r = await riga(); v('all\'inizio: niente barra', r.w === null, r);
  v('aggiornando il feed resta la durata vera', await pg.evaluate(id => { const e = puntata(id), l = S.ep[e.pid].map(x => Object.assign({}, x, { dur: 660 })); unisciPuntate(e.pid, l, false); return puntata(id).dur === 761; }, id));
  await stato(760);
  await pg.evaluate(id => { S.coda = []; S.imp.fineCoda = 'ferma'; Lettore._emetti('fine', { id }); }, id); await pg.waitForTimeout(300);
  await stato(761, { playing: false, vuole: true, finito: true });
  v('finita: uno stato in ritardo non rimette la posizione', await pg.evaluate(id => puntata(id).ascoltata && puntata(id).pos === 0, id), await pg.evaluate(id => [puntata(id).ascoltata, puntata(id).pos], id));
  await pg.evaluate(id => { window._car = []; AZ.playEp({ dataset: { id } }); }, id); await pg.waitForTimeout(200);
  v('riascoltata dalla lista: ricaricata da capo', await pg.evaluate(id => !puntata(id).ascoltata && window._car.length === 1 && window._car[0] < 5, id), await pg.evaluate(() => window._car));
  v('nessun errore di pagina', !err.length, err);
  console.log(ok ? 'TUTTO OK' : 'QUALCOSA NON VA');
  await b.close(); process.exit(ok ? 0 : 1);
})();
