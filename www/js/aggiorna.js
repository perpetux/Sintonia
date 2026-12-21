/* Aggiornamento della versione GitHub (mai in quella del Play Store): solo le Release ufficiali (tag v*, non la
   pre-release "ultima"). Controllo all'avvio al massimo una volta al giorno → avviso con "Aggiorna ora"; riga fissa in
   Altro → Sintonia. Il tocco scarica l'APK (nativo: Aggiornamento.java) e apre l'installatore di Android.
   Stato in localStorage 'sintonia-agg' (non nella copia completa né in Drive: vale per questo telefono). */
'use strict';

var AGG_API = 'https://api.github.com/repos/perpetux/Sintonia/releases/latest';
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
function aggValida(n) { return !!(n && versioneMaggiore(n.v, VERSIONE) && (!BUILD || n.b > +BUILD)); }

function aggControlla(forza) {
  if (!aggAttivo()) return Promise.resolve(null);
  if (!forza && Date.now() - (AGG.visto || 0) < 864e5) return Promise.resolve(aggValida(AGG.nuova) ? AGG.nuova : null);
  return fetch(AGG_API, { headers: { Accept: 'application/vnd.github+json' } }).then(function (r) {
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  }).then(function (r) {
    AGG.visto = Date.now(); AGG.nuova = null;
    if (r && !r.draft && !r.prerelease) {
      var v = String(r.tag_name || '').replace(/^v/, '');
      var a = (r.assets || []).filter(function (x) { return /^sintonia-[\d.]+-\d+\.apk$/.test(x.name); })[0];
      if (a) {
        var n = { v: v, b: +a.name.match(/-(\d+)\.apk$/)[1], url: a.browser_download_url, mb: Math.round(a.size / 1048576) };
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
    AGG.pct = d.pct; var el = $('#agg-v'); if (el) el.textContent = d.pct + '%';
  })).catch(function () {});
  setTimeout(function () {
    var prima = AGG.visto;
    aggControlla(false).then(function (n) {
      // l'avviso solo quando il controllo è stato fatto davvero (una volta al giorno)
      if (n && AGG.visto !== prima) toastAzione(T('Nuova versione') + ' ' + n.v, T('Aggiorna ora'), aggInstalla);
      if (V.scheda === 'altro') render();
    }, function () {});
  }, 6000);
}

function aggInstalla() {
  var n = AGG.nuova;
  if (!n || AGG.pct >= 0) return;
  AggN.aggPuoInstallare().then(function (r) {
    if (!r || !r.value) { toast(T('Consenti l\'installazione di app')); return AggN.aggPermesso(); }
    AGG.pct = 0; if (V.scheda === 'altro') render();
    return AggN.aggScarica({ url: n.url }).then(function () { AGG.pct = -1; if (V.scheda === 'altro') render(); });
  }).catch(function (e) {
    AGG.pct = -1; toast(T('Download non riuscito') + (e && e.message ? ': ' + e.message : ''));
    if (V.scheda === 'altro') render();
  });
}

/* riga in Altro → Sintonia */
function rigaAggiorna() {
  if (!aggAttivo()) return '';
  var n = aggValida(AGG.nuova) ? AGG.nuova : null;
  if (n) return '<button class="voce" data-a="aggInstalla">' + I('scarica', 22) + '<span class="t">' + T('Nuova versione') + ' ' + esc(n.v) + '</span><span class="v" id="agg-v">' +
    (AGG.pct >= 0 ? AGG.pct + '%' : T('Aggiorna ora') + ' · ' + n.mb + ' MB') + '</span></button>';
  return '<button class="voce" data-a="aggCerca"' + (AGG.cerca ? ' disabled' : '') + '>' + I('aggiorna', 22) + '<span class="t">' + T('Cerca aggiornamenti') + '</span><span class="v">' +
    (AGG.cerca ? '<span class="carica piccola"></span>' : esc(AGG.esito)) + '</span></button>';
}

Object.assign(AZ, {
  aggInstalla: aggInstalla,
  aggCerca: function () {
    AGG.cerca = true; AGG.esito = ''; render();
    aggControlla(true).then(function (n) { AGG.esito = n ? '' : T('Nessun aggiornamento'); }, function () { AGG.esito = T('Controllo non riuscito'); })
      .then(function () { AGG.cerca = false; render(); });
  }
});
