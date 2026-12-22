/* Android Auto: l'app scrive la libreria (files/auto.json, letto da AutoLibreria.java) quando cambia;
   tornando nell'app dopo aver scelto qualcosa in auto, l'app adotta quello che sta suonando. */
'use strict';

function datiAuto() {
  var ep = {}, limita = function (l, n) { return l.filter(Boolean).slice(0, n); };
  function metti(e) {
    if (!e || ep[e.id]) return e && e.id;
    var p = S.podcast[e.pid] || {}, img = e.img || p.img || '';
    ep[e.id] = { t: e.titolo, p: p.titolo || '', img: /^https?:/.test(img) ? img : '', url: e.file || e.url, pos: Math.round(e.pos || 0), dur: Math.round(e.dur || 0) };
    return e.id;
  }
  var coda = limita([S.corrente].concat(S.coda).map(puntata), 60).map(metti);
  var novita = limita(tutteNuove(), 50).map(metti);
  var scar = limita(scaricate().sort(function (a, b) { return (b.fileData || 0) - (a.fileData || 0); }), 50).map(metti);
  var podcast = (window.ordinePodcast ? ordinePodcast() : Object.keys(S.podcast)).map(function (pid) {
    var p = S.podcast[pid];
    return { id: pid, t: p.titolo, n: nuoveDi(pid), img: /^https?:/.test(p.img || '') ? p.img : '', ep: limita(puntateOrdinate(pid).filter(function (e) { return !e.archiviata; }), 25).map(metti) };
  });
  var radio = (window.radioPreferite ? radioPreferite() : []).map(function (id) { var r = S.radio[id]; return { id: id, t: r.titolo, url: r.url, img: /^https?:/.test(r.img || '') ? r.img : '', hls: !!r.hls }; });
  var libri = (window.libriVisibili ? libriVisibili() : []).filter(function (l) { return l.file && l.file.length; })
    .sort(function (a, b) { return (b.ultimo || 0) - (a.ultimo || 0); }).slice(0, 30).map(function (l) {
      return { id: l.id, t: l.titolo, a: l.autore || '', img: /^https?:/.test(l.cop || '') ? l.cop : /^https?:/.test(l.copOrig || '') ? l.copOrig : '', file: l.file.map(function (f) { return { url: f.loc || f.uri, t: f.tit || f.nome }; }), i: l.pos.i, pos: l.pos.t || 0, abs: window.absInfoNativo ? absInfoNativo(l) : undefined };
    });
  var musica = musicaAuto();
  // podcast con il campanello o preferiti: puntate nuove in cima alla prima scheda. `noti` = puntate recenti che l'app conosce già:
  // le altre notificate ad app chiusa le aggiunge AutoLibreria da avvisi-nuove.json
  var avvisati = Object.keys(S.podcast).filter(function (pid) { return S.podcast[pid].imp && S.podcast[pid].imp.avvisi; }), noti = {};
  var avvisate = limita(tutteNuove().filter(function (e) { return avvisati.indexOf(e.pid) >= 0; }), 20).map(metti);
  var preferiti = pidsPref(), preferite = limita(nuovePref(), 50).map(metti);
  var evidenza = limita(tutteNuove().filter(function (e) { return avvisati.indexOf(e.pid) >= 0 || podPref(e.pid); }), 20).map(metti);
  avvisati.forEach(function (pid) {
    (S.ep[pid] || []).slice().sort(function (a, b) { return b.data - a.data; }).slice(0, 60).forEach(function (e) { noti[e.id] = 1; });
  });
  // "In ascolto": puntate iniziate, libri in corso e musica recente, dal più recente (prima scheda in auto)
  var rec = [];
  var corr = S.corrente && !altroOra() ? puntata(S.corrente) : null;
  if (corr) rec.push({ id: metti(corr), q: Date.now() });
  inCorso().slice(0, 8).forEach(function (e) { if (!corr || e.id !== corr.id) rec.push({ id: metti(e), q: e.suonata || e.posT || 0 }); });
  libri.forEach(function (l) {
    var x = S.libri[l.id];
    if (x && x.gruppo === 'corrente') rec.push({ id: 'libro:' + l.id, q: S.libroOra === l.id ? Date.now() : x.ultimo || 0 });
  });
  musica.forEach(function (m) { rec.push({ id: m.id, q: m.q }); });
  var recenti = rec.sort(function (a, b) { return b.q - a.q; }).slice(0, 15).map(function (r) { return r.id; });
  // cosa parte a fine puntata quando l'app non c'è (Android Auto, schermo spento): il servizio lo legge da qui
  var modo = S.imp.fineCoda || 'intelligente', dopo = {}, poi = '', prima = '';
  var catena = [S.corrente].concat(S.coda).filter(function (id) { var e = id && puntata(id); return e && !e.archiviata; });
  for (var i = 0; i + 1 < catena.length; i++) dopo[catena[i]] = metti(puntata(catena[i + 1]));
  var ult = catena.length ? puntata(catena[catena.length - 1]) : null, seg = null;
  if (ult && modo === 'podcast') seg = prossimaDelPodcast(ult);
  if (ult && modo === 'intelligente' && window.sceltaIntelligente) { var x = sceltaIntelligente(ult); seg = x && x.e; }
  if (ult && seg && seg.id !== ult.id) dopo[ult.id] = metti(seg);
  if (modo === 'intelligente' && window.sceltaIntelligente) { var y = sceltaIntelligente(null); poi = (y && metti(y.e)) || ''; }
  if (S.coda.length && puntata(S.coda[0])) prima = metti(puntata(S.coda[0]));
  return { t: { home: T('Home'), nuove: T('Puntate nuove'), conNotifica: T('Podcast con notifica'), altre: T('Altre'), preferite: T('Preferiti'), recenti: T('In ascolto'), coda: T('Coda'), novita: T('Novità'), scaricate: T('Scaricate'), podcast: T('Podcast'), radio: T('Radio'), libri: T('Audiolibri'), musica: T('Musica') },
    ep: ep, coda: coda, novita: novita, scaricate: scar, podcast: podcast, radio: radio, libri: libri, musica: musica, recenti: recenti,
    avvisati: avvisati, avvisate: avvisate, noti: noti, preferiti: preferiti, preferite: preferite, evidenza: evidenza,
    modo: modo, dopo: dopo, primaCoda: prima, poi: poi };
}
/* ultime liste di musica ascoltate (album, playlist, ricerche…), per Android Auto */
function ricordaMusica(l, da) {
  if (!da || !l || !l.length) return;
  var rec = (S.musRec || []).filter(function (r) { return r.k !== da; });
  rec.unshift({ k: da, ids: l.slice(0, 150).map(function (b) { return b.id; }), q: Date.now() });
  S.musRec = rec.slice(0, 8);
}
function hashBreve(t) { var h = 0; for (var i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }
function musicaAuto() {
  if (!window.M || !window.voceLettore || !Object.keys(M.perId).length) { // musica non ancora letta: resta quella di prima
    try { return JSON.parse(localStorage.getItem('sintonia-auto-musica') || '[]'); } catch (e) { return []; }
  }
  var mo = S.musicaOra, out = [];
  (S.musRec || []).forEach(function (r) {
    var ora = !!(mo && mo.da === r.k), ids = r.ids, i = 0;
    if (ora) { var da = Math.max(0, mo.i - 20); ids = mo.ids.slice(da, da + 150); i = mo.i - da; }
    var brani = [];
    ids.forEach(function (id, k) {
      var b = M.perId[id];
      if (!b || !b.url) { if (k < i) i--; return; }
      var v = voceLettore(b); if (!/^(https?|content):/.test(v.img || '')) v.img = '';
      brani.push(v);
    });
    if (!brani.length) return;
    var img = brani[Math.max(0, Math.min(i, brani.length - 1))].img || brani[0].img || '';
    out.push({ id: 'mus:' + hashBreve(r.k), t: r.k, a: contaBrani(brani.length), img: /^https?:/.test(img) ? img : '', brani: brani,
      i: Math.max(0, Math.min(i, brani.length - 1)), pos: ora ? Math.round(mo.pos || 0) : 0, q: ora ? (playing ? Date.now() : r.q) : r.q });
  });
  try { localStorage.setItem('sintonia-auto-musica', JSON.stringify(out)); } catch (e) {}
  return out;
}
var autoUltimo = '', tAuto = null;
function scriviAutoOra() {
  clearTimeout(tAuto); tAuto = null;
  try {
    var j = JSON.stringify(datiAuto());
    if (j === autoUltimo) return;
    autoUltimo = j; Sistema.autoLibreria(j);
  } catch (e) { console.warn('auto', e); }
}
/* al massimo una scrittura ogni 20 s (lo stato si salva spesso durante l'ascolto); subito quando l'app va in secondo piano */
function scriviAuto() { if (!tAuto) tAuto = setTimeout(scriviAutoOra, 20000); }
document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') scriviAutoOra(); });

/* puntate notificate ad app chiusa e ascoltate in auto prima che l'app rileggesse il feed: si aggiungono subito, così
   posizione, "finita" e puntata in ascolto non si perdono (il prossimo aggiornamento le completa, stesso guid) */
function puntateDaAuto() {
  return Sistema.puntateAuto().then(function (l) {
    var pids = {};
    l.forEach(function (x) {
      if (!S.podcast[x.pid] || puntata(x.id) || !x.url) return;
      var e = { id: x.id, pid: x.pid, guid: x.guid, titolo: x.t, data: x.data, dur: x.dur || 0, url: x.url, tipo: '', bytes: 0, img: x.img || '', note: '', capitoli: '',
        pos: 0, ascoltata: false, nuova: true, archiviata: false, file: '', fileBytes: 0 };
      (S.ep[x.pid] = S.ep[x.pid] || []).unshift(e); idx[e.id] = e; pids[x.pid] = 1;
    });
    Object.keys(pids).forEach(salvaPodcastSubito);
  }).catch(function () {});
}
/* al ritorno nell'app: se in auto (o da un'altra app) è partito altro, l'app lo prende come suo */
function adottaNativo(st) {
  // anche in pausa: staccando l'auto il lettore si ferma, ma quello che contiene resta l'ultima cosa ascoltata
  if (!st || !st.pronto || !st.id) return false;
  var id = String(st.id), suona = !!(st.vuole || st.playing);
  if (id.charAt(0) === 'e' && puntata(id) && (altroOra() || S.corrente !== id)) {
    S.radioOra = null; brano = ''; S.musicaOra = null; S.libroOra = null;
    S.corrente = id; S.coda = S.coda.filter(function (x) { return x !== id; });
    var e = puntata(id); if (st.pos) e.pos = st.pos; playing = suona;
    vaiSezioneDi('podcast');
  } else if (id.charAt(0) === 'r' && S.radio[id] && S.radioOra !== id) {
    S.musicaOra = null; S.libroOra = null; S.radioOra = id; playing = suona;
    vaiSezioneDi('radio');
  } else if (id.charAt(0) === 'b' && id.indexOf(':') > 0 && S.libri && S.libri[id.split(':')[0]] && S.libroOra !== id.split(':')[0]) {
    S.radioOra = null; brano = ''; S.musicaOra = null; S.libroOra = id.split(':')[0]; playing = suona;
    if (window.libroStato) libroStato(st);
    vaiSezioneDi('libri');
  } else if (id.charAt(0) === 'm' && window.M && M.perId[id] && !(S.musicaOra && S.musicaOra.ids[S.musicaOra.i] === id)) {
    var lista = null;
    try { lista = JSON.parse(localStorage.getItem('sintonia-auto-musica') || '[]').find(function (m) { return m.brani.some(function (b) { return b.id === id; }); }); } catch (e) {}
    if (!lista) return false;
    var ids = lista.brani.map(function (b) { return b.id; });
    S.radioOra = null; brano = ''; S.libroOra = null;
    S.musicaOra = { ids: ids, orig: null, i: ids.indexOf(id), pos: st.pos || 0, casuale: false, ripeti: 'no', da: lista.t, album: false, att: infoB(M.perId[id]) };
    M.nativo = true; playing = suona;
    vaiSezioneDi('musica');
  } else return false;
  salvaStato(); renderMini(); aggiornaPlay(); render();
  return true;
}
/* il servizio è stato chiuso (scesi dall'auto, Android l'ha fermato) ma aveva suonato altro mentre l'app era chiusa:
   la sua ultima posizione salvata dice cosa. Si adotta in pausa, solo se è più recente del momento in cui l'app è
   andata in secondo piano e se il lettore non contiene già qualcos'altro. */
function adottaUltimo(st) {
  var u = V.ultNativo; V.ultNativo = null;
  if (!u || !u.id) return false;
  if (st && st.pronto && st.id && String(st.id).split(':')[0] !== u.id) return false;
  if (u.t <= (+localStorage.getItem('sintonia-nascosta') || 0)) return false;
  var id = String(u.id);
  if (id.charAt(0) === 'e') {
    var e = puntata(id);
    if (!e || e.ascoltata || e.archiviata || !altroOra() && S.corrente === id) return false;
    S.radioOra = null; brano = ''; S.musicaOra = null; S.libroOra = null;
    S.corrente = id; S.coda = S.coda.filter(function (x) { return x !== id; }); playing = false;
    vaiSezioneDi('podcast');
  } else if (id.charAt(0) === 'b' && S.libri && S.libri[id]) {
    var l = S.libri[id];
    if (l.gruppo === 'finito' || S.libroOra === id) return false;
    S.radioOra = null; brano = ''; S.musicaOra = null; S.libroOra = id; playing = false;
    if (l.gruppo === 'nuovo') l.gruppo = 'corrente';
    vaiSezioneDi('libri');
  } else return false;
  salvaStato(); renderMini(); aggiornaPlay(); render();
  return true;
}
document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') localStorage.setItem('sintonia-nascosta', String(Date.now())); });
/* l'app si apre sulla sezione di quello che si stava ascoltando */
function vaiSezioneDi(sez) {
  if ((S.imp.sezione || 'podcast') === sez) return;
  S.imp.sezione = sez; V.sel = null; V.pila = [];
  if (window.VR) { VR.f = 'pref'; VR.sotto = null; }
  if (window.M) M.pila = [];
  if (window.vaiScheda) vaiScheda('libreria');
}
setTimeout(scriviAutoOra, 4000);
