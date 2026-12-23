// Libreria degli audiolibri a pezzi (2026-12-20: "ci vogliono anche 3 secondi per ritornare alla lista dei libri"):
// con 3.000 libri si disegnano i primi 60, gli altri arrivano scorrendo; tornando da un libro la posizione si ritrova;
// tempi con la CPU rallentata 6 volte (circa un telefono). Uso: NODE_PATH=/tmp/pw/node_modules node prove/griglia-pezzi.js
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium', args: ['--no-sandbox'] });
  const pg = await b.newPage({ locale: 'it-IT', viewport: { width: 390, height: 844 } });
  await pg.addInitScript(() => localStorage.setItem('sintonia-avvio', '1'));
  const err = []; pg.on('pageerror', e => err.push(e.message));
  let ok = true; const v = (n, c, x) => { console.log((c ? 'OK   ' : 'NO   ') + n + (!c && x !== undefined ? '  → ' + JSON.stringify(x) : '')); ok = ok && c; };
  await pg.goto('http://127.0.0.1:8765/www/index.html'); await pg.waitForTimeout(800);
  await pg.evaluate(() => {
    window.fetch = () => Promise.resolve(new Response('{}'));
    S.libri = {};
    for (let i = 0; i < 3000; i++) S.libri['b' + i] = { id: 'b' + i, src: 'tg', titolo: 'Libro ' + String(i).padStart(4, '0'), autore: 'Autore ' + (i % 300), serie: i % 3 ? 'Saga ' + (i % 400) : '', parte: String(i % 7), file: [{ uri: 'tg://1/' + i, nome: 'f', dur: 3600, dim: 1 }], pos: { i: 0, t: 0 }, gruppo: 'nuovo', aggiunto: i, ultimo: 0, segni: [], descr: 'x', durCat: 3600, serieCercata: Date.now(), copCercata: Date.now(), descrCercata: Date.now(), durCercata: Date.now(), tg: { chat: '1', foto: null } };
    window.tgLibriAttivi = () => true; S.imp.sezione = 'libri'; V.scheda = 'libreria'; S.imp.libSez = 'libreria'; S.imp.libVista = 'griglia'; render();
  });
  await pg.waitForTimeout(500);
  const conta = () => pg.evaluate(() => document.querySelectorAll('#vista .lib-c').length);
  const n0 = await conta();
  v('all\'apertura solo i primi libri (non 3.000)', n0 > 0 && n0 <= 300, n0);
  // scorrendo fino in fondo arrivano tutti
  for (let i = 0; i < 200; i++) { const fine = await pg.evaluate(() => { vista.scrollTop = vista.scrollHeight; return !document.querySelector('#vista .lib-resto'); }); if (fine) break; await pg.waitForTimeout(30); }
  const nT = await conta();
  const ultimo = await pg.evaluate(() => { const c = [...document.querySelectorAll('#vista .lib-c b')]; return c[c.length - 1].textContent; });
  v('scorrendo fino in fondo ci sono tutti i 3.000 libri, in ordine', nT === 3000 && ultimo === 'Libro 2999', { nT, ultimo });
  // posizione a metà, libro aperto, nuova copertina in sottofondo (firma cambiata = ridisegno), ritorno: stessa posizione
  const pos = await pg.evaluate(async () => {
    render(); await new Promise(ok => setTimeout(ok, 300));
    for (let i = 0; i < 40; i++) { vista.scrollTop = 30000; espandiResto(); await new Promise(ok => requestAnimationFrame(ok)); }
    vista.scrollTop = 30000; await new Promise(ok => setTimeout(ok, 100));
    const prima = vista.scrollTop;
    apri({ tipo: 'libroL', id: 'b5' }); await new Promise(ok => setTimeout(ok, 300));
    S.libri.b7.titolo = 'Libro 0007 bis';
    await new Promise(ok => { window.addEventListener('popstate', () => setTimeout(ok, 50), { once: true }); history.back(); });
    return { prima, dopo: vista.scrollTop };
  });
  v('tornando da un libro (anche con la libreria ridisegnata) la posizione resta', pos.prima > 20000 && Math.abs(pos.dopo - pos.prima) < 5, pos);
  // copertina arrivata in sottofondo mentre si guarda un libro: niente ridisegno, cambia solo quella copertina
  const cp = await pg.evaluate(async () => {
    vista.scrollTop = 0; S.imp.libSez = 'libreria'; render(); await new Promise(ok => setTimeout(ok, 200));
    const id = document.querySelector('#vista .lib-c').dataset.lib, prima = document.querySelector('#vista .lib-c');
    apri({ tipo: 'libroL', id: 'b5' }); await new Promise(ok => setTimeout(ok, 300));
    S.libri[id].cop = 'data:image/gif;base64,R0lGODlhAQABAAAAACw='; S.libri[id].copV = 2;
    let n = 0; const vr = window.render; window.render = function () { n++; return vr.apply(this, arguments); };
    await new Promise(ok => { window.addEventListener('popstate', () => setTimeout(ok, 50), { once: true }); history.back(); });
    window.render = vr;
    const im = document.querySelector('#vista [data-lib="' + id + '"] img');
    return { ridisegni: n, stessa: document.querySelector('#vista .lib-c') === prima, nuova: !!(im && im.src.startsWith('data:')) };
  });
  v('copertina arrivata mentre si guarda un libro: niente ridisegno, copertina aggiornata', cp.ridisegni === 0 && cp.stessa && cp.nuova, cp);
  // Serie e Autori a pezzi
  const sa = await pg.evaluate(() => { S.imp.libSez = 'serie'; render(); const s = document.querySelectorAll('#vista .gr-s > *').length; S.imp.libSez = 'autori'; render(); return { s, a: document.querySelectorAll('#vista .gr-a > *').length }; });
  v('Serie e Autori: solo i primi elementi', sa.s > 0 && sa.s <= 300 && sa.a > 0 && sa.a <= 300, sa);
  // scorrendo le serie, dati arrivati in sottofondo ridisegnano la pagina: si resta sull'elemento che si guardava (2026-12-23)
  for (const [sez, gr] of [['serie', '.gr-s'], ['autori', '.gr-a'], ['libreria', '.lib-griglia']]) {
    const g = await pg.evaluate(async ([sez, gr]) => {
      const fermo = n => new Promise(ok => setTimeout(ok, n)), primo = () => { const y = vista.getBoundingClientRect().top; const e = [...document.querySelectorAll('#vista ' + gr + ' > *')].find(x => x.getBoundingClientRect().bottom > y + 1); return e ? [e.dataset.k || e.dataset.lib, Math.round(e.getBoundingClientRect().top - y)] : null; };
      S.imp.libSez = sez; render(); vista.scrollTop = 0; await fermo(100);
      for (let i = 0; i < 30; i++) { vista.scrollTop += 700; await fermo(20); }
      await fermo(100); const prima = primo(), y0 = vista.scrollTop;
      render(); const dopo = primo(); await fermo(100);
      // e se sopra compare qualcosa di nuovo, non scivola
      S.libri.nuovo = Object.assign({}, S.libri.b1, { id: 'nuovo', titolo: 'Libro 0000 a', autore: 'Aaa', serie: 'Aaa', parte: '1' }); S.libri.nuovo2 = Object.assign({}, S.libri.nuovo, { id: 'nuovo2', titolo: 'Libro 0000 b', autore: 'Aab', serie: 'Aab' });
      S.libri.nuovo3 = Object.assign({}, S.libri.nuovo, { id: 'nuovo3', titolo: 'Libro 0000 c', autore: 'Aac', serie: 'Aac' });
      render(); const poi = primo(); ['nuovo', 'nuovo2', 'nuovo3'].forEach(k => delete S.libri[k]);
      return { y0, prima, dopo, poi };
    }, [sez, gr]);
    v(sez + ': ridisegno a metà elenco, stesso punto', g.y0 > 5000 && JSON.stringify(g.prima) === JSON.stringify(g.dopo), g);
    v(sez + ': elementi nuovi sopra, stesso punto', g.poi && Math.abs(g.poi[1] - g.prima[1]) < 3, g); // stessa riga alla stessa altezza
  }
  // il ridisegno in sottofondo aspetta che lo scorrimento sia finito
  const sf = await pg.evaluate(async () => {
    S.imp.libSez = 'serie'; render(); let n = 0; const vr = window.render; window.render = function () { n++; return vr.apply(this, arguments); };
    rendiFermo(); for (let i = 0; i < 10; i++) { vista.scrollTop += 60; await new Promise(ok => setTimeout(ok, 60)); if (i === 0) rendiFermo(); }
    const durante = n; await new Promise(ok => setTimeout(ok, 1800)); window.render = vr; return { durante, dopo: n };
  });
  v('in sottofondo: niente ridisegni mentre si scorre, uno solo dopo', sf.durante <= 1 && sf.dopo === sf.durante + 1, sf);
  // tempi con la CPU rallentata
  const cdp = await pg.context().newCDPSession(pg);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 });
  const t = await pg.evaluate(async () => {
    vista.scrollTop = 0; S.imp.libSez = 'libreria'; render(); await new Promise(ok => setTimeout(ok, 500));
    let t0 = performance.now(); render(); await new Promise(ok => requestAnimationFrame(() => setTimeout(ok, 0))); const ridisegno = performance.now() - t0;
    apri({ tipo: 'libroL', id: 'b10' }); await new Promise(ok => setTimeout(ok, 1500));
    t0 = performance.now(); await new Promise(ok => { window.addEventListener('popstate', () => requestAnimationFrame(() => setTimeout(ok, 0)), { once: true }); history.back(); });
    return { ridisegno: Math.round(ridisegno), indietro: Math.round(performance.now() - t0) };
  });
  v('CPU 6× più lenta: libreria di 3.000 libri in meno di 600 ms, ritorno in meno di 400 ms', t.ridisegno < 600 && t.indietro < 400, t);
  console.log('   tempi', JSON.stringify(t));
  v('nessun errore', err.length === 0, err);
  console.log(ok ? 'TUTTO OK' : 'QUALCOSA NON VA');
  await b.close(); process.exit(ok ? 0 : 1);
})();
