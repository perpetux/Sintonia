/* Preferiti dei podcast e il loro feed: S.podcast[pid].imp.pref. In Novità il filtro "Preferiti" raccoglie da solo
   le puntate nuove dei podcast scelti; gli stessi preferiti si usano nelle regole delle playlist e in Android Auto. */
'use strict';

function podPref(pid) { var p = S.podcast[pid]; return !!(p && p.imp && p.imp.pref); }
function pidsPref() { return ordinePodcast().filter(podPref); }
function nuovePref() { return tutteNuove().filter(function (e) { return podPref(e.pid); }); }
function mettiPref(pid, si) {
  var p = S.podcast[pid]; if (!p) return;
  p.imp = p.imp || {};
  if (si) p.imp.pref = true; else delete p.imp.pref;
  salvaPodcast(pid); if (window.scriviAuto) scriviAuto();
}
/* filtro di Novità: l'ultimo scelto resta (una cartella eliminata riporta a Tutte) */
function filtroNov() {
  var f = S.imp.filtroNov || 'tutte';
  return f === 'pref' || f === 'corso' || S.cartelle[f] ? f : 'tutte';
}
function puntateNov(f) {
  return f === 'corso' ? inCorso() : f === 'pref' ? nuovePref() : f === 'tutte' ? tutteNuove() :
    tutteNuove().filter(function (e) { return S.cartelle[f].pids.indexOf(e.pid) >= 0; });
}
function testaPref(l) { // sopra le puntate del feed
  if (!pidsPref().length) return '<div class="vuoto">' + I('cuore', 48, 1.4) + '<button class="btn" data-a="prefScegli">' + T('Scegli i podcast') + '</button></div>';
  return '<div class="due"><button class="btn" data-a="prefSuona"' + (l.length ? '' : ' disabled') + '>' + I('play', 18) + ' ' + T('Riproduci') + '</button>' +
    '<button class="btn l" data-a="prefScegli">' + I('cuorePieno', 18) + ' ' + pidsPref().length + ' podcast</button></div>';
}
function pagPreferiti() {
  return testa(T('Preferiti'), '', true) + ordinePodcast().map(function (pid) {
    var p = S.podcast[pid], on = podPref(pid);
    return '<div class="riga" data-a="prefV" data-id="' + pid + '"><div class="c">' + cop(p) + '</div><div class="t"><b>' + esc(p.titolo) + '</b></div><span class="spunta-q' + (on ? ' on' : '') + '">' + I('spunta', 16, 3) + '</span></div>';
  }).join('');
}
var AZF = {
  prefScegli: function () { apri({ tipo: 'preferiti' }); },
  prefV: function (el) { mettiPref(el.dataset.id, !podPref(el.dataset.id)); render(); },
  prefCuore: function (el) {
    var pid = el.dataset.id, si = !podPref(pid);
    mettiPref(pid, si); render(); toast(T(si ? 'Aggiunto ai Preferiti' : 'Tolto dai Preferiti'));
  },
  prefSuona: function () {
    var l = nuovePref().map(function (e) { return e.id; });
    if (!l.length) return;
    S.coda = l.slice(1).concat(S.coda.filter(function (x) { return l.indexOf(x) < 0; }));
    ascolta(l[0]); salvaStato(); render();
  }
};
Object.keys(AZF).forEach(function (k) { AZ[k] = AZF[k]; });
