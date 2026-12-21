// Tornando indietro da una pagina (serie, autore, libro, podcast, pagina dentro pagina) la lista ritrova la posizione,
// anche se intanto un dato è cambiato in sottofondo. Uso: NODE_PATH=/tmp/pw/node_modules node prove/scorri-indietro.js
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] });
  const pg = await (await b.newContext({ locale: 'it-IT', viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })).newPage();
  await pg.addInitScript(() => localStorage.setItem('sintonia-avvio', '1'));
  const err = []; pg.on('pageerror', e => err.push(e.message));
  await pg.route(/api\.audible\.|googleapis\.com|itunes|deezer/, r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"products":[],"items":[],"results":[]}' }));
  await pg.goto('http://127.0.0.1:8765/www/index.html'); await pg.waitForTimeout(800);
  await pg.evaluate(() => {
    S.cartLibri = [{ uri: 'content://A', nome: 'Audiolibri', modo: 'cartelle' }]; S.libri = {};
    for (let i = 0; i < 120; i++) { const id = 'b' + i; S.libri[id] = { id, src: 'tel', titolo: 'Libro ' + i, autore: 'Autore ' + (i % 30), serie: 'Serie ' + Math.floor(i / 3), parte: String(i % 3 + 1), file: [{ uri: 'x' + id, nome: id + '.mp3', dur: 3600 }], pos: { i: 0, t: 0 }, gruppo: 'nuovo', aggiunto: i, ultimo: 0, segni: [] }; }
    S.imp.sezione = 'libri'; vaiScheda('libreria');
  });
  await pg.waitForTimeout(400);
  const prova = async (nome, prep, sel) => {
    await pg.evaluate(prep); await pg.waitForTimeout(400);
    await pg.evaluate(() => { vista.scrollTop = 1500; }); await pg.waitForTimeout(200);
    const prima = await pg.evaluate(() => vista.scrollTop);
    await pg.evaluate(s => { const els = [...document.querySelectorAll(s)]; const r = els.find(e => e.getBoundingClientRect().top > 200); r.click(); }, sel);
    await pg.waitForTimeout(500);
    const pila = await pg.evaluate(() => { if (window.CAMBIA) S.libri.b5.copV = Date.now(); return V.pila.length; });
    await pg.evaluate(() => history.back()); await pg.waitForTimeout(600);
    const dopo = await pg.evaluate(() => vista.scrollTop);
    console.log(nome, 'prima', prima, 'pila', pila, 'dopo', dopo, Math.abs(dopo - prima) < 5 ? 'OK' : 'NO');
  };
  await pg.evaluate(() => window.CAMBIA = 1);
  const sels = await pg.evaluate(() => [...new Set([...document.querySelectorAll('[data-a]')].map(e => e.dataset.a))]);
  console.log(sels.join(' '));
  await prova('serie', () => { S.imp.libSez = 'serie'; render(); }, '[data-a="serieApri"]');
  await prova('autori', () => { S.imp.libSez = 'autori'; render(); }, '[data-a="autoreApri"]');
  await prova('libreria', () => { S.imp.libSez = 'libreria'; render(); }, '[data-a="libPagina"]');
  // pagina dentro pagina: serie aperta, scorrere, libro, indietro
  await pg.evaluate(() => { S.imp.libSez = 'serie'; render(); }); await pg.waitForTimeout(300);
  await pg.evaluate(() => AZ.serieApri(document.querySelector('[data-a="serieApri"]'))).catch(()=>{});
  await pg.evaluate(() => { const e = document.querySelector('[data-a="serieApri"]'); if (e) e.click(); }); await pg.waitForTimeout(400);
  console.log('pila dopo serie', await pg.evaluate(() => V.pila.map(x => x.tipo)));
  // podcast: libreria lunga, apro un podcast, indietro
  await pg.evaluate(() => { history.back(); }); await pg.waitForTimeout(400);
  await pg.evaluate(() => { for (let i = 0; i < 80; i++) { const id = 'p' + i; S.podcast[id] = { id, titolo: 'Podcast ' + i, url: 'x' + i, img: '', imp: {} }; S.ep[id] = []; S.ordine.push({ t: 'p', id, dim: '1' }); } S.imp.sezione = 'podcast'; vaiScheda('libreria'); });
  await pg.waitForTimeout(400);
  await prova('podcast', () => render(), '[data-a="apriPod"]');
  await pg.evaluate(() => { for (let i = 0; i < 60; i++) { const id = 'g' + i; S.libri[id] = { id, src: 'tel', titolo: 'Grande ' + i, autore: 'Autore Z', serie: 'Grande', parte: String(i + 1), file: [{ uri: 'x' + id, nome: id + '.mp3', dur: 3600 }], pos: { i: 0, t: 0 }, gruppo: 'nuovo', aggiunto: i, ultimo: 0, segni: [] }; } S.imp.sezione = 'libri'; vaiScheda('libreria'); S.imp.libSez = 'serie'; render(); [...document.querySelectorAll('[data-a="serieApri"]')].find(e => /Grande/.test(e.textContent)).click(); });
  await pg.waitForTimeout(400);
  console.log('k serie', await pg.evaluate(() => V.pila.map(x => x.tipo + ':' + x.id)));
  await prova('serie>libro', () => 0, '[data-a="libPagina"]');
  console.log('errori', err);
  await b.close();
})();
