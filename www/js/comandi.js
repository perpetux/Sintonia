/* Comandi da toccare (2026-12-28, scelti da un campionario):
   - manopola: minuti del timer, bassi e alti dell'equalizzatore;
   - conto alla rovescia nel foglio del timer: girano solo le cifre che cambiano;
   - striscia sotto l'ago: si sceglie un punto della puntata o del capitolo con precisione, toccando i tempi del lettore;
   - testo che segue la voce parola per parola nella scheda Testo;
   - barre delle statistiche da scorrere col dito.
   Col dito si trascina, con la tastiera si usano le frecce. Con "Rimuovi animazioni" cambiano solo i valori. */
'use strict';
var COM = { man: {}, conto: null, punto: null, parole: null };
function limita(v, a, b) { return Math.max(a, Math.min(b, v)); }
// il foglio e la pagina non devono seguire il dito mentre si usa uno di questi comandi
window.addEventListener('touchstart', function (e) { if (e.target.closest && e.target.closest('.manopola, .punto-s, .stat-barre')) e.stopPropagation(); }, { capture: true, passive: true });

/* ---------- cifre che girano ---------- */
function giraCifre(el, testo) {
  var v = el.dataset.n; if (v === testo) return; el.dataset.n = testo;
  if (v === undefined || v.length !== testo.length || fermo()) { el.innerHTML = testo.split('').map(function (c) { return '<span><i>' + c + '</i></span>'; }).join(''); return; }
  testo.split('').forEach(function (c, k) {
    if (c === v[k]) return;
    var q = el.children[k], h = q.offsetHeight, a, b = document.createElement('i');
    while (q.children.length > 1) q.firstChild.remove();
    a = q.firstChild; b.textContent = c; q.appendChild(b);
    anima(a, [{ transform: 'none' }, { transform: 'translateY(' + h + 'px)' }], 240, { fill: 'forwards' }).then(function () { a.remove(); });
    anima(b, [{ transform: 'translateY(' + -h + 'px)' }, { transform: 'none' }], 240);
  });
}

/* ---------- manopola ---------- */
/* o = { min, max, val, tacche, nome, dice(v), cambia(v), fine(v) }; con min negativo il pieno parte dallo zero, in alto */
function manopola(id, o) {
  COM.man[id] = o; var n = o.tacche || 41, h = '';
  for (var i = 0; i < n; i++) h += '<line x1="70" y1="6" x2="70" y2="18" transform="rotate(' + (-135 + i * 270 / (n - 1)).toFixed(1) + ' 70 70)"/>';
  return '<div class="manopola" data-man="' + id + '" role="slider" tabindex="0" aria-label="' + esc(o.nome) + '" aria-valuemin="' + o.min + '" aria-valuemax="' + o.max + '"><svg viewBox="0 0 140 140" aria-hidden="true">' + h + '<circle cx="70" cy="28" r="5.5"/></svg><div class="man-v"><b></b><span>' + esc(o.sotto || '') + '</span></div></div>';
}
function segnaManopola(m) {
  var o = COM.man[m.dataset.man], l = m.querySelectorAll('line'), q = (o.val - o.min) / (o.max - o.min), z = o.min < 0 ? -o.min / (o.max - o.min) : 0, a = Math.min(q, z) - 1e-6, b = Math.max(q, z) + 1e-6;
  l.forEach(function (x, i) { var f = i / (l.length - 1); x.classList.toggle('on', f >= a && f <= b); });
  m.querySelector('circle').setAttribute('transform', 'rotate(' + (-135 + q * 270) + ' 70 70)');
  m.querySelector('b').textContent = o.testo ? o.testo(o.val) : o.val;
  m.setAttribute('aria-valuenow', o.val); m.setAttribute('aria-valuetext', o.dice ? o.dice(o.val) : o.val);
}
function segnaManopole(dove) { (dove || document).querySelectorAll('.manopola').forEach(segnaManopola); }
function giraManopola(m, v) { var o = COM.man[m.dataset.man]; v = limita(Math.round(v), o.min, o.max); if (v === o.val) return; o.val = v; segnaManopola(m); if (o.cambia) o.cambia(v); }
document.addEventListener('pointerdown', function (ev) {
  var m = ev.target.closest && ev.target.closest('.manopola'); if (!m || ev.button) return;
  var o = COM.man[m.dataset.man], r = m.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, prima = null;
  if (Math.hypot(ev.clientX - cx, ev.clientY - cy) < r.width * .22) return; // il centro è il numero, non la ghiera
  if (o.inizio) o.inizio();
  function va(e) {
    var a = Math.atan2(e.clientX - cx, cy - e.clientY) * 180 / Math.PI, q = limita((a + 135) / 270, 0, 1);
    if (prima !== null && Math.abs(q - prima) > .5) return; // in basso non salta da un estremo all'altro
    prima = q; giraManopola(m, o.min + q * (o.max - o.min));
  }
  function su() { m.removeEventListener('pointermove', va); m.removeEventListener('pointerup', su); m.removeEventListener('pointercancel', su); if (o.fine) o.fine(o.val); }
  try { m.setPointerCapture(ev.pointerId); } catch (e) { /* dito già alzato */ }
  va(ev); m.addEventListener('pointermove', va); m.addEventListener('pointerup', su); m.addEventListener('pointercancel', su);
});
document.addEventListener('keydown', function (ev) {
  var m = ev.target.closest && ev.target.closest('.manopola'), d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[ev.key]; if (!m || !d) return;
  ev.preventDefault(); var o = COM.man[m.dataset.man]; if (o.inizio) o.inizio(); giraManopola(m, o.val + d); if (o.fine) o.fine(o.val, true);
});

/* ---------- timer: manopola, oppure quanto manca ---------- */
function testaTimer() {
  if (V.timerFine) return '<div class="conto"><div class="conto-n" role="timer"></div><div class="conto-b"><i></i></div></div>';
  return manopola('timer', { min: 1, max: 90, val: limita(+S.imp.timerMin || 30, 1, 90), tacche: 46, nome: T('Timer'), sotto: 'min', dice: function (v) { return v + ' min'; } }) +
    '<button class="btn" style="width:100%;margin:10px 0 14px" data-a="timerAvvia">' + T('Avvia') + '</button>';
}
function segnaConto() {
  var c = $('#foglio .conto'); if (!c || !foglioAperto || !V.timerFine) { clearInterval(COM.conto); COM.conto = null; return; }
  var ms = Math.max(0, V.timerFine - Date.now()), s = Math.ceil(ms / 1000);
  if (!V.timerTot || V.timerTot < ms) V.timerTot = ms;
  giraCifre(c.firstChild, durata(s)); c.querySelector('.conto-b i').style.transform = 'scaleX(' + (1 - ms / V.timerTot) + ')';
}
function avviaTestaTimer() { segnaManopole($('#foglio')); clearInterval(COM.conto); COM.conto = null; if (V.timerFine) { COM.conto = setInterval(segnaConto, 1000); segnaConto(); } }
AZ.timerAvvia = function () { var v = COM.man.timer.val; S.imp.timerMin = v; salvaStato(); AZ.timerV({ dataset: { v: String(v) } }); };
(function () { var f0 = AZ.timerV; AZ.timerV = function (el) { V.timerTot = (+el.dataset.v || 0) * 60000; return f0.apply(this, arguments); }; })();
Lettore.on('timer', function () { if (foglioAperto && $('#foglio .conto')) chiudiFoglio(); });
Lettore.on('timerProlungato', function (d) { V.timerTot = (d.minuti || 0) * 60000; segnaConto(); });

/* ---------- equalizzatore: bassi e alti ---------- */
var EQ_MANI = { bassi: { b: 0, p: [1, 1, .75, .4] }, alti: { b: 9, p: [1, 1, .75, .4] } }; // banda di riferimento e peso delle vicine
function manopoleEq(g) {
  return '<div class="eq-man">' + ['bassi', 'alti'].map(function (k) {
    var e = EQ_MANI[k], base = null, da = 0, nome = T(k === 'bassi' ? 'Bassi' : 'Alti');
    return manopola(k, { min: -EQ_MAX, max: EQ_MAX, val: g[e.b], tacche: 25, nome: nome, sotto: nome, testo: eqEtichetta, dice: function (v) { return eqEtichetta(v) + ' dB'; },
      inizio: function () { base = eqDi(V.eq).g.slice(); da = base[e.b]; },
      cambia: function (v) {
        var n = base.slice(); e.p.forEach(function (p, i) { var j = Math.abs(e.b - i); n[j] = limita(Math.round(base[j] + (v - da) * p), -EQ_MAX, EQ_MAX); });
        eqMetti(V.eq, { on: true, g: n });
        document.querySelectorAll('#eq [data-eq]').forEach(function (x) { var y = n[+x.dataset.eq]; x.value = y; x.closest('label').querySelector('output').textContent = eqEtichetta(y); });
        $('#eq').classList.remove('spento'); $('#eq .c').setAttribute('d', eqTraccia(n));
      },
      fine: function (v, tasti) { render(); if (tasti) { var m = $('[data-man="' + k + '"]'); if (m) m.focus({ preventScroll: true }); } } });
  }).join('') + '</div>';
}
(function () { var f0 = render; render = function () { var r = f0.apply(this, arguments); segnaManopole(vista); return r; }; })();

/* ---------- striscia sotto l'ago ---------- */
var PX_S = 1.4; // pixel per secondo: lo schermo intero vale circa quattro minuti
function datiPunto() { // puntata, o capitolo dell'audiolibro
  if (S.radioOra || S.musicaOra) return null;
  if (S.libroOra) {
    var l = libroOra(), caps = l && capitoliLibro(l), c = l && caps[capIndice(l, caps)]; if (!c || c.f - c.t < 1) return null;
    return { dur: c.f - c.t, pos: l.pos.t - c.t, cap: [], segni: (l.segni || []).filter(function (g) { return g.i === c.i && g.t >= c.t && g.t <= c.f; }).map(function (g) { return g.t - c.t; }), nome: function () { return c.n; },
      vai: function (t) {
        var a = c.t + t; if (l.pos.i === c.i) { l.pos.t = a; Lettore.vai(a); } else vaiCapitolo(c.i, a);
        if (playing) return;
        inPartenza(); Lettore.stato().then(function (st) { if (st && st.id && String(st.id).split(':')[0] === l.id) Lettore.play(); else { l.pos.t = a; ascoltaLibro(l.id); } });
      } };
  }
  var e = S.corrente && puntata(S.corrente); if (!e || !e.dur) return null;
  return { dur: e.dur, pos: e.pos || 0, cap: (e.cap || []).map(function (c) { return c.t; }), segni: segnalibriDi(e.id).map(function (s) { return s.pos; }),
    nome: function (t) { var n = ''; (e.cap || []).forEach(function (c) { if (c.t <= t + .2) n = c.n; }); return n; },
    vai: function (t) {
      e.pos = t; capSaltato = 0; salvaPuntata(e);
      Lettore.stato().then(function (st) { if (st && st.id === e.id) { Lettore.vai(t); if (!playing) { inPartenza(); Lettore.play(); } } else { inPartenza(); prepara(e, true, t); } });
    } };
}
function disegnaPunto() {
  var p = COM.punto, c = $('.punto-s canvas'); if (!p || !c) return;
  var d = window.devicePixelRatio || 1, w = c.clientWidth, h = c.clientHeight, g = c.getContext('2d'), st = getComputedStyle(c), f = function (n) { return st.getPropertyValue(n).trim(); };
  if (c.width !== Math.round(w * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); }
  g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); g.lineCap = 'round'; g.lineWidth = 3; g.font = '700 11px system-ui, Roboto, sans-serif'; g.textAlign = 'center';
  var m = h / 2, a = Math.max(0, Math.floor((p.t - w / 2 / PX_S) / 5) * 5), b = Math.min(p.d.dur, p.t + w / 2 / PX_S), x = function (t) { return w / 2 + (t - p.t) * PX_S; }, ar = f('--arancio'), sp = f('--spento'), in2 = f('--ink2');
  for (var t = a; t <= b; t += 5) {
    var k = t % 60 === 0 ? 24 : t % 30 === 0 ? 15 : 8; g.strokeStyle = t <= p.t ? ar : sp; g.beginPath(); g.moveTo(x(t), m - k); g.lineTo(x(t), m + k); g.stroke();
    if (t % 60 === 0) { g.fillStyle = in2; g.fillText(durata(t), x(t), h - 4); }
  }
  // capitoli (rombo) e segnalibri (pallino) sopra la striscia
  g.fillStyle = f('--ink');
  p.d.cap.forEach(function (t) { var y = x(t); if (y < -8 || y > w + 8) return; g.beginPath(); g.moveTo(y, 3); g.lineTo(y + 5, 8); g.lineTo(y, 13); g.lineTo(y - 5, 8); g.fill(); });
  p.d.segni.forEach(function (t) { var y = x(t); if (y < -8 || y > w + 8) return; g.beginPath(); g.arc(y, 8, 4, 0, 7); g.fill(); });
}
function mettiPunto(t) {
  var p = COM.punto, s = $('.punto-s'); if (!p || !s) return; p.t = limita(t, 0, p.d.dur);
  var n = p.d.nome(p.t); $('#punto-t').textContent = durata(p.t); if ($('#punto-n').textContent !== n) $('#punto-n').textContent = n;
  s.setAttribute('aria-valuenow', Math.round(p.t)); s.setAttribute('aria-valuetext', durata(p.t)); disegnaPunto();
}
AZ.puntoScegli = function () {
  var d = datiPunto(); if (!d) return; COM.punto = { d: d, t: 0, g: 0 };
  apriFoglio('<h2>' + T('Vai a un punto') + '</h2><div class="punto-t" id="punto-t"></div><div class="punto-n" id="punto-n"></div>' +
    '<div class="punto-s" role="slider" tabindex="0" aria-label="' + T('Vai a un punto') + '" aria-valuemin="0" aria-valuemax="' + Math.round(d.dur) + '"><canvas></canvas><i></i></div>' +
    '<button class="btn" style="width:100%;margin-top:14px" data-a="puntoVai">' + I('play', 20) + T('Ascolta da qui') + '</button>');
  mettiPunto(d.pos);
};
AZ.puntoVai = function () { var p = COM.punto; if (!p) return; cancelAnimationFrame(p.g); COM.punto = null; chiudiFoglio(); p.d.vai(p.t); if (lettoreAperto()) renderLettore(); };
document.addEventListener('pointerdown', function (ev) {
  var s = ev.target.closest && ev.target.closest('.punto-s'), p = COM.punto; if (!s || !p || ev.button) return;
  cancelAnimationFrame(p.g); var x0 = ev.clientX, t0 = p.t, ult = x0, q = performance.now(), vel = 0;
  function mv(e) { var o = performance.now(), dt = Math.max(1, o - q); vel = vel * .6 + (e.clientX - ult) / dt * .4; ult = e.clientX; q = o; mettiPunto(t0 - (e.clientX - x0) / PX_S); }
  function su() {
    s.removeEventListener('pointermove', mv); s.removeEventListener('pointerup', su); s.removeEventListener('pointercancel', su);
    if (fermo() || performance.now() - q > 80) return; // dito fermo prima di alzarsi: niente scivolata
    var u = performance.now();
    p.g = requestAnimationFrame(function f(o) { if (COM.punto !== p) return; var dt = Math.max(0, Math.min(40, o - u)); u = o; mettiPunto(p.t - vel * dt / PX_S); vel *= Math.pow(.996, dt); if (Math.abs(vel) > .02 && p.t > 0 && p.t < p.d.dur) p.g = requestAnimationFrame(f); });
  }
  try { s.setPointerCapture(ev.pointerId); } catch (e) { /* dito già alzato */ }
  s.addEventListener('pointermove', mv); s.addEventListener('pointerup', su); s.addEventListener('pointercancel', su);
});
document.addEventListener('keydown', function (ev) {
  var d = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5 }[ev.key]; if (!d || !COM.punto || !ev.target.closest || !ev.target.closest('.punto-s')) return;
  ev.preventDefault(); mettiPunto(COM.punto.t + d);
});

/* ---------- testo che segue la voce ---------- */
/* il feed dà solo l'inizio e la fine della frase: il tempo si divide tra le parole secondo la loro lunghezza */
function parolaOra(g, fine, pos) {
  var p = g.x.split(' '), tot = 0, q = limita((pos - g.t) / Math.max(.5, fine - g.t), 0, 1), s = 0;
  p.forEach(function (x) { tot += x.length + 2; });
  for (var i = 0; i < p.length; i++) { s += p[i].length + 2; if (q * tot < s) return i; }
  return p.length - 1;
}
function segnaParole() {
  var e = S.corrente && puntata(S.corrente), seg = e && VTR.cache[e.id], b = $('.tr-testo p.ora');
  if (!e || !seg || !b || V.lt !== 'testo' || !lettoreAperto() || altroOra() || VTR.q) return;
  var i = +b.dataset.i, g = seg[i]; if (!g || g.t == null) return;
  if (!b.querySelector('.pa')) {
    document.querySelectorAll('.tr-testo .pa').forEach(function (x) { x.replaceWith(x.textContent); });
    var sm = b.querySelector('small'); b.innerHTML = (sm ? sm.outerHTML : '') + g.x.split(' ').map(function (x) { return '<span class="pa">' + esc(x) + '</span>'; }).join(' ');
  }
  var c = COM.parole, pos = e.pos; // l'app riceve il tempo una volta al secondo: in mezzo si conta con l'orologio
  if (!c || c.id !== e.id || c.pos !== e.pos) c = COM.parole = { id: e.id, pos: e.pos, da: performance.now() };
  if (playing && !inCarica) pos += Math.min(1.5, (performance.now() - c.da) / 1000 * velAttuale(e));
  var fine = g.f > g.t ? g.f : seg[i + 1] ? seg[i + 1].t : g.t + 5, k = parolaOra(g, fine, pos);
  b.querySelectorAll('.pa').forEach(function (x, j) { x.classList.toggle('detta', j < k); x.classList.toggle('dice', j === k); });
}
setInterval(function () { if (playing && V.lt === 'testo' && document.visibilityState === 'visible') segnaParole(); }, 150);
(function () { var f0 = tempoTesto; tempoTesto = function () { f0.apply(this, arguments); segnaParole(); }; })();
(function () { var f0 = collegaTesto; collegaTesto = function () { f0.apply(this, arguments); segnaParole(); }; })();

/* ---------- barre delle statistiche ---------- */
function toccaGiorno(box, i) {
  var l = box.querySelectorAll('.b'), et = box.querySelector('.stat-et');
  l.forEach(function (b, j) { var d = Math.abs(j - i); b.classList.toggle('su', j === i); b.querySelector('i').style.transform = i < 0 || d > 1 ? '' : 'scaleX(' + (d ? 1.08 : 1.25) + ')'; });
  box.classList.toggle('tocca', i >= 0); if (i < 0) return;
  et.textContent = l[i].dataset.t; et.style.left = limita(l[i].offsetLeft + l[i].offsetWidth / 2 - et.offsetWidth / 2, 0, box.clientWidth - et.offsetWidth) + 'px';
}
document.addEventListener('pointerdown', function (ev) {
  var box = ev.target.closest && ev.target.closest('.stat-barre'); if (!box) return;
  var ora = box.querySelector('.b.su'), n = box.querySelectorAll('.b'), mosso = false;
  function quale(e) { var r = box.getBoundingClientRect(); return limita(Math.floor((e.clientX - r.left) / r.width * n.length), 0, n.length - 1); }
  var primo = quale(ev), era = ora && n[primo] === ora;
  function mv(e) { var i = quale(e); if (i !== primo) mosso = true; toccaGiorno(box, i); }
  function su() { box.removeEventListener('pointermove', mv); box.removeEventListener('pointerup', su); box.removeEventListener('pointercancel', su); if (era && !mosso) toccaGiorno(box, -1); } // secondo tocco sullo stesso giorno: via
  toccaGiorno(box, primo); box.addEventListener('pointermove', mv); box.addEventListener('pointerup', su); box.addEventListener('pointercancel', su);
});
