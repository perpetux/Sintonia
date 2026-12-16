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
    return { id: pid, t: p.titolo, img: /^https?:/.test(p.img || '') ? p.img : '', ep: limita(puntateOrdinate(pid).filter(function (e) { return !e.archiviata; }), 25).map(metti) };
  });
  var radio = (window.radioPreferite ? radioPreferite() : []).map(function (id) { var r = S.radio[id]; return { id: id, t: r.titolo, url: r.url, img: /^https?:/.test(r.img || '') ? r.img : '', hls: !!r.hls }; });
  var libri = (window.libriVisibili ? libriVisibili() : []).filter(function (l) { return l.file && l.file.length; })
    .sort(function (a, b) { return (b.ultimo || 0) - (a.ultimo || 0); }).slice(0, 30).map(function (l) {
      return { id: l.id, t: l.titolo, a: l.autore || '', img: /^https?:/.test(l.cop || '') ? l.cop : '', file: l.file.map(function (f) { return { url: f.loc || f.uri, t: f.tit || f.nome }; }), i: l.pos.i, pos: l.pos.t || 0, abs: window.absInfoNativo ? absInfoNativo(l) : undefined };
    });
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
  return { t: { coda: T('Coda'), novita: T('Novità'), scaricate: T('Scaricate'), podcast: T('Podcast'), radio: T('Radio'), libri: T('Audiolibri') },
    ep: ep, coda: coda, novita: novita, scaricate: scar, podcast: podcast, radio: radio, libri: libri,
    modo: modo, dopo: dopo, primaCoda: prima, poi: poi };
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
  } else return false;
  salvaStato(); renderMini(); aggiornaPlay(); render();
  return true;
}
/* l'app si apre sulla sezione di quello che si stava ascoltando */
function vaiSezioneDi(sez) {
  if ((S.imp.sezione || 'podcast') === sez) return;
  S.imp.sezione = sez; V.sel = null; V.pila = [];
  if (window.VR) { VR.f = 'pref'; VR.sotto = null; }
  if (window.M) M.pila = [];
  if (window.vaiScheda) vaiScheda('libreria');
}
setTimeout(scriviAutoOra, 4000);
