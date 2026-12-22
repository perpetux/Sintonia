/* Ordine e vista: un solo foglio, uguale in ogni sezione (tasto nella testata della libreria e prima riga di Altro).
   Ordine degli elementi, colonne della griglia (per sezione), aspetto della libreria.
   Podcast e radio: l'ordine scelto riordina davvero la griglia (cartelle comprese); spostando un elemento col dito
   si torna all'ordine manuale, come in Pocket Casts. */
function sezOra() { return inLibri() ? 'libri' : inMusica() ? 'musica' : inRadio() ? 'radio' : 'podcast'; }
function colonneDi(sez) { var c = S.imp.colSez && S.imp.colSez[sez || sezOra()]; return +c || S.imp.colonne || 3; }
var ORD_P = [['manuale', 'Manuale'], ['nome', 'Nome'], ['recente', 'Ultima puntata'], ['aggiunto', 'Data di aggiunta'], ['daAscoltare', 'Da ascoltare']];
var ORD_R = [['manuale', 'Manuale'], ['nome', 'Nome'], ['recente', 'Ascoltate di recente']];
function ordGriglia(sez) {
  var k = (S.imp.ordGriglia || {})[sez], l = sez === 'radio' ? ORD_R : ORD_P;
  return l.some(function (x) { return x[0] === k; }) ? k : 'manuale';
}
function valPodcast(pid, k) {
  var p = S.podcast[pid]; if (!p) return k === 'nome' ? '' : 0;
  if (k === 'nome') return p.titolo || '';
  if (k === 'aggiunto') return p.aggiunto || 0;
  var ep = S.ep[pid] || [];
  if (k === 'recente') return ep.reduce(function (m, e) { return Math.max(m, e.data || 0); }, 0);
  return ep.filter(function (e) { return !e.ascoltata && !e.archiviata; }).length; // daAscoltare
}
function valRadio(id, k) {
  var r = S.radio[id]; if (!r) return k === 'nome' ? '' : -1;
  if (k === 'nome') return r.titolo || '';
  var i = (S.recentiR || []).indexOf(id); return i < 0 ? -1 : 1e4 - i;
}
function valVoceG(o, k, sez) {
  var val = sez === 'radio' ? valRadio : valPodcast;
  if (o.t !== 'c') return val(o.id, k);
  var c = S.cartelle[o.id]; if (!c) return k === 'nome' ? '' : 0;
  if (k === 'nome') return c.nome || '';
  var v = c.pids.map(function (id) { return val(id, k); });
  return k === 'daAscoltare' ? v.reduce(function (s, x) { return s + x; }, 0) : v.reduce(function (m, x) { return Math.max(m, x); }, -1);
}
function confrG(k, sez) {
  return function (a, b) {
    var x = valVoceG(a, k, sez), y = valVoceG(b, k, sez);
    return k === 'nome' ? naturale(String(x), String(y)) : (y - x);
  };
}
/* riordina la griglia della sezione (e le cartelle) secondo l'ordine scelto; con "Manuale" non tocca niente */
function applicaOrdine() {
  var sez = sezOra(); if (sez !== 'podcast' && sez !== 'radio') return;
  var k = ordGriglia(sez); if (k === 'manuale') return;
  var ord = ordineCorr(), cf = confrG(k, sez);
  ord.sort(cf);
  ord.forEach(function (o) {
    var c = o.t === 'c' && S.cartelle[o.id]; if (!c) return;
    c.pids.sort(function (a, b) { return cf({ t: 'p', id: a }, { t: 'p', id: b }); });
  });
}
/* spostato a mano: da qui in poi l'ordine è quello manuale */
function manualeDopoSpostamento() {
  var sez = sezOra();
  if ((sez === 'podcast' || sez === 'radio') && ordGriglia(sez) !== 'manuale') { S.imp.ordGriglia[sez] = 'manuale'; toast(T('Ordine manuale')); }
}
(function () {
  var f1 = TRASC.libreria.fine, f2 = TRASC.cartella.fine;
  TRASC.libreria.fine = function () { manualeDopoSpostamento(); return f1.apply(this, arguments); };
  TRASC.cartella.fine = function () { manualeDopoSpostamento(); return f2.apply(this, arguments); };
})();
/* colonne degli audiolibri: la griglia è nel CSS */
function vistaCss() { document.documentElement.style.setProperty('--col-libri', colonneDi('libri')); }

function testoVista() { // valore mostrato nella riga di Altro
  var sez = sezOra(), o;
  if (sez === 'libri') { o = ORD_L.find(function (x) { return x[0] === ordL().k; }); return o ? T(o[1]) : ''; }
  if (sez === 'musica') { o = (ORD_M[M.f] || []).find(function (x) { return x[0] === ordM(M.f).k; }); return o ? T(o[1]) : colonneDi() + ' ' + T('colonne'); }
  o = (sez === 'radio' ? ORD_R : ORD_P).find(function (x) { return x[0] === ordGriglia(sez); });
  return T(o[1]);
}
function rigaVista() {
  return '<button class="voce" data-a="vista">' + I('ordina', 22) + '<span class="t">' + T('Ordine e vista') + '</span><span class="v">' + esc(testoVista()) + '</span>' + I('giu', 16, 2.2) + '</button>';
}
function sceltaOrd(az, l, att) {
  return '<div class="menu-v">' + l.map(function (x) {
    return '<button data-a="' + az + '" data-k="' + x[0] + '"><span>' + T(x[1]) + '</span>' + (att === x[0] ? '<span class="dx">' + I('spunta', 22, 2.4) + '</span>' : '') + '</button>';
  }).join('') + '</div>';
}
function rigaColonne(sez) {
  return '<div class="voce">' + I('griglia', 22) + '<span class="t">' + T('Colonne') + '</span>' + seg('vistaCol', [[3, '3'], [4, '4'], [5, '5']], colonneDi(sez)) + '</div>';
}
function foglioVista() {
  var sez = sezOra(), h = '<h2>' + T('Ordine e vista') + '</h2>', righe = '';
  if (sez === 'podcast' || sez === 'radio') {
    h += '<h3 class="sez">' + T('Ordina') + '</h3>' + sceltaOrd('vistaOrd', sez === 'radio' ? ORD_R : ORD_P, ordGriglia(sez));
    righe = rigaColonne(sez);
    if (sez === 'podcast') {
      var b = S.imp.badge || 'pallino';
      h += '<div class="lista">' + righe + '</div><h3 class="sez">' + T('Numero sulle copertine') + '</h3><div class="griglia-scelte">' +
        [['nuove', T('Nuove')], ['daAscoltare', T('Da ascoltare')], ['pallino', T('Pallino')], ['nessuno', T('Nessuno')]].map(function (o) {
          return '<button class="' + (b === o[0] ? 'on' : '') + '" data-a="vistaBadge" data-v="' + o[0] + '">' + o[1] + '</button>';
        }).join('') + '</div>';
      righe = '';
    }
  } else if (sez === 'libri') {
    var o = ordL();
    h += '<h3 class="sez">' + T('Ordina') + '</h3>' + sceltaOrd('vistaOrdL', ORD_L, o.k) +
      (o.k === 'auto' ? '' : seg('vistaDirL', [['su', T('Crescente')], ['giu', T('Decrescente')]], o.giu ? 'giu' : 'su'));
    righe = '<div class="voce">' + I('griglia', 22) + '<span class="t">' + T('Libreria') + '</span>' + seg('vistaLib', [['griglia', T('Griglia')], ['elenco', T('Elenco')]], S.imp.libVista || 'griglia') + '</div>' +
      (S.imp.libVista === 'elenco' ? '' : rigaColonne('libri')) +
      '<div class="voce">' + I('filtro', 22) + '<span class="t">' + T('Raggruppa') + '</span>' + seg('vistaRagg', [['', T('No')], ['autore', T('Autore')], ['serie', T('Serie')]], S.imp.libRagg || '') + '</div>';
  } else {
    var f = M.f, om = ordM(f), ord = ORD_M[f] && f !== 'preferiti';
    if (ord) h += '<h3 class="sez">' + T('Ordina') + ' · ' + nomeSchedaM(f) + '</h3>' + sceltaOrd('vistaOrdM', ORD_M[f], om.k) +
      seg('vistaDirM', [['su', T('Crescente')], ['giu', T('Decrescente')]], om.giu ? 'giu' : 'su');
    righe = rigaColonne('musica') +
      '<button class="voce" data-a="musSchede">' + I('griglia', 22) + '<span class="t">' + T('Schede della libreria') + '</span><span class="v">' + schedeVisibili().length + '</span>' + I('giu', 16, 2.2) + '</button>';
  }
  if (righe) h += '<h3 class="sez">' + T('Vista') + '</h3><div class="lista">' + righe + '</div>';
  apriFoglio('<div class="foglio-vista">' + h + '</div>');
}
function dopoVista() { salvaStato(); vistaCss(); applicaOrdine(); render(); foglioVista(); }
var AZV = {
  vista: function () { foglioVista(); },
  vistaOrd: function (el) { var sez = sezOra(); (S.imp.ordGriglia = S.imp.ordGriglia || {})[sez] = el.dataset.k; dopoVista(); vista.scrollTop = 0; },
  vistaCol: function (el) { (S.imp.colSez = S.imp.colSez || {})[sezOra()] = +el.dataset.v; dopoVista(); },
  vistaBadge: function (el) { S.imp.badge = el.dataset.v; dopoVista(); },
  vistaOrdL: function (el) { var k = el.dataset.k; S.imp.libOrd = { k: k, giu: !!ORD_L_GIU[k] }; dopoVista(); vista.scrollTop = 0; },
  vistaDirL: function (el) { var o = ordL(); S.imp.libOrd = { k: o.k, giu: el.dataset.v === 'giu' }; dopoVista(); },
  vistaLib: function (el) { S.imp.libVista = el.dataset.v; dopoVista(); },
  vistaRagg: function (el) { S.imp.libRagg = el.dataset.v; dopoVista(); },
  vistaOrdM: function (el) { var m = S.imp.musOrd || (S.imp.musOrd = {}), o = ordM(M.f); m[M.f] = { k: el.dataset.k, giu: o.giu }; dopoVista(); vista.scrollTop = 0; },
  vistaDirM: function (el) { var m = S.imp.musOrd || (S.imp.musOrd = {}), o = ordM(M.f); m[M.f] = { k: o.k, giu: el.dataset.v === 'giu' }; dopoVista(); }
};
Object.assign(AZ, AZV);
