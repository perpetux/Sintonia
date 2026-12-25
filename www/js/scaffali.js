/* Audiolibri con le sezioni come Audiobookshelf (mockup design/mockup/scaffali.html, approvato il 2026-12-14):
   Home a scaffali · Libreria (la griglia di sempre, con filtri e ordine) · Serie · Autori; fonte (telefono, Audiobookshelf,
   Telegram) in un menu nella testata; pagine del libro, della serie (modificabile, con i titoli consigliati) e dell'autore. */
'use strict';

var SEZ_L = [['home', 'Home'], ['libreria', 'Libreria'], ['serie', 'Serie'], ['autori', 'Autori']];
function sezL() { return SEZ_L.some(function (x) { return x[0] === S.imp.libSez; }) ? S.imp.libSez : 'home'; }
var NOMI_FONTE = { tel: 'Sul telefono', abs: 'Audiobookshelf', tg: 'Telegram' };
function nomeFonte(k) { return k === 'tel' ? T(NOMI_FONTE.tel) : NOMI_FONTE[k]; }
/* i libri della fonte scelta (tutti, se c'è una fonte sola) */
function libriFonte() { var t = libriVisibili(); if (!dueLibrerie()) return t; var fo = fonteL(); return t.filter(function (l) { return fonteDi(l) === fo; }); }

function barraSezioniLibri() {
  var s = sezL();
  return '<div class="sez-l">' + SEZ_L.map(function (x) { return '<button class="' + (x[0] === s ? 'on' : '') + '" data-a="libSez" data-v="' + x[0] + '">' + T(x[1]) + '</button>'; }).join('') + '</div>';
}
/* durata di Audible per tutti i libri, uno ogni 3 s in sottofondo (una passata per avvio, quando si apre la sezione) */
function durateAudible() {
  if (VL.durGiro) return; VL.durGiro = 1;
  (function prossimo() {
    var l = libriVisibili().find(function (x) { return !x.durCat && !(x.durCercata && Date.now() - x.durCercata < 30 * 864e5) || serieDaCercare(x) || copDaCercare(x); });
    if (!l) return;
    cercaDatiLibro(l).then(function () { setTimeout(prossimo, 3000); });
  })();
}
function corpoSezioneLibri() {
  setTimeout(durateAudible, 4000);
  setTimeout(curaCopLibri, 2500);
  uniformaSerie();
  var s = sezL();
  if (s === 'libreria') return corpoLibri();
  var tutti = libriFonte();
  if (!tutti.length) return VL.scan ? '<div class="vuoto"><div class="carica"></div></div>' : '<div class="vuoto">' + I('libro', 44, 1.4) + '<span>' + T('Nessun audiolibro') + '</span></div>';
  if (s === 'serie' || s === 'autori') setTimeout(espandiResto, 0);
  if (s === 'serie') return pagElencoSerie(tutti);
  if (s === 'autori') return pagElencoAutori(tutti);
  return pagHomeLibri(tutti);
}

/* ---------- serie e autori calcolati dai libri ---------- */
function serieDi(tutti) { // [{k, nome, libri (in ordine di numero), autore, finiti, ultimo}]
  var per = {};
  tutti.forEach(function (l) {
    var nomi = l.serieTutte && l.serieTutte.length ? l.serieTutte.map(function (x) { return x.n; }) : l.serie ? [l.serie] : [];
    nomi.forEach(function (n) { var k = chiaveSerie(n); if (!k) return; (per[k] = per[k] || { k: k, nome: n, libri: [] }).libri.push(l); });
  });
  return Object.keys(per).map(function (k) {
    var s = per[k];
    s.libri.sort(function (a, b) { return naturale((parteIn(a, s.nome) || '999') + ' ' + a.titolo, (parteIn(b, s.nome) || '999') + ' ' + b.titolo); });
    s.finiti = s.libri.filter(function (l) { return l.gruppo === 'finito'; }).length;
    s.ultimo = Math.max.apply(null, s.libri.map(function (l) { return l.ultimo || 0; }));
    s.aggiunto = Math.max.apply(null, s.libri.map(function (l) { return l.aggiunto || 0; }));
    var aut = {}; s.libri.forEach(function (l) { var a = pulisciAutore(l.autore); if (a) aut[a] = (aut[a] || 0) + 1; });
    s.autore = Object.keys(aut).sort(function (a, b) { return aut[b] - aut[a]; })[0] || '';
    return s;
  });
}
function autoriDi(tutti) { // [{nome, libri, ore}]
  var per = {};
  tutti.forEach(function (l) {
    pulisciAutore(l.autore).split(/\s*,\s*|\s+e\s+|\s*&\s*/).filter(Boolean).forEach(function (a) {
      var k = piega(a).trim(); (per[k] = per[k] || { nome: a, libri: [] }).libri.push(l);
    });
  });
  return Object.keys(per).map(function (k) { return per[k]; }).sort(function (a, b) { return naturale(a.nome, b.nome); });
}
function colAutore(n) { return colore(n); }

/* ---------- pezzi grafici ---------- */
function cartaScaff(l, num) {
  return '<div class="sc-l" data-a="libPagina" data-id="' + l.id + '" data-lib="' + l.id + '"><div class="cc">' + copL(l) +
    (l.gruppo === 'corrente' || l.gruppo === 'finito' ? '<div class="prog"><i data-lp="' + l.id + '" style="width:' + percLibro(l) + '%"></i></div>' : '') +
    (num ? '<span class="num-s">' + esc(num) + '</span>' : '') + '</div><b>' + esc(l.titolo) + '</b><span>' + esc(pulisciAutore(l.autore)) + '</span></div>';
}
function pilaSerie(s, menu) {
  var l = s.libri.slice(0, 3);
  return '<div class="pila-s n' + l.length + '">' + l.map(function (x, i) { return '<div class="p p' + i + '">' + copL(x) + '</div>'; }).join('') +
    (menu ? '<button class="lib-menu" data-a="serieMenu" data-k="' + esc(s.k) + '">' + I('altro', 18) + '</button>' : '') + '</div>';
}
function cartaSerieMenu(s) { return cartaSerie(s, true); } // nella sezione Serie, col tasto ⋯ come le carte della Libreria
function cartaSerie(s, menu) {
  return '<div class="sc-s" data-a="serieApri" data-k="' + esc(s.k) + '">' + pilaSerie(s, menu === true) + '<b>' + esc(s.nome) + '</b><span>' +
    esc([s.autore, s.libri.length + ' ' + (s.libri.length === 1 ? T('libro') : T('libri')), s.finiti ? s.finiti + ' ' + (s.finiti === 1 ? T('finito') : T('finiti')) : ''].filter(Boolean).join(' · ')) + '</span></div>';
}
function cartaAutore(a) {
  return '<div class="sc-a" data-a="autoreApri" data-k="' + esc(a.nome) + '"><div class="f" style="background:' + colAutore(a.nome) + '">' + esc(iniziali(a.nome)) + '</div><b>' + esc(a.nome) + '</b><span>' +
    a.libri.length + ' ' + (a.libri.length === 1 ? T('libro') : T('libri')) + '</span></div>';
}
function scaffale(titolo, contenuto, az) {
  return '<div class="scaff"><h3>' + esc(titolo) + (az ? '<button data-a="' + az[0] + '"' + (az[1] ? ' data-v="' + az[1] + '"' : '') + '>' + T('Tutti') + '</button>' : '') + '</h3><div class="fila">' + contenuto + '</div></div>';
}

/* ---------- Home ---------- */
/* nome del capitolo in ascolto (quello scritto nel file, se c'è; altrimenti la parte, non il nome del file) */
function capitoloOra(l) {
  var caps = capitoliLibro(l), c = caps[capIndice(l, caps)];
  var n = c ? String(c.n || '') : '';
  if (!n || /\.(mp3|m4a|m4b|aac|ogg|opus|flac)$/i.test(n) || /_/.test(n) && n.indexOf(' ') < 0) n = l.file.length > 1 ? T('Parte') + ' ' + (l.pos.i + 1) + '/' + l.file.length : '';
  return n;
}
function pagHomeLibri(tutti) {
  var h = '';
  var correnti = tutti.filter(function (l) { return l.gruppo === 'corrente'; }).sort(function (a, b) { return (b.ultimo || 0) - (a.ultimo || 0); });
  var eroe = correnti[0];
  if (eroe) h += '<div class="lib-eroe" data-a="libApri" data-id="' + eroe.id + '"><div class="c">' + copL(eroe) + '</div><div class="t"><small>' + T('Continua ad ascoltare') + '</small><b>' + esc(eroe.titolo) + '</b><span>' + esc(capitoloOra(eroe)) + '</span>' +
    '<div class="prog"><i style="width:' + percLibro(eroe) + '%"></i></div><span>' + esc(testoManca(eroe)) + '</span></div>' +
    '<button class="play-t" data-a="libPlay" data-id="' + eroe.id + '">' + I(suonaLibro(eroe.id) ? 'pausa' : 'play', 22) + '</button></div>';
  if (correnti.length > 1) h += scaffale(T('In ascolto'), correnti.slice(1, 15).map(function (l) { return cartaScaff(l); }).join(''));
  // continua la serie: il primo libro non iniziato dopo l'ultimo finito, nelle serie senza un libro in ascolto
  var serie = serieDi(tutti), prossimi = [];
  serie.forEach(function (s) {
    if (s.libri.some(function (l) { return l.gruppo === 'corrente'; })) return;
    var ult = -1; s.libri.forEach(function (l, i) { if (l.gruppo === 'finito') ult = i; });
    if (ult < 0) return;
    var nx = s.libri.slice(ult + 1).find(function (l) { return l.gruppo !== 'finito'; });
    if (nx) prossimi.push({ l: nx, num: parteIn(nx, s.nome), quando: s.ultimo });
  });
  prossimi.sort(function (a, b) { return b.quando - a.quando; });
  if (prossimi.length) h += scaffale(T('Continua la serie'), prossimi.slice(0, 15).map(function (x) { return cartaScaff(x.l, x.num); }).join(''));
  var pref = tutti.filter(function (l) { return l.pref; }).sort(function (a, b) { return a.pref - b.pref; });
  if (pref.length) h += scaffale(T('Preferiti'), pref.map(function (l) { return cartaScaff(l); }).join(''));
  var recenti = tutti.slice().sort(function (a, b) { return (b.aggiunto || 0) - (a.aggiunto || 0); }).slice(0, 15);
  h += scaffale(T('Aggiunti di recente'), recenti.map(function (l) { return cartaScaff(l); }).join(''), ['libRecenti']);
  if (serie.length) {
    var ss = serie.slice().sort(function (a, b) { return (b.ultimo - a.ultimo) || (b.aggiunto - a.aggiunto); }).slice(0, 12);
    h += scaffale(T('Serie'), ss.map(cartaSerie).join(''), ['libSez', 'serie']);
  }
  var finiti = tutti.filter(function (l) { return l.gruppo === 'finito'; }).sort(function (a, b) { return (b.ultimo || 0) - (a.ultimo || 0); });
  if (finiti.length) h += scaffale(T('Ascolta di nuovo'), finiti.slice(0, 15).map(function (l) { return cartaScaff(l); }).join(''));
  return h;
}

/* ---------- Serie e Autori ---------- */
function pagElencoSerie(tutti) {
  var s = serieDi(tutti).sort(function (a, b) { return naturale(a.nome, b.nome); });
  if (!s.length) return '<div class="vuoto">' + I('capitoli', 44, 1.4) + '<span>' + T('Nessuna serie') + '</span></div>';
  VL.gen++; return aPezzi(s, PEZZO_L, cartaSerieMenu, 'gr-s'); // a pezzi come la griglia dei libri (libri.js)
}
function pagElencoAutori(tutti) {
  VL.gen++; return aPezzi(autoriDi(tutti), PEZZO_L, cartaAutore, 'gr-a');
}

/* ---------- pagina del libro ---------- */
/* sfondo della testata: sfumatura dei colori della copertina (alto e basso), calcolata una volta su un'immagine di 8×8 px.
   Al posto della sfocatura, che costava parecchio da disegnare a ogni apertura e ritorno */
function sfondoTinte(l) { var t = l.tinte || [colore(l.titolo), colore(l.titolo)]; return 'linear-gradient(180deg,' + t[0] + ' 0%,' + t[1] + ' 100%)'; }
function tinteCopertina(l, src) {
  var im = new Image();
  if (/^https?:/.test(src) && src.indexOf(location.origin) !== 0) im.crossOrigin = 'anonymous';
  im.onload = function () {
    try {
      var c = document.createElement('canvas'); c.width = c.height = 8;
      var x = c.getContext('2d'); x.drawImage(im, 0, 0, 8, 8);
      var d = x.getImageData(0, 0, 8, 8).data, media = function (r0, r1) { var s = [0, 0, 0], n = 0; for (var y = r0; y < r1; y++) for (var k = 0; k < 8; k++) { var i = (y * 8 + k) * 4; s[0] += d[i]; s[1] += d[i + 1]; s[2] += d[i + 2]; n++; } return 'rgb(' + s.map(function (v) { return Math.round(v / n); }).join(',') + ')'; };
      l.tinte = [media(0, 3), media(5, 8)]; l.tinteDi = src; salvaStato();
      var el = document.querySelector('.pag-libro .pl-sfondo'); if (el && V.pila.length && V.pila[V.pila.length - 1].id === l.id) el.style.background = sfondoTinte(l);
    } catch (e) { l.tinteDi = src; } // copertina di un altro sito senza permesso: resta il colore del titolo
  };
  im.src = src;
}
function pagLibro(id) {
  var l = S.libri[id]; if (!l) return testa('', '', true);
  var caps = capitoliLibro(l), k = capIndice(l, caps), sfondo = copLibro(l);
  var serie = l.serie ? l.serie + (l.parte ? ' · ' + l.parte : '') : '', dm = durMostrata(l);
  var avviato = l.gruppo === 'corrente' && posAssoluta(l) > 5;
  if (sfondo && (!l.tinte || l.tinteDi !== sfondo)) setTimeout(function () { tinteCopertina(l, sfondo); }, 0);
  if (!l.cop && !l.copMan && VL.copSubito !== l.id) { VL.copSubito = l.id; setTimeout(function () { copSubito(l); }, 0); }
  var h = '<div class="pl-testa"><div class="pl-sfondo" style="background:' + sfondoTinte(l) + '"></div>' +
    '<div class="pl-su"><button class="indietro" data-a="indietro">' + I('indietroFreccia', 24, 2.2) + '</button><span class="spazio"></span><button class="tb" data-a="libMenu" data-id="' + l.id + '">' + I('altro', 22) + '</button></div>' +
    '<div class="pl-cop">' + copL(l) + '</div>' +
    '<h2>' + esc(l.titolo) + '</h2>' +
    '<p>' + (l.autore ? '<button class="lnk" data-a="autoreApri" data-k="' + esc(pulisciAutore(l.autore).split(/\s*,\s*/)[0]) + '">' + esc(pulisciAutore(l.autore)) + '</button>' : '') + (l.narr ? ' · ' + T('letto da') + ' ' + esc(l.narr) : '') + '</p>' +
    (serie ? '<button class="pl-serie" data-a="serieApri" data-k="' + esc(chiaveSerie(l.serie)) + '">' + I('capitoli', 15, 2.4) + esc(serie) + '</button>' : '') +
    '<div class="pl-dati">' + [dm ? '<span><b>' + esc(durataBreve(dm.s)) + '</b></span>' : '', l.anno ? '<span><b>' + esc(l.anno) + '</b></span>' : '', l.lingua ? '<span>' + esc(l.lingua) + '</span>' : '', '<span>' + esc(nomeFonte(fonteDi(l))) + '</span>'].filter(Boolean).join('') + '</div></div>' +
    '<div class="pl-tasti"><button class="btn" data-a="libPlay" data-id="' + l.id + '">' + I(suonaLibro(l.id) ? 'pausa' : 'play', 20) +
    (suonaLibro(l.id) ? T('Pausa') : avviato ? T('Continua') + (caps.length > 1 ? ' · ' + esc(String(caps[k].n).slice(0, 28)) : '') : l.gruppo === 'finito' ? T('Ascolta di nuovo') : T('Ascolta')) + '</button>' +
    (l.src !== 'tel' ? '<button class="btn l" data-a="libMenu" data-id="' + l.id + '">' + I(l.file.length && l.file.every(function (f) { return f.loc; }) ? 'scaricata' : 'scarica', 22) + '</button>' : '') + '</div>';
  if (l.gruppo === 'corrente') h += '<div class="pl-prog"><span>' + Math.round(percLibro(l)) + '%</span><span>' + esc(testoManca(l)) + '</span></div><div class="pl-barra"><i data-lp="' + l.id + '" style="width:' + percLibro(l) + '%"></i></div>';
  if (!l.durCat && VL.cercaDescr !== l.id) setTimeout(function () { cercaDatiLibro(l); }, 0); // durata di Audible, sempre preferita
  if (l.descr) h += '<div class="pl-descr' + (VL.descrTutta === l.id ? ' tutta' : '') + '" data-a="libDescrTutta" data-id="' + l.id + '">' + esc(String(l.descr).replace(/<[^>]+>/g, ' ')) + '</div>' +
    (l.descrDa ? '<div class="pl-fonte">' + T('Sinossi da') + ' ' + esc(l.descrDa) + '</div>' : '');
  else if (VL.cercaDescr === l.id) h += '<div class="pl-descr"><div class="carica piccola"></div></div>';
  else if (!l.descrCercata) setTimeout(function () { cercaDatiLibro(l); }, 0);
  else h += '<button class="btn l" style="width:100%;margin-top:14px" data-a="libDescrRiprova" data-id="' + l.id + '">' + I('cerca', 18) + T('Cerca la sinossi') + '</button>';
  if (caps.length > 1) {
    h += '<h3 class="sez">' + T('Capitoli') + ' · ' + caps.length + '</h3><div class="lista">' + caps.map(function (c, j) {
      var lung = Math.max(0, (c.f || 0) - c.t);
      return '<button class="voce pl-cap' + (j === k && l.gruppo === 'corrente' ? ' ora' : '') + '" data-a="libCapPagina" data-id="' + l.id + '" data-i="' + c.i + '" data-t="' + c.t + '"><span class="t">' + esc(c.n) + '</span><span class="v">' + (lung ? esc(durata(lung)) : '') + '</span></button>';
    }).join('') + '</div>';
  }
  return '<div class="pag-libro">' + h + '</div>';
}

/* ---------- pagina della serie: titoli in ordine, modifica, consigliati ---------- */
function serieDaChiave(k) { return serieDi(libriVisibili()).find(function (s) { return s.k === k; }); }
function pagSerieL(k) {
  var s = serieDaChiave(k);
  if (!s) return testa(T('Serie'), '', true) + '<div class="vuoto"><span>' + T('Nessun libro') + '</span></div>';
  var mod = VL.modSerie === k;
  var dur = s.libri.reduce(function (a, l) { return a + durStimata(l); }, 0);
  var h = testa('', '<button class="tb testo" data-a="serieModifica">' + (mod ? T('Fatto') : T('Modifica')) + '</button>' +
    (mod ? '' : '<button class="tb" data-a="serieMenu" data-k="' + esc(k) + '">' + I('altro', 22) + '</button>'), true) +
    '<div class="ps-testa">' + pilaSerie(s) + '<div><h2>' + esc(s.nome) + '</h2><p>' + esc([s.autore, s.libri.length + ' ' + (s.libri.length === 1 ? T('libro') : T('libri'))].filter(Boolean).join(' · ')) +
    '<br>' + esc([dur ? durataBreve(dur) : '', s.finiti ? s.finiti + ' ' + (s.finiti === 1 ? T('finito') : T('finiti')) : ''].filter(Boolean).join(' · ')) + '</p></div></div>';
  if (mod) {
    h += '<div class="lista">' + s.libri.map(function (l) {
      return '<div class="voce">' + '<div class="c-mini">' + copL(l) + '</div><span class="t">' + esc(l.titolo) + '<small>' + esc(l.autore || '') + '</small></span>' +
        '<button class="num-b" data-a="serieNumero" data-id="' + l.id + '" data-k="' + esc(k) + '">' + esc(parteIn(l, s.nome) || '–') + '</button>' +
        '<button class="ib" data-a="serieTogli" data-id="' + l.id + '" data-k="' + esc(k) + '">' + I('x', 20, 2.4) + '</button></div>';
    }).join('') + '<button class="voce" data-a="serieRinomina" data-k="' + esc(k) + '">' + I('matita', 22) + '<span class="t">' + T('Rinomina la serie') + '</span></button>' +
      '<button class="voce" data-a="serieAggiungiAltro" data-k="' + esc(k) + '">' + I('piu', 22, 2.2) + '<span class="t">' + T('Aggiungi un libro') + '</span></button></div>';
  } else {
    h += '<div class="lib-griglia">' + s.libri.map(function (l) { return cartaScaff(l, parteIn(l, s.nome)); }).join('') + '</div>';
  }
  var cons = consigliSerie(s);
  if (cons.length) h += '<h3 class="sez">' + T('Forse fanno parte della serie') + '</h3><div class="lista">' + cons.map(function (c) {
    return '<div class="voce"><div class="c-mini">' + copL(c.l) + '</div><span class="t">' + esc(c.l.titolo) + '<small>' + esc(c.perche) + (c.num ? ' · ' + T('numero') + ' ' + esc(c.num) : '') + '</small></span>' +
      '<button class="btn l stretto" data-a="serieAggiungi" data-id="' + c.l.id + '" data-k="' + esc(k) + '" data-n="' + esc(c.num || '') + '">' + I('piu', 16, 2.4) + T('Aggiungi') + '</button></div>';
  }).join('') + '</div>';
  return '<div class="pag-serie">' + h + '</div>';
}
/* titoli consigliati, senza AI: stesso autore senza serie, titolo con la stessa radice, numero nel titolo */
function radiceTitolo(t) { return piega(t).replace(/\b(vol(ume)?|libro|book|parte|part|episodio|n)\.?\s*\d+.*$/, '').replace(/\b(\d+|[ivx]+)\s*$/, '').replace(/[^a-z0-9]+/g, ' ').trim().replace(/^(il|lo|la|i|gli|le|l|un|uno|una|the|a|an|el|los|las|der|die|das|les|une)\s+/, ''); }
function numeroNelTitolo(t) { var m = /(?:vol(?:ume)?|libro|book|parte|part|episodio|n)\.?\s*(\d+)|\b(\d{1,2})\s*$/i.exec(t || ''); return m ? m[1] || m[2] : ''; }
function consigliSerie(s) {
  var dentro = {}; s.libri.forEach(function (l) { dentro[l.id] = 1; });
  var autori = {}; s.libri.forEach(function (l) { if (l.autore) autori[piega(l.autore)] = 1; });
  var radici = {}; s.libri.forEach(function (l) { var r = radiceTitolo(l.titolo); if (r.length > 3) radici[r] = 1; });
  radici[radiceTitolo(s.nome)] = 1;
  var out = [];
  libriVisibili().forEach(function (l) {
    if (dentro[l.id] || (S.imp.serieNo || {})[s.k + '|' + l.id]) return;
    var r = radiceTitolo(l.titolo), perche = '';
    if (r.length > 5 && Object.keys(radici).some(function (x) { return x.length > 5 && (r.indexOf(x) >= 0 || x.indexOf(r) >= 0); })) perche = T('titolo simile');
    else if (l.autore && autori[piega(l.autore)] && !l.serie) perche = T('stesso autore');
    if (perche) out.push({ l: l, perche: perche, num: numeroNelTitolo(l.titolo) });
  });
  return out.slice(0, 12);
}
function metteInSerie(l, nome, num) {
  l.serie = nome; l.parte = num || ''; l.serieMan = true;
  if (l.serieTutte) l.serieTutte = [{ n: nome, p: num || '' }];
}

/* ---------- pagina dell'autore ---------- */
function pagAutoreL(nome) {
  var a = autoriDi(libriVisibili()).find(function (x) { return piega(x.nome) === piega(nome); });
  if (!a) return testa(nome, '', true);
  var serie = serieDi(a.libri), dur = a.libri.reduce(function (x, l) { return x + durStimata(l); }, 0);
  var h = testa('', '', true) + '<div class="pa-testa"><div class="f" style="background:' + colAutore(a.nome) + '">' + esc(iniziali(a.nome)) + '</div><div><h2>' + esc(a.nome) + '</h2><p>' +
    esc([a.libri.length + ' ' + (a.libri.length === 1 ? T('libro') : T('libri')), serie.length ? serie.length + ' ' + T('serie') : ''].filter(Boolean).join(' · ')) + (dur ? '<br>' + esc(durataBreve(dur)) : '') + '</p></div></div>';
  if (serie.length) h += scaffale(T('Serie'), serie.map(cartaSerie).join(''));
  h += '<h3 class="sez">' + T('Libri') + '</h3><div class="lib-griglia">' + a.libri.slice().sort(function (x, y) { return naturale((x.serie || '~') + ' ' + (x.parte || '') + x.titolo, (y.serie || '~') + ' ' + (y.parte || '') + y.titolo); }).map(function (l) { return cartaScaff(l); }).join('') + '</div>';
  return '<div class="pag-autore">' + h + '</div>';
}

var PAG_L = { libroL: pagLibro, serieL: pagSerieL, autoreL: pagAutoreL };

function daAzzerare(l) { return l.gruppo !== 'nuovo' || l.pos.i > 0 || l.pos.t > 0; }
var AZS = {
  libSez: function (el) { S.imp.libSez = el.dataset.v; VL.fil = null; salvaStato(); render(); vista.scrollTop = 0; },
  libRecenti: function () { S.imp.libSez = 'libreria'; S.imp.libOrd = { k: 'aggiunti', giu: true }; VL.fil = null; salvaStato(); render(); vista.scrollTop = 0; },
  libFonteMenu: function () {
    var fo = fonteL();
    apriFoglio('<h2>' + T('Libreria') + '</h2><div class="menu-v">' + fontiLibri().map(function (k) {
      return '<button data-a="libFonteV" data-v="' + k + '">' + I(k === 'abs' ? 'nuvola' : k === 'tg' ? 'chat' : 'libro', 22) + '<span>' + esc(nomeFonte(k)) + '</span>' + (k === fo ? '<span class="dx">' + I('spunta', 20, 2.4) + '</span>' : '') + '</button>';
    }).join('') + '</div>');
  },
  libFonteV: function (el) { var v = el.dataset.v; chiudiFoglio().then(function () { S.imp.libFonte = v; VL.fil = null; salvaStato(); render(); vista.scrollTop = 0; }); },
  libDescrTutta: function (el) { VL.descrTutta = VL.descrTutta === el.dataset.id ? null : el.dataset.id; var d = el.closest('.pl-descr') || el; d.classList.toggle('tutta'); },
  libPagina: function (el) { apri({ tipo: 'libroL', id: el.dataset.id }); },
  serieApri: function (el) { VL.modSerie = null; apri({ tipo: 'serieL', id: el.dataset.k }); },
  autoreApri: function (el) { apri({ tipo: 'autoreL', id: el.dataset.k }); },
  libCapPagina: function (el) {
    var id = el.dataset.id, i = +el.dataset.i, t = +el.dataset.t || 0, l = S.libri[id]; if (!l) return;
    if (S.libroOra === id) { salto(i, t); if (!playing) ppLibro(); render(); return; }
    l.pos = { i: i, t: t }; l.posT = Date.now(); if (l.gruppo === 'finito') l.gruppo = 'corrente'; salvaStato();
    ascoltaLibro(id, true).then(render);
  },
  serieModifica: function () { var top = V.pila[V.pila.length - 1]; VL.modSerie = VL.modSerie === top.id ? null : top.id; render(); },
  serieTogli: function (el) {
    var l = S.libri[el.dataset.id], s = serieDaChiave(el.dataset.k); if (!l || !s) return;
    if (l.serieTutte && l.serieTutte.length) l.serieTutte = l.serieTutte.filter(function (x) { return chiaveSerie(x.n) !== s.k; });
    if (chiaveSerie(l.serie) === s.k) { l.serie = l.serieTutte && l.serieTutte[0] ? l.serieTutte[0].n : ''; l.parte = l.serieTutte && l.serieTutte[0] ? l.serieTutte[0].p : ''; }
    l.serieMan = true;
    (S.imp.serieNo = S.imp.serieNo || {})[s.k + '|' + l.id] = 1; // non riproporlo tra i consigliati
    salvaStato(); render();
  },
  serieNumero: function (el) {
    var l = S.libri[el.dataset.id], s = serieDaChiave(el.dataset.k); if (!l || !s) return;
    chiediTesto(T('Numero nella serie'), parteIn(l, s.nome) || '', T('Salva')).then(function (n) {
      if (n == null) return;
      n = String(n).trim().slice(0, 8);
      (l.serieTutte || []).forEach(function (x) { if (chiaveSerie(x.n) === s.k) x.p = n; });
      if (chiaveSerie(l.serie) === s.k) l.parte = n;
      l.serieMan = true; salvaStato(); render();
    });
  },
  serieRinomina: function (el) {
    var s = serieDaChiave(el.dataset.k); if (!s) return;
    chiudiFoglio().then(function () { return chiediTesto(T('Rinomina la serie'), s.nome, T('Salva')); }).then(function (n) {
      n = n && String(n).trim().slice(0, 120); if (!n) return;
      s.libri.forEach(function (l) {
        (l.serieTutte || []).forEach(function (x) { if (chiaveSerie(x.n) === s.k) x.n = n; });
        if (chiaveSerie(l.serie) === s.k) l.serie = n;
        l.serieMan = true;
      });
      var top = V.pila[V.pila.length - 1]; // dall'elenco delle serie non c'è una pagina aperta
      if (top && top.tipo === 'serieL') { if (VL.modSerie === top.id) VL.modSerie = chiaveSerie(n); top.id = chiaveSerie(n); }
      salvaStato(); render();
    });
  },
  /* menu ⋯ della serie: dalla carta nell'elenco e dalla pagina */
  serieMenu: function (el) {
    var s = serieDaChiave(el.dataset.k); if (!s) return;
    var b = function (a, ico, t, v) { return '<button data-a="' + a + '" data-k="' + esc(s.k) + '"' + (v ? ' data-v="' + v + '"' : '') + '>' + I(ico, 24) + T(t) + '</button>'; };
    apriFoglio('<h2>' + esc(s.nome) + '</h2><div class="sotto">' + esc([s.autore, s.libri.length + ' ' + (s.libri.length === 1 ? T('libro') : T('libri'))].filter(Boolean).join(' · ')) + '</div><div class="azioni">' +
      (s.finiti < s.libri.length ? b('serieStato', 'spunta', 'Ascoltata', 'finito') : '') +
      (s.libri.some(daAzzerare) ? b('serieStato', 'aggiorna', 'Da ascoltare', 'nuovo') : '') +
      b('serieRinomina', 'matita', 'Nome') + b('serieAutore', 'mic', 'Autore') + b('serieLibri', 'capitoli', 'Libri e numeri') +
      b('serieAggiungiAltro', 'piu', 'Aggiungi un libro') + b('serieNascondi', 'archivia', 'Nascondi') + '</div>');
  },
  serieStato: function (el) {
    var s = serieDaChiave(el.dataset.k), g = el.dataset.v; if (!s) return;
    var libri = s.libri.filter(function (l) { return g === 'finito' ? l.gruppo !== 'finito' : daAzzerare(l); });
    var prima = libri.map(function (l) { return { id: l.id, gruppo: l.gruppo, pos: { i: l.pos.i, t: l.pos.t }, posAbs: l.posAbs }; });
    if (playing && libri.some(function (l) { return l.id === S.libroOra; })) Lettore.pausa();
    libri.forEach(function (l) { gruppoLibro(l, g); });
    salvaStato();
    chiudiFoglio().then(function () {
      render(); renderMini();
      toastAzione(g === 'finito' ? T('Serie segnata come ascoltata') : T('Serie segnata da ascoltare'), T('Annulla'), function () {
        prima.forEach(function (p) {
          var l = S.libri[p.id]; if (!l) return;
          l.gruppo = p.gruppo; l.pos = p.pos; l.posAbs = p.posAbs; l.posT = Date.now();
          if (g === 'nuovo' && S.libroOra === l.id) Lettore.libroVai(l.pos.i, l.pos.t);
          if (l.src === 'abs' && window.Abs && absSrv()) Abs.sincronizza(l, l.gruppo === 'finito');
        });
        salvaStato(); render(); renderMini();
      });
    });
  },
  serieAutore: function (el) {
    var s = serieDaChiave(el.dataset.k); if (!s) return;
    chiudiFoglio().then(function () { return chiediTesto(T('Autore'), s.autore, T('Salva')); }).then(function (t) {
      t = t && String(t).trim().slice(0, 120); if (!t) return;
      s.libri.forEach(function (l) { l.autore = t; l.autoreMan = true; });
      salvaStato(); render(); renderMini();
    });
  },
  serieLibri: function (el) {
    var k = el.dataset.k;
    chiudiFoglio().then(function () {
      var top = V.pila[V.pila.length - 1]; VL.modSerie = k;
      if (top && top.tipo === 'serieL' && top.id === k) render(); else apri({ tipo: 'serieL', id: k });
    });
  },
  serieNascondi: function (el) {
    var s = serieDaChiave(el.dataset.k); if (!s) return;
    chiudiFoglio().then(function () {
      (S.imp.serieNasc = S.imp.serieNasc || {})[s.k] = s.nome; salvaStato();
      var top = V.pila[V.pila.length - 1];
      if (top && top.tipo === 'serieL' && top.id === s.k) history.back(); else render(); // la sua pagina si chiude
      toastAzione(T('Serie nascosta'), T('Annulla'), function () { delete S.imp.serieNasc[s.k]; salvaStato(); render(); });
    });
  },
  serieNascosteF: function () {
    apriFoglio('<h2>' + T('Serie nascoste') + '</h2><div class="menu-v">' + serieNascoste().sort(function (a, b) { return naturale(S.imp.serieNasc[a], S.imp.serieNasc[b]); }).map(function (k) {
      return '<button data-a="serieMostra" data-k="' + esc(k) + '">' + I('archivia', 22) + esc(S.imp.serieNasc[k]) + '<small style="margin-left:6px">' + T('Mostra') + '</small></button>';
    }).join('') + '</div>');
  },
  serieMostra: function (el) { if (S.imp.serieNasc) delete S.imp.serieNasc[el.dataset.k]; salvaStato(); chiudiFoglio().then(render); },
  serieAggiungi: function (el) {
    var l = S.libri[el.dataset.id], s = serieDaChiave(el.dataset.k); if (!l || !s) return;
    metteInSerie(l, s.nome, el.dataset.n || String(s.libri.length + 1));
    salvaStato(); (el.dataset.chiudi ? chiudiFoglio() : Promise.resolve()).then(render); toast(T('Aggiunto alla serie'));
  },
  serieAggiungiAltro: function (el) {
    var s = serieDaChiave(el.dataset.k); if (!s) return;
    var dentro = {}; s.libri.forEach(function (l) { dentro[l.id] = 1; });
    var altri = libriVisibili().filter(function (l) { return !dentro[l.id]; }).sort(function (a, b) { return naturale(a.titolo, b.titolo); });
    apriFoglio('<h2>' + T('Aggiungi un libro') + '</h2><input class="campo" id="serie-cerca" type="search" placeholder="' + T('Cerca') + '" style="margin:8px 0">' +
      '<div class="lista" id="serie-altri">' + altri.map(function (l) {
        return '<button class="voce" data-a="serieAggiungi" data-chiudi="1" data-id="' + l.id + '" data-k="' + esc(s.k) + '" data-n="' + esc(numeroNelTitolo(l.titolo)) + '" data-q="' + esc(piega(l.titolo + ' ' + (l.autore || ''))) + '"><div class="c-mini">' + copL(l) + '</div><span class="t">' + esc(l.titolo) + '<small>' + esc(l.autore || '') + '</small></span></button>';
      }).join('') + '</div>', function (f) {
        var c = f.querySelector('#serie-cerca');
        c.addEventListener('input', function () { var q = piega(c.value); f.querySelectorAll('#serie-altri [data-q]').forEach(function (b) { b.style.display = !q || b.dataset.q.indexOf(q) >= 0 ? '' : 'none'; }); });
      });
  }
};
Object.assign(AZ, AZS);

/* ---------- autori senza traduttori, curatori, narratori ("Autore A, Utente B - traduttore") ---------- */
var NON_AUTORE = /\s[-–(]\s*(tradu|translat|übersetz|narrat|lett|reader|voce|curat|a cura|editor|herausg|illustr|prefaz)/i;
function pulisciAutore(a) { return String(a || '').split(/\s*,\s*/).filter(function (x) { return x && !NON_AUTORE.test(' ' + x); }).join(', ') || String(a || ''); }

/* ---------- sinossi e dati mancanti da fonti pubbliche senza chiave: catalogo di Audible, poi Google Books ---------- */
var GRUPPI_AUD = 'contributors,product_attrs,product_desc,product_extended_attrs,series,media';
function audibleBase() { return 'https://api.audible.' + ({ it: 'it', de: 'de', fr: 'fr', es: 'es' }[LINGUA] || 'com') + '/1.0/catalog/products'; }
function testoDaHtml(h) {
  var d = document.createElement('div');
  d.innerHTML = String(h || '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>/gi, '\n\n');
  return (d.textContent || '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}
function simileTitolo(a, b) { a = chiaveSerie(a); b = chiaveSerie(b); return !!a && !!b && (a === b || a.indexOf(b) === 0 || b.indexOf(a) === 0); }
function schedaAudible(l) {
  var asin = l.asin || l.tg && l.tg.asin || '';
  if (asin) return jsonDa(audibleBase() + '/' + asin + '?response_groups=' + GRUPPI_AUD).then(function (r) { return r && r.product; });
  var aut = pulisciAutore(l.autore).split(',')[0];
  return jsonDa(audibleBase() + '?num_results=8&keywords=' + encodeURIComponent((l.titolo + ' ' + aut).trim()) + '&response_groups=' + GRUPPI_AUD).then(function (r) {
    var p = (r && r.products || []).filter(function (x) { return simileTitolo(x.title, l.titolo); });
    if (aut) p.sort(function (x, y) { var f = function (z) { return (z.authors || []).some(function (a) { return piega(a.name).indexOf(piega(aut).split(' ').pop()) >= 0; }) ? 0 : 1; }; return f(x) - f(y); });
    return p[0] || null;
  });
}
function sinossiGoogle(l) {
  var aut = pulisciAutore(l.autore).split(',')[0];
  return jsonDa('https://www.googleapis.com/books/v1/volumes?maxResults=5&q=' + encodeURIComponent('intitle:' + l.titolo + (aut ? ' inauthor:' + aut : ''))).then(function (r) {
    var v = (r && r.items || []).map(function (x) { return x.volumeInfo || {}; }).find(function (x) { return x.description && simileTitolo(x.title, l.titolo); });
    return v ? v.description : '';
  });
}
/* serie da Audible: libri di Telegram senza riga di serie nella didascalia, libri del telefono senza serie (mai Audiobookshelf né scelte a mano) */
function serieDaCercare(l) {
  if (l.serieMan || l.src === 'abs' || (l.src === 'tg' ? l.serieDa === 'dida' : !!l.serie)) return false;
  return !(l.serieCercata && Date.now() - l.serieCercata < 30 * 864e5);
}
function serieAudible(l, p) {
  var s = p && (p.series || []).find(function (x) { return x && x.title; });
  if (!s) return;
  l.serieAud = { n: String(s.title).trim(), p: String(s.sequence || '').trim() };
  if (!l.serieMan && (l.src === 'tg' ? l.serieDa !== 'dida' : !l.serie)) { l.serie = l.serieAud.n; l.parte = l.serieAud.p; }
}
/* copertina da Audible per i libri che non ne hanno una (nel canale di Telegram manca la foto) */
function copDaCercare(l) {
  if (l.cop || l.copMan || l.src === 'abs' || l.tg && l.tg.foto && (l.fotoKo || 0) < 2) return false; // foto del canale che non arriva: Audible
  return !(l.copCercata && Date.now() - l.copCercata < 30 * 864e5);
}
function copAudible(l, p) {
  var im = p && p.product_images || {}, k = Object.keys(im).sort(function (a, b) { return b - a; })[0];
  if (k && !l.cop && !l.copMan) { l.cop = String(im[k]).replace(/^http:/, 'https:'); l.copV = Date.now(); l.copDa = 'Audible'; salvaCopLibro(l); }
}
/* pagina del libro senza copertina: la foto del canale con la massima priorità, se non arriva quella di Audible */
function copSubito(l) {
  var foto = window.tgFotoLibro && l.src === 'tg' && l.tg && l.tg.foto ? tgFotoLibro(l, 32) : Promise.resolve(false);
  return foto.then(function (ok) {
    if (!ok && !l.cop && l.tg && l.tg.foto) l.fotoKo = Math.max(l.fotoKo || 0, 2); // dalla pagina: subito Audible
    if (!l.cop && copDaCercare(l)) { l.copCercata = 0; return cercaDatiLibro(l); }
  }).then(function () {
    var top = V.pila[V.pila.length - 1];
    if (l.cop && top && top.tipo === 'libroL' && top.id === l.id) render();
  });
}
function cercaDatiLibro(l) {
  if (!l) return Promise.resolve();
  var serveSerie = serieDaCercare(l), serveCop = copDaCercare(l);
  var serveDescr = !l.descr && !(l.descrCercata && Date.now() - l.descrCercata < 30 * 864e5);
  var serveDur = !l.durCat && !(l.durCercata && Date.now() - l.durCercata < 30 * 864e5);
  if (!serveDescr && !serveDur && !serveSerie && !serveCop) return Promise.resolve();
  if (serveSerie) l.serieCercata = Date.now();
  if (serveCop) l.copCercata = Date.now();
  if (serveDescr) l.descrCercata = Date.now();
  if (serveDur) l.durCercata = Date.now();
  VL.cercaDescr = l.id;
  return schedaAudible(l).catch(function () { if (serveDur) l.durCercata = Date.now() - 30 * 864e5 + 6e5; if (serveSerie) l.serieCercata = Date.now() - 30 * 864e5 + 6e5; if (serveCop) l.copCercata = Date.now() - 30 * 864e5 + 6e5; return null; }) /* senza rete riprova la durata fra 10 minuti */.then(function (p) {
    if (p) {
      if (p.runtime_length_min > 0 && !l.durCat) l.durCat = p.runtime_length_min * 60; // durata dal catalogo (minuti)
      if (serveSerie) serieAudible(l, p);
      if (serveCop) copAudible(l, p);
      if (!serveDescr) return;
      var d = testoDaHtml(p.publisher_summary || p.merchandising_summary || '');
      if (d) { l.descr = d.slice(0, 3000); l.descrDa = 'Audible'; }
      if (!l.narr && p.narrators && p.narrators.length) l.narr = p.narrators.map(function (n) { return n.name; }).join(', ');
      if (!l.anno && p.release_date) l.anno = String(p.release_date).slice(0, 4);
      if (!l.lingua && p.language) {
        var cod = { italian: 'it', english: 'en', german: 'de', french: 'fr', spanish: 'es', portuguese: 'pt', dutch: 'nl' }[String(p.language).toLowerCase()];
        try { l.lingua = cod && window.Intl && Intl.DisplayNames ? new Intl.DisplayNames([LINGUA], { type: 'language' }).of(cod).replace(/^./, function (c) { return c.toUpperCase(); }) : p.language; } catch (e) { l.lingua = p.language; }
      }
      if (!l.asin && p.asin) l.asinTrovato = p.asin;
    }
    if (l.descr || !serveDescr) return;
    return sinossiGoogle(l).catch(function () { return ''; }).then(function (d) { if (d) { l.descr = testoDaHtml(d).slice(0, 3000); l.descrDa = 'Google Books'; } });
  }).then(function () {
    VL.cercaDescr = null; salvaStato();
    var top = V.pila[V.pila.length - 1];
    if (top && top.tipo === 'libroL' && top.id === l.id) render();
    else if ((serveCop && l.cop || serveSerie && l.serieAud) && typeof inLibri === 'function' && inLibri()) ridisegnaLibri();
  });
}
Object.assign(AZ, {
  libDescrRiprova: function (el) { var l = S.libri[el.dataset.id]; if (!l) return; l.descrCercata = 0; l.descr = ''; render(); cercaDatiLibro(l).then(function () { if (!l.descr) toast(T('Sinossi non trovata')); }); }
});

/* più copertine o serie arrivate di fila: un solo ridisegno ogni 10 s (render aspetta da solo la fine dei gesti) */
var ridisegnaLibri = (function () { var t = 0; return function () { if (t) return; t = setTimeout(function () { t = 0; if (inLibri() && !V.pila.length && !scriveLibri()) rendiFermo(); }, 10000); }; })();
