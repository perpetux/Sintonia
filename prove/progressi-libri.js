// Progressi dei libri che non si perdono aggiornando la libreria (Salvo, 2026-12-20: "se aggiorno la libreria mi sembra che
// si cancellino i progressi"): libro ripubblicato nel canale (chiave nuova), lettura del canale a metà, libro in ascolto.
// Uso: NODE_PATH=/tmp/pw/node_modules node prove/progressi-libri.js
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium', args: ['--no-sandbox'] });
  const pg = await b.newPage({ locale: 'it-IT', viewport: { width: 390, height: 844 } });
  await pg.addInitScript(() => localStorage.setItem('sintonia-avvio', '1'));
  const err = []; pg.on('pageerror', e => err.push(e.message));
  let ok = true; const v = (n, c, x) => { console.log((c ? 'OK   ' : 'NO   ') + n + (!c && x !== undefined ? '  → ' + JSON.stringify(x) : '')); ok = ok && c; };
  await pg.goto('http://127.0.0.1:8765/www/index.html');
  await pg.waitForTimeout(800);
  const r = await pg.evaluate(() => {
    S.tg = S.tg || {}; S.tg.canali = { '1': { t: 'Canale A', dest: 'libri' } }; S.libri = {}; S.libriPersi = [];
    const libro = (k, t, msg, extra) => Object.assign({ chiave: k, titolo: t, autore: 'Autore A', file: [{ msg, nome: t + '.m4b', dur: 3600, dim: 1000 + msg, fid: msg }], data: 1 }, extra || {});
    const tanti = n => Array.from({ length: n }, (_, i) => libro('1:' + (100 + i), 'Libro ' + i, 100 + i));
    const trova = t => Object.values(S.libri).find(l => l.titolo === t);
    const out = {};
    // 1. prima lettura: 20 libri; si ascolta "Libro 3"
    S.tg.canali['1'].libri = tgUnisciLibri('1', tanti(20));
    let a = trova('Libro 3'); a.pos = { i: 0, t: 1234 }; a.gruppo = 'corrente'; a.ultimo = 5; a.segni = [{ i: 0, t: 10, nome: 'x' }];
    // 2. "Libro 3" ripubblicato: nuovo messaggio (chiave diversa), stesso file
    const l2 = tanti(20); l2[3] = libro('1:500', 'Libro 3', 500); l2[3].file[0].dim = 1003; l2[3].file[0].nome = 'Libro 3.m4b';
    S.tg.canali['1'].libri = tgUnisciLibri('1', l2);
    a = trova('Libro 3');
    out.ripubblicato = { t: a.pos.t, g: a.gruppo, segni: a.segni.length, quanti: Object.values(S.libri).filter(l => l.titolo === 'Libro 3').length };
    // 3. lettura a metà (TDLib si ferma prima): niente cancellato
    let b5 = trova('Libro 15'); b5.pos = { i: 0, t: 77 }; b5.gruppo = 'corrente';
    S.tg.canali['1'].libri = tgUnisciLibri('1', l2.slice(0, 8));
    out.meta = { tot: Object.values(S.libri).length, l15: trova('Libro 15') && trova('Libro 15').pos.t, cont: S.tg.canali['1'].libri };
    // 4. libro tolto davvero e poi rimesso: riprende i progressi
    const senza = l2.filter((x, i) => i !== 15);
    S.tg.canali['1'].libri = tgUnisciLibri('1', senza);
    out.tolto = { c: !!trova('Libro 15'), persi: S.libriPersi.length };
    S.tg.canali['1'].libri = tgUnisciLibri('1', l2);
    b5 = trova('Libro 15'); out.rimesso = { t: b5.pos.t, g: b5.gruppo, persi: S.libriPersi.length };
    // 5. libro in ascolto ripubblicato: resta il doppione finché si ascolta, poi i progressi passano al nuovo
    a = trova('Libro 7'); a.pos = { i: 0, t: 999 }; a.gruppo = 'corrente'; S.libroOra = a.id;
    const l3 = l2.slice(); l3[7] = libro('1:700', 'Libro 7', 700); l3[7].file[0].dim = 1007;
    S.tg.canali['1'].libri = tgUnisciLibri('1', l3);
    out.inAscolto = Object.values(S.libri).filter(l => l.titolo === 'Libro 7').length;
    S.libroOra = null;
    S.tg.canali['1'].libri = tgUnisciLibri('1', l3);
    const s7 = Object.values(S.libri).filter(l => l.titolo === 'Libro 7');
    out.dopo = { n: s7.length, t: s7[0] && s7[0].pos.t, id: s7[0] && s7[0].id !== a.id };
    // 6. libro senza progressi tolto: niente da conservare
    const p0 = S.libriPersi.length; S.tg.canali['1'].libri = tgUnisciLibri('1', l3.filter((x, i) => i !== 19));
    out.vuoto = S.libriPersi.length === p0;
    return out;
  });
  v('libro ripubblicato: posizione, stato e segnalibri restano', r.ripubblicato.t === 1234 && r.ripubblicato.g === 'corrente' && r.ripubblicato.segni === 1 && r.ripubblicato.quanti === 1, r.ripubblicato);
  v('lettura del canale a metà: nessun libro tolto', r.meta.tot === 20 && r.meta.l15 === 77 && r.meta.cont === 20, r.meta);
  v('libro tolto dal canale: progressi messi da parte', !r.tolto.c && r.tolto.persi === 1, r.tolto);
  v('libro rimesso: riprende i progressi', r.rimesso.t === 77 && r.rimesso.g === 'corrente' && r.rimesso.persi === 0, r.rimesso);
  v('libro in ascolto ripubblicato: doppione solo durante l\'ascolto', r.inAscolto === 2, r.inAscolto);
  v('poi i progressi passano al libro nuovo', r.dopo.n === 1 && r.dopo.t === 999 && r.dopo.id, r.dopo);
  v('libro senza progressi: niente da conservare', r.vuoto);
  v('nessun errore', err.length === 0, err);
  console.log(ok ? 'TUTTO OK' : 'QUALCOSA NON VA');
  await b.close(); process.exit(ok ? 0 : 1);
})();
