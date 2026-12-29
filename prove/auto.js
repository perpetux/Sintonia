// Android Auto: libreria scritta per il servizio (coda, novità, scaricate, podcast, radio, audiolibri) e adozione
// di quello che è partito in auto tornando nell'app.
// Uso: NODE_PATH=/tmp/pw/node_modules node prove/auto.js
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ locale: 'it-IT', viewport: { width: 390, height: 844 } });
  const pg = await ctx.newPage(); await pg.addInitScript(() => localStorage.setItem('sintonia-avvio', '1'));
  const err = []; pg.on('pageerror', e => err.push(e.message));
  let ok = true; const v = (n, c, x) => { console.log((c ? 'OK   ' : 'NO   ') + n + (!c && x !== undefined ? '  → ' + JSON.stringify(x) : '')); ok = ok && c; };
  const att = (ms = 300) => pg.waitForTimeout(ms);
  await pg.goto('http://127.0.0.1:8765/www/index.html');
  await pg.setInputFiles('#file', path.resolve(__dirname, 'dati/prova.opml'));
  await pg.waitForSelector('text=Importazione finita', { timeout: 20000 });
  const ids = await pg.evaluate(() => {
    nascondiFoglio(); STRATI = []; foglioAperto = false; Lettore.carica = () => Promise.resolve();
    const ps = Object.keys(S.podcast), a = S.ep[ps[0]][0], b2 = S.ep[ps[1]][0];
    S.coda = [b2.id]; a.file = '/dati/a.mp3'; a.fileData = Date.now();
    S.radio.rA = { id: 'rA', titolo: 'Radio A', url: 'http://x/r', img: 'http://x/r.png' }; S.ordineR = [{ t: 'p', id: 'rA', dim: '1' }];
    S.libri.bL = { id: 'bL', src: 'tel', titolo: 'Libro A', autore: 'Autore A', file: [{ uri: 'content://x/1.mp3', nome: 'Uno' }, { uri: 'content://x/2.mp3', nome: 'Due' }], pos: { i: 1, t: 30 }, gruppo: 'corrente', ultimo: Date.now(), segni: [] };
    ascolta(a.id); scriviAutoOra(); return [a.id, b2.id, ps[0]];
  });
  const d = await pg.evaluate(() => window._auto);
  v('nomi nella lingua dell\'app', d && d.t.coda === 'Coda' && d.t.libri === 'Audiolibri', d && d.t);
  v('coda: in ascolto e poi la coda', d.coda.join() === [ids[0], ids[1]].join(), d.coda);
  v('scaricate: con il file sul telefono', d.scaricate[0] === ids[0] && d.ep[ids[0]].url === '/dati/a.mp3');
  v('podcast con le puntate', d.podcast.length >= 3 && d.podcast[0].ep.length > 0);
  v('radio preferita e libro con i file e la posizione', d.radio[0].id === 'rA' && d.libri[0].id === 'bL' && d.libri[0].file.length === 2 && d.libri[0].i === 1 && d.libri[0].pos === 30);
  v('copertine solo da internet (l\'auto non legge i file dell\'app)', Object.values(d.ep).every(e => !e.img || /^https?:/.test(e.img)));
  // podcast con la notifica: puntate nuove in evidenza, solo i loro id tra i noti
  const n = await pg.evaluate(p => {
    const ps = Object.keys(S.podcast), e = S.ep[p][5], f = S.ep[ps[1]][5];
    S.podcast[p].imp.avvisi = true; [e, f].forEach(x => { x.nuova = true; x.ascoltata = false; x.data = Date.now() - 1000; });
    scriviAutoOra(); const a = window._auto;
    return { e: e.id, f: f.id, a, noto: !!a.noti[e.id], altro: !!a.noti[f.id], n: a.podcast.find(x => x.id === p).n };
  }, ids[2]);
  v('avvisate: solo i podcast con il campanello', n.a.avvisate.includes(n.e) && !n.a.avvisate.includes(n.f) && n.a.novita.includes(n.f) && n.a.avvisati.join() === ids[2], n.a.avvisate);
  v('puntate note e conteggio delle nuove', n.noto && n.altro && n.n >= 1 && n.a.t.home === 'Home', [n.noto, n.altro, n.n]);
  // non si riscrive se non cambia niente
  await pg.evaluate(() => { window._auto = null; scriviAutoOra(); });
  v('senza cambiamenti: nessuna nuova scrittura', await pg.evaluate(() => window._auto === null));
  // tornando nell'app: in auto è partita un'altra puntata
  const altro = await pg.evaluate(p => S.ep[p][3].id, ids[2]);
  await pg.evaluate(id => adottaNativo({ pronto: true, id, playing: true, vuole: true, pos: 42 }), altro);
  v('adottata la puntata partita in auto', await pg.evaluate(id => S.corrente === id && puntata(id).pos === 42 && playing && !altroOra(), altro));
  await pg.evaluate(() => adottaNativo({ pronto: true, id: 'rA', playing: true, vuole: true }));
  v('adottata la radio', await pg.evaluate(() => S.radioOra === 'rA'));
  await pg.evaluate(() => adottaNativo({ pronto: true, id: 'bL:0', playing: true, vuole: true, pos: 5 }));
  v('adottato il libro', await pg.evaluate(() => S.libroOra === 'bL' && !S.radioOra && S.libri.bL.pos.i === 0));
  // staccata l'auto il lettore è in pausa: quello che contiene si adotta lo stesso (prima l'app ci ricaricava sopra la puntata)
  await pg.evaluate(id => { ascolta(id); S.imp.sezione = 'podcast'; }, ids[0]);
  v('libro in pausa adottato', await pg.evaluate(() => adottaNativo({ pronto: true, id: 'bL:1', playing: false, vuole: false, pos: 77 }) && S.libroOra === 'bL' && !playing));
  v('l\'app passa alla sezione Audiolibri', await pg.evaluate(() => S.imp.sezione === 'libri'));
  v('stesso elemento: niente da adottare', await pg.evaluate(() => !adottaNativo({ pronto: true, id: 'bL:1', playing: false, vuole: false })));
  // a fine puntata con l'app ferma il servizio sceglie da auto.json
  const d2 = await pg.evaluate(id => { S.imp.sezione = 'podcast'; ascolta(id); S.imp.fineCoda = 'intelligente'; autoUltimo = ''; scriviAutoOra(); return window._auto; }, ids[0]);
  v('dopo la puntata in ascolto viene la coda', d2.dopo[ids[0]] === ids[1] && d2.primaCoda === ids[1], d2.dopo);
  v('dopo l\'ultima della coda: scelta intelligente', !!d2.dopo[ids[1]] && d2.dopo[ids[1]] !== ids[1] && !!d2.ep[d2.dopo[ids[1]]], d2.dopo);
  v('scelta generica e modo', d2.modo === 'intelligente' && !!d2.poi && !!d2.ep[d2.poi], [d2.modo, d2.poi]);
  const d3 = await pg.evaluate(() => { S.imp.fineCoda = 'ferma'; autoUltimo = ''; scriviAutoOra(); return window._auto; });
  v('con "Fermati" il servizio non continua', d3.modo === 'ferma' && !d3.poi, [d3.modo, d3.poi]);
  // puntate finite dal servizio ad app ferma: segnate come ascoltate alla riapertura
  await pg.evaluate(id => { window._finiteNative = [id]; return finiteNative(); }, ids[1]);
  v('finita ad app ferma segnata come ascoltata', await pg.evaluate(id => puntata(id).ascoltata && S.coda.indexOf(id) < 0, ids[1]));
  // notificata ad app chiusa, finita in auto e non ancora letta dal feed: l'app la prende e la segna ascoltata
  const x = await pg.evaluate(async p => {
    const id = 'e' + hash(p + '|guid-auto');
    window._puntateAuto = [{ id, pid: p, guid: 'guid-auto', t: 'Da auto', url: 'http://x/auto.mp3', dur: 600, data: Date.now() }];
    window._finiteNative = [id]; await puntateDaAuto(); await finiteNative();
    const c = unisciPuntate(p, [{ guid: 'guid-auto', titolo: 'Dal feed', data: Date.now(), url: 'http://x/auto.mp3', dur: 610 }], false);
    return { e: puntata(id), doppie: S.ep[p].filter(q => q.guid === 'guid-auto').length, c: c.length };
  }, ids[2]);
  v('puntata ascoltata in auto prima del feed: presa, ascoltata, mai doppia', x.e && x.e.ascoltata && x.e.titolo === 'Dal feed' && x.doppie === 1 && x.c === 0, x);
  // scesi dall'auto: il servizio è stato chiuso (lettore vuoto) dopo una puntata; l'app aveva un libro finito
  const y = await pg.evaluate(p => {
    const e = S.ep[p][2]; e.ascoltata = false; e.archiviata = false;
    S.libri.bL.gruppo = 'finito'; S.libroOra = 'bL'; S.imp.sezione = 'libri';
    localStorage.setItem('sintonia-nascosta', String(Date.now() - 60000));
    window._posNative = [{ id: 'bL', pos: 10, t: Date.now() - 50000, dur: 100, i: 1 }, { id: e.id, pos: 321, t: Date.now() - 5000, dur: 1800 }];
    return posizioniNative().then(() => ({ ad: adottaUltimo({ pronto: false }), id: e.id, corr: S.corrente, libro: S.libroOra, sez: S.imp.sezione, pos: e.pos }));
  }, ids[2]);
  v('lettore chiuso dopo l\'auto: si riprende la puntata, non il libro', y.ad && y.corr === y.id && !y.libro && y.sez === 'podcast' && y.pos === 321, y);
  const z = await pg.evaluate(p => {
    const e = S.ep[p][S.ep[p].length - 1]; localStorage.setItem('sintonia-nascosta', String(Date.now()));
    window._posNative = [{ id: e.id, pos: 5, t: Date.now() - 9000, dur: 1800 }];
    return posizioniNative().then(() => adottaUltimo({ pronto: false }));
  }, ids[2]);
  v('ascolto di prima di chiudere l\'app: niente da adottare', !z, z);
  const w = await pg.evaluate(p => {
    const e = S.ep[p][1]; localStorage.setItem('sintonia-nascosta', '1');
    window._posNative = [{ id: e.id, pos: 5, t: Date.now(), dur: 1800 }];
    return posizioniNative().then(() => adottaUltimo({ pronto: true, id: 'rA' }));
  }, ids[2]);
  v('lettore con altro dentro: non si tocca', !w, w);
  const fin = await pg.evaluate(() => {
    const l = S.libri.bL; l.gruppo = 'corrente'; l.posT = 0; l.file[1].dur = 0;
    window._posNative = [{ id: 'bL', pos: 595, t: Date.now(), dur: 600, i: 1 }];
    return posizioniNative().then(() => l.gruppo);
  });
  v('libro finito ad app chiusa: segnato finito', fin === 'finito', fin);
  // Home: continua ad ascoltare di tutte le sezioni, in ordine di ultimo ascolto
  const h = await pg.evaluate(p => {
    const ora = Date.now(), m = 6e4, [e, e2] = Object.keys(S.ep).filter(q => S.ep[q].length > 3).flatMap(q => S.ep[q]).slice(2, 4);
    S.libroOra = null; S.radioOra = null; S.musicaOra = null; playing = false; Object.values(S.ep).flat().forEach(x => { x.pos = 0; });
    S.corrente = e.id; Object.assign(e, { pos: 60, suonata: ora - 40 * m, posT: ora - 30 * m, ascoltata: false, archiviata: false });
    Object.assign(e2, { pos: 60, suonata: ora - 5 * m, posT: ora - 5 * m, ascoltata: false, archiviata: false });
    S.radio.rA = Object.assign(S.radio.rA || { id: "rA", titolo: "Radio A", url: "http://x/a" }, { ultimo: ora - 10 * m }); S.radio.rB = { id: 'rB', titolo: 'Radio B', url: 'http://x/b', ultimo: ora - 90 * m }; S.recentiR = ['rA', 'rB'];
    S.libri.bL.gruppo = 'corrente'; S.libri.bL.ultimo = ora - 20 * m; S.libri.bL.posT = ora - 20 * m;
    localStorage.setItem('sintonia-auto-musica', JSON.stringify([{ id: 'mus:x', t: 'Album A', brani: [{ id: 'm1' }], i: 0, q: ora - 15 * m }]));
    autoUltimo = ''; scaffAuto = null; scriviAutoOra(); const a = window._auto;
    return { rec: a.recenti, att: [e2.id, 'rA', 'mus:x', 'libro:bL', e.id, 'rB'], q: a.quando, rr: a.radioRec.map(x => x.id), pod: a.podcast[0], ult: Math.max(...S.ep[a.podcast[0].id].map(x => x.data)) };
  }, ids[2]);
  v('Home: puntate, radio, musica e libri in ordine di ultimo ascolto', h.rec.join() === h.att.join() && h.rec.every(i => h.q[i] > 0), h);
  const cp = await pg.evaluate(() => {
    const p = S.podcast[Object.keys(S.podcast)[0]]; Object.assign(p, { img: 'http://x/p.png', cop: '/dati/p.jpg', copDa: 'http://x/p.png' });
    S.libri.bL.cop = '/dati/L.jpg'; autoUltimo = ''; scaffAuto = null; scriviAutoOra(); const a = window._auto; return { c: a.copie['http://x/p.png'], l: a.libri.find(x => x.id === 'bL') };
  });
  v('copertine salvate sul telefono indicate al servizio', cp.c === '/dati/p.jpg' && cp.l.cop === '/dati/L.jpg' && cp.l.img === '', cp);
  v('radio recenti non preferite a parte', h.rr.join() === 'rB', h.rr);
  v('podcast con il feed e la data dell\'ultima puntata', /^http/.test(h.pod.u) && h.pod.ult === h.ult, h.pod);
  // velocità, silenzi e voce: quello che parte in auto suona come nell'app
  const so = await pg.evaluate(() => {
    const ps = Object.keys(S.podcast), [p, q] = ps, prima = JSON.stringify([S.imp, S.podcast[p].imp]);
    S.podcast[p].imp = Object.assign({}, S.podcast[p].imp, { vel: 1.5, chiara: true }); S.imp.vel = 1.2; S.imp.silenzi = true; S.imp.voce = true; S.imp.uniforme = false;
    Object.assign(S.libri.bL, { vel: 1.25, silenzi: true }); autoUltimo = ''; scaffAuto = null; const a = datiAuto();
    const di = x => Object.keys(a.ep).filter(id => puntata(id).pid === x).map(id => [a.ep[id].v, a.ep[id].c].join()), l = a.libri.find(x => x.id === 'bL');
    const r = { p: di(p), q: di(q), pod: a.podcast.find(x => x.id === p), l: [l.v, l.z], s: a.suono };
    S.imp.vel = 1; const n = datiAuto(); r.n = Object.keys(n.ep).filter(id => puntata(id).pid === q).some(id => 'v' in n.ep[id]);
    const o = JSON.parse(prima); S.imp = o[0]; S.podcast[p].imp = o[1] || undefined; delete S.libri.bL.vel; delete S.libri.bL.silenzi; return r;
  });
  v('velocità e voce chiara del podcast nelle sue puntate', so.p.length > 0 && so.p.every(x => x === '1.5,1') && so.pod.v === 1.5 && so.pod.c === 1, so);
  v('le altre puntate con la velocità generale', so.q.length > 0 && so.q.every(x => x === '1.2,') && so.n === false, so);
  v('libro: velocità e silenzi suoi; silenzi, voce e volume generali a parte', so.l.join() === '1.25,1' && so.s.z === 1 && so.s.f === 1 && so.s.u === 0, so);
  // audiolibri: seguiti e titoli simili
  const li = await pg.evaluate(() => {
    const f = [{ uri: 'content://x/1.mp3', nome: 'Uno' }], n = (id, o) => { S.libri[id] = Object.assign({ id, src: 'tel', titolo: id, autore: 'Autore X', file: f, pos: { i: 0, t: 0 }, gruppo: 'nuovo', segni: [] }, o); };
    n('bS1', { serie: 'Saga', parte: '1', gruppo: 'finito', ultimo: 5e12 }); n('bS2', { serie: 'Saga', parte: '2' }); n('bS3', { serie: 'Saga', parte: '3' });
    n('bT1', { serie: 'Ciclo', parte: '1', autore: 'Autore Y', gruppo: 'corrente', ultimo: 4e12 }); n('bT2', { serie: 'Ciclo', parte: '2', autore: 'Autore Y' });
    n('bZ1', { autore: 'Autore X' }); n('bZ2', { autore: 'Autore Q', generi: ['Giallo'] }); n('bZ3', { autore: 'Autore X', lingua: 'en' }); S.libri.bS1.lingua = 'it'; S.libri.bT1.lingua = 'it';
    autoUltimo = ''; scriviAutoOra(); const a = window._auto, o = {}; a.libriSez.forEach(z => { o[z.k] = z.ids; });
    return { o, dopo: a.libri.find(x => x.id === 'bT1').dopo, tutti: a.libriSez.flatMap(z => z.ids).every(i => a.libri.some(x => x.id === i)), doppi: a.libriSez.flatMap(z => z.ids) };
  });
  v('audiolibri: il seguito della serie finita, poi di quella in corso', li.o.serie.join() === 'bS2,bT2' && li.dopo === 'bT2', li);
  v('titoli simili: stesso autore e stessa lingua, mai a metà serie', li.o.simili.includes('bZ1') && !li.o.simili.some(i => ['bZ2', 'bZ3', 'bS3'].includes(i)), li.o);
  v('ogni libro una volta sola e con i suoi dati', li.tutti && new Set(li.doppi).size === li.doppi.length, li.doppi);
  v('nessun errore di pagina', !err.length, err);
  console.log(ok ? 'TUTTO OK' : 'QUALCOSA NON VA');
  await b.close(); process.exit(ok ? 0 : 1);
})();
