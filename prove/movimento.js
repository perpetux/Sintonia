// Piccoli movimenti: icone che cambiano dopo un tocco, copertina in volo, cestino, "Rimuovi animazioni". Uso: PORTA=8765 NODE_PATH=/tmp/pw/node_modules node prove/movimento.js [cartella-schermate]
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  let ok = true; const v = (n, c, x) => { console.log((c ? 'OK   ' : 'NO   ') + n + (!c && x !== undefined ? '  → ' + JSON.stringify(x) : '')); ok = ok && !!c; };
  const err = [];
  const apri = async (opz) => {
    const pg = await (await b.newContext(Object.assign({ locale: 'it-IT', viewport: { width: 390, height: 780 } }, opz))).newPage(); pg.on('pageerror', e => err.push(e.message));
    await pg.addInitScript(() => { localStorage.setItem('sintonia-avvio', '1'); window._musicaPermesso = true; });
    await pg.goto('http://127.0.0.1:' + (process.env.PORTA || 8765) + '/www/index.html'); await pg.waitForTimeout(700);
    await pg.evaluate(() => { S.imp.sezione = 'musica'; salvaStato(); vaiScheda('libreria'); }); await pg.waitForTimeout(500);
    await pg.evaluate(() => apriM('album', '101')); await pg.waitForTimeout(500);
    return pg;
  };
  let pg = await apri(); const att = ms => pg.waitForTimeout(ms);
  const foto = n => process.argv[2] ? pg.screenshot({ path: process.argv[2] + '/mov-' + n + '.png' }) : null;
  const ic = s => pg.evaluate(s => { const e = document.querySelector(s + ' svg.ic'); return e ? { n: e.dataset.n, viene: !!e.querySelector('.ico-viene'), via: !!e.querySelector('.ico-via'), gira: !!e.querySelector('.ico-via.gira'), si: !!e.querySelector('.ico-viene.si') } : null; }, s);
  let x = await pg.evaluate(() => { const d = document.createElement('div'); d.innerHTML = sagomeRighe() + sagomeFile(); return { r: d.querySelectorAll('.riga').length, f: d.querySelectorAll('.fila').length }; });
  v('sagome a righe e a file', x.r === 7 && x.f === 2, x);
  // copertina
  await pg.evaluate(() => { document.querySelector('.riga.mus').click(); }); await att(900);
  const volo = () => pg.evaluate(() => { const e = document.querySelector('.cop-volo'), r = e && e.getBoundingClientRect(), c = document.querySelector('#lettore .lt-cop'); return { r: r && { x: r.x, y: r.y, w: r.width }, vis: c && getComputedStyle(c).visibility }; });
  const mini = await pg.evaluate(() => document.querySelector('#mini .c > *').getBoundingClientRect().width);
  await pg.click('#mini .t'); await att(70); x = await volo(); await foto('5-copertina');
  v('apertura: copertina in volo, quella vera nascosta', x.r && x.r.w > mini && x.vis === 'hidden', x);
  const arrivo = await pg.evaluate(() => { const a = document.querySelector('.cop-volo').getAnimations()[0]; a.finish(); const r = document.querySelector('.cop-volo').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width }; });
  await att(450); const vera = await pg.evaluate(() => { const r = document.querySelector('#lettore .lt-cop > *').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width }; }); x = await volo();
  v('atterra dove sta la copertina vera', !x.r && x.vis === 'visible' && ['x', 'y', 'w'].every(k => Math.abs(arrivo[k] - vera[k]) < 2), { arrivo, vera });
  const pp0 = (await ic('#lt-pp')).n; await pg.click('#lt-pp'); await att(70); x = await ic('#lt-pp'); v('play e pausa sfumano', x.viene && x.via && x.n !== pp0, [pp0, x]); await att(500);
  // icona che cambia con lo scatto: un cuore di prova nel lettore
  await pg.evaluate(() => { window._cu = false; AZ.cuoreProva = () => { _cu = !_cu; renderLettore(); metteCuore(); }; window.metteCuore = () => { document.querySelector('#cu') && document.querySelector('#cu').remove(); document.querySelector('.lt-extra').insertAdjacentHTML('beforeend', '<button id="cu" data-a="cuoreProva"><b>' + I(_cu ? 'cuorePieno' : 'cuore', 22) + '</b></button>'); }; metteCuore(); });
  await pg.click('#cu'); await att(70); x = await ic('#cu'); await foto('6-cuore'); v('cuore con lo scatto', x.n === 'cuorePieno' && x.si, x);
  await att(400); await pg.click('.lt-giu'); await att(90); x = await volo(); v('chiusura: la copertina torna nel mini lettore', !!x.r && x.r.w < vera.w, x);
  await att(500); v('fine: niente resti, mini visibile', await pg.evaluate(() => !document.querySelector('.cop-volo') && !document.body.classList.contains('cop-vola') && !lettoreAperto()));
  await pg.click('#mini .t'); await att(60); await pg.evaluate(() => history.back()); await att(700);
  v('apri e chiudi di fretta: niente resti', await pg.evaluate(() => !document.querySelector('.cop-volo') && !document.body.classList.contains('cop-vola') && !lettoreAperto()));
  // attesa: barre a onda al posto della rotella
  x = await pg.evaluate(() => { const d = document.createElement('div'); d.innerHTML = Iattesa('') + Iattesa('chiara'); document.body.appendChild(d); const i = [...d.querySelectorAll('.carica:first-child i')], c = getComputedStyle(i[0]); const o = { n: i.length, anim: c.animationName, rit: new Set(i.map(e => e.style.animationDelay)).size, neg: i.every(e => parseInt(e.style.animationDelay) < 0), bordo: getComputedStyle(d.firstChild).borderTopWidth }; d.remove(); return o; });
  v('attesa: cinque barre sfalsate, niente rotella', x.n === 5 && x.anim === 'attesa' && x.rit === 5 && x.neg && x.bordo === '0px', x);
  // aggiornamento e cestino
  x = await pg.evaluate(() => { V.aggiornando = true; const a = document.createElement('div'); a.innerHTML = pagNovita(); V.aggiornando = false; const f = document.createElement('div'); f.innerHTML = pagNovita(); return { gira: !!a.querySelector('[data-a="aggiornaTutti"] .ico-gira svg'), ferma: !f.querySelector('.ico-gira') && !!f.querySelector('[data-a="aggiornaTutti"] svg') }; });
  v('aggiorna: gira solo durante il lavoro', x.gira && x.ferma, x);
  await pg.evaluate(() => { const c = document.createElement('button'); c.id = 'prova-cest'; c.style.cssText = 'position:fixed;left:20px;top:20px;z-index:999;padding:12px'; c.innerHTML = I('cestino', 48); document.body.appendChild(c); });
  const cop = () => pg.evaluate(() => getComputedStyle(document.querySelector('#prova-cest .coperchio')).transform);
  const chiuso = await cop(); await pg.mouse.move(44, 44); await pg.mouse.down(); await att(220); await foto('7-cestino'); const alzato = await cop(); await pg.mouse.up(); await att(220);
  v('cestino: il coperchio si alza sotto il dito e torna giù', chiuso !== alzato && await cop() === chiuso, [chiuso, alzato]);
  await pg.evaluate(() => document.querySelector('#prova-cest').remove());
  // rimuovi animazioni
  pg = await apri({ reducedMotion: 'reduce' }); await pg.waitForTimeout(1300);
  await pg.evaluate(() => document.querySelector('.riga.mus').click()); await pg.waitForTimeout(600); await pg.click('#mini .t'); await pg.waitForTimeout(40);
  v('"Rimuovi animazioni": niente copertina in volo', await pg.evaluate(() => !document.querySelector('.cop-volo') && lettoreAperto()));
  await pg.waitForTimeout(400); await pg.click('#lt-pp'); await pg.waitForTimeout(40); x = await ic('#lt-pp'); v('"Rimuovi animazioni": niente scatti', !x.viene, x);
  v('nessun errore di pagina', !err.length, err);
  console.log(ok ? 'TUTTO OK' : 'QUALCOSA NON VA');
  await b.close(); process.exit(ok ? 0 : 1);
})();
