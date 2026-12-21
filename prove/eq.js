// Equalizzatore: curve pronte e proprie, bande, una curva per tipo di ascolto, invio al lettore nativo, riavvio.
// Uso: NODE_PATH=/tmp/pw/node_modules node prove/eq.js
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ locale: 'it-IT', viewport: { width: 360, height: 800 }, hasTouch: true });
  const pg = await ctx.newPage(); await pg.addInitScript(() => localStorage.setItem('sintonia-avvio', '1'));
  const err = []; pg.on('pageerror', e => err.push(e.message));
  let ok = true; const v = (n, c, x) => { console.log((c ? 'OK   ' : 'NO   ') + n + (!c && x !== undefined ? '  → ' + JSON.stringify(x) : '')); ok = ok && c; };
  const foto = n => process.env.FOTO ? pg.screenshot({ path: process.env.FOTO + '/' + n + '.png' }) : null;
  await pg.goto('http://127.0.0.1:8765/www/index.html'); await pg.waitForTimeout(500);
  v('all\'avvio il lettore riceve le tre curve spente', await pg.evaluate(() => JSON.stringify(window._eq) === '{"musica":"","parlato":"","radio":""}'), await pg.evaluate(() => window._eq));
  await pg.evaluate(() => vaiScheda('altro')); await pg.waitForTimeout(200); await pg.click('#vista [data-a="eqApri"]'); await pg.waitForTimeout(400); await foto('eq-spento');
  v('dieci bande, spento', await pg.evaluate(() => document.querySelectorAll('#eq input').length === 10 && document.querySelector('#eq').classList.contains('spento')));
  await pg.click('[data-a="eqTipo"][data-v="musica"]'); await pg.click('[data-a="eqCurva"][data-v="1"]'); await pg.waitForTimeout(150); await foto('eq-bassi');
  v('una curva pronta accende solo quel tipo', await pg.evaluate(() => _eq.musica === '6,5,4,2,0,0,0,0,0,0' && _eq.parlato === '' && !eqDi('parlato').on));
  const r = await pg.locator('#eq [data-eq="7"]').boundingBox();
  await pg.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await pg.mouse.down(); await pg.mouse.move(r.x + r.width / 2, r.y + 30, { steps: 5 }); await pg.mouse.up(); await pg.waitForTimeout(200);
  const g = await pg.evaluate(() => eqDi('musica').g);
  v('trascinare una banda verso l\'alto la alza, le altre restano', g[7] > 5 && g[0] === 6 && g[8] === 0 && await pg.evaluate(() => _eq.musica === eqDi('musica').g.join(',')), g);
  await foto('eq-mia');
  await pg.click('[data-a="eqSalva"]'); await pg.waitForTimeout(300); await pg.fill('#campo-t', 'Cuffie <b>'); await pg.click('[data-a="testoOk"]'); await pg.waitForTimeout(400);
  v('curva salvata col suo nome', await pg.evaluate(() => S.imp.eqMie.length === 1 && [...document.querySelectorAll('.eq-c .chip.on')].map(x => x.textContent).join() === 'Cuffie <b>'));
  await pg.click('[data-a="eqTipo"][data-v="radio"]'); await pg.click('[data-a="eqCurva"][data-v="m0"]'); await pg.click('[data-a="eqOn"]'); await pg.waitForTimeout(100);
  v('spenta: la curva resta, il suono torna originale', await pg.evaluate(() => _eq.radio === '' && eqDi('radio').g[0] === 6 && !eqDi('radio').on));
  v('niente fuori dallo schermo a 360 px', await pg.evaluate(() => document.querySelector('#vista').scrollWidth <= document.querySelector('#vista').clientWidth));
  v('curva disegnata = somma delle bande', await pg.evaluate(() => Math.abs(eqRisposta([0, 0, 0, 0, 0, 6, 0, 0, 0, 0], 1000) - 6) < .01 && Math.abs(eqRisposta([0, 0, 0, 0, 0, 6, 0, 0, 0, 0], 60)) < .1));
  await pg.waitForTimeout(500); await pg.reload(); await pg.waitForTimeout(700);
  v('dopo il riavvio le curve tornano al lettore', await pg.evaluate(() => _eq.musica.startsWith('6,5,4') && _eq.radio === '' && S.imp.eqMie[0].nome === 'Cuffie <b>'), await pg.evaluate(() => _eq));
  await pg.evaluate(() => { vaiScheda('altro'); AZ.eqApri(); V.eq = 'radio'; AZ.eqCurva({ dataset: { v: 'm0' } }); }); await pg.waitForTimeout(300); await pg.click('[data-a="eqElimina"]');
  v('curva propria eliminata', await pg.evaluate(() => !S.imp.eqMie.length && eqDi('radio').on));
  v('nessun errore', !err.length, err);
  await b.close(); process.exit(ok ? 0 : 1);
})();
