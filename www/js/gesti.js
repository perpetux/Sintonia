/* Rifiniture del tatto: lettore che si chiude trascinandolo giù, mini lettore che si apre verso l'alto,
   colore preso dalla copertina. (Tira per aggiornare e la linea sotto l'intestazione sono stati tolti il
   2026-12-03: sull'emulatore rompevano la pressione lunga dopo uno scorrimento e facevano cadere il sistema.) Caricato dopo app.js. */
'use strict';

/* ---------- colore della copertina ---------- */
function tintaDi(img) { // tinta dominante, pesata sulla saturazione; null se l'immagine non si può leggere
  try {
    var c = document.createElement('canvas'), n = 20; c.width = c.height = n;
    var x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, n, n);
    var d = x.getImageData(0, 0, n, n).data, r = 0, g = 0, b = 0, tot = 0;
    for (var i = 0; i < d.length; i += 4) {
      var mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]);
      if (d[i + 3] < 128 || mx < 30 || mn > 235) continue; // niente nero, bianco e trasparente
      var p = .05 + (mx - mn) / 255;
      r += d[i] * p; g += d[i + 1] * p; b += d[i + 2] * p; tot += p;
    }
    if (!tot) return null;
    return [r, g, b].map(function (v) { return Math.round(v / tot); }).join(',');
  } catch (e) { return null; }
}
/* sfumatura del lettore e delle testate: --ta in alto, --tb in basso, sempre opache (le sfumature trasparenti a schermo intero
   facevano cadere il sistema grafico dell'emulatore). In alto la tinta è piena finché il testo ci si legge sopra (7:1) */
function lumT(c) { var x = c.map(function (v) { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * x[0] + .7152 * x[1] + .0722 * x[2]; }
function sfumaT(rgb) {
  var scuro = document.documentElement.dataset.tema === 'scuro', base = scuro ? [23, 21, 18] : [244, 239, 230], testo = lumT(scuro ? [241, 234, 221] : [31, 28, 24]);
  var t = rgb.split(',').map(Number), misto = function (q) { return t.map(function (v, i) { return Math.round(v * q + base[i] * (1 - q)); }); };
  var q = .66, a = misto(q), con = function () { var l = lumT(a); return (Math.max(l, testo) + .05) / (Math.min(l, testo) + .05); };
  while (q > .16 && con() < 7) a = misto(q -= .03);
  return ['rgb(' + a.join(',') + ')', 'rgb(' + misto(.12).join(',') + ')'];
}
function metti(el, rgb) {
  var s = rgb && sfumaT(rgb);
  if (s) { el.style.setProperty('--ta', s[0]); el.style.setProperty('--tb', s[1]); } else { el.style.removeProperty('--ta'); el.style.removeProperty('--tb'); }
}
var TINTE = {}; // indirizzo della copertina → 'r,g,b' (null: non si può leggere)
function tintaUrl(src, poi) {
  if (src in TINTE) { poi(TINTE[src]); return; }
  var im = new Image();
  if (/^https?:/.test(src) && src.indexOf(location.origin) !== 0) im.crossOrigin = 'anonymous'; // si legge solo se il sito lo permette
  im.referrerPolicy = 'no-referrer';
  im.onload = function () { poi(TINTE[src] = tintaDi(im)); };
  im.onerror = function () { poi(null); };
  im.src = src;
}
/* copertina senza immagine: il colore del riquadro */
function tintaCop(cop) { var m = cop && getComputedStyle(cop).backgroundColor.match(/[\d.]+/g); return m && m.length === 3 ? m.join(',') : null; }
/* colora el con la tinta di img; finché non si sa resta quella di prima, così tra un brano e l'altro il colore sfuma */
function colora(el, img, cop) {
  var n = el._tinta = (el._tinta || 0) + 1, src = img && !img.classList.contains('rotta') && img.getAttribute('src');
  if (!src) { metti(el, tintaCop(cop || img && img.parentNode)); return; }
  tintaUrl(src, function (t) {
    if (n !== el._tinta) return;
    if (t || img.complete && img.naturalWidth) { metti(el, t); return; }
    // l'immagine non è arrivata: ci può essere un ripiego (miniatura del video), altrimenti il riquadro colorato
    metti(el, tintaCop(img.parentNode));
    img.addEventListener('load', function () { if (n === el._tinta && img.getAttribute('src') !== src) colora(el, img); }, { once: true });
  });
}
/* testate di album, playlist e artista: la tinta sta sulla pagina, la prendono la barra in alto e la testata */
function tingiTestata() { var h = vista.querySelector('.pagina > .hero'), c = h && h.querySelector('.cop'); if (!c) return; h.parentNode.classList.add('con-hero'); colora(h.parentNode, c.querySelector('img'), c); }
/* il nome compare nella barra in alto quando quello grande è passato sotto */
function oltreTestata() {
  var b = vista.querySelector('.pagina > .hero b'), t = b && vista.querySelector('.testa-sotto');
  vista.classList.toggle('oltre', !!t && b.getBoundingClientRect().bottom < t.getBoundingClientRect().bottom);
}
(function () {
  var render0 = render;
  render = function () { render0.apply(this, arguments); tingiTestata(); oltreTestata(); };
  vista.addEventListener('scroll', oltreTestata, { passive: true });
  vista.addEventListener('load', function (e) { if (e.target.closest && e.target.closest('.hero')) tingiTestata(); }, true); // copertina arrivata dopo
})();

/* ---------- lettore: si trascina giù per chiuderlo ---------- */
(function () {
  var el = $('#lettore'), g = null;
  el.addEventListener('touchstart', function (e) {
    g = null;
    if (e.touches.length !== 1 || e.target.closest('.lt-barra')) return;
    var corpo = e.target.closest('.lt-corpo');
    if (corpo && corpo.scrollTop > 0) return;
    g = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now(), dy: 0, via: false };
  }, { passive: true });
  el.addEventListener('touchmove', function (e) {
    if (!g) return;
    var dx = e.touches[0].clientX - g.x, dy = e.touches[0].clientY - g.y;
    if (!g.via) {
      if (dy < -8 || Math.abs(dx) > 12 && Math.abs(dx) > dy) { g = null; return; }
      if (dy < 10) return;
      g.via = true; g.y += 10; el.classList.add('trascina');
    }
    if (e.cancelable) e.preventDefault();
    g.dy = Math.max(0, e.touches[0].clientY - g.y);
    el.style.transform = 'translateY(' + g.dy + 'px)';
  }, { passive: false });
  function fine(e) {
    // con un colpo veloce l'ultimo tratto del dito arriva solo al rilascio
    var t = e && e.type === 'touchend' && e.changedTouches && e.changedTouches[0];
    if (g && t) {
      var dx = t.clientX - g.x, dy = t.clientY - g.y;
      if (!g.via && dy >= 40 && Math.abs(dx) < dy) { g.via = true; g.y += 10; }
      if (g.via) g.dy = Math.max(g.dy, t.clientY - g.y);
    }
    if (!g || !g.via) { g = null; return; }
    var chiude = g.dy > 140 || g.dy > 40 && g.dy / (Date.now() - g.t) > .5;
    g = null; sopprimiFino = Date.now() + 250;
    el.classList.remove('trascina');
    if (!chiude) { el.style.transform = ''; return; }
    chiudiStrato('lettore').then(function () { el.style.transform = ''; });
  }
  el.addEventListener('touchend', fine);
  el.addEventListener('touchcancel', fine);
})();

/* ---------- mini lettore: verso l'alto apre ---------- */
(function () {
  var y0 = null;
  $('#mini').addEventListener('touchstart', function (e) { y0 = e.touches.length === 1 ? e.touches[0].clientY : null; }, { passive: true });
  $('#mini').addEventListener('touchmove', function (e) {
    if (y0 == null || e.touches[0].clientY - y0 > -28) return;
    y0 = null; sopprimiFino = Date.now() + 250;
    if (!lettoreAperto()) AZ.apriLettore();
  }, { passive: true });
})();
