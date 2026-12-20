// Copertine dei libri salvate nei file dell'app (Salvo, 2026-12-19: "non funzionano le copertine, lasciarle in cache"):
// Audible / Audiobookshelf / foto di TDLib → copia locale con copOrig; copia sparita → rifatta; foto di Telegram salvate man mano.
// Nativo simulato (NATIVO = true, Scarichi.copertina e Scarichi.mancanti finti).
// Uso: NODE_PATH=/tmp/pw/node_modules node prove/copertine-libri.js
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium', args: ['--no-sandbox'] });
  const pg = await b.newPage({ locale: 'it-IT', viewport: { width: 390, height: 844 } });
  await pg.addInitScript(() => localStorage.setItem('sintonia-avvio', '1'));
  const err = []; pg.on('pageerror', e => err.push(e.message));
  let ok = true; const v = (n, c, x) => { console.log((c ? 'OK   ' : 'NO   ') + n + (!c && x !== undefined ? '  → ' + JSON.stringify(x) : '')); ok = ok && c; };
  await pg.goto('http://127.0.0.1:8765/www/index.html');
  await pg.waitForTimeout(800);

  await pg.evaluate(() => {
    window.NATIVO = true; NATIVO = true;
    window._file = {}; window._chiamate = []; window._rotte = {};
    Scarichi.copertina = (id, url, forza, o) => {
      _chiamate.push({ id, url, o });
      if (_rotte[url]) return Promise.reject(new Error('rete'));
      const f = '/data/files/copertine/' + id + '.jpg'; _file[f] = 1; return Promise.resolve({ file: f });
    };
    Scarichi.mancanti = l => Promise.resolve(l.filter(f => !_file[f]));
    const lib = (id, x) => Object.assign({ id, titolo: 'Libro ' + id, autore: 'Autore A', file: [{ uri: 'x', nome: 'Uno', dur: 1 }], pos: { i: 0, t: 0 }, gruppo: 'nuovo', segni: [], descr: 'x', durCat: 1 }, x);
    _file['/data/files/tg-file/photos/1.jpg'] = 1;
    _file['/data/files/libri/bT.jpg'] = 1;
    S.libri.bA = lib('bA', { src: 'tg', cop: 'https://m.media-amazon.com/images/I/a.jpg', copDa: 'Audible' });
    S.libri.bB = lib('bB', { src: 'abs', cop: 'http://srv.local/api/items/1/cover?width=600&format=jpeg' });
    S.libri.bC = lib('bC', { src: 'tg', cop: '/data/files/tg-file/photos/1.jpg', tg: { chat: '1', foto: { id: 7 } } });
    S.libri.bT = lib('bT', { src: 'tel', cop: '/data/files/libri/bT.jpg' });
    S.libri.bR = lib('bR', { src: 'tg', cop: 'https://rotta.example/r.jpg' });
    S.absSrv = { url: 'http://srv.local', acc: 'tok' };
    _rotte['https://rotta.example/r.jpg'] = 1;
    curaCopLibri(true);
  });
  await pg.waitForTimeout(1500);
  let r = await pg.evaluate(() => ({ l: Object.fromEntries(Object.values(S.libri).map(l => [l.id, { cop: l.cop, orig: l.copOrig }])), c: _chiamate }));
  v('Audible: copia locale, fonte ricordata', r.l.bA.cop === '/data/files/copertine/LbA.jpg' && r.l.bA.orig === 'https://m.media-amazon.com/images/I/a.jpg', r.l.bA);
  v('Audiobookshelf: copia locale con il token', r.l.bB.cop === '/data/files/copertine/LbB.jpg' && r.c.some(x => x.id === 'LbB' && x.o.auth === 'Bearer tok'), r.c.find(x => x.id === 'LbB'));
  v('foto di TDLib copiata fuori dalla cartella di TDLib', r.l.bC.cop === '/data/files/copertine/LbC.jpg' && r.l.bC.orig === '/data/files/tg-file/photos/1.jpg', r.l.bC);
  v('copertina del telefono: non toccata', r.l.bT.cop === '/data/files/libri/bT.jpg' && !r.l.bT.orig, r.l.bT);
  v('copie dei libri intere, 600 px', r.c.every(x => x.o.quadrata === false && x.o.lato === 600), r.c);
  v('download fallito: resta l\'indirizzo web', r.l.bR.cop === 'https://rotta.example/r.jpg', r.l.bR);
  const tent = await pg.evaluate(() => { curaCopLibri(true); return new Promise(ok => setTimeout(() => { curaCopLibri(true); setTimeout(() => { curaCopLibri(true); setTimeout(() => ok(_chiamate.filter(x => x.id === 'LbR').length), 400); }, 400); }, 400)); });
  v('download fallito: al massimo 3 tentativi per avvio', tent === 3, tent);

  // la copia sparisce (pulizia di Android, ripristino): si torna alla fonte e si rifà
  await pg.evaluate(() => { delete _file['/data/files/copertine/LbA.jpg']; delete _file['/data/files/copertine/LbC.jpg']; delete _file['/data/files/tg-file/photos/1.jpg']; _chiamate.length = 0; curaCopLibri(true); });
  await pg.waitForTimeout(1200);
  r = await pg.evaluate(() => ({ a: S.libri.bA.cop, c: S.libri.bC.cop, corig: S.libri.bC.copOrig, ch: _chiamate.map(x => x.id) }));
  v('copia di Audible sparita: riscaricata', r.a === '/data/files/copertine/LbA.jpg' && r.ch.includes('LbA'), r);
  v('copia e foto di TDLib sparite: copertina tolta (Telegram la riscarica)', !r.c && !r.corig, r);

  // Audiobookshelf rilegge il libro: la copia resta
  const abs = await pg.evaluate(() => { const l = S.libri.bB, c = l.cop; if (!l.copMan) { const uc = 'http://srv.local/api/items/1/cover?width=600&format=jpeg'; if (!(l.copOrig === uc && l.cop)) l.cop = uc; } return l.cop === c; });
  v('Audiobookshelf riletto: la copia salvata resta', abs);

  // foto di Telegram: ogni foto salvata subito, non alla fine del giro
  const tg = await pg.evaluate(async () => {
    window.tgPronto = () => true; tgPronto = window.tgPronto;
    let salvati = 0; const vecchio = DB.scrivi; DB.scrivi = function (k, val) { if (k === 'stato') salvati++; return vecchio.apply(this, arguments); };
    for (let i = 0; i < 3; i++) S.libri['bF' + i] = { id: 'bF' + i, src: 'tg', titolo: 'Foto ' + i, autore: '', file: [], pos: { i: 0, t: 0 }, gruppo: 'nuovo', segni: [], tg: { chat: '1', foto: { id: 100 + i } } };
    TgN.chiedi = q => new Promise(ok => setTimeout(() => { const p = '/data/files/tg-file/photos/f' + q.file_id + '.jpg'; _file[p] = 1; ok({ local: { path: p } }); }, q.file_id === 102 ? 6000 : 50));
    tgScaricaCopertine();
    await new Promise(ok => setTimeout(ok, 5000)); // il giro è ancora a metà (la terza foto tarda)
    const meta = { s: salvati, f0: S.libri.bF0.cop, f2: S.libri.bF2.cop };
    DB.scrivi = vecchio; return meta;
  });
  v('foto di Telegram: stato salvato a metà giro', tg.s > 0, tg);
  v('foto di Telegram: copiata nei file dell\'app', tg.f0 === '/data/files/copertine/LbF0.jpg' && !tg.f2, tg);
  // (2026-12-20) foto bloccata: dopo 30 s si passa alla successiva; due fallimenti → Audible
  const blocco = await pg.evaluate(async () => {
    await (VT.copGiro || Promise.resolve());
    const vecchioTo = window.setTimeout; window.setTimeout = (f, ms, ...a) => vecchioTo(f, ms === 30000 ? 300 : ms, ...a);
    const lib = (id, t) => ({ id, src: 'tg', titolo: 'Blocco ' + id, autore: '', file: [], pos: { i: 0, t: 0 }, gruppo: 'nuovo', segni: [], aggiunto: t, tg: { chat: '1', foto: { id: id === 'bX1' ? 900 : 901 } } });
    S.libri.bX1 = lib('bX1', 2); S.libri.bX2 = lib('bX2', 1);
    const annullati = [];
    TgN.chiedi = q => q['@type'] === 'cancelDownloadFile' ? (annullati.push(q.file_id), Promise.resolve({})) :
      q.file_id === 900 ? new Promise(() => {}) : Promise.resolve({ local: { path: '/data/files/tg-file/photos/x2.jpg' } });
    _file['/data/files/tg-file/photos/x2.jpg'] = 1;
    await tgScaricaCopertine();
    const primo = { x1: S.libri.bX1.cop, ko: S.libri.bX1.fotoKo, x2: S.libri.bX2.cop, annullati: annullati.slice() };
    await tgScaricaCopertine();
    window.setTimeout = vecchioTo;
    return Object.assign(primo, { ko2: S.libri.bX1.fotoKo, audible: copDaCercare(S.libri.bX1), giro: !!VT.copGiro });
  });
  v('foto bloccata: annullata, il giro va avanti', !blocco.x1 && blocco.ko === 1 && blocco.annullati.includes(900) && blocco.x2 === '/data/files/copertine/LbX2.jpg', blocco);
  v('due fallimenti: copertina cercata su Audible', blocco.ko2 === 2 && blocco.audible && !blocco.giro, blocco);

  // pagina di un libro senza copertina: foto del canale con priorità alta
  const pag = await pg.evaluate(async () => {
    let prio = 0;
    TgN.chiedi = q => { if (q['@type'] === 'downloadFile') prio = q.priority; return Promise.resolve({ local: { path: '/data/files/tg-file/photos/p.jpg' } }); };
    _file['/data/files/tg-file/photos/p.jpg'] = 1;
    S.libri.bP = { id: 'bP', src: 'tg', titolo: 'Pagina', autore: 'Autore A', file: [{ uri: 'tg://1/9', nome: 'Uno', dur: 1 }], pos: { i: 0, t: 0 }, gruppo: 'nuovo', segni: [], descr: 'x', durCat: 1, tg: { chat: '1', foto: { id: 50 } } };
    S.imp.sezione = 'libri'; apri({ tipo: 'libroL', id: 'bP' });
    await new Promise(ok => setTimeout(ok, 600));
    return { prio, cop: S.libri.bP.cop };
  });
  v('pagina del libro: foto scaricata subito, priorità 32', pag.prio === 32 && pag.cop === '/data/files/copertine/LbP.jpg', pag);
  v('nessun errore', err.length === 0, err);
  console.log(ok ? 'TUTTO OK' : 'QUALCOSA NON VA');
  await b.close(); process.exit(ok ? 0 : 1);
})();
