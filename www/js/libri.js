/* Audiolibri, modello Voice (studio e fasi in docs/studio-voice.md).
   Sorgenti: "tel" = cartelle del telefono scelte con la selezione di Android (Libri.java), "abs" = Audiobookshelf
   (cliente pronto in Abs, interfaccia nella fase C).
   Libro: { id: 'b…', src, cart, dir, titolo, autore, file: [{uri, nome, tit, dur}], pos: {i, t}, posT, gruppo:
   'corrente'|'nuovo'|'finito', vel, silenzi, cop, aggiunto, ultimo, segni: [{i, t, quando, nome}], nascosto } */
'use strict';

var VL = { q: '', f: '', scan: 0, dati: false };
var MODI_L = [['uno', 'Un libro'], ['cartelle', 'Ogni cartella è un libro'], ['autori', 'Le cartelle sono autori']];
function nomeModo(m) { var x = MODI_L.find(function (y) { return y[0] === m; }); return x ? T(x[1]) : T('File'); }
var GRUPPI_L = [['corrente', 'In ascolto'], ['nuovo', 'Da iniziare'], ['finito', 'Finiti']];
var TIPI_SEGNO = [['preferito', 'Preferito', 'cuore'], ['nota', 'Nota', 'matita'], ['citazione', 'Citazione', 'capitoli'], ['rivedi', 'Da rivedere', 'aggiorna']];
var RIAVV_L = [[0, 'No'], [2, '2 s'], [5, '5 s'], [10, '10 s'], [20, '20 s']];
var DISCHI = /^(cd|disc|disco|disk|parte|part|vol(ume)?)[\s._-]*\d+/i;

function inLibri() { return S.imp.sezione === 'libri'; }
function libroOra() { return S.libroOra && S.libri[S.libroOra] || null; }
// confronto preparato una volta sola: localeCompare con le opzioni ne crea uno a ogni chiamata (centinaia di ms con migliaia di libri)
var COLL_L = window.Intl && Intl.Collator ? new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' }) : null;
function naturale(a, b) { return COLL_L ? COLL_L.compare(a, b) : a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }); }
function senzaEst(n) { return String(n || '').replace(/\.[^.]{1,5}$/, ''); }
function copLibro(l) {
  if (!l.cop) return '';
  if (/^https?:|^blob:|^data:/.test(l.cop)) return l.cop;
  return NATIVO && window.Capacitor && Capacitor.convertFileSrc ? Capacitor.convertFileSrc(l.cop) + '?v=' + (l.copV || 0) : l.cop;
}
function copL(l) { return cop({ titolo: l.titolo, id: l.id }, copLibro(l)).replace('<img ', '<img data-lid="' + l.id + '" '); }

/* ---------- progressi che non si perdono (2026-12-20: "se aggiorno la libreria si cancellano i progressi") ----------
   Un libro che sparisce dalla fonte (canale letto a metà, messaggio ripubblicato, didascalia letta in modo diverso, file
   rinominati) lascia i suoi dati personali in S.libriPersi; un libro nuovo con lo stesso ASIN, gli stessi file (nome e
   dimensione) o lo stesso titolo e autore li riprende. Si tengono 500 voci per 180 giorni. */
var CAMPI_PERS = ['pos', 'posT', 'posAbs', 'gruppo', 'vel', 'silenzi', 'ultimo', 'segni', 'nascosto', 'pref', 'aggiunto'];
var CAMPI_MAN = { titoloMan: ['titolo'], autoreMan: ['autore'], serieMan: ['serie', 'parte'], copMan: ['cop', 'copV', 'copOrig'] };
function haProgressi(l) {
  return !!(l && (l.gruppo && l.gruppo !== 'nuovo' || l.pos && (l.pos.i > 0 || l.pos.t > 0) || l.ultimo > 0 || l.segni && l.segni.length ||
    l.nascosto || l.pref || l.titoloMan || l.autoreMan || l.serieMan || l.copMan));
}
function chiaviLibro(l) {
  var k = [], asin = l.tg && l.tg.asin || l.asin || '';
  if (asin) k.push('a:' + asin);
  (l.file || []).forEach(function (f) { if (f.nome && f.dim) k.push('f:' + f.nome + '|' + f.dim); else if (f.uri) k.push('u:' + f.uri); });
  if (l.titolo) k.push('t:' + (l.src || '') + '|' + piega(l.titoloMan ? '' : l.titolo).trim() + '|' + piega(l.autoreMan ? '' : l.autore).trim());
  return k.filter(function (x) { return !/^t:[^|]*\|\|/.test(x); });
}
function conservaLibro(l) {
  if (!haProgressi(l)) return;
  var d = {};
  CAMPI_PERS.forEach(function (c) { if (l[c] != null) d[c] = l[c]; });
  Object.keys(CAMPI_MAN).forEach(function (m) { if (l[m]) { d[m] = true; CAMPI_MAN[m].forEach(function (c) { if (l[c] != null) d[c] = l[c]; }); } });
  var k = chiaviLibro(l); if (!k.length) return;
  var ora = Date.now();
  S.libriPersi = (S.libriPersi || []).filter(function (x) { return ora - x.q < 180 * 864e5 && !x.k.some(function (y) { return k.indexOf(y) >= 0; }); });
  S.libriPersi.push({ k: k, d: JSON.parse(JSON.stringify(d)), q: ora, t: l.titolo });
  if (S.libriPersi.length > 500) S.libriPersi = S.libriPersi.slice(-500);
}
function togliLibro(id) { var l = S.libri[id]; if (!l) return; conservaLibro(l); delete S.libri[id]; }
/* libri senza progressi che corrispondono a uno sparito ne riprendono i dati (la chiave più sicura vince: ASIN, file, titolo) */
function riprendiLibri(ids) {
  if (!S.libriPersi || !S.libriPersi.length) return 0;
  var per = {}, usati = [];
  S.libriPersi.forEach(function (x) { x.k.forEach(function (k) { if (!per[k]) per[k] = x; }); });
  ids.forEach(function (id) {
    var l = S.libri[id]; if (!l || haProgressi(l)) return;
    var k = chiaviLibro(l), x = null;
    for (var j = 0; j < k.length && !x; j++) if (per[k[j]] && usati.indexOf(per[k[j]]) < 0) x = per[k[j]];
    if (!x) return;
    usati.push(x);
    Object.keys(x.d).forEach(function (c) { l[c] = x.d[c]; });
    if (l.pos && l.pos.i >= l.file.length) l.pos = { i: 0, t: 0 };
  });
  if (usati.length) S.libriPersi = S.libriPersi.filter(function (x) { return usati.indexOf(x) < 0; });
  return usati.length;
}

/* ---------- copertine dei libri salvate nei file dell'app (2026-12-19: "lasciarle in cache, forse si perdono") ----------
   Audible, Audiobookshelf, indirizzi scelti a mano e foto di Telegram (che stanno nella cartella di TDLib) diventano una copia
   in files/copertine/L<id>.jpg (lato lungo 600 px, intera); l.copOrig = da dove viene, per rifarla se sparisce.
   Coda con tre download alla volta; tre tentativi per libro a ogni avvio (più i tre del nativo per ogni tentativo). */
var CL = { coda: [], dentro: {}, attivi: 0, falliti: {}, cura: 0 };
function copDaSalvare(l) { var c = l && l.cop || ''; return /^https?:/i.test(c) || c.indexOf('/tg-file/') >= 0; }
var salvaCopL = (function () { var t = 0; return function () { if (t) return; t = setTimeout(function () { t = 0; salvaStato(); }, 4000); }; })();
function salvaCopLibro(l) {
  if (!NATIVO || !l || !copDaSalvare(l) || CL.dentro[l.id] || (CL.falliti[l.id] || 0) >= 3) return;
  CL.dentro[l.id] = 1; CL.coda.push(l.id); prossimaCopL();
}
function prossimaCopL() {
  while (CL.attivi < 3 && CL.coda.length) (function (id) {
    var l = S.libri[id];
    if (!l || !copDaSalvare(l)) { delete CL.dentro[id]; return; }
    var orig = l.cop, s = window.absSrv && absSrv();
    var auth = l.src === 'abs' && s && s.acc && orig.indexOf(s.url) === 0 ? 'Bearer ' + s.acc : '';
    CL.attivi++;
    Scarichi.copertina('L' + id, orig, true, { lato: 600, quadrata: false, auth: auth }).then(function (r) {
      if (!r || !r.file) throw new Error('vuoto');
      delete CL.falliti[id];
      if (S.libri[id] !== l || l.cop !== orig) return; // cambiata nel frattempo
      l.copOrig = orig; l.cop = r.file; l.copV = Date.now();
      var src = copLibro(l);
      document.querySelectorAll('img[data-lid="' + id + '"]').forEach(function (im) { im.src = src; im.className = ''; });
      salvaCopL();
    }).catch(function () { CL.falliti[id] = (CL.falliti[id] || 0) + 1; }).then(function () {
      delete CL.dentro[id]; CL.attivi--; prossimaCopL();
    });
  })(CL.coda.shift());
}
/* copie sparite (o file di TDLib cancellati): si torna alla fonte e si rifà la copia */
function verificaCopLibri() {
  var tutti = Object.keys(S.libri).map(function (id) { return S.libri[id]; });
  var loc = [];
  tutti.forEach(function (l) { [l.cop, l.copOrig].forEach(function (c) { if (c && c.charAt(0) === '/') loc.push(c); }); });
  if (!NATIVO || !loc.length) return Promise.resolve();
  return Scarichi.mancanti(loc).catch(function () { return []; }).then(function (m) {
    if (!m.length) return;
    var via = {}; m.forEach(function (f) { via[f] = 1; });
    tutti.forEach(function (l) {
      if (l.copOrig && via[l.copOrig]) delete l.copOrig;
      if (!l.cop || !via[l.cop]) return;
      if (l.copOrig) l.cop = l.copOrig; // web o foto di TDLib ancora presente: si ricopia
      else { delete l.cop; if (l.copMan) l.copMan = false; } // Telegram la riscarica, il telefono la rilegge, Audible la ricerca
      delete l.copV; l.copCercata = 0;
    });
    salvaStato();
  });
}
/* all'apertura della sezione e dopo ogni rilettura delle fonti (al massimo una volta ogni 10 minuti, se non forzata) */
function curaCopLibri(forza) {
  if (!forza && Date.now() - CL.cura < 6e5) return Promise.resolve();
  CL.cura = Date.now();
  return verificaCopLibri().then(function () {
    Object.keys(S.libri).forEach(function (id) { salvaCopLibro(S.libri[id]); });
    if (window.tgScaricaCopertine && window.tgUsabile && tgUsabile() && tgPronto()) tgScaricaCopertine();
  });
}
/* durata da mostrare (2026-12-17: "preferenzialmente deve sempre cercare su Audible"): prima quella del catalogo di
   Audible; se il libro non c'è, la somma dei file se le durate sono tutte note (i file di Telegram mandati come documento e
   quelli non ancora letti non ce l'hanno), poi Audiobookshelf */
function durNota(l) { return l.file.length > 0 && l.file.every(function (f) { return f.dur > 0; }); }
function durMostrata(l) {
  if (l.durCat) return { s: l.durCat };
  if (durNota(l)) return { s: durLibro(l) };
  if (!l.file.length && l.durAbs) return { s: l.durAbs };
  return null;
}
/* durata migliore che si conosce (per elenchi, serie e autori) */
function durStimata(l) { var d = durMostrata(l); return d ? d.s : 0; }
function testoDur(l) { var d = durMostrata(l); return d ? durataBreve(d.s) : ''; }
function durLibro(l) { return l.file.length ? l.file.reduce(function (s, f) { return s + (f.dur || 0); }, 0) : l.durAbs || 0; }
function posAssoluta(l) { if (!l.file.length && l.posAbs != null) return l.posAbs; var t = 0; for (var i = 0; i < l.pos.i && i < l.file.length; i++) t += l.file[i].dur || 0; return t + (l.pos.t || 0); }
function mancaLibro(l) { return Math.max(0, durLibro(l) - posAssoluta(l)); }
function percLibro(l) { var d = durLibro(l); return l.gruppo === 'finito' ? 100 : d ? Math.min(100, posAssoluta(l) / d * 100) : 0; }
function nomeCap(l, i) { var f = l.file[i]; return f ? f.tit || f.nome : ''; }
function nomeFile(f) { return f.est || decodeURIComponent(String(f.uri)).split('/').pop(); }
/* capitoli del libro: quelli scritti dentro i file (m4b, mp3 CHAP) o, se mancano, i file stessi.
   Ogni capitolo: { i: indice del file, t: inizio nel file, f: fine nel file, n: titolo, a: inizio nel libro } */
function capitoliLibro(l) {
  var l2 = [], a = 0;
  l.file.forEach(function (f, i) {
    if (f.cap && f.cap.length > 1) f.cap.forEach(function (c, k) {
      var fine = k + 1 < f.cap.length ? f.cap[k + 1].t : f.dur || c.t;
      l2.push({ i: i, t: c.t, f: fine, n: c.n || (f.tit || f.nome) + ' · ' + (k + 1), a: a + c.t });
    });
    else l2.push({ i: i, t: 0, f: f.dur || 0, n: f.tit || f.nome, a: a });
    a += f.dur || 0;
  });
  return l2;
}
function capIndice(l, caps) {
  caps = caps || capitoliLibro(l);
  var k = 0;
  for (var j = 0; j < caps.length; j++) if (caps[j].i < l.pos.i || caps[j].i === l.pos.i && caps[j].t <= (l.pos.t || 0) + .25) k = j;
  return k;
}
/* "Fine capitolo" del timer: posizione nel file in cui fermarsi, null = fine del file */
function fineCapLibro() {
  var l = libroOra(); if (!l) return null;
  var caps = capitoliLibro(l), c = caps[capIndice(l, caps)], f = l.file[c.i] || {};
  return f.cap && f.cap.length > 1 && c.f < (f.dur || 0) - .5 ? c.f : null;
}
/* i libri di Telegram si vedono solo con l'accesso attivo (uscendo, TDLib cancella i file scaricati) e mai nella versione Play */
function tgLibriAttivi() { return CANALE !== 'play' && !!(S.tg && S.tg.attivo); }
function libriVisibili() { var tg = tgLibriAttivi(), sn = serieNascoste().length > 0; return Object.keys(S.libri).map(function (id) { return S.libri[id]; }).filter(function (l) { return !l.nascosto && (tg || l.src !== 'tg') && !(sn && inSerieNascosta(l)); }); }
/* serie nascoste per intero: S.imp.serieNasc {chiave: nome}. Vale anche per i libri che si aggiungono alla serie dopo */
function serieNascoste() { return Object.keys(S.imp.serieNasc || {}); }
function inSerieNascosta(l) {
  var n = S.imp.serieNasc || {};
  return !!(l.serie && n[chiaveSerie(l.serie)]) || (l.serieTutte || []).some(function (x) { return x.n && n[chiaveSerie(x.n)]; });
}

/* ---------- come sono organizzate le cartelle (i tre modi di Voice) ---------- */
function modoProposto(voci) {
  var sotto = voci.filter(function (v) { return v.cart.length; });
  if (!sotto.length) return voci.length > 1 && voci.every(function (v) { return /\.m4b$/i.test(v.nome); }) ? 'cartelle' : 'uno';
  var primi = {}; sotto.forEach(function (v) { primi[v.cart[0]] = 1; });
  var nomi = Object.keys(primi);
  if (nomi.every(function (n) { return DISCHI.test(n); })) return 'uno';
  var conSotto = nomi.filter(function (n) { return voci.some(function (v) { return v.cart[0] === n && v.cart.length > 1 && !DISCHI.test(v.cart[1]); }); });
  return conSotto.length > nomi.length / 2 ? 'autori' : 'cartelle';
}
function raggruppa(c, voci) {
  var g = {}, ord = [];
  function metti(k, titolo, autore, dir, v) {
    if (!g[k]) { g[k] = { chiave: k, titolo: titolo, autore: autore || '', dir: dir, file: [] }; ord.push(k); }
    g[k].file.push(v);
  }
  voci.forEach(function (v) {
    if (c.modo === 'uno') metti('', c.nome, '', [], v);
    else if (c.modo === 'autori' && v.cart.length >= 2) metti(v.cart[0] + '/' + v.cart[1], v.cart[1], v.cart[0], v.cart.slice(0, 2), v);
    else if (c.modo === 'autori' && v.cart.length === 1) metti(v.cart[0] + '/#' + v.nome, senzaEst(v.nome), v.cart[0], v.cart.slice(0, 1), v);
    else if (v.cart.length) metti(v.cart[0], v.cart[0], '', v.cart.slice(0, 1), v);
    else metti('#' + v.nome, senzaEst(v.nome), '', [], v);
  });
  return ord.map(function (k) {
    var x = g[k];
    x.file.sort(function (a, b) { return naturale(a.cart.concat(a.nome).join('/'), b.cart.concat(b.nome).join('/')); });
    return x;
  });
}
/* immagine della cartella del libro: cover, folder, front… prima delle altre */
function immagineDi(dir, immagini, unFile) {
  var qui = immagini.filter(function (m) { return m.cart.join('/') === dir.join('/'); });
  if (!qui.length || unFile && immagini.length > 1 && !dir.length) return null;
  qui.sort(function (a, b) { var r = /^(cover|folder|front|copertina)\./i; return (r.test(b.nome) ? 1 : 0) - (r.test(a.nome) ? 1 : 0); });
  return qui[0];
}
/* scelte dell'utente salvate sulla cartella (restano dopo ogni scansione):
   c.dividi[chiave] = un libro diviso per sottocartella o, se non ce ne sono, per file;
   c.unisci[chiave] = chiave del libro in cui finiscono i suoi file */
function applicaScelte(c, gruppi) {
  var fuori = [];
  gruppi.forEach(function (g) {
    if (!(c.dividi || {})[g.chiave] || g.file.length < 2) { fuori.push(g); return; }
    var sotto = {}, ord = [], liv = g.dir.length, perCartella = g.file.some(function (v) { return v.cart.length > liv; });
    g.file.forEach(function (v) {
      var nome = perCartella && v.cart.length > liv ? v.cart[liv] : '#' + v.nome;
      if (!sotto[nome]) { sotto[nome] = { chiave: g.chiave + '|' + nome, titolo: nome.charAt(0) === '#' ? senzaEst(v.nome) : nome, autore: g.autore, dir: perCartella && v.cart.length > liv ? g.dir.concat(nome) : g.dir, file: [], da: g.chiave }; ord.push(nome); }
      sotto[nome].file.push(v);
    });
    ord.forEach(function (n) { fuori.push(sotto[n]); });
  });
  var per = {}; fuori.forEach(function (g) { per[g.chiave] = g; });
  return fuori.filter(function (g) {
    var dest = (c.unisci || {})[g.chiave], d = dest && dest !== g.chiave && per[dest];
    if (!d) return true;
    d.file = d.file.concat(g.file).sort(function (a, b) { return naturale(a.cart.concat(a.nome).join('/'), b.cart.concat(b.nome).join('/')); });
    return false;
  });
}
function contaLibri(c, voci, modo) { return raggruppa({ uri: c.uri, nome: c.nome, modo: modo }, voci).length; }

/* ---------- scansione ---------- */
function scansionaCartella(c, gia) {
  VL.scan++; render();
  // un file scelto da solo è un libro: niente da scansionare
  if (!gia && c.modo === 'file') gia = { voci: [{ uri: c.uri, nome: c.nome, cart: [], dim: 0, mod: 0 }], immagini: [] };
  return (gia ? Promise.resolve(gia) : LibriN.scansiona(c.uri)).then(function (r) {
    c.err = '';
    var visti = {};
    applicaScelte(c, raggruppa(c, r.voci)).forEach(function (g) {
      var id = 'b' + hash(c.uri + '|' + g.chiave), l = S.libri[id];
      visti[id] = 1;
      if (!l) l = S.libri[id] = { id: id, src: 'tel', cart: c.uri, titolo: g.titolo, autore: g.autore, file: [], pos: { i: 0, t: 0 }, gruppo: 'nuovo', aggiunto: Date.now(), ultimo: 0, segni: [] };
      if (!l.titoloMan) l.titolo = g.titolo;
      if (g.autore && !l.autoreMan) l.autore = g.autore;
      l.dir = g.dir; l.chiave = g.chiave; l.da = g.da || '';
      var vecchi = {}, att = l.file[l.pos.i] && l.file[l.pos.i].uri;
      l.file.forEach(function (f) { vecchi[f.uri] = f; });
      l.file = g.file.map(function (v) { var o = vecchi[v.uri]; return { uri: v.uri, nome: senzaEst(v.nome), est: v.nome, tit: o ? o.tit : '', dur: o ? o.dur : 0, err: o ? o.err : false, cap: o ? o.cap : null, capL: o ? o.capL : false }; });
      // la posizione resta sullo stesso file anche se l'ordine cambia
      if (att) { var ni = l.file.findIndex(function (f) { return f.uri === att; }); if (ni >= 0) l.pos.i = ni; else l.pos = { i: 0, t: 0 }; }
      var im = immagineDi(g.dir, r.immagini || [], g.file.length === 1);
      l.imgCart = im ? im.uri : '';
    });
    // libri spariti dalla cartella (non quello in ascolto)
    Object.keys(S.libri).forEach(function (id) { var l = S.libri[id]; if (l.src === 'tel' && l.cart === c.uri && !visti[id] && id !== S.libroOra) togliLibro(id); });
    riprendiLibri(Object.keys(visti));
    c.ultima = Date.now();
  }, function (e) { c.err = /permesso/.test(e && (e.message || e)) ? 'permesso' : 'errore'; })
    .then(function () { VL.scan--; salvaStato(); rendiFermo(); return completaDati(); });
}
function scansionaTutto() { return S.cartLibri.reduce(function (p, c) { return p.then(function () { return scansionaCartella(c); }); }, Promise.resolve()); }

/* durate, titoli dei capitoli, autore e copertina: a blocchi, mentre la libreria è già visibile */
function completaDati() {
  if (VL.dati) return Promise.resolve();
  var voci = [], dove = {};
  libriVisibili().forEach(function (l) {
    if (l.src !== 'tel') return;
    l.file.forEach(function (f, i) {
      if (f.err || f.dur && f.capL) return;
      var cop = i === 0 && !l.cop && !l.imgCart ? l.id + '.jpg' : '';
      voci.push({ uri: f.uri, cop: cop, nome: nomeFile(f) }); dove[f.uri] = { l: l, i: i };
    });
  });
  var senzaCop = libriVisibili().filter(function (l) { return l.src === 'tel' && !l.cop && l.imgCart; });
  if (!voci.length && !senzaCop.length) return Promise.resolve();
  VL.dati = true;
  var blocchi = [];
  for (var k = 0; k < voci.length; k += 30) blocchi.push(voci.slice(k, k + 30));
  var catena = blocchi.reduce(function (p, b) {
    return p.then(function () {
      return LibriN.dati(b).then(function (r) {
        Object.keys(r).forEach(function (u) {
          var x = r[u], d = dove[u]; if (!d) return;
          var f = d.l.file[d.i]; if (!f || f.uri !== u) return;
          f.capL = true;
          if (x.cap && x.cap.length > 1) f.cap = x.cap; // capitoli dentro il file (m4b, mp3 con CHAP)
          if (x.errore) { if (!f.dur) f.err = true; return; }
          f.dur = x.dur || f.dur || 0;
          // titolo del capitolo dai dati del file, se dice qualcosa di diverso dal titolo del libro
          if (x.titolo && x.titolo !== d.l.titolo && x.titolo !== x.album) f.tit = x.titolo;
          if (d.i === 0 && x.autore && !d.l.autore) d.l.autore = x.autore;
          if (x.cop && !d.l.cop) { d.l.cop = x.cop; d.l.copV = Date.now(); }
        });
        salvaStato(); if (inLibri() && !V.pila.length && V.scheda === 'libreria') rendiFermo();
      }, function () {});
    });
  }, Promise.resolve());
  return catena.then(function () {
    return Promise.all(senzaCop.map(function (l) {
      return LibriN.copertina(l.imgCart, l.id + '.jpg').then(function (p) { if (p) { l.cop = p; l.copV = Date.now(); } });
    }));
  }).then(function () { VL.dati = false; salvaStato(); rendiFermo(); }, function () { VL.dati = false; });
}

/* ---------- riproduzione ---------- */
/* Audiobookshelf: quello che serve al lettore nativo per mandare la posizione al server anche ad app chiusa */
function absInfoNativo(l) {
  if (l.src !== 'abs' || !l.abs || !window.VA) return undefined;
  return { item: l.abs.item, sess: VA.sess && VA.sess.libro === l.id ? VA.sess.id : l.absSess || '', in: l.file.map(function (f) { return f.inizio || 0; }), dur: durLibro(l) };
}
function elencoLibro(l) { return l.file.map(function (f, i) { return { id: l.id + ':' + i, url: f.loc || f.uri, titolo: f.tit || f.nome }; }); }
function ascoltaLibro(id, play) {
  var l = S.libri[id]; if (!l) return Promise.resolve();
  // Audiobookshelf: prima la sessione (tracce, capitoli, posizione del server); senza rete basta che sia scaricato
  if (l.src === 'abs' && !VA.pronti[id]) {
    if (play !== false) { S.libroOra = id; inPartenza(); }
    return absPrepara(l).then(function () { return ascoltaLibro(id, play); }, function () {
      if (l.file.length && l.file.every(function (f) { return f.loc; })) { VA.pronti[id] = true; return ascoltaLibro(id, play); }
      playing = false; inCarica = false; aggiornaPlay(); toast(T('Server non raggiungibile'));
    });
  }
  // Telegram: prima i capitoli scritti nel file da cui si parte
  if (l.src === 'tg' && window.tgPrepara && !VTL.pronti[id]) {
    if (play !== false) { S.libroOra = id; inPartenza(); }
    VTL.pronti[id] = true;
    return tgPrepara(l).then(function () { return ascoltaLibro(id, play); }, function () { return ascoltaLibro(id, play); });
  }
  if (!l.file.length) return Promise.resolve();
  if (play !== false && l.gruppo === 'finito') { l.pos = { i: 0, t: 0 }; l.posT = Date.now(); } // già finito: si ricomincia
  var e = S.corrente && puntata(S.corrente);
  if (e && !altroOra()) salvaPuntata(e);
  S.radioOra = null; brano = ''; S.musicaOra = null; S.libroOra = id;
  if (play !== false) { l.ultimo = Date.now(); if (l.gruppo !== 'corrente') l.gruppo = 'corrente'; inPartenza(); }
  else { playing = false; inCarica = false; }
  if (l.pos.i >= l.file.length) l.pos = { i: 0, t: 0 };
  salvaStato(); renderMini();
  return Lettore.caricaLibro({ elenco: elencoLibro(l), indice: l.pos.i, pos: l.pos.t || 0, vel: l.vel || 1, play: play !== false, titolo: l.titolo, autore: l.autore || '', img: l.cop || '', abs: absInfoNativo(l) })
    .then(function () { voceForte(); return Lettore.silenzi(!!l.silenzi); })
    .catch(function (err) { playing = false; inCarica = false; aggiornaPlay(); toast(T('Riproduzione non riuscita')); console.error(err); });
}
/* all'avvio dell'app: se il servizio sta già suonando il libro si prende il suo stato, altrimenti si carica in pausa */
function avvioLibro() {
  var l = libroOra(); if (!l) { S.libroOra = null; return; }
  Lettore.stato().then(function (st) {
    if (S.libroOra !== l.id) return; // nel frattempo l'app ha adottato altro (scelto in auto)
    if (st && st.pronto && st.id && String(st.id).split(':')[0] === l.id) { libroStato(st); aggiornaPlay(); }
    else ascoltaLibro(l.id, false);
  }, function () { ascoltaLibro(l.id, false); });
}
function libroStato(d) {
  var lib = !!(d.id && d.id.charAt(0) === 'b' && d.id.indexOf(':') > 0);
  if (!S.libroOra) return lib;   // evento in ritardo di un libro appena lasciato
  if (!lib) return true;          // evento in ritardo di altro appena lasciato
  var parti = d.id.split(':'), l = libroOra();
  if (!l || parti[0] !== l.id) return true;
  var i = +parti[1], cambiato = i !== l.pos.i;
  var p = (d.vuole != null ? !!d.vuole : !!d.playing) && !d.finito && !d.inattivo, c = !!d.caricamento && p;
  // l'ora della posizione cambia solo se il libro si muove davvero: caricato in pausa non deve sembrare più recente del server
  var mosso = p || playing || i !== l.pos.i || Math.abs((d.pos || 0) - (l.pos.t || 0)) > 1;
  if (p !== playing || c !== inCarica) cambiato = true;
  playing = p; inCarica = c;
  if (d.pos != null && (p || d.pos > 0 || cambiato)) { l.pos = { i: i, t: d.pos }; if (mosso) l.posT = Date.now(); }
  if (d.dur && l.file[i] && Math.abs((l.file[i].dur || 0) - d.dur) > 1) l.file[i].dur = d.dur;
  if (p) { l.ultimo = Date.now(); if (VL.riprese && d.pos > 5) VL.riprese = 0; }
  if (Date.now() - (VL.salvato || 0) > 15000 || cambiato && !playing) { VL.salvato = Date.now(); salvaStato(); }
  // Audiobookshelf: avanzamento sul server ogni 30 s d'ascolto e a ogni pausa
  if (l.src === 'abs' && window.Abs && (p && Date.now() - VA.sync > 30000 || cambiato && !p && VA.sync)) { VA.sync = Date.now(); Abs.sincronizza(l); }
  if (cambiato) aggiornaLibro(); else tempoLibro();
  return true;
}
function posizioneLibro(x) { // posizione salvata dal servizio (anche ad app chiusa)
  var l = S.libri[x.id]; if (!l || !(x.pos >= 0) || !l.file[x.i]) return;
  if (l.posT && l.posT > x.t + 1500) return;
  l.pos = { i: x.i, t: x.pos }; l.posT = x.t; if (x.dur > 0) l.file[x.i].dur = x.dur;
  // finito ad app chiusa (in auto): ultimo file ascoltato fino in fondo
  if (x.i === l.file.length - 1 && x.dur > 120 && x.pos >= x.dur - 15 && l.gruppo !== 'finito') {
    l.gruppo = 'finito'; if (l.src === 'abs' && window.Abs) Abs.sincronizza(l, true);
  }
  salvaStato();
}
function libroFinito() {
  var l = libroOra();
  // finito davvero solo sull'ultimo file e vicino alla sua fine: un "finito" in mezzo (streaming interrotto, file letto male)
  // riprende dal punto in cui si era, al massimo tre volte di fila
  if (l && l.file.length) {
    var ult = l.file.length - 1, f = l.file[l.pos.i] || {};
    var inMezzo = l.pos.i < ult || f.dur > 120 && (l.pos.t || 0) < f.dur - 60;
    if (inMezzo && (VL.riprese || 0) < 3) {
      VL.riprese = (VL.riprese || 0) + 1;
      console.warn('fine spuria del libro', l.id, l.pos, f.dur);
      if (l.src === 'abs' && window.VA) delete VA.pronti[l.id];
      ascoltaLibro(l.id, true);
      return;
    }
  }
  VL.riprese = 0;
  playing = false; inCarica = false;
  if (l) { l.gruppo = 'finito'; l.pos = { i: Math.max(0, l.file.length - 1), t: l.file.length ? l.file[l.file.length - 1].dur || 0 : 0 }; if (l.src === 'abs' && window.Abs) Abs.sincronizza(l, true); }
  if (V.timerEp) { V.timerEp = false; Lettore.timer(0, false); }
  salvaStato(); aggiornaPlay(); render();
}
function ppLibro() {
  var l = libroOra(); if (!l) return;
  if (playing) { Lettore.pausa(); return; }
  if (l.gruppo === 'finito') { l.gruppo = 'corrente'; l.pos = { i: 0, t: 0 }; l.posT = Date.now(); ascoltaLibro(l.id); return; }
  inPartenza(); l.ultimo = Date.now(); if (l.gruppo === 'nuovo') l.gruppo = 'corrente';
  // riavvolgi alla ripresa (Voice: "Auto rewind")
  var r = S.imp.libRiav != null ? S.imp.libRiav : 2;
  Lettore.stato().then(function (st) {
    if (st && st.id && String(st.id).split(':')[0] === l.id) { if (r && st.pos > r) Lettore.vai(st.pos - r); Lettore.play(); }
    else { if (r) l.pos.t = Math.max(0, (l.pos.t || 0) - r); ascoltaLibro(l.id); }
  });
}
/* salto di capitolo o a un segnalibro: per 10 s il lettore offre "Torna a" (Voice: "Back to …") */
function salto(i, t) {
  var l = libroOra(); if (!l) return;
  VL.torna = { i: l.pos.i, t: l.pos.t, a: posAssoluta(l), quando: Date.now() };
  vaiCapitolo(i, t);
  clearTimeout(VL.tTorna); VL.tTorna = setTimeout(function () { if (lettoreAperto() && S.libroOra) renderLettore(); }, 10200);
}
function vaiCapitolo(i, t) {
  var l = libroOra(); if (!l || !l.file[i]) return;
  l.pos = { i: i, t: t || 0 }; l.posT = Date.now(); salvaStato();
  Lettore.libroVai(i, t || 0); aggiornaLibro();
}

/* ---------- mini lettore e lettore ---------- */
function miniLibro(el) {
  var l = libroOra(); if (!l) { el.innerHTML = ''; return; }
  var nuovo = !el.firstChild, caps = capitoliLibro(l), c = caps[capIndice(l, caps)] || { t: 0, f: 0, n: '' }, lung = c.f - c.t;
  el.innerHTML = '<div class="mini' + (nuovo ? ' entra' : '') + '" data-a="apriLettore"><div class="c">' + copL(l) + '</div><div class="t"><b>' + esc(l.titolo) + '</b><span>' + esc(c.n) + '</span></div>' +
    '<button class="pp" data-a="pp" id="mini-pp">' + tastoPP(22) + '</button><i class="p" id="mini-p" style="width:' + (lung > 0 ? Math.min(100, (l.pos.t - c.t) / lung * 100) : 0) + '%"></i></div>';
}
function aggiornaLibro() { renderMini(); if (lettoreAperto()) renderLettore(); if (inLibri() && !V.pila.length && V.scheda === 'libreria') aggiornaCarteLibri(); }
function tempoLibro() {
  var l = libroOra(); if (!l) return;
  var caps = capitoliLibro(l), k = capIndice(l, caps), c = caps[k] || { t: 0, f: 0 };
  var lung = Math.max(0, c.f - c.t), dentro = Math.max(0, l.pos.t - c.t), perc = lung ? Math.min(100, dentro / lung * 100) : 0;
  var mp = $('#mini-p'); if (mp) mp.style.width = perc + '%';
  if (lettoreAperto() && k !== VL.capK) { renderLettore(); return; }
  if (!trascinaBarra && $('#lt-fg')) {
    $('#lt-fg').style.width = $('#lt-pal').style.left = perc + '%';
    $('#lt-pos').textContent = durata(dentro);
    $('#lt-rest').textContent = '−' + durata(Math.max(0, lung - dentro));
    var r = $('#lt-libro-resto'); if (r) r.textContent = testoManca(l);
  }
  if (V.timerFine && $('#lt-timer')) $('#lt-timer').textContent = Math.max(1, Math.ceil((V.timerFine - Date.now()) / 60000)) + '′';
}
function testoManca(l) { var m = mancaLibro(l); return l.gruppo === 'finito' ? T('Finito') : m >= 60 ? T('Mancano') + ' ' + durataBreve(m / (l.vel || 1)) : ''; }
function lettoreLibro(el) {
  var l = libroOra(); if (!l) { el.innerHTML = ''; return; }
  var caps = capitoliLibro(l), k = VL.capK = capIndice(l, caps), c = caps[k] || { i: 0, t: 0, f: 0, n: '' }, n = caps.length;
  var lung = Math.max(0, c.f - c.t), dentro = Math.max(0, l.pos.t - c.t), perc = lung ? Math.min(100, dentro / lung * 100) : 0;
  var tm = V.timerEp || V.timerCap ? T('Capitolo') : V.timerFine ? Math.max(1, Math.ceil((V.timerFine - Date.now()) / 60000)) + '′' : '';
  el.innerHTML = '<button class="lt-giu" data-a="chiudiLettore">' + I('giu', 30, 2.2) + '</button>' +
    '<div class="lt-cop">' + copL(l) + '</div>' +
    '<div class="lt-tit">' + esc(l.titolo) + '</div><div class="lt-pod">' + esc(l.autore || '') + '</div>' +
    '<button class="lt-cap" data-a="libCapitoli">' + I('capitoli', 16, 2) + '<span>' + (n > 1 ? (k + 1) + '/' + n + ' · ' : '') + esc(c.n) + '</span></button>' +
    (VL.torna && Date.now() - VL.torna.quando < 10000 ? '<button class="chip lt-torna" data-a="libTorna">' + I('indietroBase', 16) + T('Torna a') + ' ' + durata(VL.torna.a) + '</button>' : '') +
    '<div class="lt-barra" id="lt-barra"><div class="bg"></div><div class="fg" id="lt-fg" style="width:' + perc + '%"></div><div class="pal" id="lt-pal" style="left:' + perc + '%"></div></div>' +
    '<div class="lt-tempi"' + (lung ? ' data-a="puntoScegli" role="button" aria-label="' + T('Vai a un punto') + '"' : '') + '><span id="lt-pos">' + durata(dentro) + '</span><span class="lt-libro-resto" id="lt-libro-resto">' + esc(testoManca(l)) + '</span><span id="lt-rest">−' + durata(Math.max(0, lung - dentro)) + '</span></div>' +
    '<div class="lt-ctrl cinque"><button class="s" data-a="libCapPrec"' + (k > 0 || dentro > 3 ? '' : ' disabled') + '>' + I('radioPrec', 30) + '</button>' +
    '<button class="s" data-a="indietroS">' + Isalto(-1, S.imp.indietro, 40) + '</button><button class="g" data-a="pp" id="lt-pp">' + tastoPP(36) + '</button>' +
    '<button class="s" data-a="avantiS">' + Isalto(1, S.imp.avanti, 40) + '</button>' +
    '<button class="s" data-a="libCapSucc"' + (k < n - 1 ? '' : ' disabled') + '>' + I('radioSucc', 30) + '</button></div>' +
    '<div class="lt-extra"><button class="' + ((l.vel || 1) !== 1 ? 'on' : '') + '" data-a="libVel"><b>' + fmtVel(l.vel || 1) + '</b>' + T('Velocità') + '</button>' +
    '<button class="' + (tm ? 'on' : '') + '" data-a="fTimer"><b id="lt-timer">' + (tm || I('luna', 22)) + '</b>' + T('Timer') + '</button>' +
    '<button class="' + (l.silenzi ? 'on' : '') + '" data-a="libSilenzi"><b>' + I('silenzio', 22) + '</b>' + T('Silenzi') + '</button>' +
    '<button data-a="libSegna"><b>' + I('segnalibro', 22) + '</b>' + T('Segna') + '</button>' +
    '<button data-a="libCapitoli"><b>' + I('capitoli', 22) + '</b>' + T('Capitoli') + '</button></div>';
  el.classList.toggle('ferma', !playing);
  colora(el, $('#lettore .lt-cop img'), $('#lettore .lt-cop .cop'));
  var barra = $('#lt-barra');
  barra.addEventListener('pointerdown', function (ev) {
    barra.setPointerCapture(ev.pointerId);
    var r = barra.getBoundingClientRect();
    function a(x) { var q = Math.max(0, Math.min(1, (x - r.left) / r.width)); $('#lt-fg').style.width = $('#lt-pal').style.left = q * 100 + '%'; $('#lt-pos').textContent = durata(q * lung); return q; }
    var q = a(ev.clientX);
    function mv(ev2) { q = a(ev2.clientX); }
    function su() { barra.removeEventListener('pointermove', mv); barra.removeEventListener('pointerup', su); if (lung) { l.pos.t = c.t + q * lung; if (l.pos.i === c.i) Lettore.vai(l.pos.t); else vaiCapitolo(c.i, l.pos.t); } trascinaBarra = false; }
    trascinaBarra = true;
    barra.addEventListener('pointermove', mv); barra.addEventListener('pointerup', su);
  });
}
function foglioCapitoli() {
  var l = libroOra(); if (!l) return;
  var tutti = (l.segni || []).slice().sort(function (a, b) { return a.i - b.i || a.t - b.t; });
  var tipi = TIPI_SEGNO.filter(function (x) { return tutti.some(function (g) { return g.tipo === x[0]; }); });
  if (VL.segF && !tipi.some(function (x) { return x[0] === VL.segF; })) VL.segF = '';
  var segni = tutti.filter(function (g) { return !VL.segF || g.tipo === VL.segF; });
  var caps = capitoliLibro(l);
  apriFoglio('<h2>' + T('Capitoli') + '</h2><div class="sotto">' + esc([l.titolo, testoDur(l)].filter(Boolean).join(' · ')) + '</div>' +
    (tutti.length ? '<h3 class="sez">' + T('Segnalibri') + '</h3>' +
      (tipi.length ? '<div class="chips">' + [['', T('Tutti')]].concat(tipi.map(function (x) { return [x[0], T(x[1])]; })).map(function (x) {
        return '<button class="chip' + ((VL.segF || '') === x[0] ? ' on' : '') + '" data-a="libSegniF" data-v="' + x[0] + '">' + x[1] + '</button>';
      }).join('') + '</div>' : '') +
      '<div class="lista">' + segni.map(function (g) {
        var tp = TIPI_SEGNO.find(function (x) { return x[0] === g.tipo; });
        return '<div class="voce" data-a="libSegnoVai" data-i="' + g.i + '" data-t="' + g.t + '">' + I(tp ? tp[2] : 'segnalibro', 20) + '<span class="t">' + esc(g.nome || nomeSegno(l, g, caps)) + '<small>' + esc(nomeSegno(l, g, caps)) + ' · ' + durata(g.t) + '</small></span>' +
          '<button class="ib" data-a="libSegnoModifica" data-q="' + g.quando + '">' + I('matita', 16) + '</button>' +
          '<button class="ib" data-a="libSegnoVia" data-q="' + g.quando + '">' + I('x', 16) + '</button></div>';
      }).join('') + '</div><h3 class="sez">' + T('Capitoli') + '</h3>' : '') +
    '<div class="lib-capitoli">' + capitoliLibro(l).map(function (c, k, tutti) {
      return '<button class="riga cap' + (k === capIndice(l, tutti) ? ' ora' : '') + '" data-a="libCapVai" data-i="' + c.i + '" data-t="' + c.t + '"><div class="t"><b>' + esc(c.n) + '</b><span>' + durata(c.a) + (c.f - c.t > 0 ? ' · ' + durataBreve(c.f - c.t) : '') + '</span></div></button>';
    }).join('') + '</div>', function (fg) { var o = $('.lib-capitoli .ora', fg); if (o) o.scrollIntoView({ block: 'center' }); });
}
/* capitolo in cui cade un segnalibro */
function nomeSegno(l, g, caps) {
  caps = caps || capitoliLibro(l);
  var c = null; caps.forEach(function (x) { if (x.i < g.i || x.i === g.i && x.t <= g.t + .25) c = x; });
  return c ? c.n : nomeCap(l, g.i);
}
/* modifica di un segnalibro (Voice): nota, tipo, spostamento di 15 s */
function foglioSegno(q) {
  var l = libroOra(); if (!l) return;
  var g = (l.segni || []).find(function (x) { return String(x.quando) === String(q); }); if (!g) return;
  VL.segno = g.quando;
  apriFoglio('<h2>' + T('Segnalibro') + '</h2><div class="sotto">' + esc(nomeSegno(l, g)) + ' · <span id="segno-t">' + durata(g.t) + '</span></div>' +
    '<input class="campo" id="campo-segno" placeholder="' + T('Nota') + '" value="' + esc(g.nome || '') + '" style="margin-top:10px">' +
    '<div class="griglia-scelte segno-tipi">' + TIPI_SEGNO.map(function (x) {
      return '<button class="' + (g.tipo === x[0] ? 'on' : '') + '" data-a="libSegnoTipo" data-v="' + x[0] + '">' + I(x[2], 18) + ' ' + T(x[1]) + '</button>';
    }).join('') + '</div>' +
    '<div class="due"><button class="btn l" data-a="libSegnoSposta" data-v="-15">' + I('indietroBase', 18) + ' 15 s</button><button class="btn l" data-a="libSegnoSposta" data-v="15">15 s ' + I('avantiBase', 18) + '</button></div>' +
    '<button class="btn" style="width:100%;margin-top:10px" data-a="libSegnoSalva">' + T('Salva') + '</button>');
}
function foglioVelLibro() {
  var l = libroOra(); if (!l) return;
  var v = l.vel || 1;
  apriFoglio('<h2>' + T('Velocità') + '</h2><div class="vel-passi"><button class="ib bordo" data-a="libVelPasso" data-v="-0.1">' + I('meno', 22, 2.2) + '</button><b>' + fmtVel(v) + '</b>' +
    '<button class="ib bordo" data-a="libVelPasso" data-v="0.1">' + I('piu', 22, 2.2) + '</button></div><div class="griglia-scelte">' +
    [0.8, 1, 1.2, 1.4, 1.5, 1.7, 2, 2.5, 3].map(function (x) { return '<button class="' + (Math.abs(x - v) < .01 ? 'on' : '') + '" data-a="libVelV" data-v="' + x + '">' + fmtVel(x) + '</button>'; }).join('') + '</div><div class="lista">' + rigaEq() + '</div>');
}
function impostaVelLibro(v) {
  var l = libroOra(); if (!l) return;
  l.vel = Math.round(Math.max(0.5, Math.min(3.5, v)) * 10) / 10; salvaStato();
  Lettore.velocita(l.vel); foglioVelLibro(); renderLettore();
}

/* ---------- libreria ---------- */
function testaLibri() {
  var el = S.imp.libVista === 'elenco';
  return '<div class="testa"><button class="sw" data-a="sezioni">' + I('libro', 28, 1.8) + '<h1>' + T('Audiolibri') + '</h1></button><span class="spazio"></span>' +
    (VL.scan || VL.dati ? Iattesa('piccola-s') : '') +
    (dueLibrerie() ? '<button class="fonte-l" data-a="libFonteMenu">' + esc(nomeFonte(fonteL())) + I('giu', 14, 2.6) + '</button>' : '') +
    (haFontiLibri() ? '<button class="tb" data-a="vista">' + I('ordina', 22) + '</button>' : '') +
    '<button class="tb" data-a="libAggiungiMenu">' + I('piu', 22, 2.2) + '</button></div>';
}
function pagLibri() {
  var h = testaLibri();
  if (VL.f === 'cerca') h += '<input class="campo" id="campo-libri" type="search" enterkeyhint="search" placeholder="' + T('Titolo, autore o capitolo') + '" value="' + esc(VL.q) + '" style="margin-bottom:12px">';
  var senzaAccesso = S.cartLibri.filter(function (c) { return c.err === 'permesso'; });
  h += senzaAccesso.map(function (c) {
    return '<div class="avviso-l">' + I('cartella', 22) + '<span>' + esc(c.nome) + '</span><button class="btn" data-a="libConsenti" data-u="' + esc(c.uri) + '">' + T('Consenti l\'accesso') + '</button></div>';
  }).join('');
  if (absSrv() && absSrv().err === 'accesso') h += '<div class="avviso-l">' + I('nuvola', 22) + '<span>Audiobookshelf</span><button class="btn" data-a="absCollega">' + T('Accedi di nuovo') + '</button></div>';
  if (!haFontiLibri()) return h + '<div class="vuoto">' + I('libro', 48, 1.4) + '<span>' + T('Nessun audiolibro') + '</span><button class="btn" data-a="libAggiungi" style="margin-top:14px">' + I('cartella', 18) + ' ' + T('Scegli una cartella') + '</button>' +
    '<button class="btn l" data-a="libAggiungiFile" style="margin-top:8px">' + I('libro', 18) + ' ' + T('Scegli un file') + '</button>' +
    '<button class="btn l" data-a="absCollega" style="margin-top:8px">' + I('nuvola', 18) + ' Audiobookshelf</button>' +
    (window.tgUsabile && tgUsabile() ? '<button class="btn l" data-a="' + (tgPronto() ? 'tgCanali' : 'tgAccedi') + '" style="margin-top:8px">' + I('chat', 18) + ' Telegram</button>' : '') + '</div>';
  // titolo e sezioni restano fermi in alto insieme: scorrendo si muove solo il contenuto
  if (VL.f !== 'cerca' && window.corpoSezioneLibri) return '<div class="testa-l">' + h + barraSezioniLibri() + '</div><div id="ris-libri">' + corpoSezioneLibri() + '</div>';
  return h + '<div id="ris-libri">' + corpoLibri() + '</div>';
}
/* la stessa serie scritta in modi diversi ("Saga dei venti", "saga dei Venti", "Saga  dei venti"): un nome solo per tutti i
   libri. Vince la grafia scelta a mano, poi la più usata, poi quella con più maiuscole (come il ponte di casa) */
var CHIAVI_S = {}, CHIAVI_SN = 0; // chiaveSerie è chiamata migliaia di volte a ogni disegno: normalize() costa, si ricorda
function chiaveSerie(n) {
  var k = CHIAVI_S[n]; if (k != null) return k;
  if (++CHIAVI_SN > 20000) { CHIAVI_S = {}; CHIAVI_SN = 0; }
  return (CHIAVI_S[n] = piega(n).replace(/[^a-z0-9]+/g, ' ').trim());
}
function uniformaSerie() {
  var var_ = {}, libri = libriVisibili();
  function conta(n, peso) { n = String(n).replace(/\s+/g, ' ').trim(); var k = chiaveSerie(n); if (!k) return; var v = var_[k] = var_[k] || {}; v[n] = (v[n] || 0) + peso; }
  libri.forEach(function (l) {
    if (l.serie) conta(l.serie, l.serieMan ? 1000 : 1);
    (l.serieTutte || []).forEach(function (x) { if (x.n && x.n !== l.serie) conta(x.n, 1); });
  });
  var nome = {};
  Object.keys(var_).forEach(function (k) {
    var v = var_[k];
    nome[k] = Object.keys(v).sort(function (a, b) { return v[b] - v[a] || (b.match(/[A-ZÀ-Ý]/g) || []).length - (a.match(/[A-ZÀ-Ý]/g) || []).length || (a < b ? -1 : 1); })[0];
  });
  libri.forEach(function (l) {
    if (l.serie) l.serie = nome[chiaveSerie(l.serie)] || l.serie;
    (l.serieTutte || []).forEach(function (x) { if (x.n) x.n = nome[chiaveSerie(x.n)] || x.n; });
  });
}

/* filtri come Audiobookshelf: un valore alla volta per autore, serie, narratore, genere, tag o lingua */
var FILTRI_L = [['autore', 'Autore'], ['serie', 'Serie'], ['narr', 'Narratore'], ['genere', 'Genere'], ['tag', 'Etichette'], ['lingua', 'Lingua']];
function pezziL(t) { return String(t || '').split(/\s*(?:,|;|&)\s*/).map(function (x) { return x.trim(); }).filter(Boolean); }
function valoriL(l, k) {
  if (k === 'autore') return pezziL(l.autore);
  if (k === 'serie') return l.serieTutte && l.serieTutte.length ? l.serieTutte.map(function (x) { return x.n; }) : l.serie ? [l.serie] : [];
  if (k === 'narr') return pezziL(l.narr);
  if (k === 'genere') return l.generi || [];
  if (k === 'tag') return l.tag || [];
  if (k === 'lingua') return l.lingua ? [l.lingua] : [];
  return [];
}
function conteggiL(tutti, k) {
  var c = {};
  tutti.forEach(function (l) { valoriL(l, k).forEach(function (v) { c[v] = (c[v] || 0) + 1; }); });
  return c;
}
/* numero del libro nella serie scelta (con piu serie, quello della serie filtrata) */
function parteIn(l, serie) {
  var x = (l.serieTutte || []).find(function (y) { return y.n === serie; });
  return x ? x.p : l.serie === serie ? l.parte : '';
}
/* ordinamento come Audiobookshelf: "Automatico" = quello di Voice (da iniziare per autore, gli altri per ultimo ascolto) */
var ORD_L = [['auto', 'Automatico'], ['titolo', 'Titolo'], ['autore', 'Autore'], ['serie', 'Serie'], ['aggiunti', 'Data di aggiunta'], ['ascoltati', 'Ascoltati di recente'], ['durata', 'Durata'], ['manca', 'Tempo rimasto'], ['anno', 'Anno di pubblicazione']];
var ORD_L_GIU = { aggiunti: 1, ascoltati: 1, anno: 1 }; // di solito prima i più recenti
function ordL() {
  var o = S.imp.libOrd || {}, ok = ORD_L.some(function (x) { return x[0] === o.k; });
  return { k: ok ? o.k : 'auto', giu: ok ? !!o.giu : false };
}
function valOrdL(l, k) {
  if (k === 'titolo') return l.titolo || '';
  if (k === 'autore') return (l.autore || '~') + ' ' + (l.serie || '') + ' ' + (l.parte || '') + ' ' + l.titolo;
  if (k === 'serie') return (l.serie || '~') + ' ' + (l.parte || '') + ' ' + l.titolo;
  if (k === 'aggiunti') return l.aggiunto || 0;
  if (k === 'ascoltati') return l.ultimo || 0;
  if (k === 'durata') return durLibro(l) || 0;
  if (k === 'manca') return l.gruppo === 'finito' ? 0 : mancaLibro(l) || 0;
  if (k === 'anno') return +l.anno || 0;
  return 0;
}
function ordinaLibri(lista, gruppo) {
  var o = ordL();
  if (o.k === 'auto') return lista.sort(gruppo === 'nuovo' || !gruppo ? function (a, b) { return naturale((a.autore || '') + a.titolo, (b.autore || '') + b.titolo); } : function (a, b) { return (b.ultimo || 0) - (a.ultimo || 0); });
  return lista.sort(function (a, b) {
    var x = valOrdL(a, o.k), y = valOrdL(b, o.k), c = typeof x === 'number' ? x - y : naturale(x, y);
    if (!c) c = naturale(a.titolo || '', b.titolo || '');
    return o.giu ? -c : c;
  });
}
/* libreria sul telefono e su Audiobookshelf separate (schede), quando ci sono tutte e due */
/* librerie: sul telefono, Audiobookshelf, Telegram (schede separate quando ce n'è più di una) */
function haFontiLibri() { return !!(S.cartLibri.length || absSrv() || window.tgCanaliLibri && tgCanaliLibri().length || libriVisibili().length); }
function fontiLibri() {
  var f = [], tutti = libriVisibili();
  if (S.cartLibri.length || tutti.some(function (l) { return l.src === 'tel'; })) f.push('tel');
  if (absSrv()) f.push('abs');
  if (window.tgCanaliLibri && tgCanaliLibri().length || tutti.some(function (l) { return l.src === 'tg'; })) f.push('tg');
  return f;
}
function dueLibrerie() { return fontiLibri().length > 1; }
function fonteL() { var f = fontiLibri(); return f.indexOf(S.imp.libFonte) >= 0 ? S.imp.libFonte : f[0] || 'tel'; }
function fonteDi(l) { return l.src === 'abs' ? 'abs' : l.src === 'tg' ? 'tg' : 'tel'; }
function piega(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
/* ---------- griglia a pezzi (2026-12-20: "ci vogliono anche 3 secondi per ritornare alla lista dei libri") ----------
   Con migliaia di libri la griglia intera era ~3 MB di HTML e secondi di impaginazione. Ora corpoLibri disegna i primi
   PEZZO_L libri; il resto di ogni elenco aspetta in VL.resto dietro un segnaposto (.lib-resto) e si aggiunge a pezzi quando
   il segnaposto si avvicina allo schermo (scorrimento, ridisegno, ritorno a una posizione salvata). */
var PEZZO_L = 60;
VL.resto = {}; VL.nr = 0; VL.gen = 0; VL.bud = null;
function corpoLibri() {
  VL.gen++; VL.bud = PEZZO_L;
  Object.keys(VL.resto).forEach(function (k) { if (VL.resto[k].gen < VL.gen - 2) delete VL.resto[k]; });
  try { return corpoLibriTutto(); } finally { VL.bud = null; setTimeout(espandiResto, 0); }
}
function vistaLibri(l) {
  var el = S.imp.libVista === 'elenco', n = VL.bud == null ? l.length : Math.min(l.length, VL.bud);
  if (VL.bud != null) VL.bud -= n;
  return aPezzi(l, n, el ? rigaLibro : cartaLibro, el ? '' : 'lib-griglia');
}
/* i primi n elementi disegnati (dentro un div di classe cl, se c'è), gli altri dietro un segnaposto */
function aPezzi(l, n, fn, cl) {
  var k = '';
  if (n < l.length) { k = 'r' + (++VL.nr); VL.resto[k] = { l: l.slice(n), fn: fn, cl: cl, gen: VL.gen }; }
  var h = l.slice(0, n).map(fn).join('');
  return (cl ? '<div class="' + cl + '">' + h + '</div>' : h) + (k ? '<div class="lib-resto" data-r="' + k + '"></div>' : '');
}
/* aggiunge pezzi finché il primo segnaposto è entro tre schermi dall'inizio della parte visibile (o fino all'altezza "fino") */
function espandiResto(fino) {
  var v = document.getElementById('vista'); if (!v) return;
  var lim = fino != null ? fino : v.scrollTop + v.clientHeight * 3;
  for (var giri = 0; giri < 400; giri++) {
    var p = v.querySelector('.lib-resto'); if (!p) return;
    if (p.getBoundingClientRect().top - v.getBoundingClientRect().top + v.scrollTop > lim) return;
    var r = VL.resto[p.dataset.r];
    if (!r) { p.remove(); continue; }
    var pezzo = r.l.splice(0, PEZZO_L).filter(function (x) { return r.fn !== cartaLibro && r.fn !== rigaLibro || S.libri[x.id]; }); // libri tolti nel frattempo: saltati
    var h = pezzo.map(r.fn).join(''), g = p.previousElementSibling;
    if (r.cl && g && g.classList.contains(r.cl)) g.insertAdjacentHTML('beforeend', h); else p.insertAdjacentHTML('beforebegin', h);
    if (!r.l.length) { delete VL.resto[p.dataset.r]; p.remove(); }
    if (fino == null && giri >= 3) { requestAnimationFrame(function () { espandiResto(); }); return; } // al massimo 4 pezzi per fotogramma
  }
}
/* ridisegno a metà di un elenco di libri, serie o autori: si resta sull'elemento che si stava guardando, anche se sopra ne
   sono comparsi altri (copertine, serie e libri arrivano in sottofondo) */
var GRIGLIE_L = '#vista .lib-c[data-lib], #vista .gr-s > [data-k], #vista .gr-a > [data-k], #vista .riga[data-lib]';
function segnoLibri(sc) {
  if (sc < 50 || typeof inLibri !== 'function' || !inLibri()) return null;
  var v = document.getElementById('vista'), su = v.getBoundingClientRect().top, l = document.querySelectorAll(GRIGLIE_L), a = 0, b = l.length;
  while (a < b) { var m = (a + b) >> 1; if (l[m].getBoundingClientRect().bottom > su + 1) b = m; else a = m + 1; } // il primo visibile
  if (a >= l.length) return null;
  return { k: l[a].dataset.lib || l[a].dataset.k, y: l[a].getBoundingClientRect().top - su };
}
function tornaSegno(s, sc) {
  var v = document.getElementById('vista'), su = v.getBoundingClientRect().top, meglio = null;
  document.querySelectorAll(GRIGLIE_L).forEach(function (e) {
    if ((e.dataset.lib || e.dataset.k) !== s.k) return;
    var y = e.getBoundingClientRect().top - su + v.scrollTop - s.y;
    if (meglio == null || Math.abs(y - sc) < Math.abs(meglio - sc)) meglio = y; // un libro può stare in più gruppi: il più vicino
  });
  return meglio == null ? sc : meglio;
}
/* ridisegno chiesto da un lavoro in sottofondo: mai durante lo scorrimento (lo fermerebbe), uno solo quando la lista è ferma */
var scorsoIl = 0, tFermo = 0;
function rendiFermo() {
  if (tFermo) return;
  var manca = scorsoIl + 1000 - Date.now();
  if (manca <= 0) { render(); return; }
  tFermo = setTimeout(function () { tFermo = 0; rendiFermo(); }, manca + 50);
}
(function () {
  var v = document.getElementById('vista'), t = 0;
  if (v) v.addEventListener('scroll', function () { scorsoIl = Date.now(); }, { passive: true });
  if (v) v.addEventListener('scroll', function () { if (!t && v.querySelector('.lib-resto')) t = requestAnimationFrame(function () { t = 0; espandiResto(); }); }, { passive: true });
})();
function corpoLibriTutto() {
  uniformaSerie();
  var h = '', tutti = libriVisibili(), q = VL.f === 'cerca' ? piega(VL.q.trim()) : '';
  // libreria del telefono e libreria di Audiobookshelf: schede separate (URS §0)
  if (dueLibrerie()) {
    var fo = fonteL();
    // la fonte si sceglie dal menu nella testata (scaffali.js); qui solo il filtro
    tutti = tutti.filter(function (l) { return fonteDi(l) === fo; });
  }
  var cat = FILTRI_L.filter(function (x) { return tutti.some(function (l) { return valoriL(l, x[0]).length > 0; }); }); // basta sapere se c'è un valore
  if (VL.fil && !cat.some(function (x) { return x[0] === VL.fil.k; })) VL.fil = null;
  if (cat.length) h += '<div class="chips">' + cat.map(function (x) {
    var on = VL.fil && VL.fil.k === x[0];
    return '<button class="chip' + (on ? ' on' : '') + '" data-a="libFiltro" data-k="' + x[0] + '">' + (on ? esc(VL.fil.v) : T(x[1])) + I(on ? 'x' : 'giu', 14, 2.4) + '</button>';
  }).join('') + '</div>';
  if (VL.fil) tutti = tutti.filter(function (l) { return valoriL(l, VL.fil.k).indexOf(VL.fil.v) >= 0; });
  if (q) tutti = tutti.filter(function (l) {
    var testo = [l.titolo, l.autore, l.narr, serieTesto(l), (l.serieTutte || []).map(function (x) { return x.n; }).join(' '), (l.generi || []).join(' ')].join(' ');
    return piega(testo).indexOf(q) >= 0 || (l.file || []).some(function (f) { return piega(f.tit || f.nome).indexOf(q) >= 0 || (f.cap || []).some(function (c) { return piega(c.n).indexOf(q) >= 0; }); });
  });
  if (VL.fil && tutti.length) { // elenco unico: per la serie in ordine di numero, altrimenti per serie e titolo
    var sv = VL.fil.k === 'serie' ? VL.fil.v : null;
    if (ordL().k !== 'auto') ordinaLibri(tutti);
    else tutti.sort(function (a, b) { return sv ? naturale((parteIn(a, sv) || '999') + ' ' + a.titolo, (parteIn(b, sv) || '999') + ' ' + b.titolo) : naturale((a.serie || '~') + ' ' + (a.parte || '') + ' ' + a.titolo, (b.serie || '~') + ' ' + (b.parte || '') + ' ' + b.titolo); });
    tutti = tutti.filter(function (l) { return l.pref; }).concat(tutti.filter(function (l) { return !l.pref; }));
    return h + '<h3 class="sez">' + esc(VL.fil.v) + ' · ' + tutti.length + '</h3>' + vistaLibri(tutti);
  }
  if (!tutti.length) return h + (VL.scan ? '<div class="vuoto">' + Iattesa('') + '</div>' : '<div class="vuoto">' + I('libro', 44, 1.4) + '<span>' + (q ? T('Nessun risultato') : T('Nessun audiolibro')) + '</span></div>');
  // "Continua ad ascoltare": l'ultimo libro in ascolto
  var correnti = tutti.filter(function (l) { return l.gruppo === 'corrente'; }).sort(function (a, b) { return (b.ultimo || 0) - (a.ultimo || 0); });
  var eroe = !q && correnti[0];
  if (eroe) h += '<div class="lib-eroe" data-a="libApri" data-id="' + eroe.id + '"><div class="c">' + copL(eroe) + '</div><div class="t"><small>' + T('Continua ad ascoltare') + '</small><b>' + esc(eroe.titolo) + '</b><span>' + esc(capitoloOra(eroe)) + '</span>' +
    '<div class="prog"><i style="width:' + percLibro(eroe) + '%"></i></div><span>' + esc(testoManca(eroe)) + '</span></div>' +
    '<button class="play-t" data-a="libPlay" data-id="' + eroe.id + '">' + I(suonaLibro(eroe.id) ? 'pausa' : 'play', 22) + '</button></div>';
  var prefL = tutti.filter(function (x) { return x.pref && x !== eroe; });
  if (prefL.length) {
    if (ordL().k === 'auto') prefL.sort(function (a, b) { return a.pref - b.pref; }); else ordinaLibri(prefL);
    h += '<h3 class="sez">' + T('Preferiti') + ' · ' + prefL.length + '</h3>' + vistaLibri(prefL);
    tutti = tutti.filter(function (x) { return !x.pref; });
  }
  var ragg = !q && S.imp.libRagg;
  if (ragg) { // Voice: sotto "In ascolto" i libri raggruppati per autore o serie
    var inAscolto = tutti.filter(function (x) { return x.gruppo === 'corrente' && x !== eroe; });
    if (inAscolto.length) h += '<h3 class="sez">' + T('In ascolto') + ' · ' + inAscolto.length + '</h3>' + vistaLibri(ordinaLibri(inAscolto, 'corrente'));
    var gr = {}, chiavi = [];
    tutti.filter(function (x) { return x.gruppo !== 'corrente'; }).forEach(function (x) {
      var k = (ragg === 'serie' ? x.serie : x.autore) || '';
      if (!gr[k]) { gr[k] = []; chiavi.push(k); }
      gr[k].push(x);
    });
    chiavi.sort(function (a, b) { return !a ? 1 : !b ? -1 : naturale(a, b); });
    chiavi.forEach(function (k) {
      var l = ordL().k !== 'auto' ? ordinaLibri(gr[k]) : gr[k].sort(function (a, b) { return naturale((a.serie || '') + ' ' + (a.parte || '') + ' ' + a.titolo, (b.serie || '') + ' ' + (b.parte || '') + ' ' + b.titolo); });
      h += '<h3 class="sez">' + esc(k || (ragg === 'serie' ? T('Senza serie') : T('Senza autore'))) + ' · ' + l.length + '</h3>' + vistaLibri(l);
    });
    return h;
  }
  GRUPPI_L.forEach(function (g) {
    var l = tutti.filter(function (x) { return x.gruppo === g[0] && x !== eroe; });
    if (!l.length) return;
    ordinaLibri(l, g[0]);
    h += '<h3 class="sez">' + T(g[1]) + ' · ' + l.length + '</h3>' + vistaLibri(l);
  });
  return h;
}
/* copertina da internet: catalogo Apple di audiolibri ed ebook (senza chiave), immagini a 600 px */
function cercaCopLibro(q) {
  var paese = paeseLocale(), u = function (media) { return 'https://itunes.apple.com/search?media=' + media + '&entity=' + media + '&limit=12&country=' + paese + '&term=' + encodeURIComponent(q); };
  return Promise.all([u('audiobook'), u('ebook')].map(function (x) {
    return fetch(x).then(function (r) { return r.json(); }).then(function (j) { return j.results || []; }, function () { return []; });
  })).then(function (r) {
    var visti = {};
    return r[0].concat(r[1]).map(function (x) { return (x.artworkUrl100 || x.artworkUrl60 || '').replace(/\/\d+x\d+(bb)?\.(jpg|png)$/, '/600x600bb.jpg'); })
      .filter(function (x) { if (!x || visti[x]) return false; visti[x] = 1; return true; }).slice(0, 18);
  });
}
function foglioCopertina(id) {
  var l = S.libri[id]; if (!l) return;
  VL.copPer = id; VL.copRis = null;
  apriFoglio('<h2>' + T('Copertina') + '</h2><div class="cerca-cop"><input class="campo" id="campo-cop-l" type="search" enterkeyhint="search" value="' + esc((l.titolo + ' ' + (l.autore || '')).trim()) + '"><button class="ib bordo" data-a="libCopQ">' + I('cerca', 20) + '</button></div>' +
    '<div id="cop-ris" class="cop-ris"><div class="vuoto">' + Iattesa('') + '</div></div>' +
    '<div class="due" style="margin-top:12px"><button class="btn l" data-a="libCopTel">' + I('griglia', 18) + ' ' + T('Dal telefono') + '</button>' +
    (l.copMan ? '<button class="btn l" data-a="libCopOriginale">' + I('aggiorna', 18) + ' ' + T('Originale') + '</button>' : '') + '</div>', function (f) {
    var c = $('#campo-cop-l', f); if (c) c.addEventListener('keydown', function (e) { if (e.key === 'Enter') { c.blur(); cercaCopertinaLibro(id, c.value); } });
  });
  cercaCopertinaLibro(id, (l.titolo + ' ' + (l.autore || '')).trim());
}
function cercaCopertinaLibro(id, q) {
  var box = $('#cop-ris'); if (!box) return;
  box.innerHTML = '<div class="vuoto">' + Iattesa('') + '</div>';
  cercaCopLibro(q).then(function (l) {
    if (VL.copPer !== id || !$('#cop-ris')) return;
    VL.copRis = l;
    $('#cop-ris').innerHTML = l.length ? l.map(function (u, i) { return '<button data-a="libCopV" data-i="' + i + '"><img src="' + esc(u) + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentNode.remove()"></button>'; }).join('') :
      '<div class="vuoto">' + I('cerca', 36, 1.4) + '<span>' + T('Nessun risultato') + '</span></div>';
  });
}
function cartellaDiLibro(l) { return S.cartLibri.find(function (c) { return c.uri === l.cart; }); }
function libriDellaCartella(l) { return libriVisibili().filter(function (x) { return x.cart === l.cart; }); }
function unitiIn(l) { var c = cartellaDiLibro(l) || {}; return Object.keys(c.unisci || {}).filter(function (k) { return c.unisci[k] === l.chiave; }); }
/* iconcina della provenienza sulla copertina: nuvola = Audiobookshelf, spunta = scaricato */
function segnoFonte(l) {
  if (l.src !== 'abs' && l.src !== 'tg') return '';
  var sc = l.file.length && l.file.every(function (f) { return f.loc; });
  return '<span class="lib-fonte">' + I(sc ? 'scaricata' : l.src === 'tg' ? 'chat' : 'nuvola', 14) + '</span>';
}
function serieTesto(l) { return l.serie ? l.serie + (l.parte ? ' ' + l.parte : '') : ''; }
function suonaLibro(id) { return playing && S.libroOra === id; }
function cartaLibro(l) {
  return '<div class="lib-c" data-a="libPagina" data-id="' + l.id + '" data-lib="' + l.id + '"><div class="cc">' + copL(l) + '<div class="prog"><i data-lp="' + l.id + '" style="width:' + percLibro(l) + '%"></i></div>' +
    '<button class="lib-menu" data-a="libMenu" data-id="' + l.id + '">' + I('altro', 18) + '</button>' + segnoFonte(l) + '</div><b>' + esc(l.titolo) + '</b><span>' + esc(S.imp.libRagg === 'autore' && l.serie ? serieTesto(l) : l.autore || serieTesto(l)) + '</span></div>';
}
function rigaLibro(l) {
  return '<div class="riga" data-a="libPagina" data-id="' + l.id + '" data-lib="' + l.id + '"><div class="c">' + copL(l) + '</div><div class="t"><b>' + esc(l.titolo) + '</b><span>' + esc([l.autore, serieTesto(l), testoManca(l) || testoDur(l)].filter(Boolean).join(' · ')) + '</span>' + (l.src === 'abs' ? '<small class="abs-dl" data-absdl="' + l.id + '">' + esc(testoDlAbs(l)) + '</small>' : '') +
    '<div class="prog"><i data-lp="' + l.id + '" style="width:' + percLibro(l) + '%"></i></div></div><button class="ib" data-a="libMenu" data-id="' + l.id + '">' + I('altro', 20) + '</button></div>';
}
/* copertine cambiate mentre la libreria era da parte: si cambia solo la copertina di quei libri */
function aggiornaCopLibri(nodo) {
  nodo.querySelectorAll('[data-lib], .lib-eroe').forEach(function (c) {
    var l = S.libri[c.dataset.lib || c.dataset.id], cp = c.querySelector('.cop'); if (!l || !cp) return;
    var im = cp.querySelector('img'), src = copLibro(l);
    if ((im ? im.getAttribute('src') : '') === src) return;
    var d = document.createElement('div'); d.innerHTML = copL(l); cp.replaceWith(d.firstChild);
  });
}
function aggiornaCarteLibri() {
  var l = libroOra(); if (!l) return;
  document.querySelectorAll('[data-lp="' + l.id + '"]').forEach(function (i) { i.style.width = percLibro(l) + '%'; });
  var b = $('.lib-eroe [data-a="libPlay"]'); if (b) b.innerHTML = I(suonaLibro(b.dataset.id) ? 'pausa' : 'play', 22);
}
function collegaLibri(foc) {
  var c = $('#campo-libri'); if (!c) return;
  c.addEventListener('input', function () { VL.q = c.value; cercaLibriRimb(); });
  c.addEventListener('keydown', function (e) { if (e.key === 'Enter') c.blur(); });
  if (foc) setTimeout(function () { c.focus(); }, 60);
}
// si ridisegnano solo i risultati: il campo resta lo stesso (ridisegnarlo a ogni lettera disturba la tastiera)
var cercaLibriRimb = rimbalzo(function () { var r = $('#ris-libri'); if (r && VL.f === 'cerca') riempi(r, corpoLibri()); else render(); }, 250);
/* mentre si scrive nella ricerca, un ridisegno chiesto da altro (libreria aggiornata, ascolto) cambia solo i risultati */
function scriveLibri() { var a = document.activeElement; return !!(a && a.id === 'campo-libri' && VL.f === 'cerca' && inLibri() && !V.pila.length && V.scheda === 'libreria' && $('#ris-libri')); }

/* ---------- impostazioni (Altro) ---------- */
function altroLibri() {
  var nasc = Object.keys(S.libri).filter(function (id) { return S.libri[id].nascosto; }).length;
  var riav = S.imp.libRiav != null ? S.imp.libRiav : 2;
  return '<h3 class="sez">' + T('Audiolibri') + '</h3><div class="lista">' + rigaVista() + '</div><h3 class="sez">' + T('Cartelle degli audiolibri') + '</h3><div class="lista">' +
    S.cartLibri.map(function (c) {
      var n = libriVisibili().filter(function (l) { return l.cart === c.uri; }).length;
      return '<button class="voce" data-a="libCartella" data-u="' + esc(c.uri) + '">' + I(c.modo === 'file' ? 'libro' : 'cartella', 22) + '<span class="t">' + esc(c.nome) + '<small>' + nomeModo(c.modo) + (c.modo === 'file' ? '' : ' · ' + n + ' ' + (n === 1 ? T('libro') : T('libri'))) + (c.err === 'permesso' ? ' · ' + T('nessun accesso') : '') + '</small></span>' + I('freccia', 16, 2.2) + '</button>';
    }).join('') +
    '<button class="voce" data-a="libAggiungi">' + I('piu', 22, 2.2) + '<span class="t">' + T('Aggiungi una cartella') + '</span></button>' +
    '<button class="voce" data-a="libAggiungiFile">' + I('libro', 22) + '<span class="t">' + T('Aggiungi un file') + '</span></button>' +
    (S.cartLibri.length ? '<button class="voce" data-a="libAggiorna">' + I('aggiorna', 22) + '<span class="t">' + T('Aggiorna la libreria') + '</span><span class="v">' + (VL.scan || VL.dati ? Iattesa('') : '') + '</span></button>' : '') +
    (nasc ? '<button class="voce" data-a="libNascosti">' + I('archivia', 22) + '<span class="t">' + T('Libri nascosti') + '</span><span class="v">' + nasc + '</span></button>' : '') +
    (serieNascoste().length ? '<button class="voce" data-a="serieNascosteF">' + I('archivia', 22) + '<span class="t">' + T('Serie nascoste') + '</span><span class="v">' + serieNascoste().length + '</span></button>' : '') +
    (window.rigaStatistiche ? rigaStatistiche() : '') + '</div>' +
    '<h3 class="sez">' + T('Lettore') + '</h3><div class="lista">' +
    '<button class="voce" data-a="libRiavScelta">' + I('indietroBase', 22) + '<span class="t">' + T('Riavvolgi alla ripresa') + '</span><span class="v">' + T(RIAVV_L.find(function (x) { return x[0] === riav; })[1]) + '</span>' + I('giu', 16, 2.2) + '</button>' +
    '<div class="voce">' + Isalto(-1, S.imp.indietro, 22) + '<span class="t">' + T('Indietro') + '</span>' + seg('saltoInd', [[10, '10'], [15, '15'], [30, '30']], S.imp.indietro) + '</div>' +
    '<div class="voce">' + Isalto(1, S.imp.avanti, 22) + '<span class="t">' + T('Avanti') + '</span>' + seg('saltoAv', [[15, '15'], [30, '30'], [45, '45'], [60, '60']], S.imp.avanti) + '</div>' +
    voceRiga() + righeElaborazione() +
    '<button class="voce" data-a="scuoti">' + I('luna', 22) + '<span class="t">' + T('Scuoti per prolungare il timer') + '</span><span class="int' + (S.imp.scuoti !== false ? ' on' : '') + '"></span></button></div>' +
    (window.righeAbs ? righeAbs() : '') + (window.righeTelegram ? righeTelegram() : '');
}

/* ---------- aggiunta di una cartella: si propone il modo più probabile, con quanti libri dà ciascuno ---------- */
function foglioModo(c, voci, nuova) {
  var prop = modoProposto(voci);
  apriFoglio('<h2>' + esc(c.nome) + '</h2><div class="menu-v">' + MODI_L.map(function (m) {
    var n = contaLibri(c, voci, m[0]);
    return '<button data-a="libModoV" data-u="' + esc(c.uri) + '" data-v="' + m[0] + '"' + (nuova ? ' data-nuova="1"' : '') + '>' + I(m[0] === 'uno' ? 'libro' : m[0] === 'cartelle' ? 'griglia' : 'mic', 22) +
      '<span>' + T(m[1]) + '<small>' + n + ' ' + (n === 1 ? T('libro') : T('libri')) + (m[0] === prop ? ' · ' + T('consigliato') : '') + '</small></span>' +
      (!nuova && c.modo === m[0] ? '<span class="dx">' + I('spunta', 20, 2.4) + '</span>' : '') + '</button>';
  }).join('') + '</div>');
}

/* ---------- azioni ---------- */
/* cambia lo stato di un libro (menu del libro e della serie); chi chiama salva e ridisegna */
function gruppoLibro(l, g) {
  l.gruppo = g;
  if (g === 'nuovo') { l.pos = { i: 0, t: 0 }; l.posT = Date.now(); l.segni = l.segni || []; } // "Da iniziare" riparte dall'inizio, come in Voice
  if (g === 'finito' && S.libroOra === l.id && playing) Lettore.pausa();
  if (S.libroOra === l.id && g === 'nuovo') Lettore.libroVai(0, 0);
  if (l.src === 'abs' && window.Abs && absSrv()) { if (g === 'nuovo') { l.posAbs = l.file.length ? null : 0; } Abs.sincronizza(l, g === 'finito'); }
}
var AZL = {
  libPref: function (el) {
    var l = S.libri[el.dataset.id]; if (!l) return;
    if (l.pref) delete l.pref; else l.pref = Date.now();
    salvaStato(); chiudiFoglio().then(render);
  },
  libFonte: function (el) { S.imp.libFonte = el.dataset.v; VL.fil = null; salvaStato(); render(); vista.scrollTop = 0; },
  libFiltro: function (el) {
    var k = el.dataset.k;
    if (VL.fil && VL.fil.k === k) { VL.fil = null; render(); return; }
    var c = conteggiL(libriVisibili(), k), voci = Object.keys(c).sort(naturale), nome = FILTRI_L.find(function (x) { return x[0] === k; })[1];
    VL.filK = k; VL.filVoci = voci;
    apriFoglio('<h2>' + T(nome) + '</h2><div class="menu-v">' + voci.map(function (v, i) {
      return '<button data-a="libFiltroV" data-i="' + i + '"><span class="t">' + esc(v) + '</span><span class="v">' + c[v] + '</span></button>';
    }).join('') + '</div>');
  },
  libFiltroV: function (el) {
    var v = VL.filVoci && VL.filVoci[+el.dataset.i]; if (v == null) return;
    VL.fil = { k: VL.filK, v: v };
    chiudiFoglio().then(function () { render(); vista.scrollTop = 0; });
  },
  libAggiungi: function (el) {
    (el && el.dataset && el.dataset.chiudi ? chiudiFoglio() : Promise.resolve()).then(function () { return LibriN.cartella(); }).then(function (c) {
      if (S.cartLibri.some(function (x) { return x.uri === c.uri; })) { toast(T('Cartella già presente')); return; }
      VL.scan++; render();
      return LibriN.scansiona(c.uri).then(function (r) {
        VL.scan--; render();
        if (!r.voci.length) { toast(T('Nessun file audio in') + ' ' + c.nome); LibriN.togli(c.uri); return; }
        VL.attesa = { c: { uri: c.uri, nome: c.nome }, r: r };
        foglioModo(VL.attesa.c, r.voci, true);
      });
    }).catch(function (e) { VL.scan = 0; render(); if (!/annullato/.test(e && (e.message || e))) toast(T('Cartella non disponibile')); });
  },
  libAggiungiMenu: function () {
    apriFoglio('<div class="menu-v"><button data-a="libAggiungi" data-chiudi="1">' + I('cartella', 22) + T('Scegli una cartella') + '</button>' +
      '<button data-a="libAggiungiFile" data-chiudi="1">' + I('libro', 22) + T('Scegli un file') + '</button>' +
      (window.absSrv && !absSrv() ? '<button data-a="absCollega">' + I('nuvola', 22) + 'Audiobookshelf</button>' : '') + '</div>');
  },
  libAggiungiFile: function (el) {
    (el && el.dataset && el.dataset.chiudi ? chiudiFoglio() : Promise.resolve()).then(function () { return LibriN.file(); }).then(function (f) {
      if (S.cartLibri.some(function (x) { return x.uri === f.uri; })) { toast(T('File già presente')); return; }
      var c = { uri: f.uri, nome: f.nome, modo: 'file' };
      S.cartLibri.push(c); salvaStato();
      if (!inLibri()) S.imp.sezione = 'libri';
      vaiScheda('libreria');
      return scansionaCartella(c);
    }).catch(function (e) { if (!/annullato/.test(e && (e.message || e))) toast(T('File non disponibile')); });
  },
  libModoV: function (el) {
    var u = el.dataset.u, modo = el.dataset.v;
    chiudiFoglio().then(function () {
      if (el.dataset.nuova && VL.attesa && VL.attesa.c.uri === u) {
        var c = { uri: u, nome: VL.attesa.c.nome, modo: modo }, r = VL.attesa.r; VL.attesa = null;
        S.cartLibri.push(c); salvaStato();
        if (!inLibri()) { S.imp.sezione = 'libri'; }
        vaiScheda('libreria');
        scansionaCartella(c, r);
        return;
      }
      var c2 = S.cartLibri.find(function (x) { return x.uri === u; }); if (!c2 || c2.modo === modo) return;
      c2.modo = modo; salvaStato(); scansionaCartella(c2);
    });
  },
  libCartella: function (el) {
    var c = S.cartLibri.find(function (x) { return x.uri === el.dataset.u; }); if (!c) return;
    apriFoglio('<h2>' + esc(c.nome) + '</h2><div class="menu-v">' +
      (c.modo === 'file' ? '' : '<button data-a="libCambiaModo" data-u="' + esc(c.uri) + '">' + I('griglia', 22) + T('Come è organizzata') + '<small style="margin-left:6px">' + nomeModo(c.modo) + '</small></button>' +
      '<button data-a="libRiscansiona" data-u="' + esc(c.uri) + '">' + I('aggiorna', 22) + T('Aggiorna') + '</button>') +
      '<button class="rosso" data-a="libTogliCartella" data-u="' + esc(c.uri) + '">' + I('cestino', 22) + (c.modo === 'file' ? T('Togli dalla libreria') : T('Togli la cartella')) + '</button></div>');
  },
  libCambiaModo: function (el) {
    var c = S.cartLibri.find(function (x) { return x.uri === el.dataset.u; }); if (!c) return;
    chiudiFoglio().then(function () { return LibriN.scansiona(c.uri); }).then(function (r) { foglioModo(c, r.voci, false); }, function () { toast(T('Cartella non disponibile')); });
  },
  libRiscansiona: function (el) { var c = S.cartLibri.find(function (x) { return x.uri === el.dataset.u; }); chiudiFoglio().then(function () { if (c) scansionaCartella(c); }); },
  libTogliCartella: function (el) {
    var u = el.dataset.u;
    chiudiFoglio().then(function () { return conferma(T('Togliere la cartella dalla libreria?'), T('Togli'), true); }).then(function (si) {
      if (!si) return;
      if (S.libroOra && S.libri[S.libroOra] && S.libri[S.libroOra].cart === u) { Lettore.ferma(); S.libroOra = null; playing = false; renderMini(); }
      Object.keys(S.libri).forEach(function (id) { if (S.libri[id].cart === u) togliLibro(id); }); // i progressi restano da parte per 180 giorni
      S.cartLibri = S.cartLibri.filter(function (x) { return x.uri !== u; });
      LibriN.togli(u); salvaStato(); render();
    });
  },
  libConsenti: function () { AZL.libAggiungiDiNuovo(); },
  libAggiungiDiNuovo: function () { // dopo un ripristino il permesso si perde: si riscelgono le stesse cartelle
    LibriN.cartella().then(function (c) {
      var x = S.cartLibri.find(function (y) { return y.uri === c.uri; });
      if (!x) { toast(T('Scegli la stessa cartella')); LibriN.togli(c.uri); return; }
      x.err = ''; scansionaCartella(x);
    }, function () {});
  },
  libAggiorna: function () { scansionaTutto(); render(); },
  libRiavScelta: function () {
    var r = S.imp.libRiav != null ? S.imp.libRiav : 2;
    apriFoglio('<h2>' + T('Riavvolgi alla ripresa') + '</h2><div class="menu-v">' + RIAVV_L.map(function (x) {
      return '<button data-a="libRiavV" data-v="' + x[0] + '">' + T(x[1]) + (x[0] === r ? '<span class="dx">' + I('spunta', 20, 2.4) + '</span>' : '') + '</button>';
    }).join('') + '</div>');
  },
  libRiavV: function (el) { S.imp.libRiav = +el.dataset.v; salvaStato(); chiudiFoglio().then(render); },
  libApri: function (el) {
    var id = el.dataset.id;
    if (S.libroOra !== id) ascoltaLibro(id, false);
    AZ.apriLettore();
  },
  libPlay: function (el) { var id = el.dataset.id; if (S.libroOra === id) ppLibro(); else ascoltaLibro(id); },
  libMenu: function (el) {
    var l = S.libri[el.dataset.id]; if (!l) return;
    apriFoglio('<h2>' + esc(l.titolo) + '</h2><div class="sotto">' + esc([l.autore, l.src === 'abs' ? 'Audiobookshelf' : l.src === 'tg' ? 'Telegram · ' + l.file.length + ' ' + T('file') : l.file.length + ' ' + T('file'), testoDur(l)].filter(Boolean).join(' · ')) + '</div>' +
      '<div class="azioni">' +
      '<button data-a="libPlay" data-id="' + l.id + '" data-chiudi="1">' + I(suonaLibro(l.id) ? 'pausa' : 'play', 24) + (suonaLibro(l.id) ? T('Pausa') : T('Ascolta')) + '</button>' +
      GRUPPI_L.map(function (g) { return g[0] === l.gruppo ? '' : '<button data-a="libGruppo" data-id="' + l.id + '" data-v="' + g[0] + '">' + I(g[0] === 'finito' ? 'spunta' : g[0] === 'nuovo' ? 'aggiorna' : 'play', 24) + T(g[1]) + '</button>'; }).join('') +
      '<button data-a="libPref" data-id="' + l.id + '">' + I('puntina', 24) + (l.pref ? T('Togli dai preferiti') : T('Fissa tra i preferiti')) + '</button>' +
      '<button data-a="libRinomina" data-id="' + l.id + '">' + I('matita', 24) + T('Titolo') + '</button>' +
      '<button data-a="libAutore" data-id="' + l.id + '">' + I('mic', 24) + T('Autore') + '</button>' +
      '<button data-a="libSerie" data-id="' + l.id + '">' + I('capitoli', 24) + T('Serie') + '</button>' +
      '<button data-a="libCopertina" data-id="' + l.id + '">' + I('griglia', 24) + T('Copertina') + '</button>' +
      '<button data-a="libNascondi" data-id="' + l.id + '">' + I('archivia', 24) + T('Nascondi') + '</button>' +
      (l.src === 'abs' ? (l.file.some(function (f) { return f.loc; }) ? '<button data-a="absTogliDl" data-id="' + l.id + '">' + I('cestino', 24) + T('Togli il download') + '</button>' : '') +
        (!l.file.length || l.file.some(function (f) { return !f.loc; }) ? '<button data-a="absScarica" data-id="' + l.id + '">' + I('scarica', 24) + T('Scarica') + '</button>' : '') : '') +
      (l.src === 'tg' && window.tgMenuLibro ? tgMenuLibro(l) : '') +
      (l.src === 'tel' && l.chiave != null && S.libri && libriDellaCartella(l).length > 1 ? '<button data-a="libUnisci" data-id="' + l.id + '">' + I('piu', 24, 2.2) + T('Unisci con…') + '</button>' : '') +
      (l.da ? '<button data-a="libRiunisci" data-id="' + l.id + '">' + I('libro', 24) + T('Riunisci') + '</button>' : unitiIn(l).length ? '<button data-a="libSepara" data-id="' + l.id + '">' + I('griglia', 24) + T('Separa') + '</button>' :
        l.file.length > 1 && l.src === 'tel' ? '<button data-a="libDividi" data-id="' + l.id + '">' + I('griglia', 24) + T('Dividi') + '</button>' : '') + '</div>');
  },
  libGruppo: function (el) {
    var l = S.libri[el.dataset.id], g = el.dataset.v; if (!l) return;
    gruppoLibro(l, g); salvaStato(); chiudiFoglio().then(render);
  },
  libRinomina: function (el) {
    var l = S.libri[el.dataset.id];
    chiudiFoglio().then(function () { return chiediTesto(T('Titolo'), l.titolo, T('Salva')); }).then(function (t) { if (t && t.trim()) { l.titolo = t.trim().slice(0, 120); l.titoloMan = true; salvaStato(); render(); renderMini(); } });
  },
  libAutore: function (el) {
    var l = S.libri[el.dataset.id];
    chiudiFoglio().then(function () { return chiediTesto(T('Autore'), l.autore || '', T('Salva')); }).then(function (t) { if (t != null) { l.autore = t.trim().slice(0, 120); l.autoreMan = true; salvaStato(); render(); } });
  },
  libSerie: function (el) {
    var l = S.libri[el.dataset.id];
    chiudiFoglio().then(function () { return chiediTesto(T('Serie'), l.serie || '', T('Avanti')); }).then(function (t) {
      if (t == null) return;
      l.serie = t.trim().slice(0, 120);
      if (!l.serie) { l.parte = ''; salvaStato(); render(); return; }
      return chiediTesto(T('Numero nella serie'), l.parte || '', T('Salva')).then(function (n) { l.parte = (n || '').trim().slice(0, 8); salvaStato(); render(); });
    });
  },
  libUnisci: function (el) {
    var l = S.libri[el.dataset.id];
    var altri = libriDellaCartella(l).filter(function (x) { return x.id !== l.id; }).sort(function (a, b) { return naturale(a.titolo, b.titolo); });
    apriFoglio('<h2>' + T('Unisci con…') + '</h2><div class="sotto">' + esc(l.titolo) + '</div><div class="menu-v">' + altri.map(function (x) {
      return '<button data-a="libUnisciV" data-id="' + l.id + '" data-d="' + x.id + '">' + I('libro', 22) + esc(x.titolo) + '</button>';
    }).join('') + '</div>');
  },
  libUnisciV: function (el) {
    var l = S.libri[el.dataset.id], d = S.libri[el.dataset.d], c = cartellaDiLibro(l);
    if (!l || !d || !c) return;
    if (S.libroOra === l.id) { chiudiFoglio(); toast(T('Ferma prima l\'ascolto di questo libro')); return; }
    c.unisci = c.unisci || {};
    c.unisci[l.chiave] = d.chiave;
    Object.keys(c.unisci).forEach(function (k) { if (c.unisci[k] === l.chiave) c.unisci[k] = d.chiave; }); // chi era unito a lui segue
    togliLibro(l.id);
    salvaStato(); chiudiFoglio().then(function () { return scansionaCartella(c); }).then(function () { toast(T('Libri uniti')); });
  },
  libSepara: function (el) { // annulla le unioni verso questo libro
    var l = S.libri[el.dataset.id], c = cartellaDiLibro(l); if (!c) return;
    Object.keys(c.unisci || {}).forEach(function (k) { if (c.unisci[k] === l.chiave) delete c.unisci[k]; });
    salvaStato(); chiudiFoglio().then(function () { return scansionaCartella(c); });
  },
  libDividi: function (el) {
    var l = S.libri[el.dataset.id], c = cartellaDiLibro(l); if (!c) return;
    if (S.libroOra === l.id) { chiudiFoglio(); toast(T('Ferma prima l\'ascolto di questo libro')); return; }
    c.dividi = c.dividi || {}; c.dividi[l.chiave] = true;
    togliLibro(l.id);
    salvaStato(); chiudiFoglio().then(function () { return scansionaCartella(c); });
  },
  libRiunisci: function (el) {
    var l = S.libri[el.dataset.id], c = cartellaDiLibro(l); if (!c || !c.dividi) return;
    if (libriDellaCartella(l).some(function (x) { return x.da === l.da && x.id === S.libroOra; })) { chiudiFoglio(); toast(T('Ferma prima l\'ascolto di questo libro')); return; }
    delete c.dividi[l.da];
    libriDellaCartella(l).forEach(function (x) { if (x.da === l.da) togliLibro(x.id); });
    salvaStato(); chiudiFoglio().then(function () { return scansionaCartella(c); });
  },
  libCopertina: function (el) { var id = el.dataset.id; chiudiFoglio().then(function () { foglioCopertina(id); }); },
  libCopQ: function () { var id = VL.copPer, c = $('#campo-cop-l'); if (c) cercaCopertinaLibro(id, c.value); },
  libCopV: function (el) {
    var l = S.libri[VL.copPer]; if (!l) return;
    var u = (VL.copRis || [])[+el.dataset.i]; if (!u) return;
    l.cop = u; l.copV = Date.now(); l.copMan = true; delete l.copOrig; salvaCopLibro(l); salvaStato(); chiudiFoglio().then(function () { render(); renderMini(); if (lettoreAperto()) renderLettore(); });
  },
  libCopTel: function () {
    var l = S.libri[VL.copPer]; if (!l) return;
    LibriN.immagine(l.id + '-m.jpg').then(function (p) {
      if (!p) return;
      l.cop = p; l.copV = Date.now(); l.copMan = true; delete l.copOrig; salvaStato(); chiudiFoglio().then(function () { render(); renderMini(); });
    }, function (e) { if (!/annullato/.test(e && (e.message || e))) toast(T('Immagine non valida')); });
  },
  libCopOriginale: function () {
    var l = S.libri[VL.copPer]; if (!l) return;
    l.cop = ''; l.copMan = false; delete l.copOrig; l.copCercata = 0; salvaStato(); chiudiFoglio().then(function () { completaDati(); render(); });
  },
  libNascondi: function (el) {
    var l = S.libri[el.dataset.id];
    chiudiFoglio().then(function () {
      l.nascosto = true; salvaStato(); render();
      toastAzione(T('Libro nascosto'), T('Annulla'), function () { l.nascosto = false; salvaStato(); render(); });
    });
  },
  libNascosti: function () {
    var l = Object.keys(S.libri).map(function (id) { return S.libri[id]; }).filter(function (x) { return x.nascosto; });
    apriFoglio('<h2>' + T('Libri nascosti') + '</h2><div class="menu-v">' + l.map(function (x) {
      return '<button data-a="libMostra" data-id="' + x.id + '">' + I('archivia', 22) + esc(x.titolo) + '<small style="margin-left:6px">' + T('Mostra') + '</small></button>';
    }).join('') + '</div>');
  },
  libMostra: function (el) { var l = S.libri[el.dataset.id]; if (l) { l.nascosto = false; salvaStato(); } chiudiFoglio().then(render); },
  libCapitoli: foglioCapitoli,
  libCapVai: function (el) { var i = +el.dataset.i, t = +el.dataset.t || 0; chiudiFoglio().then(function () { salto(i, t); }); },
  libCapPrec: function () {
    var l = libroOra(); if (!l) return;
    var caps = capitoliLibro(l), k = capIndice(l, caps), c = caps[k];
    // come i lettori di audiolibri: dopo 3 s si torna all'inizio del capitolo, prima al precedente
    if (l.pos.t - c.t > 3 || k === 0) salto(c.i, c.t); else salto(caps[k - 1].i, caps[k - 1].t);
  },
  libCapSucc: function () { var l = libroOra(); if (!l) return; var caps = capitoliLibro(l), k = capIndice(l, caps); if (k < caps.length - 1) salto(caps[k + 1].i, caps[k + 1].t); },
  libTorna: function () { var x = VL.torna; VL.torna = null; if (x) vaiCapitolo(x.i, x.t); },
  libVel: foglioVelLibro,
  libVelV: function (el) { impostaVelLibro(+el.dataset.v); },
  libVelPasso: function (el) { var l = libroOra(); if (l) impostaVelLibro((l.vel || 1) + +el.dataset.v); },
  libSilenzi: function () { var l = libroOra(); if (!l) return; l.silenzi = !l.silenzi; salvaStato(); Lettore.silenzi(l.silenzi); renderLettore(); },
  libSegna: function () {
    var l = libroOra(); if (!l) return;
    l.segni = l.segni || [];
    var g = { i: l.pos.i, t: Math.round(l.pos.t), quando: Date.now(), nome: '', tipo: '' };
    l.segni.push(g);
    salvaStato();
    toastAzione(T('Segnalibro aggiunto'), T('Modifica'), function () { foglioSegno(g.quando); });
  },
  libSegniF: function (el) { VL.segF = el.dataset.v; foglioCapitoli(); },
  libSegnoModifica: function (el) { var q = el.dataset.q; chiudiFoglio().then(function () { foglioSegno(q); }); },
  libSegnoTipo: function (el) {
    var l = libroOra(), g = l && (l.segni || []).find(function (x) { return x.quando === VL.segno; }); if (!g) return;
    g.tipo = g.tipo === el.dataset.v ? '' : el.dataset.v;
    document.querySelectorAll('.segno-tipi button').forEach(function (b) { b.classList.toggle('on', b.dataset.v === g.tipo); });
  },
  libSegnoSposta: function (el) {
    var l = libroOra(), g = l && (l.segni || []).find(function (x) { return x.quando === VL.segno; }); if (!g) return;
    var f = l.file[g.i] || {};
    g.t = Math.max(0, Math.min(f.dur || g.t + 15, g.t + +el.dataset.v));
    var x = $('#segno-t'); if (x) x.textContent = durata(g.t);
  },
  libSegnoSalva: function () {
    var l = libroOra(), g = l && (l.segni || []).find(function (x) { return x.quando === VL.segno; }); if (!g) return;
    var c = $('#campo-segno'); g.nome = c ? c.value.trim().slice(0, 300) : g.nome;
    salvaStato(); chiudiFoglio();
  },
  libSegnoVai: function (el) { var i = +el.dataset.i, t = +el.dataset.t; chiudiFoglio().then(function () { salto(i, t); }); },
  libSegnoVia: function (el) {
    var l = libroOra(); if (!l) return;
    l.segni = (l.segni || []).filter(function (s) { return String(s.quando) !== el.dataset.q; }); salvaStato(); foglioCapitoli();
  }
};
Object.assign(AZ, AZL);

/* all'avvio: libreria riletta se l'ultima scansione ha più di un'ora (file aggiunti o tolti dal computer) */
setTimeout(function () {
  LibriN.permessi().then(function (ok) {
    if (ok) S.cartLibri.forEach(function (c) { if (ok.indexOf(c.uri) < 0) c.err = 'permesso'; });
    var vecchie = S.cartLibri.filter(function (c) { return c.err !== 'permesso' && Date.now() - (c.ultima || 0) > 36e5; });
    vecchie.reduce(function (p, c) { return p.then(function () { return scansionaCartella(c); }); }, Promise.resolve()).then(completaDati);
  });
}, 2500);
