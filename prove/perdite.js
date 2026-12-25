// Niente dati persi: feed monchi o con identificativi cambiati, sincronizzazione tra due telefoni quando un feed non risponde,
// ripristino di file sbagliati o rovinati, salvataggi falliti, playlist della Musica, audiolibri. Dati e Drive finti.
// Uso: NODE_PATH=/tmp/pw/node_modules node prove/perdite.js
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium', args: ['--no-sandbox'] });
  let drive = null; const err = [];
  let ok = true; const v = (n, c, x) => { console.log((c ? 'OK   ' : 'NO   ') + n + (!c && x !== undefined ? '  → ' + JSON.stringify(x) : '')); ok = ok && !!c; };
  async function telefono(nome) {
    const ctx = await b.newContext({ locale: 'it-IT', viewport: { width: 390, height: 844 } });
    const pg = await ctx.newPage(); await pg.addInitScript(() => localStorage.setItem('sintonia-avvio', '1'));
    pg.on('pageerror', e => err.push(nome + ': ' + e.message));
    await pg.exposeFunction('driveLeggi', () => drive && JSON.parse(drive)); await pg.exposeFunction('driveScrivi', d => { drive = JSON.stringify(d); });
    await pg.goto('http://127.0.0.1:8765/www/index.html'); await pg.waitForTimeout(600); await finto(pg); return pg;
  }
  const finto = pg => pg.evaluate(() => { Remoto.leggi = () => driveLeggi(); Remoto.scrivi = d => driveScrivi(d); Drive.token = () => Promise.resolve({ token: 'x', email: 'utente.a@example.com' }); });
  const A = await telefono('A'), B = await telefono('B');
  await A.setInputFiles('#file', path.resolve(__dirname, 'dati/prova.opml')); await A.waitForSelector('text=Importazione finita', { timeout: 20000 });
  await A.evaluate(() => { nascondiFoglio(); STRATI = []; foglioAperto = false; });

  // ---------- feed
  const f = await A.evaluate(() => {
    const pid = Object.keys(S.podcast)[0], p = S.podcast[pid], base = Date.now() - 90 * 864e5, g = 10 * 864e5, r = {};
    p.aggiunto = base; S.ep[pid].forEach(e => delete idx[e.id]); S.ep[pid] = []; p.ultimaVista = 0;
    const n = (k, x) => Object.assign({ guid: 'g' + k, titolo: 'Puntata ' + k, data: base + k * g, dur: 60, url: 'http://x.prova/' + k + '.mp3?t=1', tipo: '', bytes: 1, img: '', note: '', capitoli: '' }, x);
    const tutte = [1, 2, 3, 4, 5, 6].map(k => n(k)); unisciPuntate(pid, tutte, true);
    const di = k => S.ep[pid].find(e => e.titolo === 'Puntata ' + k);
    di(1).ascoltata = true; di(2).archiviata = true; di(3).pos = 40; S.coda.push(di(4).id); const id1 = di(1).id, id5 = di(5).id;
    unisciPuntate(pid, [], false); r.vuoto = S.ep[pid].length;
    unisciPuntate(pid, [n(6)], false); r.monco = [1, 2, 3, 4, 5, 6].map(k => di(k) ? 1 : 0).join(''); r.via = !!idx[id5];
    r.agg = unisciPuntate(pid, tutte, false).length; r.asc = di(1).ascoltata && di(1).id === id1; r.tornate = S.ep[pid].length; r.nuova5 = di(5).nuova && 1;
    const na = unisciPuntate(pid, [1, 2, 3, 4, 5, 6].map(k => n(k, { guid: 'altro' + k, url: k % 2 ? 'http://x.prova/' + k + '.mp3?t=9' : 'http://cdn.prova/z' + k + '.mp3' })), false);
    r.guid = [na.length, S.ep[pid].length, di(1).ascoltata, di(2).archiviata, di(3).pos, di(1).id === id1];
    const d = unisciPuntate(pid, [n(7, { guid: 'uguale' }), n(8, { guid: 'uguale' })].concat([1, 2, 3, 4, 5, 6].map(k => n(k, { guid: 'altro' + k }))), false);
    r.doppi = [d.length, new Set(S.ep[pid].map(e => e.id)).size === S.ep[pid].length, !!di(7) && !!di(8)];
    S.coda = []; return r;
  });
  v('feed arrivato vuoto: le puntate restano', f.vuoto === 6, f.vuoto);
  v('feed monco: restano ascoltate, archiviate, iniziate e in coda', f.monco === '111101' && !f.via, f);
  v('feed tornato intero: ascoltate intatte, niente download di puntate vecchie', f.agg === 0 && f.asc && f.tornate === 6, f);
  v('identificativi cambiati: stesse puntate, stesso stato', JSON.stringify(f.guid) === '[0,6,true,true,40,true]', f.guid);
  v('due puntate con lo stesso identificativo: ci sono tutte e due', f.doppi[0] === 2 && f.doppi[1] && f.doppi[2], f.doppi);
  const nf = await A.evaluate(async () => {
    const p = Object.values(S.podcast)[1], u = p.url, vero = window.leggiFeed; let r = {};
    window.leggiFeed = x => /rotto/.test(x) ? Promise.reject(new Error('404')) : Promise.resolve({ pod: {}, ep: [{}] });
    provaNuovoFeed(p, 'http://rotto.prova/f'); await new Promise(q => setTimeout(q, 50)); r.rotto = p.url === u;
    provaNuovoFeed(p, 'javascript:1'); r.js = p.url === u;
    provaNuovoFeed(p, 'http://nuovo.prova/f'); await new Promise(q => setTimeout(q, 50)); r.buono = p.url === 'http://nuovo.prova/f' && p.urlPrima === u;
    p.url = u; delete p.urlPrima; delete p.nuovoKo; window.leggiFeed = vero; return r;
  });
  v('feed spostato: si cambia indirizzo solo se quello nuovo si legge', nf.rotto && nf.js && nf.buono, nf);

  // ---------- sincronizzazione
  const i = await A.evaluate(async () => {
    const pids = Object.keys(S.podcast).slice(2), e = S.ep[pids[0]][0];
    creaCartella('Insieme', [pids[0], pids[1]]); e.ascoltata = true; salvaPuntata(e); S.coda = [S.ep[pids[0]][1].id]; salvaStato(); await syncAccendi();
    return { pids, e: e.id, n: Object.keys(S.podcast).length, coda: S.coda[0] };
  });
  const url0 = await A.evaluate(p => S.podcast[p].url, i.pids[0]);
  await B.evaluate(u => { window._vero = window.leggiFeed; window._giu = true; window.leggiFeed = x => window._giu && x === u ? Promise.reject(new Error('giù')) : window._vero(x); }, url0);
  const b1 = await B.evaluate(async p => { await syncAccendi(); await sincronizza('prova'); return { ha: !!S.podcast[p], n: Object.keys(S.podcast).length }; }, i.pids[0]);
  v('B: un feed non risponde, gli altri arrivano', !b1.ha && b1.n === i.n - 1, b1);
  await B.evaluate(async () => { S.imp.vel = 1.4; const q = S.ordine.pop(); S.ordine.unshift(q); salvaStato(); await sincronizza('prova'); });
  const a1 = await A.evaluate(async i => { await sincronizza('prova'); return { ha: !!S.podcast[i.pids[0]], n: Object.keys(S.podcast).length, cart: Object.values(S.cartelle).find(c => c.nome === 'Insieme').pids.length, coda: S.coda.join() }; }, i);
  v('A: il podcast non sparisce, cartella e coda intatte', a1.ha && a1.n === i.n && a1.cart === 2 && a1.coda === i.coda, a1);
  const b2 = await B.evaluate(async i => { window._giu = false; await sincronizza('prova'); return { ha: !!S.podcast[i.pids[0]], asc: puntata(i.e) && puntata(i.e).ascoltata, cart: Object.values(S.cartelle).find(c => c.nome === 'Insieme').pids.length, coda: S.coda.join() }; }, i);
  v('B: quando il feed risponde arrivano podcast, ascoltate, cartella e coda', b2.ha && b2.asc && b2.cart === 2 && b2.coda === i.coda, b2);
  // puntata che il feed di B porta solo dopo
  const tardi = await B.evaluate(async i => {
    const pid = i.pids[0], e = puntata(i.e), n = S.ep[pid].map(x => Object.assign({}, x)); delete idx[e.id]; S.ep[pid] = S.ep[pid].filter(x => x !== e);
    await sincronizza('prova'); unisciPuntate(pid, n, false); return puntata(i.e).ascoltata;
  }, i);
  const a2 = await A.evaluate(async i => { await sincronizza('prova'); return puntata(i.e).ascoltata; }, i);
  v('puntata arrivata dopo: nasce già ascoltata e resta tale anche su A', tardi && a2, [tardi, a2]);
  // tolto davvero, e tolto poi ripreso
  await A.evaluate(async i => { disiscrivi(i.pids[1]); await sincronizza('prova'); }, i);
  v('tolto su A: sparisce da B', await B.evaluate(async i => { await sincronizza('prova'); return !S.podcast[i.pids[1]]; }, i));
  const u1 = JSON.parse(drive).pod[i.pids[1]].url;
  await B.evaluate(async u => { await iscrivi(u); await sincronizza('prova'); }, u1);
  await A.evaluate(u => { window._vero = window.leggiFeed; window._giu = true; window.leggiFeed = x => window._giu && x === u ? Promise.reject(new Error('giù')) : window._vero(x); }, u1);
  await A.evaluate(() => sincronizza('prova').then(() => sincronizza('prova')));
  v('ripreso su B mentre su A il feed non risponde: su B resta', await B.evaluate(async i => { await sincronizza('prova'); return !!S.podcast[i.pids[1]]; }, i));
  v('…e su A arriva appena risponde', await A.evaluate(async i => { window._giu = false; await sincronizza('prova'); return !!S.podcast[i.pids[1]]; }, i));
  // orologio di B avanti di un giorno
  await B.evaluate(async i => { const o = Date.now; Date.now = () => o() + 864e5; puntata(i.coda).pos = 11; await sincronizza('prova'); Date.now = o; }, i);
  await A.evaluate(async i => { await sincronizza('prova'); puntata(i.coda).pos = 22; await sincronizza('prova'); }, i);
  v('orologio avanti su B: vale comunque la modifica fatta dopo su A', await B.evaluate(async i => { await sincronizza('prova'); return puntata(i.coda).pos === 22; }, i));
  // puntata caricata in pausa: il lettore segue
  const vai = await B.evaluate(async i => { let p = null; Lettore.vai = x => { p = x; return Promise.resolve(); }; S.corrente = i.coda; playing = false; window._p = () => p; return true; }, i);
  await A.evaluate(async i => { puntata(i.coda).pos = 33; await sincronizza('prova'); }, i);
  v('puntata in pausa nel lettore: va al punto nuovo', vai && await B.evaluate(async () => { await sincronizza('prova'); return window._p() === 33; }));

  // ---------- ripristino, dati rovinati, salvataggi
  const n0 = await A.evaluate(() => Object.keys(S.podcast).length);
  await A.evaluate(d => ripristinaCopia(JSON.parse(d)), drive).catch(() => {}); await A.waitForTimeout(400);
  v('il file della sincronizzazione non è una copia: libreria intatta', await A.evaluate(n => Object.keys(S.podcast).length === n && !document.querySelector('[data-a="confSi"]'), n0));
  await A.evaluate(() => { S.prefM.Mx1 = { t: 'artista', k: 'artista a', nome: 'Artista A' }; S.cartelle.cx = { nome: 'Mia', pids: ['Mx1'] }; S.ordineM = [{ t: 'c', id: 'cx', dim: 'piccola' }]; S.prefM.Mx2 = { t: 'artista', k: 'artista b', nome: 'Artista B' }; salvaStato(); });
  await A.waitForTimeout(700);
  await A.evaluate(async () => { const st = await DB.leggi('stato'); st.cartelle.rotta = { nome: 'Rotta' }; st.ordine.push(null, { t: 'c', id: 'rotta', dim: 'piccola' }); st.segnalibri.push(null); st.radio = 'x'; await DB.scrivi('stato', st); const p = await DB.leggi('podcast'); p.pzzz = null; await DB.scrivi('podcast', p); });
  await A.reload(); await A.waitForTimeout(1200);
  const rip = await A.evaluate(() => ({ n: Object.keys(S.podcast).length, cart: S.cartelle.cx && S.cartelle.cx.pids.join(), orf: S.ordineM.some(o => o.id === 'Mx2'), vista: !!document.querySelector('#griglia .cel') }));
  v('archivio con voci rovinate: l\'app parte con tutto il resto', rip.n === n0 && rip.vista, rip);
  v('riavvio: la cartella dei Preferiti della Musica resta piena, gli orfani tornano in griglia', rip.cart === 'Mx1' && rip.orf, rip);
  const salv = await A.evaluate(async () => {
    const vero = DB.scrivi; let giri = 0; DB.scrivi = () => { giri++; return Promise.reject(new Error('QuotaExceededError')); };
    const pid = Object.keys(S.podcast)[0], e = S.ep[pid][0]; e.pos = 77; salvaPodcastSubito(pid); await new Promise(r => setTimeout(r, 100));
    const ancora = !!daSalvare[pid], detto = /Salvataggio non riuscito/.test(document.body.textContent); DB.scrivi = vero; salvaPodcastSubito(); await new Promise(r => setTimeout(r, 200));
    return { ancora, detto, poi: (await DB.leggi('ep:' + pid)).find(x => x.id === e.id).pos };
  });
  v('memoria piena: si avvisa e si riprova finché si salva', salv.ancora && salv.detto && salv.poi === 77, salv);
  const chiuso = await A.evaluate(async () => { const o = IDBDatabase.prototype.transaction; let n = 0; IDBDatabase.prototype.transaction = function () { if (!n++) throw new DOMException('chiusa', 'InvalidStateError'); return o.apply(this, arguments); }; await DB.scrivi('prova', 5); const r = await DB.leggi('prova'); IDBDatabase.prototype.transaction = o; return r; });
  v('archivio chiuso dal sistema: si riapre da solo', chiuso === 5, chiuso);

  // ---------- timer a fine puntata e download multipli
  const t = await A.evaluate(async () => {
    const pid = Object.keys(S.podcast)[0], l = S.ep[pid]; S.corrente = l[0].id; S.coda = [l[1].id]; V.timerEp = true; finita(); const coda = S.coda.join() === l[1].id;
    const chi = []; const s = window.scarica; window.scarica = function () { chi.push(arguments.length); }; V.selEp = null; window.puntateSel = () => l.slice(0, 2).map(e => Object.assign({}, e, { file: '' })); AZ.selEpScarica(); window.scarica = s; return { coda, chi };
  });
  v('timer a fine puntata: la coda non perde la seguente', t.coda, t);
  v('download di più puntate: ognuna come un tocco singolo', t.chi.join() === '1,1', t.chi);

  // ---------- playlist della Musica
  const m = await A.evaluate(() => {
    const g = (id, titolo, artista, album) => ({ id, titolo, artista, album, albumId: id, traccia: 1, dur: 200, cartella: 'Music/A', genere: '' });
    M.grezzi = [g(1, 'Uno', 'Artista A', 'Disco'), g(2, 'Due', 'Artista A', 'Disco'), g(3, 'Uno', 'Artista A', 'Dal vivo')];
    S.playlist = { v: { nome: 'Vecchia', k: ['artista a|due'], creata: 1 }, n: { nome: 'Nuova', k: [], creata: 1 } }; S.musicaFix = {}; indicizza(M.grezzi.map(branoDa));
    aggiungiAPl('n', [M.perId.m1, M.perId.m3]); const r = { conv: S.playlist.v.k[0] };
    S.musicaFix[M.perId.m2.k0] = { titolo: 'Due corretto', artista: 'Altro', manuale: true }; indicizza(M.grezzi.map(branoDa));
    S.musicaFix = {}; indicizza(M.grezzi.map(branoDa)); r.v = braniPl(S.playlist.v).map(x => x.id).join(); r.n = braniPl(S.playlist.n).map(x => x.id).join();
    M.grezzi[1].album = 'Cartella nuova'; indicizza(M.grezzi.map(branoDa)); r.sp = braniPl(S.playlist.v).map(x => x.id).join(); return r;
  });
  v('playlist: voci vecchie convertite', m.conv === 'artista a|due|disco', m);
  v('playlist: correggere e annullare le correzioni non toglie brani', m.v === 'm2', m);
  v('playlist: stesso titolo in due album, ognuno il suo', m.n === 'm1,m3', m);
  v('playlist: brano ancora trovato se cambia l\'album', m.sp === 'm2', m);
  const tag = await A.evaluate(async () => {
    const a = M.album['1'], b1 = a.brani[0]; S.musicaFix = {}; S.musicaFix[b1.k0] = { titolo: 'Uno!', manuale: true }; aggiungiPref('album', a.id); const pr = Object.keys(S.prefM).find(k => S.prefM[k].t === 'album');
    S.musicaFix[b1.k0].album = 'Disco giusto'; indicizza(M.grezzi.map(branoDa)); window._musicaFinta = null; S.playlist.n.k = [M.perId.m1.k0]; scriviAlbum(M.album['1']); await new Promise(r => setTimeout(r, 50));
    const p = Object.keys(S.prefM).find(k => S.prefM[k].t === 'album'); return { voci: window._tagScritti.voci, k: S.playlist.n.k[0], pref: S.prefM[p].k, ord: S.ordineM.some(o => o.id === p), cambiato: p !== pr };
  });
  v('scrittura nei file: solo i campi corretti', JSON.stringify(tag.voci) === '[{"id":1,"titolo":"Uno!","album":"Disco giusto"}]', tag.voci);
  v('scrittura nei file: playlist e album preferito seguono', tag.k === 'artista a|uno!|disco giusto' && tag.pref === 'disco giusto|artista a' && tag.ord && tag.cambiato, tag);

  // ---------- audiolibri
  const l = await A.evaluate(async () => {
    const r = {}, f = [{ uri: 'http://127.0.0.1:8765/prove/dati/a1.wav', nome: 'a', dim: 5, dur: 100, inizio: 0 }, { uri: 'http://127.0.0.1:8765/prove/dati/a2.wav', nome: 'b', dim: 6, dur: 100, inizio: 100 }];
    let carico = null, sposta = null; Lettore.caricaLibro = o => { carico = o; return Promise.resolve(); }; Lettore.libroVai = (i, t) => { sposta = [i, t]; return Promise.resolve(); };
    S.absSrv = null; S.radioOra = null; S.musicaOra = null; playing = false; inCarica = false;
    S.libri.bA = { id: 'bA', src: 'abs', abs: { item: 'I1' }, titolo: 'Libro A', autore: 'Autore A', file: f, pos: { i: 0, t: 50 }, posT: 1000, gruppo: 'corrente', segni: [{ i: 0, t: 5, absT: 5, quando: 1 }, { i: 0, t: 9, absT: 9, quando: 2, absDa: 'POST' }] };
    S.libri.bB = { id: 'bB', src: 'abs', abs: { item: 'I2' }, titolo: 'Libro B', autore: 'Autore A', file: f, pos: { i: 0, t: 0 }, posT: 0, gruppo: 'corrente', segni: [{ i: 0, t: 7, absT: 7, quando: 3 }] };
    S.libroOra = 'bA'; libroStato({ id: 'bA:0', pos: 50, dur: 100, playing: false, vuole: false }); r.posT = S.libri.bA.posT;
    absUnisciProgresso([{ libraryItemId: 'I1', currentTime: 150, lastUpdate: Date.now() - 5000 }]); r.srv = [S.libri.bA.pos, sposta];
    absUnisciSegni([{ libraryItemId: 'I1', time: 5 }], S.libri.bA); r.segni = [S.libri.bA.segni.length, S.libri.bB.segni.length];
    S.libri.bF = { id: 'bF', titolo: 'Finito', autore: 'Autore F', cart: 'cart:1', file: f, pos: { i: 1, t: 100 }, gruppo: 'finito', segni: [] };
    await ascoltaLibro('bF', true); r.finito = [carico.indice, carico.pos]; S.libri.bF.pos = { i: 1, t: 20 }; S.cartLibri = [{ uri: 'cart:1' }]; S.libriPersi = [];
    window.conferma = () => Promise.resolve(true); AZ.libTogliCartella({ dataset: { u: 'cart:1' } }); await new Promise(q => setTimeout(q, 600)); r.persi = !S.libri.bF && S.libriPersi.some(x => x.t === 'Finito' && x.d.pos.t === 20); return r;
  });
  v('libro caricato in pausa: non sembra più recente del server', l.posT === 1000, l.posT);
  v('libro in pausa: posizione del server presa, anche nel lettore', l.srv[0].i === 1 && l.srv[0].t === 50 && l.srv[1] && l.srv[1][0] === 1, l.srv);
  v('segnalibri: quello da inviare resta, gli altri libri non si toccano', l.segni.join() === '2,1', l.segni);
  v('libro finito riaperto: riparte da capo', l.finito.join() === '0,0', l.finito);
  v('cartella tolta: progressi conservati', l.persi);
  console.log('ERRORI:', err.join(' | ') || 'nessuno'); await b.close(); process.exit(ok && !err.length ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
