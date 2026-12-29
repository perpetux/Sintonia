/* Tasti con un movimento proprio (2026-12-28, scelti da un campionario). Si muovono solo dopo un tocco o quando cambia qualcosa davvero:
   - scarica nel foglio della puntata: il tasto si riempie e mostra la percentuale, poi la spunta;
   - ascolta nella pagina del libro: il triangolo si apre nella pausa e la scritta lascia il posto alle barre;
   - cuore dei preferiti: scintille; campanella: oscilla quando la si accende e il numero delle Novità salta;
   - accessi: se qualcosa non va il tasto diventa rosso, scuote e propone di riprovare;
   - tema: interruttore giorno e notte, con "Auto" accanto.
   Con "Rimuovi animazioni" cambiano gli stati ma niente si muove. */
'use strict';
function anima(el, k, ms, o) { return el.animate(k, Object.assign({ duration: ms, easing: 'cubic-bezier(.2,.8,.2,1)' }, o)).finished.catch(function () {}); }

/* ---------- scarica: percentuale nel tasto ---------- */
// 0 da scaricare, 1 in corso, 2 appena finito, 3 file sul telefono
function statoDl(e) { return S.dl[e.id] ? 1 : e.file ? 3 : 0; }
function scrittaDl(e) { return S.dl[e.id] && S.dl[e.id].attesa && !S.dl[e.id].letti ? T('In attesa') : percDl(e) + '%'; }
function nomeDl(e) { var s = statoDl(e); return s === 1 ? T('Annulla') + ' · ' + scrittaDl(e) : T(s ? 'Elimina file' : 'Scarica'); }
function tastoScarica(e) {
  function strato(c) {
    return '<span class="str ' + c + '" aria-hidden="true"><span class="s0">' + I('scarica', 24) + T('Scarica') + '</span><span class="s1">' + I('x', 24) + '<span class="n">' + scrittaDl(e) + '</span></span>' +
      '<span class="s2">' + I('spunta', 24) + T('Fatto') + '</span><span class="s3">' + I('cestino', 24) + T('Elimina file') + '</span></span>';
  }
  return '<button class="per" data-a="dl" data-id="' + e.id + '" data-per="' + e.id + '" data-s="' + statoDl(e) + '" style="--p:' + percDl(e) + '" aria-label="' + esc(nomeDl(e)) + '">' + strato('l0') + strato('l1') + '</button>';
}
function aggiornaTastoDl(id) {
  var b = $('#foglio [data-per="' + id + '"]'), e = b && puntata(id); if (!e) return;
  var s = statoDl(e), prima = +b.dataset.s;
  b.setAttribute('aria-label', nomeDl(e));
  if (s === 1) { b.style.setProperty('--p', percDl(e)); b.querySelectorAll('.n').forEach(function (n) { n.textContent = scrittaDl(e); }); }
  if (s === 3 && prima === 2) return; // la spunta è in mostra: ci pensa il tempo qui sotto
  if (s === 3 && prima === 1) {
    b.dataset.s = 2;
    setTimeout(function () { if (b.isConnected && b.dataset.s === '2') b.dataset.s = statoDl(e); }, 1400);
  } else b.dataset.s = s;
}
Scarichi.on(function (d) { aggiornaTastoDl(d.id); }); // dopo dlEvento, che ha già cambiato lo stato
(function () {
  var f0 = AZ.dl;
  AZ.dl = function (el) { var r = f0.apply(this, arguments); aggiornaTastoDl(el.dataset.id); return r; };
})();

/* ---------- ascolta e barre ---------- */
function tastoAscolta(l, scritta) {
  // la pagina viene ridisegnata al tocco: il tasto nuovo parte da come si vedeva quello vecchio, poi cambia
  var c = $('.ply[data-id="' + l.id + '"]'), su = c ? c.classList.contains('si') : suonaLibro(l.id);
  if (su || su !== suonaLibro(l.id)) setTimeout(segnaAscolta, 0);
  return '<button class="btn ply' + (su ? ' si' : '') + '" data-a="libPlay" data-id="' + l.id + '" aria-label="' + esc(suonaLibro(l.id) ? T('Pausa') : scritta) + '" data-t="' + esc(scritta) + '">' +
    '<span class="ico" aria-hidden="true"><i></i><i></i></span><span class="lab" aria-hidden="true"><span class="tx">' + esc(scritta) + '</span><span class="bar">' +
    [.52, .74, .6, .88, .66, .8, .56].map(function (d, i) { return '<i style="--t:' + d + 's;animation-delay:-' + (i * .37 % 1).toFixed(2) + 's"></i>'; }).join('') + '</span></span></button>';
}
function segnaAscolta() {
  document.querySelectorAll('.ply').forEach(function (b) {
    var su = suonaLibro(b.dataset.id);
    b.style.setProperty('--c', Math.max(0, (b.querySelector('.lab').offsetWidth - b.querySelector('.bar').offsetWidth) / 2) + 'px');
    if (b.classList.contains('si') === su) return;
    void b.offsetWidth; b.classList.toggle('si', su); b.setAttribute('aria-label', su ? T('Pausa') : b.dataset.t);
  });
}
(function () { var f0 = aggiornaPlay; aggiornaPlay = function () { f0.apply(this, arguments); segnaAscolta(); }; })();

/* ---------- cuore: scintille ---------- */
(function () {
  function scintille(x, y) { // sopra la pagina: resta anche se la pagina viene ridisegnata
    var q = document.createElement('div'); q.className = 'scintille'; q.style.left = x + 'px'; q.style.top = y + 'px'; document.body.appendChild(q);
    for (var i = 0; i < 14; i++) (function (i) {
      var e = document.createElement('i'), pari = i % 2 === 0, a = (i - i % 2) / 14 * 6.283 + (pari ? 0 : .24), d = pari ? 24 : 19, g = pari ? 4.5 : 3;
      e.style.cssText = 'width:' + g + 'px;height:' + g + 'px;margin:' + -g / 2 + 'px;background:' + (pari ? 'var(--arancio)' : '#e9b23c'); q.appendChild(e);
      function tr(k, s) { return 'translate(' + Math.cos(a) * d * k + 'px,' + Math.sin(a) * d * k + 'px) scale(' + s + ')'; }
      anima(e, [{ transform: tr(.45, 0) }, { transform: tr(.85, 1), offset: .45 }, { transform: tr(1, 0) }], 480, { delay: 90, fill: 'both', easing: 'ease-out' });
    })(i);
    setTimeout(function () { q.remove(); }, 620);
  }
  [['prefCuore', function (id) { return podPref(id); }], ['radioCuore', function (id) { return preferita(id); }]].forEach(function (c) {
    var f0 = AZ[c[0]];
    AZ[c[0]] = function (el) {
      var id = el.dataset.id, prima = c[1](id), s = el.querySelector && el.querySelector('svg'), x = s && s.getBoundingClientRect(), r = f0.apply(this, arguments);
      if (!prima && c[1](id) && x && x.width && !fermo()) scintille(x.left + x.width / 2, x.top + x.height / 2);
      return r;
    };
  });
})();

/* ---------- campanella e numero ---------- */
function suonaCampanella(s) {
  if (!s || fermo()) return;
  function osc(e, f, rit) { anima(e, [0, 1, -.8, .58, -.38, .2, -.08, 0].map(function (k) { return { transform: 'rotate(' + k * f + 'deg)', easing: 'ease-in-out' }; }), 800, { easing: 'linear', delay: rit }); }
  s.style.transformOrigin = '50% 12%'; osc(s, 20, 0);
  var b = s.querySelectorAll('path')[1]; if (b) { b.style.transformBox = 'view-box'; b.style.transformOrigin = '12px 12px'; osc(b, -16, 50); }
}
/* numero che cresce: salta, e gira solo la cifra cambiata */
function saltaNumero(em, prima) {
  if (!em || fermo()) return;
  var ora = em.textContent, v = String(prima);
  anima(em, prima ? [{ transform: 'none' }, { transform: 'scale(1.22)' }, { transform: 'none' }] : [{ transform: 'scale(0)' }, { transform: 'scale(1.22)', offset: .6 }, { transform: 'none' }], 300, { easing: 'ease-out', composite: 'add' });
  if (!prima || v.length !== ora.length || !/^\d+$/.test(ora)) return;
  em.innerHTML = ora.split('').map(function (c) { return '<span class="cifra"><i>' + c + '</i></span>'; }).join('');
  Promise.all(ora.split('').map(function (c, i) {
    if (c === v[i]) return null;
    var q = em.children[i], a = document.createElement('i'), n = q.firstChild, h = q.offsetHeight; a.textContent = v[i]; q.appendChild(a);
    anima(a, [{ transform: 'none' }, { transform: 'translateY(' + -h + 'px)' }], 260, { fill: 'forwards' });
    return anima(n, [{ transform: 'translateY(' + h + 'px)' }, { transform: 'none' }], 260);
  })).then(function () { if (em.isConnected) em.textContent = ora; });
}

/* ---------- accessi: attesa ed errore nel tasto ---------- */
function tastoAttesa(b) { if (!b) return; clearTimeout(b._ko); b.classList.remove('ko'); b.innerHTML = Iattesa('piccola'); }
function tastoErrore(b, testo) {
  if (!b || !b.isConnected) return;
  function scrivi(t) { b.innerHTML = '<span>' + esc(t) + '</span>'; if (!fermo()) anima(b.firstChild, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], 200); }
  clearTimeout(b._ko); b.classList.add('ko'); scrivi(T('Riprova'));
  try { Sistema.vibra && Sistema.vibra(); } catch (e) { /* senza vibrazione */ }
  if (!fermo()) anima(b, [0, -7, 6, -5, 4, -2, 0].map(function (x) { return { transform: 'translateX(' + x + 'px)', easing: 'ease-in-out' }; }), 420, { easing: 'linear' });
  b._ko = setTimeout(function () { b.classList.remove('ko'); scrivi(testo); }, 2000);
}

/* ---------- tema: giorno e notte ---------- */
function temaScuroOra() { return document.documentElement.dataset.tema === 'scuro'; }
function rigaTema() {
  var a = temaScelto() === 'auto', s = temaScuroOra();
  return '<div class="voce">' + I('luna', 22) + '<span class="t">' + T('Tema') + '</span><button class="chip' + (a ? ' on' : '') + '" data-a="temaAuto" aria-pressed="' + a + '">' + T('Auto') + '</button>' +
    '<button class="gno' + (s ? ' si' : '') + '" data-a="temaNotte" role="switch" aria-checked="' + s + '" aria-label="' + T('Scuro') + '"><i class="notte"></i>' +
    '<svg class="ste" viewBox="0 0 44 36" aria-hidden="true"><path d="M8 3l1 3 3 1-3 1-1 3-1-3-3-1 3-1zM33 17l1.2 3.3 3.3 1.2-3.3 1.2L33 26l-1.2-3.3-3.3-1.2 3.3-1.2z"/><circle cx="21" cy="12" r="1.3"/><circle cx="15" cy="27" r="1.6"/><circle cx="35" cy="6" r="1.2"/></svg>' +
    '<svg class="nub" viewBox="0 0 62 32" aria-hidden="true"><g fill="#fff" opacity=".55"><circle cx="14" cy="24" r="10"/><circle cx="30" cy="17" r="11"/><circle cx="50" cy="11" r="13"/><path d="M8 20h54v14H8z"/></g><g fill="#fff"><circle cx="12" cy="30" r="8"/><circle cx="26" cy="26" r="9"/><circle cx="42" cy="23" r="10"/><circle cx="58" cy="18" r="11"/><path d="M12 27h50v8H12z"/></g></svg>' +
    '<span class="so"><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="20.5" fill="#dcdfe6"/><g fill="#a9b0bf"><circle cx="14" cy="14" r="5"/><circle cx="27" cy="23" r="4.2"/><circle cx="15" cy="28" r="2.8"/><circle cx="26" cy="11" r="1.8"/></g></svg></span></button></div>';
}
function segnaTema() { // senza ridisegnare la pagina, altrimenti l'interruttore non scorre
  var a = $('[data-a="temaAuto"]'), n = $('[data-a="temaNotte"]'); if (!a || !n) return;
  var au = temaScelto() === 'auto', s = temaScuroOra();
  a.classList.toggle('on', au); a.setAttribute('aria-pressed', au);
  n.classList.toggle('si', s); n.setAttribute('aria-checked', s);
}
Object.assign(AZ, {
  temaNotte: function () { cambiaTema(temaScuroOra() ? 'chiaro' : 'scuro'); },
  temaAuto: function () { cambiaTema(temaScelto() !== 'auto' ? 'auto' : temaScuroOra() ? 'scuro' : 'chiaro'); }
});
