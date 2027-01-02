/* Aggiornamento della versione GitHub (mai in quella del Play Store): solo le Release ufficiali (tag v*, non la
   pre-release "ultima", che vale invece per le build di prova: DI_PROVA). Controllo a ogni apertura (e al ritorno dopo mezz'ora) → avviso con "Aggiorna ora"; riga fissa in
   Altro → Sintonia. Il tocco scarica l'APK (nativo: Aggiornamento.java) e apre l'installatore di Android.
   Stato in localStorage 'sintonia-agg' (non nella copia completa né in Drive: vale per questo telefono). */
'use strict';

var AGG_API = 'https://api.github.com/repos/perpetux/Sintonia/releases/';
var AggN = Plug || window.AggFinto || null; // AggFinto: prove nel browser
var AGG = (function () { try { return JSON.parse(localStorage.getItem('sintonia-agg')) || {}; } catch (e) { return {}; } })();
AGG.pct = -1; AGG.cerca = false; AGG.esito = '';
function aggSalva() { localStorage.setItem('sintonia-agg', JSON.stringify({ visto: AGG.visto || 0, nuova: AGG.nuova || null })); }
function aggAttivo() { return CANALE === 'github' && !!AggN; }

/* 1.10.0 > 1.9.3 */
function versioneMaggiore(a, b) {
  var x = String(a).split('.'), y = String(b).split('.');
  for (var i = 0; i < 3; i++) { var d = (+x[i] || 0) - (+y[i] || 0); if (d) return d > 0; }
  return false;
}
// più nuova, oppure stessa versione con una build più nuova (chi ha una build di prova); mai un ribasso
function aggValida(n) { return !!n && (BUILD ? n.b > +BUILD && !versioneMaggiore(VERSIONE, n.v) : versioneMaggiore(n.v, VERSIONE)); }

function aggControlla() {
  if (!aggAttivo()) return Promise.resolve(null);
  return fetch(AGG_API + (DI_PROVA ? 'tags/ultima' : 'latest'), { headers: { Accept: 'application/vnd.github+json' } }).then(function (r) {
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  }).then(function (r) {
    AGG.visto = Date.now(); AGG.nuova = null;
    if (r && !r.draft && (DI_PROVA || !r.prerelease)) {
      var a = (r.assets || []).filter(function (x) { return /^sintonia-[\d.]+-\d+\.apk$/.test(x.name); })[0];
      if (a) {
        var m = a.name.match(/^sintonia-([\d.]+)-(\d+)\.apk$/), n = { v: m[1], b: +m[2], url: a.browser_download_url, mb: Math.round(a.size / 1048576) };
        if (aggValida(n)) AGG.nuova = n;
      }
    }
    aggSalva();
    return AGG.nuova;
  });
}

function aggAvvio() {
  if (!aggAttivo()) return;
  if (AGG.nuova && !aggValida(AGG.nuova)) { AGG.nuova = null; aggSalva(); } // già aggiornata
  if (AggN.addListener) Promise.resolve(AggN.addListener('aggiornamento', function (d) {
    aggAvanza(d.pct);
  })).catch(function () {});
  setTimeout(aggApertura, 6000);
}

/* a ogni apertura; senza rete non dice nulla */
function aggApertura() {
  if (!aggAttivo() || AGG.pct >= 0) return;
  aggControlla().then(function (n) {
    if (n) toastAzione(T('Nuova versione') + ' ' + aggNome(n), T('Aggiorna ora'), function () { aggInstalla(); });
    if (V.scheda === 'altro') render();
  }, function () {});
}
/* percentuale nella riga; -1 = finito: la freccia diventa ✓ per un momento */
function aggAvanza(p) {
  AGG.pct = p; var el = $('#agg-v'); if (!el) return;
  el.textContent = p + '%'; el.closest('.voce').style.setProperty('--pct', p + '%');
}
function aggFinito() {
  AGG.pct = -1; AGG.fatto = true; if (V.scheda === 'altro') render();
  setTimeout(function () { AGG.fatto = false; if (V.scheda === 'altro') render(); }, 1600);
}
function aggNome(n) { return n.v + (DI_PROVA ? ' (' + n.b + ')' : ''); }
var aggNascosta = 0;
document.addEventListener('visibilitychange', function () {
  if (document.visibilityState === 'hidden') { aggNascosta = Date.now(); return; }
  if (aggNascosta && Date.now() - aggNascosta > 18e5) setTimeout(function () { aggApertura(); }, 1500);
});

function aggInstalla() {
  var n = AGG.nuova;
  if (!n || AGG.pct >= 0) return;
  AggN.aggPuoInstallare().then(function (r) {
    if (!r || !r.value) { toast(T('Consenti l\'installazione di app')); return AggN.aggPermesso(); }
    AGG.pct = 0; if (V.scheda === 'altro') render();
    return AggN.aggScarica({ url: n.url }).then(aggFinito);
  }).catch(function (e) {
    AGG.pct = -1; toast(T('Download non riuscito') + (e && e.message ? ': ' + e.message : ''));
    if (V.scheda === 'altro') render();
  });
}

/* riga in Altro → Sintonia */
function rigaAggiorna() {
  if (!aggAttivo()) return '';
  var n = aggValida(AGG.nuova) ? AGG.nuova : null;
  if (n) return '<button class="voce' + (AGG.pct >= 0 ? ' agg-scende" style="--pct:' + AGG.pct + '%' : AGG.fatto ? ' agg-fatto' : '') + '" data-a="aggInstalla">' +
    (AGG.fatto ? I('spunta', 22).replace('<path', '<path pathLength="1"') : I('scarica', 22)) + '<span class="t">' + T('Nuova versione') + ' ' + esc(aggNome(n)) + '</span><span class="v" id="agg-v">' +
    (AGG.pct >= 0 ? AGG.pct + '%' : T('Aggiorna ora') + ' · ' + n.mb + ' MB') + '</span></button>';
  return '<button class="voce" data-a="aggCerca"' + (AGG.cerca ? ' disabled' : '') + '>' + (AGG.cerca ? Igira('aggiorna', 22, true) : I('aggiorna', 22)) + '<span class="t">' + T('Cerca aggiornamenti') + '</span><span class="v">' +
    (AGG.cerca ? '' : esc(AGG.esito)) + '</span></button>';
}

Object.assign(AZ, {
  aggInstalla: aggInstalla,
  aggCerca: function () {
    AGG.cerca = true; AGG.esito = ''; render();
    aggControlla().then(function (n) { AGG.esito = n ? '' : T('Nessun aggiornamento'); }, function () { AGG.esito = T('Controllo non riuscito'); })
      .then(function () { AGG.cerca = false; render(); });
  }
});
