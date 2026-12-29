// Tasti con un movimento proprio (tasti.js): percentuale, ascolta e barre, cuore, campanella e numero, errore, giorno e notte.
// Uso: PORTA=8765 NODE_PATH=/tmp/pw/node_modules node prove/tasti.js [cartella-schermate]
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  let ok = true; const v = (n, c, x) => { console.log((c ? 'OK   ' : 'NO   ') + n + (!c && x !== undefined ? '  → ' + JSON.stringify(x) : '')); ok = ok && !!c; };
  const err = [], dir = process.argv[2];
  for (const ridotto of [false, true]) {
    const nome = ridotto ? '"Rimuovi animazioni": ' : '';
    const pg = await (await b.newContext({ locale: 'it-IT', viewport: { width: 360, height: 780 }, deviceScaleFactor: dir ? 2 : 1, hasTouch: true, isMobile: true, reducedMotion: ridotto ? 'reduce' : 'no-preference' })).newPage();
    pg.on('pageerror', e => err.push(e.message)); const att = ms => pg.waitForTimeout(ms);
    // fotogrammi di un tasto: si fermano tutti i movimenti a tempi precisi
    const film = async (n, sel, tempi) => { if (!dir || ridotto) return; const r = await pg.evaluate(s => { const x = document.querySelector(s).getBoundingClientRect(); return { x: x.x - 26, y: x.y - 26, width: x.width + 52, height: x.height + 52 }; }, sel); const p = (await pg.evaluate(() => { const l = document.getAnimations(); l.forEach(a => a.pause()); window._an = l.map(a => [a, a.currentTime]); return l.length; }));
      for (const t of tempi) { await pg.evaluate(t => _an.forEach(([a, t0]) => { try { a.currentTime = Math.max(0, t0) + t; } catch (e) {} }), t); await pg.screenshot({ path: `${dir}/${n}-${String(t).padStart(4, '0')}.png`, clip: { x: Math.max(0, r.x), y: Math.max(0, r.y), width: Math.min(r.width, 360 - Math.max(0, r.x)), height: r.height } }); }
      await pg.evaluate(() => _an.forEach(([a]) => { try { a.play(); } catch (e) {} })); };
    await pg.addInitScript(() => localStorage.setItem('sintonia-avvio', '1'));
    await pg.goto('http://127.0.0.1:' + (process.env.PORTA || 8765) + '/www/index.html');
    await pg.setInputFiles('#file', path.resolve(__dirname, 'dati/prova.opml')); await pg.waitForSelector('text=Importazione finita', { timeout: 20000 });
    const id = await pg.evaluate(() => { nascondiFoglio(); STRATI = []; foglioAperto = false; const e = Object.values(S.ep).flat()[0]; window._e = e; vaiScheda('altro'); return e.id; }); await att(400);
    const st = () => pg.evaluate(() => { const x = document.querySelector('#foglio .per'); return x && { s: x.dataset.s, p: +x.style.getPropertyValue('--p'), n: x.querySelector('.l1 .n').textContent, a: x.getAttribute('aria-label'), vis: [...x.querySelectorAll('.l0 > span')].filter(q => getComputedStyle(q).opacity > .9).length, largo: [...x.querySelectorAll('.l0 > span')].every(q => q.scrollWidth <= x.clientWidth + 1) }; });
    /* percentuale */
    await pg.evaluate(i => foglioEp(i), id); await att(450); let x = await st(); v(nome + 'foglio: Scarica', x.s === '0' && x.a === 'Scarica' && x.largo, x);
    await pg.evaluate(() => { Scarichi.scarica = () => {}; }); // l'avanzamento lo dà la prova
    await pg.tap('#foglio .per'); await att(350); x = await st(); v(nome + 'tocco: resta aperto, In attesa', x && x.s === '1' && x.n === 'In attesa', x);
    await pg.evaluate(i => { const q = { id: i, letti: 43e5, totale: 1e7 }; dlEvento(q); aggiornaTastoDl(i); }, id); await att(450); x = await st(); v(nome + '43% nel tasto e nel nome', x.p === 43 && x.n === '43%' && /43%/.test(x.a) && x.vis === 1, x); if (dir) await pg.screenshot({ path: dir + '/' + (ridotto ? 'r-' : '') + 'foglio.png' });
    await pg.evaluate(i => { dlEvento({ id: i, fatto: true, file: 'x.mp3', bytes: 1e7 }); aggiornaTastoDl(i); }, id); await att(500); x = await st(); v(nome + 'finito: spunta', x.s === '2' && x.vis === 1, x); await film('dl', '#foglio .per', [0]);
    await att(1400); x = await st(); v(nome + 'poi Elimina file', x.s === '3' && x.a === 'Elimina file' && x.largo, x);
    await pg.evaluate(() => chiudiFoglio()); await att(450);
    /* tema */
    const tema = () => pg.evaluate(() => ({ t: temaScelto(), d: document.documentElement.dataset.tema, si: $('.gno').classList.contains('si'), au: $('[data-a="temaAuto"]').classList.contains('on'), aria: $('.gno').getAttribute('aria-checked') }));
    await pg.evaluate(() => { vaiScheda('altro'); $('.gno').scrollIntoView({ block: 'center' }); $('.gno').id = 'stesso'; }); await att(300);
    x = await tema(); v(nome + 'tema: Auto acceso, giorno', x.au && !x.si && x.d === 'chiaro', x);
    await pg.evaluate(() => $('.gno').click()); await film('tema', '.gno', [0, 80, 160, 240, 400]); await att(500); x = await tema(); v(nome + 'interruttore: scuro, Auto spento, stesso tasto', x.t === 'scuro' && x.si && !x.au && x.aria === 'true' && await pg.evaluate(() => $('.gno').id === 'stesso'), x); if (dir) await pg.screenshot({ path: dir + '/' + (ridotto ? 'r-' : '') + 'altro-scuro.png' });
    await pg.evaluate(() => $('[data-a="temaAuto"]').click()); await att(450); x = await tema(); v(nome + 'Auto: torna al tema del telefono', x.t === 'auto' && x.au && !x.si && x.d === 'chiaro', x); if (dir) await pg.screenshot({ path: dir + '/' + (ridotto ? 'r-' : '') + 'altro.png' });
    await pg.emulateMedia({ colorScheme: 'dark' }); await att(450); x = await tema(); v(nome + 'telefono scuro con Auto: l\'interruttore segue', x.t === 'auto' && x.si, x); await pg.emulateMedia({ colorScheme: 'light' }); await att(300);
    /* cuore e campanella */
    await pg.evaluate(() => apri({ tipo: 'podcast', id: _e.pid })); await att(600);
    await pg.tap('[data-a="prefCuore"]'); let n = await pg.evaluate(() => document.querySelectorAll('.scintille i').length); v(nome + (ridotto ? 'niente scintille' : 'cuore: 14 scintille'), n === (ridotto ? 0 : 14), n); await film('cuore', '[data-a="prefCuore"]', [60, 180, 300, 420, 540]); await att(900);
    await pg.tap('[data-a="prefCuore"]'); await att(60); n = await pg.evaluate(() => document.querySelectorAll('.scintille').length); v(nome + 'togliere il cuore: niente scintille, niente resti', n === 0, n);
    await pg.evaluate(() => { Sistema.permessoNotifiche = () => Promise.resolve(true); }); await att(500);
    await pg.tap('[data-a="campanello"]'); await att(30); n = await pg.evaluate(() => { const s = document.querySelector('[data-a="campanello"] svg'); return { m: s.getAnimations().length, on: s.parentNode.classList.contains('on') }; }); v(nome + 'campanella accesa' + (ridotto ? ', ferma' : ' e oscilla'), n.on && n.m === (ridotto ? 0 : 1), n); await film('camp', '[data-a="campanello"]', [80, 200, 320, 460]); await att(900);
    /* numero */
    await pg.evaluate(() => { const v0 = tutteNuove; window._n = 12; tutteNuove = () => Array(_n).fill(_e); renderSchede(); _n = 13; renderSchede(); });
    n = await pg.evaluate(() => { const e = document.querySelector('[data-v="novita"] em'); return { c: e.querySelectorAll('.cifra').length, gira: e.querySelectorAll('i').length, h: e.offsetHeight }; }); v(nome + (ridotto ? 'numero cambiato e basta' : 'numero 12 → 13: gira solo il 3'), ridotto ? n.c === 0 : n.c === 2 && n.gira === 3 && n.h < 18, n); await film('num', '#schede [data-v="novita"]', [0, 60, 130, 200, 290]);
    await att(500); n = await pg.evaluate(() => document.querySelector('[data-v="novita"] em').innerHTML); v(nome + 'alla fine resta 13', n === '13', n);
    /* ascolta e barre */
    await pg.evaluate(() => { const l = window._l = { id: 'zz', titolo: 'Libro di prova', autore: 'Autore', gruppo: 'nuovo', src: 'abs', file: [], cap: [], pos: { t: 0, f: 0 }, descrCercata: true }; suonaLibro = i => !!window._su; window.capSaved = capitoliLibro; const d = document.createElement('div'); d.id = 'pr'; d.className = 'pl-tasti'; d.style.cssText = 'position:fixed;left:16px;right:16px;top:300px;z-index:80;background:var(--carta)'; document.body.appendChild(d); window._dis = () => { d.innerHTML = tastoAscolta(l, 'Continua · Capitolo ventisettesimo'); }; _dis(); }); await att(100);
    const ply = () => pg.evaluate(() => { const q = document.querySelector('.ply'), i = q.querySelector('.tx'), r = q.querySelector('.bar'); return { si: q.classList.contains('si'), a: q.getAttribute('aria-label'), tx: getComputedStyle(i).opacity, bar: getComputedStyle(r).transform, fuori: q.scrollWidth > q.clientWidth + 1 }; });
    x = await ply(); v(nome + 'ascolta: scritta, niente barre, ci sta', !x.si && x.tx === '1' && !x.fuori, x);
    x = await pg.evaluate(() => { _su = true; _dis(); return $('.ply').classList.contains('si'); }); v(nome + 'ridisegnato: parte da com\'era', !x, x); await att(20); await film('ply', '.ply', [0, 60, 130, 220, 340]); await att(500); x = await ply(); v(nome + 'suona: barre, "Pausa" per TalkBack', x.si && x.a === 'Pausa' && x.tx === '0' && /none|matrix\(1, 0, 0, 1/.test(x.bar), x);
    await pg.evaluate(() => { _su = false; aggiornaPlay(); }); await att(500); x = await ply(); v(nome + 'pausa: torna la scritta', !x.si && x.tx === '1' && /Continua/.test(x.a), x);
    await pg.evaluate(() => $('#pr').remove());
    /* errore */
    await pg.evaluate(() => { Abs.accedi = () => new Promise((_, k) => setTimeout(() => k(new Error('credenziali')), 200)); foglioAccessoAbs(); $('#abs-url').value = 'a.b'; $('#abs-utente').value = 'utenteA'; }); await att(400);
    await pg.tap('#abs-ok'); await att(60); v(nome + 'accesso: attesa nel tasto', await pg.evaluate(() => !!$('#abs-ok .carica'))); await att(230);
    n = await pg.evaluate(() => ({ t: $('#abs-ok').textContent, ko: $('#abs-ok').classList.contains('ko'), m: $('#abs-ok').getAnimations().filter(a => !(a instanceof CSSTransition)).length })); v(nome + 'errore: rosso, Riprova' + (ridotto ? ', fermo' : ', scuote'), n.t === 'Riprova' && n.ko && n.m === (ridotto ? 0 : 1), n); await film('err', '#abs-ok', [0, 70, 140, 280, 420]);
    await pg.tap('#abs-ok'); await att(60); v(nome + 'si riprova subito', await pg.evaluate(() => !!$('#abs-ok .carica') && !$('#abs-ok').classList.contains('ko'))); await att(2700);
    n = await pg.evaluate(() => [$('#abs-ok').textContent, $('#abs-ok').classList.contains('ko')]); v(nome + 'dopo due secondi torna Collega', n[0] === 'Collega' && !n[1], n);
  }
  v('nessun errore di pagina', !err.length, err);
  console.log(ok ? 'TUTTO OK' : 'QUALCOSA NON VA'); await b.close(); process.exit(ok ? 0 : 1);
})();
