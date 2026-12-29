// Copertina che si allarga dal riquadro alla pagina e ritorno; "Togli da Novità" senza archiviare. Uso: NODE_PATH=/tmp/pw/node_modules node prove/copertina.js [cartella-schermate]
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium', args: ['--no-sandbox'] });
  let ok = true; const v = (n, c, x) => { console.log((c ? 'OK   ' : 'NO   ') + n + (!c && x !== undefined ? '  → ' + JSON.stringify(x) : '')); ok = ok && !!c; };
  const err = [];
  const apri = async (opz) => {
    const pg = await (await b.newContext(Object.assign({ locale: 'it-IT', viewport: { width: 390, height: 844 } }, opz))).newPage(); pg.on('pageerror', e => err.push(e.message));
    await pg.addInitScript(() => localStorage.setItem('sintonia-avvio', '1'));
    await pg.goto('http://127.0.0.1:' + (process.env.PORTA || 8765) + '/www/index.html');
    await pg.setInputFiles('#file', path.resolve(__dirname, 'dati/prova.opml'));
    await pg.waitForSelector('text=Importazione finita', { timeout: 20000 });
    await pg.evaluate(() => { nascondiFoglio(); STRATI = []; render(); }); await pg.waitForTimeout(400);
    return pg;
  };
  const pg = await apri(), att = ms => pg.waitForTimeout(ms);
  const foto = n => process.argv[2] ? pg.screenshot({ path: process.argv[2] + '/cop-' + n + '.png' }) : null;
  const R = s => pg.evaluate(s => { const e = document.querySelector(s), r = e && e.getBoundingClientRect(); return r && { x: r.x, y: r.y, w: r.width, vis: getComputedStyle(e).visibility }; }, s);
  const vicini = (a, c, t) => a && c && ['x', 'y', 'w'].every(k => Math.abs(a[k] - c[k]) < (t || 2));
  // ferma il volo all'inizio o alla fine e ne misura il posto
  const volo = fine => pg.evaluate(fine => { const e = document.querySelector('.cop-volo'); if (!e) return null; const a = e.getAnimations()[0]; a.pause(); a.currentTime = fine ? 320 : 0; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width }; }, fine);
  const giro = async (nome, sel, dest) => {
    const da = await R(sel + ' .cop');
    await pg.evaluate(s => document.querySelector(s).click(), sel);
    await pg.waitForSelector('.cop-volo', { timeout: 1500, state: 'attached' }).catch(() => 0);
    let i = await volo(false), f = await volo(true), vera = await R(dest);
    v(nome + ': parte dal riquadro', vicini(i, da), { i, da });
    v(nome + ': arriva sulla copertina della pagina, nascosta intanto', vicini(f, vera) && vera.vis === 'hidden', { f, vera });
    await att(500); vera = await R(dest);
    v(nome + ': poi si vede quella vera', vera.vis === 'visible' && !(await R('.cop-volo')), vera);
    await pg.evaluate(() => history.back());
    await pg.waitForSelector('.cop-volo', { timeout: 1500, state: 'attached' }).catch(() => 0);
    f = await volo(true); const cel = await R(sel + ' .cop');
    v(nome + ': al ritorno torna nel riquadro', vicini(f, cel) && cel.vis === 'hidden', { f, cel });
    await att(500); v(nome + ': il riquadro si rivede', (await R(sel + ' .cop')).vis === 'visible' && !(await R('.cop-volo')));
  };
  await giro('podcast', '#griglia .cel[data-a="apriPod"]', '.scheda-p .cop');
  if (process.argv[2]) { // fotogrammi
    await pg.evaluate(() => document.querySelector('#griglia .cel[data-a="apriPod"]').click()); await pg.waitForSelector('.cop-volo', { state: 'attached' });
    for (const t of [0, 60, 120, 320]) { await pg.evaluate(t => document.getAnimations().forEach(a => { a.pause(); a.currentTime = t; }), t); await foto('pod-' + t); }
    await att(500); await pg.evaluate(() => { document.getAnimations().forEach(a => a.finish()); history.back(); }); await att(700);
  }
  // da un menu, senza copertina: passaggio di sempre
  await pg.evaluate(() => apri({ tipo: 'podcast', id: Object.keys(S.podcast)[0] }));
  v('senza copertina toccata: scivola come prima', await pg.evaluate(() => !document.querySelector('.cop-volo') && !!document.querySelector('.pagina.anim-avanti'))); await att(500);
  await pg.evaluate(() => history.back()); await att(600);
  // libro
  await pg.evaluate(() => {
    for (var i = 0; i < 4; i++) S.libri['p' + i] = ({ id: 'p' + i, titolo: 'Libro di prova ' + i, autore: 'Autore A', fonte: 'file', aggiunto: Date.now() - i, dur: 3600, file: [{ url: 'x', dur: 3600 }], capitoli: [], pos: 0 });
    S.imp.sezione = 'libri'; salvaStato(); vaiScheda('libreria');
  }); await att(600);
  if (await R('[data-a="libPagina"] .cop')) await giro('libro', '[data-a="libPagina"]', '.pl-cop .cop'); else v('libro in elenco', false, await pg.evaluate(() => vista.innerHTML.slice(0, 600)));
  // Novità
  await pg.evaluate(() => { S.imp.sezione = 'podcast'; Object.values(S.ep).flat().slice(0, 3).forEach(e => { e.nuova = true; e.data = e.arr = Date.now() + 5000; }); window._avvisiTolti = []; vaiScheda('novita'); render(); }); await att(400);
  const st = () => pg.evaluate(() => ({ n: tutteNuove().length, arch: Object.values(S.ep).flat().filter(e => e.archiviata).length, asc: Object.values(S.ep).flat().filter(e => e.ascoltata).length, pall: Object.keys(S.podcast).filter(p => haPallino(p)).length, via: (window._avvisiTolti || []).length }));
  let s0 = await st(); v('tre puntate in Novità', s0.n === 3, s0);
  await pg.evaluate(() => foglioEp(tutteNuove()[0].id)); await att(400); await foto('foglio-puntata');
  await pg.click('#foglio [data-a="viaNov"]'); await att(500); let s = await st();
  v('Togli da Novità: esce senza essere archiviata né ascoltata', s.n === 2 && s.arch === s0.arch && s.asc === s0.asc, s); await foto('tolta');
  await pg.click('#toast [data-a="azioneToast"]'); await att(200); v('Annulla la rimette', (await st()).n === 3);
  await pg.click('[data-a="svuotaNov"]'); await att(400); await foto('foglio-tutte');
  await pg.click('#foglio [data-x="viaNovTutte"]'); await att(500); s = await st();
  v('Togli tutte: Novità vuota, niente archiviato', s.n === 0 && s.arch === s0.arch, s);
  await pg.click('#toast [data-a="azioneToast"]'); await att(200);
  await pg.click('[data-a="svuotaNov"]'); await att(400); await pg.click('#foglio [data-x="archiviaTutte"]'); await att(500); s = await st();
  v('pallino in Libreria spento e notifiche di Android tolte', s0.pall === 1 && s.pall === 0 && s.via >= 3, [s0, s]);
  v('Archivia tutte resta', s.n === 0 && s.arch === s0.arch + 3, s);
  // aprendo il podcast: pallino e notifica via, la puntata resta in Novità
  s = await pg.evaluate(() => { const l = Object.values(S.ep).find(l => !l.some(e => e.archiviata)), e = l[0]; e.nuova = true; e.arr = Date.now() - 10; e.data = Date.now(); window._avvisiTolti = []; const prima = haPallino(e.pid); podcastVisto(e.pid); return { prima, dopo: haPallino(e.pid), nov: eNuova(e), k: e.pid + e.guid }; }); await att(500);
  v('podcast aperto: pallino e notifica via, resta in Novità', s.prima && !s.dopo && s.nov && await pg.evaluate(k => window._avvisiTolti.indexOf(k) >= 0, s.k), s);
  // animazioni ridotte
  const p2 = await apri({ reducedMotion: 'reduce' }); await p2.evaluate(() => document.querySelector('#griglia .cel[data-a="apriPod"]').click());
  v('animazioni spente: nessun volo', await p2.evaluate(() => !document.querySelector('.cop-volo') && !!document.querySelector('.scheda-p')));
  v('nessun errore JS', !err.length, err); await b.close(); process.exit(ok ? 0 : 1);
})();
