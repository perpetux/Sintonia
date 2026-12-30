// Aggiornamento della versione GitHub: Release ufficiale più nuova → avviso e riga in Altro, permesso d'installazione,
// scaricamento con percentuale; niente nella versione del Play Store; controllo a ogni apertura; nessun ribasso.
// Uso: NODE_PATH=/tmp/pw/node_modules node prove/aggiorna.js [cartella-schermate]
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ locale: 'it-IT', viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const pg = await ctx.newPage();
  await pg.addInitScript(() => {
    localStorage.setItem('sintonia-avvio', '1');
    // installatore finto (nel telefono: Aggiornamento.java)
    var asc = [];
    window._agg = { permesso: false, chiesto: 0, url: null };
    window.AggFinto = {
      addListener: function (t, f) { asc.push(f); return Promise.resolve({ remove: function () {} }); },
      aggPuoInstallare: function () { return Promise.resolve({ value: _agg.permesso }); },
      aggPermesso: function () { _agg.chiesto++; return Promise.resolve(); },
      aggScarica: function (o) {
        _agg.url = o.url;
        return new Promise(function (ok) { [10, 55, 100].forEach(function (p, i) { setTimeout(function () { asc.forEach(function (f) { f({ pct: p }); }); if (p === 100) setTimeout(ok, 300); }, 300 * (i + 1)); }); });
      }
    };
  });
  let richieste = 0, risposta = null;
  await pg.route(/api\.github\.com\/repos\/perpetux\/Sintonia\/releases\/latest/, r => {
    richieste++;
    r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(risposta) });
  });
  const rel = (v, b, extra) => Object.assign({ tag_name: 'v' + v, draft: false, prerelease: false, assets: [
    { name: 'sintonia-' + v + '-' + b + '.aab', size: 6e6, browser_download_url: 'https://github.com/perpetux/Sintonia/releases/download/v' + v + '/sintonia-' + v + '-' + b + '.aab' },
    { name: 'sintonia-' + v + '-' + b + '.apk', size: 34603008, browser_download_url: 'https://github.com/perpetux/Sintonia/releases/download/v' + v + '/sintonia-' + v + '-' + b + '.apk' }] }, extra || {});
  const err = []; pg.on('pageerror', e => err.push(e.message));
  let ok = true; const v = (n, c, x) => { console.log((c ? 'OK   ' : 'NO   ') + n + (!c && x !== undefined ? '  → ' + JSON.stringify(x) : '')); ok = ok && c; };
  const foto = n => process.argv[2] ? pg.screenshot({ path: path.join(process.argv[2], 'agg-' + n + '.png'), fullPage: false }) : null;
  const att = (ms = 300) => pg.waitForTimeout(ms);
  const testo = () => pg.evaluate(() => vista.textContent);
  const toast = () => pg.evaluate(() => document.querySelector('#toast').classList.contains('on') ? document.querySelector('#toast').textContent : '');

  // versione installata 1.3.1 build 139, GitHub ha la 9.4.0 build 150
  risposta = rel('9.4.0', 150);
  await pg.goto('http://127.0.0.1:8765/www/index.html');
  await pg.evaluate(() => { VERSIONE = '1.3.1'; BUILD = '139'; }); await att(6800);
  v('controllo all\'avvio: una richiesta a GitHub', richieste === 1, richieste);
  v('avviso con "Aggiorna ora"', /Nuova versione 9\.4\.0/.test(await toast()) && /Aggiorna ora/.test(await toast()), await toast());
  await pg.evaluate(() => vaiScheda('altro')); await att();
  v('Altro: riga Nuova versione 9.4.0 · 33 MB', /Nuova versione 9\.4\.0/.test(await testo()) && /33 MB/.test(await testo()));
  await pg.evaluate(() => document.querySelector('[data-a="aggInstalla"]').scrollIntoView({ block: 'center' })); await att(100); await foto('1-riga');

  // senza permesso: si apre l'impostazione, niente scaricamento
  await pg.evaluate(() => document.querySelector('[data-a="aggInstalla"]').click()); await att();
  v('senza permesso: impostazione aperta, nessuno scaricamento', await pg.evaluate(() => _agg.chiesto === 1 && !_agg.url));
  v('senza permesso: avviso', /Consenti l'installazione/.test(await toast()), await toast());

  // con permesso: scarica l'APK (non l'AAB) e mostra la percentuale
  await pg.evaluate(() => { _agg.permesso = true; document.querySelector('[data-a="aggInstalla"]').click(); }); await att(700);
  v('scarica l\'APK della Release', await pg.evaluate(() => /v9\.4\.0\/sintonia-9\.4\.0-150\.apk$/.test(_agg.url || '')), await pg.evaluate(() => _agg.url));
  v('percentuale nella riga', /\d+%/.test(await pg.evaluate(() => (document.querySelector('#agg-v') || {}).textContent || '')));
  await foto('2-scarica');
  await att(1200);
  v('a fine scaricamento la riga torna a "Aggiorna ora"', /Aggiorna ora/.test(await testo()));

  // riavvio lo stesso giorno: si controlla e si avvisa di nuovo
  richieste = 0;
  await pg.reload(); await pg.evaluate(() => { VERSIONE = '1.3.1'; BUILD = '139'; }); await att(6800);
  v('seconda apertura: nuova richiesta e avviso', richieste === 1 && /Nuova versione/.test(await toast()), { richieste, t: await toast() });
  await pg.evaluate(() => vaiScheda('altro')); await att();
  v('stesso giorno: la riga resta in Altro', /Nuova versione 9\.4\.0/.test(await testo()));

  // dopo l'aggiornamento (versione installata = 9.4.0): niente riga, "Cerca aggiornamenti"
  await pg.evaluate(() => { VERSIONE = '9.4.0'; BUILD = '150'; render(); }); await att();
  v('già aggiornata: "Cerca aggiornamenti" al posto della riga', /Cerca aggiornamenti/.test(await testo()) && !/Nuova versione/.test(await testo()));
  await pg.evaluate(() => document.querySelector('[data-a="aggCerca"]').click()); await att(600);
  v('Cerca aggiornamenti: "Nessun aggiornamento"', /Nessun aggiornamento/.test(await testo()) && richieste === 2, richieste);

  // build di tutti i giorni più nuova della Release (stessa versione, build 160): nessun ribasso
  await pg.evaluate(() => { VERSIONE = '9.4.0'; BUILD = '160'; }); risposta = rel('9.4.0', 150);
  await pg.evaluate(() => document.querySelector('[data-a="aggCerca"]').click()); await att(600);
  v('build più nuova della Release: nessun aggiornamento', /Nessun aggiornamento/.test(await testo()));
  // chi ha una build di prova della stessa versione passa alla Release
  await pg.evaluate(() => { BUILD = '140'; document.querySelector('[data-a="aggCerca"]').click(); }); await att(600);
  v('stessa versione, build più nuova: aggiornamento', /Nuova versione/.test(await testo()));
  await pg.evaluate(() => { BUILD = '160'; AGG.nuova = null; render(); });
  // pre-release: ignorata
  risposta = rel('1.5.0', 170, { prerelease: true });
  await pg.evaluate(() => document.querySelector('[data-a="aggCerca"]').click()); await att(600);
  v('pre-release ignorata', /Nessun aggiornamento/.test(await testo()));
  // build di prova: legge la pre-release "ultima", con il numero di build nel nome
  const ult = { tag_name: 'ultima', draft: false, prerelease: true, assets: [{ name: 'sintonia-9.4.0-170.apk', size: 34603008, browser_download_url: 'https://github.com/perpetux/Sintonia/releases/download/ultima/sintonia-9.4.0-170.apk' }] };
  await pg.route(/api\.github\.com\/repos\/perpetux\/Sintonia\/releases\/tags\/ultima$/, r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(ult) }));
  await pg.evaluate(() => { DI_PROVA = true; document.querySelector('[data-a="aggCerca"]').click(); }); await att(600);
  v('build di prova: trova la pre-release', /Nuova versione 9\.4\.0 \(170\)/.test(await testo()), await testo());
  await pg.evaluate(() => { BUILD = '170'; render(); document.querySelector('[data-a="aggCerca"]').click(); }); await att(600);
  v('build di prova già aggiornata: nessun aggiornamento', /Nessun aggiornamento/.test(await testo()));
  await pg.evaluate(() => { DI_PROVA = false; BUILD = '160'; AGG.nuova = null; render(); });
  // 1.10.0 > 1.9.0
  v('confronto delle versioni', await pg.evaluate(() => versioneMaggiore('1.10.0', '1.9.3') && !versioneMaggiore('9.4.0', '9.4.0') && !versioneMaggiore('1.3.9', '9.4.0')));
  // GitHub non risponde
  await pg.unroute(/api\.github\.com/); await pg.route(/api\.github\.com/, r => r.fulfill({ status: 403, headers: { 'access-control-allow-origin': '*' }, body: '{}' }));
  await pg.evaluate(() => document.querySelector('[data-a="aggCerca"]').click()); await att(600);
  v('GitHub in errore: "Controllo non riuscito"', /Controllo non riuscito/.test(await testo()));
  await foto('3-cerca');

  // versione del Play Store: niente di tutto questo
  await pg.evaluate(() => { CANALE = 'play'; render(); }); await att();
  v('Play Store: nessuna riga d\'aggiornamento', !/Cerca aggiornamenti|Nuova versione/.test(await testo()));
  v('nessun errore di pagina', !err.length, err);
  console.log(ok ? 'TUTTO OK' : 'QUALCOSA NON VA');
  await b.close(); process.exit(ok ? 0 : 1);
})();
