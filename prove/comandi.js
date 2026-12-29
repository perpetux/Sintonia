// Comandi da toccare (comandi.js): manopola e conto alla rovescia del timer, bassi e alti, vai a un punto, testo che segue la voce, statistiche.
// Uso: PORTA=8765 NODE_PATH=/tmp/pw/node_modules node prove/comandi.js [cartella-schermate]
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  let ok = true; const v = (n, c, x) => { console.log((c ? 'OK   ' : 'NO   ') + n + (!c && x !== undefined ? '  → ' + JSON.stringify(x) : '')); ok = ok && !!c; };
  const err = [], dir = process.argv[2], P = 'http://127.0.0.1:' + (process.env.PORTA || 8765);
  const pg = await (await b.newContext({ locale: 'it-IT', viewport: { width: 360, height: 760 }, deviceScaleFactor: dir ? 2 : 1, hasTouch: true, isMobile: true })).newPage();
  pg.on('pageerror', e => err.push(e.message)); const att = ms => pg.waitForTimeout(ms), foto = n => dir ? pg.screenshot({ path: dir + '/com-' + n + '.png' }) : null;
  // un dito vero: così si vede anche se il foglio o la pagina gli vanno dietro
  const cdp = await pg.context().newCDPSession(pg);
  const dito = async (x1, y1, x2, y2, fermo) => { const t = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] }); await t('touchStart', x1, y1); if (x1 !== x2 || y1 !== y2) for (let i = 1; i <= 10; i++) { await t('touchMove', x1 + (x2 - x1) * i / 10, y1 + (y2 - y1) * i / 10); await att(16); } if (fermo) await att(150); await t('touchEnd'); };
  const box = s => pg.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }, s);
  await pg.addInitScript(() => localStorage.setItem('sintonia-avvio', '1'));
  const vtt = 'WEBVTT\n\n00:00:00.000 --> 00:00:05.000\n<v Persona A>Benvenuti alla puntata.\n\n00:00:05.000 --> 00:00:15.000\n<v Persona B>Oggi parliamo del mare e delle barche.\n\n00:00:15.000 --> 00:00:20.000\nIl mare.\n';
  await pg.route(/example\.com\/t\.vtt/, r => r.fulfill({ status: 200, contentType: 'text/vtt', headers: { 'access-control-allow-origin': '*' }, body: vtt }));
  await pg.goto(P + '/www/index.html'); await att(600);
  const pid = await pg.evaluate(u => iscrivi(u), P + '/prove/dati/feed-p20.xml');
  const eid = await pg.evaluate(pid => { Lettore.carica = () => Promise.resolve(); window._vai = null; Lettore.vai = t => { window._vai = t; return Promise.resolve(); }; const e = S.ep[pid].find(e => e.trascr && e.trascr.length); ascolta(e.id); e.dur = 3000; e.pos = 600; e.cap = [{ t: 0, n: 'Sigla' }, { t: 500, n: 'Intervista' }, { t: 700, n: 'Saluti' }]; S.segnalibri.push({ eid: e.id, pos: 650, quando: Date.now() }); AZ.apriLettore(); return e.id; }, pid); await att(500);
  let r, x, y;
  /* timer */
  await pg.evaluate(() => AZ.fTimer()); await att(450); r = await box('#foglio .manopola'); await foto('1-timer');
  v('timer: manopola a 30', await pg.evaluate(() => $('.man-v b').textContent === '30' && $('.manopola').getAttribute('aria-valuetext') === '30 min'));
  x = await pg.evaluate(() => [$('#foglio').scrollHeight, $('#foglio').clientHeight]); v('foglio del timer tutto nello schermo', x[0] <= x[1] + 1, x);
  await dito(r.x + r.w / 2, r.y + 14, r.x + r.w - 14, r.y + r.h / 2 + 10); x = await pg.evaluate(() => ({ v: COM.man.timer.val, ap: foglioAperto, tr: $('#foglio').style.transform }));
  v('girando la ghiera i minuti salgono e il foglio resta fermo', x.v > 60 && x.v < 85 && x.ap && !x.tr, x);
  await dito(r.x + r.w - 25, r.y + r.h - 35, r.x + 25, r.y + r.h - 35); x = await pg.evaluate(() => COM.man.timer.val); v('in basso non salta da un estremo all\'altro', x >= 80, x);
  await pg.focus('#foglio .manopola'); await pg.keyboard.press('ArrowDown'); y = await pg.evaluate(() => COM.man.timer.val); v('frecce della tastiera', y === x - 1, y);
  await pg.tap('[data-a="timerAvvia"]'); await att(500); x = await pg.evaluate(() => ({ t: window._timer.min, f: Math.round((V.timerFine - Date.now()) / 60000), s: S.imp.timerMin, ap: foglioAperto })); v('Avvia: parte e ricorda i minuti', x.t === y && x.f === y && x.s === y && !x.ap, x);
  await pg.evaluate(() => { AZ.timerV({ dataset: { v: '10' } }); }); await att(450); await pg.evaluate(() => AZ.fTimer()); await att(1500); await foto('2-conto');
  x = await pg.evaluate(() => ({ n: $('.conto-n').dataset.n, d: [...document.querySelectorAll('.conto-n span')].map(s => s.lastChild.textContent).join(''), m: !!$('#foglio .manopola'), i: !!COM.conto })); v('con il timer acceso: conto alla rovescia', /^9:5\d$/.test(x.n) && x.d === x.n && !x.m && x.i, x);
  x = await pg.evaluate(() => { V.timerFine = Date.now() + 300000; segnaConto(); return { c: [...document.querySelectorAll('.conto-n i')].every(i => !i.style.transform), b: $('.conto-b i').style.transform }; }); v('a metà: barra a metà, cifre intere', x.c && /scaleX\(0\.(5|49)/.test(x.b), x);
  await pg.evaluate(() => Lettore._emetti('timerProlungato', { minuti: 10 })); await att(300); x = await pg.evaluate(() => $('.conto-n').dataset.n); v('scossa: il conto riparte', x === '10:00' || x === '9:59', x);
  await pg.evaluate(() => Lettore._emetti('timer', {})); await att(1300); v('finito: il foglio si chiude e il conto si ferma', await pg.evaluate(() => !foglioAperto && !COM.conto));
  /* vai a un punto */
  await pg.evaluate(id => { puntata(id).pos = 600; renderLettore(); }, eid); await foto('3-lettore'); await pg.tap('.lt-tempi'); await att(450); await foto('3-punto'); r = await box('.punto-s');
  v('tempi del lettore: si apre sulla posizione, col capitolo', await pg.evaluate(() => $('#punto-t').textContent === '10:00' && $('#punto-n').textContent === 'Intervista'));
  await dito(300, r.y + 50, 160, r.y + 50, true); await att(100); x = await pg.evaluate(() => [Math.round(COM.punto.t), $('#punto-n').textContent, $('#foglio').style.transform]); v('trascinando 140 px: 100 s avanti, capitolo giusto', Math.abs(x[0] - 700) <= 3 && x[1] === 'Saluti' && !x[2], x);
  await dito(300, r.y + 50, 160, r.y + 50); x = await pg.evaluate(() => COM.punto.t); await att(500); y = await pg.evaluate(() => COM.punto.t); v('lasciando di slancio scivola', y > x + 5, [x, y]);
  await pg.evaluate(() => mettiPunto(99999)); v('non supera la fine', await pg.evaluate(() => COM.punto.t === 3000)); await att(200); await pg.evaluate(() => mettiPunto(1234)); await pg.tap('[data-a="puntoVai"]'); await att(500);
  v('Ascolta da qui: salta e chiude', await pg.evaluate(id => (window._vai === 1234 || puntata(id).pos === 1234) && !foglioAperto && !COM.punto, eid), await pg.evaluate(() => window._vai));
  /* testo */
  await pg.evaluate(id => { V.lt = 'testo'; puntata(id).pos = 6; playing = false; renderLettore(); }, eid); await att(700);
  const par = () => pg.evaluate(() => ({ dice: (document.querySelector('.pa.dice') || {}).textContent, dette: document.querySelectorAll('.pa.detta').length, tot: document.querySelectorAll('.pa').length, t: document.querySelector('.tr-testo p.ora').textContent }));
  const a = s => pg.evaluate(q => { playing = false; puntata(q[0]).pos = q[1]; aggiornaTempo(); }, [eid, s]);
  await a(6); x = await par(); v('testo: 6 s, prima parola', x.dice === 'Oggi' && x.tot === 7, x);
  await a(10); x = await par(); await att(250); await foto('4-testo'); v('testo: a metà frase, metà parole', x.dette >= 2 && x.dette <= 4 && /Oggi parliamo del mare e delle barche\./.test(x.t), x);
  await a(16); x = await par(); v('frase dopo: solo lei divisa in parole', x.tot === 2 && x.dice === 'Il', x);
  await pg.fill('#campo-tr', 'mare'); await att(600); v('durante la ricerca restano i risultati evidenziati', await pg.evaluate(() => document.querySelectorAll('.tr-testo mark').length === 2 && !document.querySelector('.pa')));
  await pg.evaluate(() => { VTR.q = ''; V.lt = 'ascolto'; AZ.chiudiLettore(); }); await att(500);
  /* equalizzatore */
  await pg.evaluate(() => { vaiScheda('altro'); V.eq = 'parlato'; apri({ tipo: 'eq' }); }); await att(500); await foto('5-eq'); r = await box('[data-man="bassi"]');
  await dito(r.x + r.w / 2, r.y + 10, r.x + r.w - 14, r.y + r.h / 2 - 20); await att(200); x = await pg.evaluate(() => eqDi('parlato')); await foto('6-eq-bassi'); v('bassi su: le prime bande salgono, gli alti restano', x.on && x.g[0] > 3 && x.g[0] === x.g[1] && x.g[3] < x.g[0] && x.g.slice(4).every(q => q === 0), x);
  v('manopola, barre e numero d\'accordo', await pg.evaluate(() => { const g = eqDi('parlato').g; return $('[data-man="bassi"] b').textContent === eqEtichetta(g[0]) && +$('#eq [data-eq="0"]').value === g[0]; }));
  v('equalizzatore: niente fuori a 360 px', await pg.evaluate(() => $('#vista').scrollWidth <= $('#vista').clientWidth));
  /* statistiche */
  await pg.evaluate(() => { S.stat = statVuote(); for (let i = 0; i < 7; i++) S.stat.g[giornoDi(Date.now() - i * 864e5)] = { a: 900 * (i + 1), v: 900 * (i + 1) }; apri({ tipo: 'statistiche' }); }); await att(500); r = await box('.stat-barre');
  await dito(r.x + r.w * .07, r.y + 90, r.x + r.w * .93, r.y + 90); await att(250); x = await pg.evaluate(() => ({ i: [...document.querySelectorAll('.stat-barre .b')].findIndex(b => b.classList.contains('su')), t: $('.stat-et').textContent, r: $('.stat-et').getBoundingClientRect().right })); await foto('7-stat'); v('statistiche: scorrendo si arriva a oggi, 15 min, etichetta dentro', x.i === 6 && /15 min/.test(x.t) && x.r <= 345, x);
  await dito(r.x + r.w * .93, r.y + 90, r.x + r.w * .93, r.y + 90); await att(100); v('secondo tocco: torna normale', await pg.evaluate(() => !document.querySelector('.stat-barre.tocca')));
  v('nessun errore di pagina', !err.length, err);
  console.log(ok ? 'TUTTO OK' : 'QUALCOSA NON VA'); await b.close(); process.exit(ok ? 0 : 1);
})();
