/* Piccoli movimenti dell'interfaccia (2026-12-27), tutti sotto i 350 ms e solo come risposta a un tocco:
   - icone che cambiano dopo un tocco (play/pausa, cuore, + / ✓, scarica): la vecchia sfuma nella nuova, con uno scatto se è un sì;
   - segnalibro che si riempie, freccia di aggiornamento che gira, coperchio del cestino che si alza sotto il dito;
   - copertina che vola dal mini lettore al lettore e ritorno;
   - sagome grigie al posto della rotella dove arriva un elenco.
   Con "Rimuovi animazioni" di Android non si muove niente. */
'use strict';
function fermo() { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }

/* ---------- cambio di sezione: il riquadro toccato si allarga e scopre la sezione aperta ----------
   Il browser fotografa la schermata di prima (foglio compreso) e la nuova si vede dal riquadro che cresce.
   Dove manca (WebView vecchie) o con le animazioni tolte la schermata cambia e basta. */
function scopri(da, cambia) {
  if (fermo() || !document.startViewTransition) return cambia();
  var q = da.getBoundingClientRect(), radice = document.documentElement, t;
  da.style.viewTransitionName = 'riquadro'; radice.classList.add('scopre');
  function fine() { da.style.viewTransitionName = ''; radice.classList.remove('scopre'); }
  t = document.startViewTransition(function () { da.style.viewTransitionName = ''; return cambia(); });
  t.ready.then(function () {
    function m(k, o, p) { radice.animate(k, Object.assign({ fill: 'both', pseudoElement: p }, o)); }
    m([{ clipPath: 'inset(' + [q.top, innerWidth - q.right, innerHeight - q.bottom, q.left].map(function (x) { return Math.max(0, x) + 'px'; }).join(' ') + ' round 20px)' },
      { clipPath: 'inset(0px 0px 0px 0px round 0px)' }], { duration: 380, easing: 'cubic-bezier(.3,.1,.1,1)' }, '::view-transition-new(root)');
    m([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(1.12)' }], { duration: 200, easing: 'ease-out' }, '::view-transition-old(riquadro)');
  }).catch(function () {});
  return t.finished.then(fine, fine);
}

/* ---------- sagome di caricamento ---------- */
function sagomeRighe(n) {
  var h = ''; for (var i = 0; i < (n || 7); i++) h += '<div class="riga"><div class="c"></div><div class="t"><i style="width:' + [62, 48, 71, 55][i % 4] + '%"></i><i style="width:' + [34, 41, 28][i % 3] + '%"></i></div></div>';
  return '<div class="sag" aria-busy="true">' + h + '</div>';
}
function sagomeFile(n) {
  var c = '<div class="q"><div></div><i style="width:80%"></i><i style="width:55%"></i></div>', h = '';
  for (var i = 0; i < (n || 2); i++) h += '<div class="scaff"><i class="tit"></i><div class="fila">' + c + c + c + '</div></div>';
  return '<div class="sag" aria-busy="true">' + h + '</div>';
}

/* ---------- icone che cambiano dopo un tocco ---------- */
(function () {
  var DURA = 260, SI = { cuorePieno: 1, spunta: 1, scaricata: 1 }, r = null, oss = null, fine = null;
  function stato(b) { var s = b.querySelector('svg.ic'), g = s && s.querySelector('.ico-viene'); return { n: s ? s.dataset.n || '' : b.querySelector('.carica') ? 'carica' : '', svg: s ? (g || s).innerHTML : '', on: b.classList.contains('on') }; }
  function stesso(b) { for (var k in r.dati) if (b.dataset[k] !== r.dati[k]) return false; return true; }
  function guarda() {
    if (!r) return;
    var b = Array.prototype.find.call(r.dove.querySelectorAll('[data-a="' + r.dati.a + '"]'), stesso); if (!b) return;
    var s = b.querySelector('svg.ic'), x = s && s.querySelector('.ico-viene') ? null : stato(b), ora = Date.now();
    if (!x) return; // è già in movimento
    if (x.n !== r.st.n || x.on && !r.st.on) { r.via = x.n !== r.st.n ? r.st.svg : ''; r.gira = r.st.n === 'piu'; r.si = !!SI[x.n] || x.on && !r.st.on; r.t0 = ora; r.st = x; }
    else r.st.on = x.on;
    if (!s || !r.t0 || ora - r.t0 >= DURA) return;
    // l'icona può essere ridisegnata a metà: il movimento riprende da dove era
    var rit = 'style="animation-delay:-' + (ora - r.t0) + 'ms"';
    s.innerHTML = (r.via ? '<g class="ico-via' + (r.gira ? ' gira' : '') + '" ' + rit + '>' + r.via + '</g>' : '') + '<g class="ico-viene' + (r.si ? ' si' : '') + '" ' + rit + '>' + x.svg + '</g>';
    setTimeout(function () { if (s.isConnected && s.querySelector('.ico-viene')) s.innerHTML = x.svg; }, DURA - (ora - r.t0) + 60);
  }
  function smetti() { if (oss) oss.disconnect(); r = null; }
  window.addEventListener('click', function (ev) { // su window: prima del gestore dei tocchi di app.js, che ridisegna subito
    var b = ev.target.closest && ev.target.closest('button[data-a]'), dove = b && b.closest('#lettore, #mini, #vista, #cartella');
    if (!dove || fermo() || b.dataset.a === 'campanello') return; // la campanella oscilla da sé (tasti.js)
    var st = stato(b); if (!st.n) return;
    smetti(); clearTimeout(fine);
    r = { dati: Object.assign({}, b.dataset), dove: dove, st: st, t0: 0 };
    oss = oss || new MutationObserver(guarda);
    oss.observe(dove, { childList: true, subtree: true });
    fine = setTimeout(smetti, /^(pp|playEp|radioPlay)$/.test(b.dataset.a) ? 6000 : 1500); // la rotella può durare qualche secondo
  }, true);
})();

/* ---------- segnalibro: si riempie per un attimo quando il segno è stato messo davvero ---------- */
(function () {
  var tempo = null;
  function riempi(a) {
    var s = $('#lettore [data-a="' + a + '"] svg'); if (!s) return;
    s.classList.remove('segnato'); void s.getBoundingClientRect(); s.classList.add('segnato');
    clearTimeout(tempo); tempo = setTimeout(function () { var x = $('#lettore svg.segnato'); if (x) x.classList.remove('segnato'); }, 900);
  }
  function quanti(a) { var l = a === 'libSegna' && libroOra(); return a === 'libSegna' ? l && l.segni ? l.segni.length : 0 : S.segnalibri.length; }
  ['segnalibro', 'libSegna'].forEach(function (a) {
    var f0 = AZ[a]; if (!f0) return;
    AZ[a] = function () { var n = quanti(a), r = f0.apply(this, arguments); if (quanti(a) > n) riempi(a); return r; };
  });
})();

/* ---------- copertina: dal mini lettore al lettore e ritorno ---------- */
(function () {
  var volo = null;
  function atterra() { if (!volo) return; var v = volo; volo = null; clearTimeout(v.t); v.el.remove(); document.body.classList.remove('cop-vola'); }
  function rett(el) { var x = el && el.getBoundingClientRect(); return x && x.width > 0 && x.height > 0 ? x : null; }
  function vola(cop, da, a) { // la copia ha la misura del lettore e si muove solo con transform
    atterra();
    var gr = da.width > a.width ? da : a, el = document.createElement('div');
    var tr = function (q) { return 'translate(' + q.left + 'px,' + q.top + 'px) scale(' + q.width / gr.width + ')'; };
    el.className = 'cop-volo'; el.style.width = el.style.height = gr.width + 'px'; el.style.transform = tr(a);
    el.appendChild(cop.cloneNode(true)); document.body.appendChild(el); document.body.classList.add('cop-vola');
    el.animate([{ transform: tr(da) }, { transform: tr(a) }], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' });
    volo = { el: el, t: setTimeout(atterra, 320) };
  }
  var apri0 = AZ.apriLettore;
  AZ.apriLettore = function () {
    var lt = $('#lettore'), cop = $('#mini .c > *'), da = !lt.classList.contains('aperto') && !fermo() && rett(cop);
    apri0.apply(this, arguments);
    var c = $('#lettore .lt-cop'); if (!da || !c || !c.offsetWidth) return;
    // posto finale: il lettore sta ancora salendo, quindi si conta dalla sua posizione aperta
    var k = lt.classList.contains('ferma') ? .9 : 1, w = c.offsetWidth * k, m = (c.offsetWidth - w) / 2;
    vola(cop, da, { left: lt.getBoundingClientRect().left + c.offsetLeft + m, top: c.offsetTop + m, width: w });
  };
  window.copertinaGiu = function () { // chiamata da popstate, un attimo prima di chiudere
    var lt = $('#lettore'), c = $('#lettore .lt-cop > *'), a = rett($('#mini .c > *')), da = rett(c);
    if (fermo() || !a || !da || !lt.classList.contains('aperto') || Math.abs(lt.getBoundingClientRect().top) > 4) { atterra(); return; } // trascinato via col dito: scende già da sé
    vola(c, da, a);
  };
})();

/* ---------- copertina: dalla griglia o dall'elenco alla pagina del podcast o del libro, e ritorno ----------
   Vola una copia; quelle vere restano nascoste fino all'arrivo. Se una delle due non si vede si torna al passaggio di sempre. */
(function () {
  var DURA = 320, volo = null, partita = null;
  function atterra() { if (!volo) return; var v = volo; volo = null; clearTimeout(v.t); v.el.remove(); if (v.cel) v.cel.style.visibility = ''; document.body.classList.remove('cop-vola-p'); }
  function rett(el) { var r = el && el.getBoundingClientRect(); return r && r.width > 8 && r.height > 8 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth ? r : null; }
  function dentro(el) { return el && (el.matches('.cop') ? el : el.querySelector('.cop')); }
  function inPagina() { return dentro(vista.querySelector('.scheda-p > .c, .pl-cop')); }
  function raggio(el) { return parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0; }
  function vola(copia, da, a, r0, r1, cel) {
    atterra();
    var el = document.createElement('div'), gr = da.width > a.width ? da : a;
    var tr = function (q) { return 'translate(' + q.left + 'px,' + q.top + 'px) scale(' + q.width / gr.width + ',' + q.height / gr.height + ')'; };
    el.className = 'cop-volo'; el.style.width = gr.width + 'px'; el.style.height = gr.height + 'px'; el.style.transform = tr(a);
    el.appendChild(copia); document.body.appendChild(el);
    if (cel) cel.style.visibility = 'hidden'; else document.body.classList.add('cop-vola-p');
    var o = { duration: DURA, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'both' };
    el.animate([{ transform: tr(da) }, { transform: tr(a) }], o);
    copia.animate([{ borderRadius: r0 * gr.width / da.width + 'px' }, { borderRadius: r1 * gr.width / a.width + 'px' }], o); // lo stesso angolo visto alle due misure
    volo = { el: el, cel: cel, t: setTimeout(atterra, DURA) };
  }
  function copiaDi(c) { var k = c.cloneNode(true); k.style.margin = '0'; k.style.width = k.style.height = '100%'; k.style.position = 'static'; return k; }
  function simili(a, b) { return Math.abs(a.width / a.height - b.width / b.height) < .12; }
  function ricorda(nome, tipo) {
    var f = AZ[nome]; if (!f) return;
    AZ[nome] = function (el) {
      var c = el && el.nodeType && !fermo() && dentro(el), r = rett(c);
      partita = r ? { tipo: tipo, id: el.dataset.id, r: r, raggio: raggio(c), copia: copiaDi(c), t: Date.now() } : null;
      return f.apply(this, arguments);
    };
  }
  ricorda('apriPod', 'podcast'); ricorda('libPagina', 'libroL');
  var apri0 = apri, torna0 = tornaPagina;
  apri = function (p) {
    var x = partita; partita = null; atterra();
    apri0.apply(this, arguments);
    if (!x || !p || p.tipo !== x.tipo || p.id !== x.id || Date.now() - x.t > 900) return; // dalla cartella si aspetta che si chiuda
    var pag = vista.querySelector('.pagina'), c = inPagina(); if (!pag || !c) return;
    pag.classList.remove('anim-avanti'); // tolta prima di misurare: scivolando la pagina è spostata
    var a = rett(c); if (!a || !simili(a, x.r)) { pag.classList.add('anim-avanti'); return; }
    pag.classList.add('anim-copre'); vola(x.copia, x.r, a, x.raggio, raggio(c));
  };
  tornaPagina = function () {
    var p = V.pila[V.pila.length - 1], c = p && (p.tipo === 'podcast' || p.tipo === 'libroL') && !fermo() && inPagina(), da = rett(c);
    if (da && da.top < -da.height / 3) da = null;
    var copia = da && copiaDi(c), r0 = da && raggio(c); atterra();
    torna0.apply(this, arguments);
    if (!da) return;
    var pag = vista.querySelector('.pagina'), scivola = pag && pag.classList.contains('anim-indietro'); if (scivola) pag.classList.remove('anim-indietro');
    var cel = [].slice.call(vista.querySelectorAll('[data-a="' + (p.tipo === 'podcast' ? 'apriPod' : 'libPagina') + '"]')).filter(function (e) { return e.dataset.id === p.id; })
      .map(dentro).filter(function (e) { var r = rett(e); return r && simili(r, da); })[0];
    if (cel) { if (scivola) pag.classList.add('anim-copre'); vola(copia, da, rett(cel), r0, raggio(cel), cel); }
    else if (scivola) pag.classList.add('anim-indietro');
  };
})();
