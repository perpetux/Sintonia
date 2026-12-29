// Barra in basso: collina, barra che si abbassa, titolo ridotto, cambio di sezione scorrendo di lato, secondo tocco sulla
// libreria, scorciatoie, interruttori, cifre delle statistiche, "Rimuovi animazioni".
// Uso: PORTA=8765 NODE_PATH=/tmp/pw/node_modules node prove/barra.js [cartella-schermate]
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium', args: ['--no-sandbox'] });
  let ok = true; const v = (n, c, x) => { console.log((c ? 'OK   ' : 'NO   ') + n + (!c && x !== undefined ? '  → ' + JSON.stringify(x) : '')); ok = ok && !!c; };
  const err = [];
  const apri = async opz => {
    const ctx = await b.newContext(Object.assign({ locale: 'it-IT', viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true }, opz)), pg = await ctx.newPage();
    pg.on('pageerror', e => err.push(e.message));
    await pg.addInitScript(() => { localStorage.setItem('sintonia-avvio', '1'); window._musicaFinta = []; });
    await pg.goto('http://127.0.0.1:' + (process.env.PORTA || 8765) + '/www/index.html');
    await pg.setInputFiles('#file', path.resolve(__dirname, 'dati/prova.opml'));
    await pg.waitForSelector('text=Importazione finita', { timeout: 20000 });
    await pg.evaluate(() => { nascondiFoglio(); STRATI = []; foglioAperto = false; render(); });
    pg._cdp = await ctx.newCDPSession(pg); return pg;
  };
  let pg = await apri(); const att = ms => pg.waitForTimeout(ms);
  const foto = n => process.argv[2] ? pg.screenshot({ path: path.join(process.argv[2], 'barra-' + n + '.png') }) : null;
  const tocco = (tipo, x, y) => pg._cdp.send('Input.dispatchTouchEvent', { type: tipo, touchPoints: tipo === 'touchEnd' ? [] : [{ x, y }] });
  const posto = s => pg.evaluate(s => { const r = document.querySelector('#schede [data-v="' + s + '"]').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + 14 }; }, s);
  const scorriBarra = async (da, a) => { const y = (await posto('altro')).y; await tocco('touchStart', da, y); for (let i = 1; i <= 6; i++) { await tocco('touchMove', da + (a - da) * i / 6, y); await att(16); } await tocco('touchEnd'); await att(600); };
  const lungo = async s => { const p = await posto(s); await tocco('touchStart', p.x, p.y); await att(620); await tocco('touchEnd'); await att(450); };
  const stato = () => pg.evaluate(() => { const n = document.querySelector('#schede'), h = document.querySelector('#vista .testa > .sw, #vista .testa > h1'); return { bassa: n.classList.contains('bassa'), alto: Math.round(innerHeight - n.getBoundingClientRect().top), titolo: h && getComputedStyle(h).transform, y: vista.scrollTop }; });
  const voci = () => pg.evaluate(() => foglioAperto ? [...document.querySelectorAll('#foglio .menu-v button')].map(x => x.dataset.x || x.dataset.v || x.dataset.a) : null);
  const chiudi = async () => { await pg.evaluate(() => foglioAperto && chiudiFoglio()); await att(400); };

  // collina
  const sotto = () => pg.evaluate(() => { const n = document.querySelector('#schede'), on = n.querySelector('.on'), c = getComputedStyle(n, '::before'), s = on.querySelector('span').getBoundingClientRect(), visti = [...n.querySelectorAll('button')].filter(b => getComputedStyle(b.querySelector('span')).opacity > .5); return Math.abs(new DOMMatrix(c.transform).e + 65 - (s.left + s.width / 2)) < 1.5 && s.left >= 8 && s.right <= innerWidth - 8 && c.opacity > .9 && visti.length === 1 && visti[0] === on && getComputedStyle(on.querySelector('.ic')).opacity < .1 && document.documentElement.scrollWidth <= innerWidth; });
  await att(400); v('collina sopra il nome della scheda aperta', await sotto());
  await pg.evaluate(() => { document.querySelector('#schede [data-v="novita"]').click(); }); await att(40);
  const meta = await pg.evaluate(() => { const n = document.querySelector('#schede'), on = n.querySelector('.on'); return { nome: on.dataset.v, via: !!n.querySelector('.collina-via'), alta: new DOMMatrix(getComputedStyle(n, '::before').transform).d, nomeSiApre: on.querySelector('span').getAnimations().length }; });
  await att(500); v('la collina si abbassa e si rialza sulla scheda nuova, il nome sale', meta.nome === 'novita' && meta.via && meta.alta < .9 && meta.nomeSiApre > 0 && await sotto() && await pg.evaluate(() => !document.querySelector('.collina-via')), meta);
  await pg.evaluate(async () => { for (const s of ['coda', 'altro', 'novita', 'libreria', 'novita']) { document.querySelector('#schede [data-v="' + s + '"]').click(); await new Promise(r => setTimeout(r, 45)); } }); await att(600);
  v('tocchi in fretta: una collina sola, al posto giusto', await sotto() && await pg.evaluate(() => !document.querySelector('.collina-via')));
  const num = await pg.evaluate(() => { const t0 = tutteNuove; window.tutteNuove = () => Array(120).fill(0); renderSchede(); const b = document.querySelector('#schede .on'), n = b.querySelector('span').getBoundingClientRect(), e = b.querySelector('em').getBoundingClientRect(), nav = document.querySelector('#schede'); const o = { testo: b.querySelector('em').textContent, dopo: e.bottom <= n.top + 3 && Math.abs(e.left + e.right - n.left - n.right) < 3, sta: e.top > nav.getBoundingClientRect().top - 13 }; window.tutteNuove = t0; renderSchede(); return o; });
  v('numero nella collina, al centro sopra il nome', num.testo === '99+' && num.dopo && num.sta, num);
  v('i nomi delle altre schede restano per TalkBack', await pg.evaluate(() => [...document.querySelectorAll('#schede button')].every(b => b.querySelector('span').textContent.trim()))); await foto('1-novita');

  // barra che si abbassa e titolo
  await pg.tap('#schede [data-v="altro"]'); await att(500);
  let a = await stato();
  const scorri = async d => { for (let i = 0; i < 12; i++) { await pg.evaluate(d => { vista.scrollTop += d; }, d / 12); await att(20); } await att(350); };
  v('pagina abbastanza lunga per la prova', await pg.evaluate(() => vista.scrollHeight - vista.clientHeight > 700), await pg.evaluate(() => vista.scrollHeight - vista.clientHeight));
  await scorri(420); let c = await stato(); await foto('2-bassa');
  v('scorrendo in giù: barra più bassa di 22 px e titolo ridotto', !a.bassa && c.bassa && a.alto - c.alto === 22 && /0\.76/.test(c.titolo), [a, c]);
  await scorri(-120); c = await stato(); v('scorrendo in su: la barra torna subito', !c.bassa && c.alto === a.alto && c.y > 100, c);
  await scorri(20000); await att(400); const f1 = await stato(); await att(500); const f2 = await stato(); v('in fondo alla pagina la barra non balla', f1.bassa === f2.bassa && f1.y === f2.y, [f1, f2]);
  await pg.evaluate(() => { vista.scrollTop = 0; }); await att(400); c = await stato(); v('in cima: barra intera e titolo grande', !c.bassa && !/0\.76/.test(c.titolo), c);
  await scorri(420); await pg.tap('#schede [data-v="coda"]'); await att(500); v('cambio di scheda: barra intera', !(await stato()).bassa);

  // sezioni
  await pg.tap('#schede [data-v="libreria"]'); await att(500); await pg.tap('#schede [data-v="libreria"]'); await att(450);
  v('secondo tocco sulla libreria: scelta della sezione', (await voci() || []).join() === 'podcast,libri,radio,musica', await voci()); await chiudi();
  await scorriBarra(330, 210); v('di lato verso sinistra: sezione dopo, senza aprire altro', await pg.evaluate(() => S.imp.sezione === 'libri' && V.scheda === 'libreria' && !foglioAperto), await pg.evaluate(() => [S.imp.sezione, V.scheda, foglioAperto])); await foto('3-libri');
  v('la collina segue anche con meno schede', await sotto());
  await scorriBarra(210, 330); v('verso destra: sezione prima', await pg.evaluate(() => S.imp.sezione === 'podcast'));
  await scorriBarra(210, 330); v('dalla prima si va all\'ultima', await pg.evaluate(() => S.imp.sezione === 'musica'));
  await scorriBarra(330, 210); await att(200); v('e ritorno', await pg.evaluate(() => S.imp.sezione === 'podcast'));
  await scorriBarra(330, 300); v('spostamento piccolo: resta la sezione', await pg.evaluate(() => S.imp.sezione === 'podcast')); await chiudi();
  await lungo('libreria'); v('pressione lunga sulla libreria: sezioni', (await voci() || []).indexOf('musica') >= 0, await voci()); await chiudi();

  // scorciatoie
  await pg.evaluate(() => { vaiScheda('libreria'); const l = S.ep[Object.keys(S.podcast)[0]]; S.coda = [l[0].id, l[1].id, l[2].id]; render(); }); await att(300);
  await lungo('coda'); let q = await voci(); await foto('4-scorciatoie');
  v('pressione lunga su Coda: scorciatoie, la scheda non si apre', q && q.join() === 'mischia,playlist,svuotaCoda' && await pg.evaluate(() => V.scheda === 'libreria'), q);
  await pg.tap('#foglio [data-x="playlist"]'); await att(700); v('la scorciatoia apre la pagina', await pg.evaluate(() => (V.pila[V.pila.length - 1] || {}).tipo === 'playlist'));
  await pg.evaluate(() => vaiScheda('libreria')); await att(500);
  await lungo('download'); q = await voci(); v('Download: scarica la coda e regole', q && q.join() === 'scaricaCoda,regoleDl', q);
  await pg.tap('#foglio [data-x="regoleDl"]'); await att(900); v('un foglio dopo l\'altro', await pg.evaluate(() => foglioAperto && /Regole dei download/.test(document.querySelector('#foglio').textContent))); await chiudi();
  await lungo('altro'); q = await voci(); v('Altro: statistiche, segnalibri, playlist', q && q.join() === 'statistiche,segnalibri,playlist', q);
  await pg.tap('#foglio [data-x="statistiche"]');
  const cifre = await pg.waitForFunction(() => document.querySelector('.stat-big .rot'), null, { timeout: 2000 }).then(() => true, () => false); await att(700);
  v('statistiche: le cifre rotolano, poi testo normale', cifre && await pg.evaluate(() => !document.querySelector('.rot') && /\d/.test(document.querySelector('.stat-big b').textContent)), cifre);
  await pg.evaluate(() => vaiScheda('altro')); await att(500);

  // interruttore: la pagina si ridisegna, il pallino si muove lo stesso
  const anim = await pg.evaluate(async () => { const s = '[data-a="silenzi"]', era = document.querySelector(s + ' .int').classList.contains('on'); document.querySelector(s).click(); await new Promise(r => setTimeout(r, 60)); const i = document.querySelector(s + ' .int'); return { cambiato: i.classList.contains('on') !== era, n: i.getAnimations({ subtree: true }).length }; });
  v('interruttore: il pallino scorre', anim.cambiato && anim.n > 0, anim);

  // rimuovi animazioni
  pg = await apri({ reducedMotion: 'reduce' }); await pg.tap('#schede [data-v="altro"]'); await att(400);
  await pg.evaluate(() => { vista.scrollTop = 60; }); await att(60); await pg.evaluate(() => { vista.scrollTop = 200; }); await att(60);
  v('"Rimuovi animazioni": la barra si abbassa senza movimento', (await stato()).bassa && await pg.evaluate(() => !document.querySelector('#mini').getAnimations().length));
  // schermi stretti: il nome della scheda aperta non tocca le icone accanto, in ogni lingua e sezione
  const stretti = [];
  for (const lg of ['it', 'de', 'fr', 'es', 'en']) for (const w of [320, 360, 412]) {
    await pg.setViewportSize({ width: w, height: 700 });
    await pg.evaluate(l => { LINGUA = l; }, lg);
    for (const [sz, sch] of [['podcast', 'libreria'], ['podcast', 'novita'], ['podcast', 'coda'], ['podcast', 'download'], ['podcast', 'altro'], ['libri', 'libreria'], ['musica', 'libreria']]) {
      await pg.evaluate(([z, s]) => { S.imp.sezione = z; vaiScheda(s); }, [sz, sch]); await pg.waitForTimeout(420);
      const r = await pg.evaluate(() => {
        const n = document.querySelector('#schede button.on > span').getBoundingClientRect(), i = [...document.querySelectorAll('#schede button:not(.on) > .ic')].map(x => x.getBoundingClientRect());
        return { t: document.querySelector('#schede button.on > span').textContent, f: parseFloat(getComputedStyle(document.querySelector('#schede button.on > span')).fontSize), sx: n.left, aria: Math.min(...i.map(x => Math.max(x.left - n.right, n.left - x.right))) };
      });
      if (r.aria < 3 || r.sx < 4 || r.f < 11) stretti.push([lg, w, sz, sch, r]);
    }
  }
  v('nome della scheda mai sopra le icone vicine (320, 360, 412 px, 5 lingue)', !stretti.length, stretti);
  v('nessun errore di pagina', !err.length, err);
  console.log(ok ? 'TUTTO OK' : 'QUALCOSA NON VA');
  await b.close(); process.exit(ok ? 0 : 1);
})();
