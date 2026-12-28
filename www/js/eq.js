/* Equalizzatore: 10 bande, una curva per tipo di ascolto (musica, parlato, radio). S.imp.eq[tipo] = { on, g: [10 dB] },
   S.imp.eqMie = [{ nome, g }]. Il suono lo elabora il lettore nativo (Equalizzatore.java), che tiene la curva anche ad app chiusa. */
'use strict';

var EQ_F = [31.25, 62.5, 125, 250, 500, 1000, 2000, 4000, 8000, 16000], EQ_N = ['31', '62', '125', '250', '500', '1k', '2k', '4k', '8k', '16k'], EQ_MAX = 12;
var EQ_CURVE = [
  ['Piatta', [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]],
  ['Più bassi', [6, 5, 4, 2, 0, 0, 0, 0, 0, 0]],
  ['Meno bassi', [-8, -6, -4, -2, 0, 0, 0, 0, 0, 0]],
  ['Più alti', [0, 0, 0, 0, 0, 0, 2, 4, 5, 6]],
  ['Voce', [-8, -6, -3, 0, 1, 3, 4, 3, 0, -2]],
  ['Rock', [4, 3, 2, 0, -1, -1, 0, 2, 3, 4]],
  ['Pop', [-1, 0, 2, 3, 3, 2, 0, -1, 0, 1]],
  ['Jazz', [3, 2, 1, 2, -1, -1, 0, 1, 2, 3]],
  ['Classica', [3, 2, 1, 0, 0, 0, -1, 0, 2, 3]],
  ['Elettronica', [5, 4, 1, 0, -2, 1, 0, 1, 4, 5]],
  ['Volume basso', [6, 4, 2, 0, 0, 0, 0, 1, 3, 4]]
];
function eqDi(t) {
  var q = S.imp.eq && S.imp.eq[t];
  return q && q.g && q.g.length === 10 ? q : { on: false, g: EQ_CURVE[0][1].slice() };
}
function eqTipoOra() { // la curva di quello che suona, altrimenti della sezione aperta
  if (S.musicaOra) return 'musica';
  if (S.radioOra) return 'radio';
  if (S.libroOra || S.corrente) return 'parlato';
  return inMusica() ? 'musica' : inRadio() ? 'radio' : 'parlato';
}
function eqManda(t) { var q = eqDi(t); return Lettore.equalizzatore(t, q.on ? q.g.join(',') : ''); }
function eqMandaTutte() { ['musica', 'parlato', 'radio'].forEach(eqManda); }
function eqMetti(t, d) {
  var q = eqDi(t); S.imp.eq = S.imp.eq || {};
  S.imp.eq[t] = { on: d.on != null ? d.on : q.on, g: (d.g || q.g).slice() };
  salvaStato(); eqManda(t);
}
function eqUguali(a, b) { return a.every(function (x, i) { return x === b[i]; }); }

/* stessa formula di Filtri.java: guadagno della curva alla frequenza f */
function eqRisposta(g, f) {
  var fs = 48000, w = 2 * Math.PI * f / fs, c1 = Math.cos(w), s1 = Math.sin(w), c2 = Math.cos(2 * w), s2 = Math.sin(2 * w), db = 0;
  EQ_F.forEach(function (f0, i) {
    if (!g[i]) return;
    var a = Math.pow(10, g[i] / 40), v = 2 * Math.PI * f0 / fs, al = Math.sin(v) / 2.82, cs = -2 * Math.cos(v);
    function m(x, y) { var r = x + cs * c1 + y * c2, j = cs * s1 + y * s2; return r * r + j * j; }
    db += 10 * Math.log10(m(1 + al * a, 1 - al * a) / m(1 + al / a, 1 - al / a));
  });
  return db;
}
function eqTraccia(g) {
  var p = [], i, L = 320, A = 96;
  for (i = 0; i <= 80; i++) p.push((i * L / 80).toFixed(1) + ' ' + (A / 2 - Math.max(-18, Math.min(18, eqRisposta(g, EQ_F[0] * Math.pow(2, (i / 80 * 10) - .5)))) / 18 * (A / 2 - 3)).toFixed(1));
  return 'M' + p.join('L');
}
function eqEtichetta(x) { return (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x); }

function rigaEq() {
  var on = ['musica', 'parlato', 'radio'].some(function (t) { return eqDi(t).on; });
  return '<button class="voce" data-a="eqApri">' + I('equalizzatore', 22) + '<span class="t">' + T('Equalizzatore') + '</span><span class="v">' + (on ? T('Acceso') : T('Spento')) + '</span></button>';
}
function pagEq() {
  var t = V.eq || (V.eq = eqTipoOra()), q = eqDi(t), mie = S.imp.eqMie || [], nota = EQ_CURVE.some(function (c) { return eqUguali(c[1], q.g); }) || mie.some(function (c) { return eqUguali(c.g, q.g); });
  function chip(nome, g, i) { return '<button class="chip' + (eqUguali(g, q.g) ? ' on' : '') + '" data-a="eqCurva" data-v="' + i + '">' + esc(nome) + '</button>'; }
  var mia = mie.findIndex(function (c) { return eqUguali(c.g, q.g); });
  return testa(T('Equalizzatore'), '', true) +
    '<div class="eq-tipi">' + seg('eqTipo', [['musica', T('Musica')], ['parlato', T('Parlato')], ['radio', T('Radio')]], t) + '</div>' +
    '<div class="lista"><button class="voce" data-a="eqOn">' + I('equalizzatore', 22) + '<span class="t">' + T('Attivo') + '</span><span class="int' + (q.on ? ' on' : '') + '"></span></button></div>' +
    manopoleEq(q.g) + '<div class="eq' + (q.on ? '' : ' spento') + '" id="eq"><svg viewBox="0 0 320 96" preserveAspectRatio="none" aria-hidden="true"><path class="z" d="M0 48H320"/><path class="c" d="' + eqTraccia(q.g) + '"/></svg><div class="eq-b">' +
    q.g.map(function (x, i) { return '<label><output>' + eqEtichetta(x) + '</output><span><input type="range" min="-' + EQ_MAX + '" max="' + EQ_MAX + '" step="1" value="' + x + '" data-eq="' + i + '" aria-label="' + EQ_N[i].replace('k', ' k') + 'Hz"></span>' + EQ_N[i] + '</label>'; }).join('') + '</div></div>' +
    '<div class="chips eq-c">' + EQ_CURVE.map(function (c, i) { return chip(T(c[0]), c[1], i); }).join('') + mie.map(function (c, i) { return chip(c.nome, c.g, 'm' + i); }).join('') + '</div>' +
    (nota ? '' : '<button class="btn l" style="width:100%" data-a="eqSalva">' + T('Salva la curva') + '</button>') +
    (mia >= 0 ? '<button class="btn l" style="width:100%" data-a="eqElimina" data-v="' + mia + '">' + T('Elimina la curva') + '</button>' : '');
}
/* trascinando una banda si aggiornano solo numeri e curva; la pagina si ridisegna al rilascio */
document.addEventListener('input', function (ev) {
  var x = ev.target; if (!x.dataset || x.dataset.eq == null) return;
  var t = V.eq, g = eqDi(t).g.slice(); g[+x.dataset.eq] = +x.value;
  eqMetti(t, { on: true, g: g });
  x.closest('label').querySelector('output').textContent = eqEtichetta(+x.value);
  $('#eq').classList.remove('spento'); $('#eq .c').setAttribute('d', eqTraccia(g));
});
document.addEventListener('change', function (ev) {
  var x = ev.target; if (!x.dataset || x.dataset.eq == null) return;
  var i = x.dataset.eq; render(); var n = $('#eq [data-eq="' + i + '"]'); if (n) n.focus({ preventScroll: true });
});
var AZQ = {
  eqApri: function () {
    var go = function () { V.eq = eqTipoOra(); apri({ tipo: 'eq' }); };
    if (foglioAperto) chiudiFoglio().then(function () { if (lettoreAperto()) chiudiStrato('lettore').then(go); else go(); });
    else if (lettoreAperto()) chiudiStrato('lettore').then(go);
    else go();
  },
  eqTipo: function (el) { V.eq = el.dataset.v; render(); },
  eqOn: function () { eqMetti(V.eq, { on: !eqDi(V.eq).on }); render(); },
  eqCurva: function (el) {
    var v = el.dataset.v, c = v[0] === 'm' ? S.imp.eqMie[+v.slice(1)].g : EQ_CURVE[+v][1], sx = $('.eq-c').scrollLeft;
    eqMetti(V.eq, { on: true, g: c }); render(); $('.eq-c').scrollLeft = sx;
  },
  eqSalva: function () {
    var g = eqDi(V.eq).g.slice();
    chiediTesto(T('Nome'), '', T('Salva')).then(function (n) {
      n = (n || '').trim(); if (!n) return;
      S.imp.eqMie = (S.imp.eqMie || []).filter(function (c) { return c.nome !== n; }).concat({ nome: n, g: g }); salvaStato(); render();
    });
  },
  eqElimina: function (el) { S.imp.eqMie.splice(+el.dataset.v, 1); salvaStato(); render(); }
};
Object.keys(AZQ).forEach(function (k) { AZ[k] = AZQ[k]; });
