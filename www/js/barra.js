/* Barra in basso e titolo (2026-12-27, scelti da un campionario di effetti):
   - scheda aperta: il bordo della barra fa una collina, che si abbassa e si rialza sotto la scheda toccata, e il nome prende il posto dell'icona;
   - scorrendo in giù la barra si abbassa (di 22 px), scorrendo in su torna; il titolo della pagina si riduce;
   - scorrendo di lato sulla barra si passa alla sezione accanto (Podcast, Audiolibri, Radio, Musica): si arriva col pollice
     destro senza toccare l'angolo sinistro. Il secondo tocco e la pressione lunga sulla libreria restano;
   - pressione lunga sulle altre schede: scorciatoie;
   - campanella delle Novità che suona quando il numero cresce; interruttori che scorrono; cifre delle statistiche che rotolano. */
'use strict';
var SEZIONI = ['podcast', 'libri', 'radio', 'musica'];
(function () {
  var nav = $('#schede'), CURVA = 'cubic-bezier(.2,.8,.2,1)', SALTO = 'cubic-bezier(.3,1.4,.5,1)';

  /* ---------- barra che si abbassa e titolo che si riduce ---------- */
  var ALZA = 22, SOGLIA = 28, yPrima = 0, somma = 0;
  function bassa(si) {
    if (nav.classList.contains('bassa') === si) return;
    somma = 0; nav.classList.toggle('bassa', si); // l'altezza cambia una volta sola, poi si muove solo con transform
    if (fermo()) return;
    [$('#azsel'), $('#mini'), nav].forEach(function (el) { el.animate([{ transform: 'translateY(' + (si ? -ALZA : ALZA) + 'px)' }, { transform: 'none' }], { duration: 240, easing: CURVA }); });
  }
  function alto() { yPrima = vista.scrollTop; somma = 0; bassa(false); vista.classList.toggle('sceso', yPrima > 24); }
  vista.addEventListener('scroll', function () {
    var y = vista.scrollTop, d = y - yPrima; yPrima = y;
    vista.classList.toggle('sceso', y > (vista.classList.contains('sceso') ? 8 : 24));
    if (V.sel || V.selEp || V.riordina) { bassa(false); return; }
    if (y < 8) { bassa(false); return; }
    if (!d || Math.abs(d) > vista.clientHeight) return; // salto del programma, non del dito
    somma = somma && somma > 0 !== d > 0 ? d : somma + d;
    // la soglia supera l'altezza guadagnata: in fondo alla pagina la barra non va avanti e indietro da sola
    if (somma > SOGLIA && vista.scrollHeight - vista.clientHeight > 160) bassa(true); else if (somma < -SOGLIA) bassa(false);
  }, { passive: true });

  /* ---------- collina e campanella ---------- */
  var pagina = '', novita = null, base = renderSchede;
  // Cambiando sezione la collina non scorre: si abbassa dov'era mentre un'altra si alza sotto quella toccata.
  function passaCollina(nav, a) {
    var da = parseFloat(nav.style.getPropertyValue('--col-x'));
    if (fermo() || isNaN(da) || Math.abs(a - da) < 20) return;
    var alta = new DOMMatrix(getComputedStyle(nav, '::before').transform).d, via = document.createElement('i');
    via.className = 'collina-via'; via.style.setProperty('--col-x', da + 'px'); nav.appendChild(via);
    function muovi(el, x, h0, h1, tempo) {
      return ['::before', '::after'].map(function (p) {
        var t = 'translateX(' + (x - 65) + 'px) scaleY(';
        return el.animate([{ transform: t + h0 + ')' }, { transform: t + h1 + ')' }], Object.assign({ pseudoElement: p }, tempo));
      });
    }
    muovi(via, da, alta, 0, { duration: 130, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'forwards' })[1].onfinish = function () { via.remove(); };
    (nav._collina || []).forEach(function (x) { x.cancel(); });
    nav._collina = muovi(nav, a, 0, 1, { duration: 300, delay: 70, easing: 'cubic-bezier(.3,1.5,.5,1)', fill: 'backwards' });
  }
  // Schermi stretti e nomi lunghi: la prima scheda (quadratini e nome) prende il posto che le serve per non toccare
  // l'icona accanto. Vale anche quando non è aperta, così le icone non si spostano cambiando scheda.
  function posto(nav) {
    var b = nav.querySelector('button.sez'), l = nav.querySelectorAll('button'), s = b && b.querySelector('span'), n = l.length - 1;
    if (!b || n < 1) return;
    b.style.flex = '';
    var tot = 0; l.forEach(function (x) { tot += x.offsetWidth; });
    var w = (Math.min(116, s.offsetWidth) + 25 - tot / (2 * n)) / (1 - 1 / (2 * n));
    if (w > tot / l.length) b.style.flex = '0 0 ' + Math.ceil(w) + 'px';
  }
  function centroDi(b) { return b.offsetLeft + b.offsetWidth / 2; }
  // larghezza massima del nome: fino alle icone vicine, con un po' d'aria
  function spazio(b) {
    if (b.classList.contains('sez')) return 116;
    return [b.previousElementSibling, b.nextElementSibling].reduce(function (m, x) {
      return x && x.tagName === 'BUTTON' ? Math.min(m, 2 * (Math.abs(centroDi(x) - centroDi(b)) - 17)) : m;
    }, 116);
  }
  // Il nome della sezione aperta sta al centro della collina; se toccherebbe il bordo dello schermo si spostano tutti e due.
  function collina(nav, su, nome, cambia) {
    var prima = nav.classList.contains('con-collina');
    nav.classList.toggle('con-collina', !!su);
    if (!su || !su.offsetWidth) return;
    nome.style.fontSize = '';
    var max = spazio(su);
    if (nome.offsetWidth > max) nome.style.fontSize = Math.floor(parseFloat(getComputedStyle(nome).fontSize) * max / nome.offsetWidth * 10) / 10 + 'px';
    var centro = su.offsetLeft + su.offsetWidth / 2, mezzo = nome.offsetWidth / 2 + 10;
    var x = Math.max(mezzo, Math.min(nav.clientWidth - mezzo, centro));
    su.style.setProperty('--col-dx', x - centro + 'px');
    if (!prima) nav.classList.add('ferma');
    if (prima && cambia) passaCollina(nav, x);
    nav.style.setProperty('--col-x', x + 'px');
    if (!prima) { void nav.offsetWidth; nav.classList.remove('ferma'); }
  }
  function posa(cambia) { posto(nav); var b = nav.querySelector('button.on'); collina(nav, b, b && b.querySelector('span'), cambia === true); }
  // I quadratini si accendono uno dopo l'altro all'apertura e a ogni cambio di sezione; se la barra viene ridisegnata nel mezzo riprendono da lì.
  var accesi = 0, sezPrima = null;
  function accendi() {
    if (fermo()) return;
    var passato = performance.now() - accesi;
    nav.querySelectorAll('.sez-q i').forEach(function (q, i) {
      q.animate([{}, { background: 'var(--segno)', opacity: 1, transform: 'scale(1.3)', offset: .4 }, {}], { duration: 420, delay: i * 110, easing: 'ease-out' }).currentTime = passato;
    });
  }
  function daAccendere(tra) { accesi = performance.now() + (fermo() ? 0 : tra); accendi(); }
  function posti() { var o = {}; nav.querySelectorAll('button').forEach(function (b) { o[b.dataset.v] = { x: b.offsetLeft, on: b.classList.contains('on') }; }); return o; }
  renderSchede = function () {
    var prima = posti(); base.apply(this, arguments); posa(true);
    // la barra è stata ridisegnata: il nome nuovo sale mentre la sua icona esce, e sulla scheda di prima il contrario
    if (!fermo()) nav.querySelectorAll('button').forEach(function (b) {
      var p = prima[b.dataset.v], on = b.classList.contains('on'); if (!p) return;
      if (p.x !== b.offsetLeft) b.animate([{ transform: 'translateX(' + (p.x - b.offsetLeft) + 'px)' }, { transform: 'none' }], { duration: 300, easing: CURVA });
      if (on === p.on) return;
      var via = 'translate(calc(-50% + var(--col-dx, 0px)), calc(-50% + 26px)) scale(.7)', icona = b.querySelector('.ic'), tempo = { duration: 300, delay: on ? 50 : 0, easing: SALTO, fill: 'backwards' };
      if (on) {
        b.querySelector('span').animate([{ transform: via, opacity: 0, offset: 0 }, { opacity: 1, offset: .5 }], tempo);
        var num = b.querySelector('em'); if (num) num.animate([{ transform: 'translate(-50%, 14px)', opacity: 0, offset: 0 }, { opacity: 1, offset: .6 }], tempo);
        icona.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(-26px)', opacity: 0 }], { duration: 200, easing: CURVA });
      } else icona.animate([{ transform: 'translateY(-26px)', opacity: 0, offset: 0 }, { opacity: 1, offset: .5 }], tempo);
    });
    if (sezPrima !== null && sezPrima !== S.imp.sezione) daAccendere(260); else if (performance.now() - accesi < 800) accendi();
    sezPrima = S.imp.sezione;
    var top = V.pila[V.pila.length - 1], ora = V.scheda + '|' + S.imp.sezione + '|' + V.pila.length + '|' + (top ? top.tipo + top.id : '');
    if (ora !== pagina) { pagina = ora; requestAnimationFrame(alto); }
    var n = tutteNuove().length, c = nav.querySelector('[data-v="novita"] svg');
    if (novita !== null && n > novita) { suonaCampanella(c); saltaNumero(nav.querySelector('[data-v="novita"] em'), novita); }
    novita = n;
  };
  window.addEventListener('resize', posa);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { posa(); });
  setTimeout(function () { daAccendere(0); }, 900);

  /* ---------- scorrere di lato sulla barra: sezione accanto ---------- */
  var g = null;
  function vibra() { try { Sistema.vibra && Sistema.vibra(); } catch (e) { /* senza vibrazione */ } }
  nav.addEventListener('pointerdown', function (ev) { g = { x: ev.clientX, y: ev.clientY }; });
  window.addEventListener('pointermove', function (ev) {
    if (!g) return;
    var dx = ev.clientX - g.x, dy = Math.abs(ev.clientY - g.y);
    if (dy > 40) { g = null; return; }
    if (Math.abs(dx) < 56 || Math.abs(dx) < dy * 1.5) return;
    g = null; sopprimiFino = Date.now() + 350;
    if (foglioAperto) return;
    var i = (SEZIONI.indexOf(S.imp.sezione) + (dx < 0 ? 1 : -1) + SEZIONI.length) % SEZIONI.length;
    vibra(); AZ.vaiSezione({ dataset: { v: SEZIONI[i] } });
    if (!fermo()) nav.querySelectorAll('button').forEach(function (b) { b.animate([{ transform: 'translateX(' + (dx < 0 ? 28 : -28) + 'px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 220, easing: CURVA }); });
  });
  ['pointerup', 'pointercancel'].forEach(function (n) { window.addEventListener(n, function () { g = null; }); });

  /* ---------- pressione lunga: scorciatoie della scheda ---------- */
  function scorciatoie(v) {
    var altro = [['statistiche', 'grafico', 'Statistiche']];
    if (S.imp.sezione === 'podcast') altro.push(['segnalibri', 'segnalibro', 'Segnalibri'], ['playlist', 'playlist', 'Playlist']);
    return { novita: [['aggiornaTutti', 'aggiorna', 'Aggiorna i podcast']].concat(tutteNuove().length ? [['viaNovTutte', 'novita', 'Togli tutte da Novità'], ['archiviaTutte', 'archivia', 'Archivia tutte']] : []),
      coda: (S.coda.length > 1 ? [['mischia', 'mischia', 'Mescola']] : []).concat([['playlist', 'playlist', 'Playlist']], S.coda.length ? [['svuotaCoda', 'cestino', 'Svuota']] : []),
      download: (S.coda.length ? [['scaricaCoda', 'scarica', 'Scarica la coda']] : []).concat([['regoleDl', 'impost', 'Regole dei download']]),
      altro: altro }[v];
  }
  var t = null, x0 = 0, y0 = 0, scattato = false;
  function via() { clearTimeout(t); t = null; }
  nav.addEventListener('pointerdown', function (ev) {
    var b = ev.target.closest('button[data-v]'), l = b && b.dataset.v !== 'libreria' && scorciatoie(b.dataset.v); if (!l) return;
    x0 = ev.clientX; y0 = ev.clientY; scattato = false; via();
    t = setTimeout(function () {
      t = null; g = null; scattato = true; sopprimiFino = Date.now() + 5000; vibra();
      apriFoglio('<h2>' + b.querySelector('span').textContent + '</h2><div class="menu-v">' + l.map(function (x) { return '<button data-a="scorciatoia" data-x="' + x[0] + '">' + I(x[1], 22) + T(x[2]) + '</button>'; }).join('') + '</div>');
    }, 420);
  });
  window.addEventListener('pointermove', function (ev) { if (t && Math.abs(ev.clientX - x0) + Math.abs(ev.clientY - y0) > 12) via(); });
  ['pointerup', 'pointercancel', 'touchend', 'touchcancel'].forEach(function (n) {
    window.addEventListener(n, function () { via(); if (scattato) { scattato = false; sopprimiFino = Date.now() + 300; } }, true);
  });
  AZ.scorciatoia = function (el) { var a = el.dataset.x; chiudiFoglio().then(function () { AZ[a]({ dataset: {} }); }); };

  /* ---------- interruttori: la pagina si ridisegna, quindi il pallino riparte da dove era ---------- */
  window.addEventListener('click', function (ev) {
    var b = ev.target.closest && ev.target.closest('button[data-a]'), i = b && b.querySelector('.int'); if (!i || fermo()) return;
    var dati = Object.assign({}, b.dataset), era = i.classList.contains('on'), giri = 0;
    (function guarda() {
      var n = Array.prototype.find.call(document.querySelectorAll('button[data-a="' + dati.a + '"]'), function (x) { for (var k in dati) if (x.dataset[k] !== dati[k]) return false; return x.querySelector('.int'); });
      var q = n && n.querySelector('.int'), on = q && q.classList.contains('on');
      if (q && on !== era) { if (q !== i) q.animate([{ transform: 'translateX(' + (on ? -18 : 18) + 'px)' }, { transform: 'none' }], { duration: 200, easing: CURVA, pseudoElement: '::after' }); return; }
      if (giri++ < 20) requestAnimationFrame(guarda);
    })();
  }, true);

  /* ---------- statistiche: le cifre rotolano fino al valore, poi torna il testo normale ---------- */
  window.rotola = function (el) {
    var testo = el.textContent; if (fermo() || !/\d/.test(testo)) return;
    el.setAttribute('aria-label', testo);
    el.innerHTML = testo.split('').map(function (c) { return /\d/.test(c) ? '<span class="rot"><i>' + '0123456789'.slice(0, +c + 1).split('').join('<br>') + '</i></span>' : esc(c); }).join('');
    el.querySelectorAll('.rot i').forEach(function (i) { i.animate([{ transform: 'none' }, { transform: 'translateY(calc(-100% + 1lh))' }], { duration: 340, easing: CURVA, fill: 'forwards' }); });
    setTimeout(function () { if (el.isConnected) { el.textContent = testo; el.removeAttribute('aria-label'); } }, 360);
  };
  var apri0 = apri;
  apri = function (p) { var r = apri0.apply(this, arguments); if (p && p.tipo === 'statistiche') vista.querySelectorAll('.stat-big b, .stat-due b').forEach(rotola); return r; };
})();
