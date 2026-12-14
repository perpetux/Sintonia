// Telegram (versione GitHub) con un TDLib finto: accesso (numero, codice, password, errori), nome dell'account in Altro,
// elenco dei canali con foto, scelta dei canali con destinazione proposta (audiolibri o musica) e cambiata a mano, uscita.
// Uso: NODE_PATH=/tmp/pw/node_modules node prove/telegram.js [cartella-schermate]
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ locale: 'it-IT', viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const pg = await ctx.newPage();
  await pg.addInitScript(() => {
    localStorage.setItem('sintonia-avvio', '1');
    // TDLib finto: stati d'accesso e risposte come quelle vere (stessi @type e campi)
    const st = { s: null, log: [] };
    const icona = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10" fill="#36c"/></svg>');
    const vai = (tipo, extra) => { st.s = Object.assign({ '@type': tipo }, extra || {}); setTimeout(() => TgFinto.emetti('tgStato', { disponibile: true, stato: st.s, rete: 'connectionStateReady' }), 30); };
    const chat = {
      101: { id: 101, title: 'Audiolibri A', type: { '@type': 'chatTypeSupergroup', is_channel: true }, photo: { small: { id: 9001, local: { is_downloading_completed: false, path: '' } } } },
      102: { id: 102, title: 'Musica B', type: { '@type': 'chatTypeSupergroup', is_channel: true } },
      103: { id: 103, title: 'Gruppo C', type: { '@type': 'chatTypeBasicGroup' } },
      104: { id: 104, title: 'Utente A', type: { '@type': 'chatTypePrivate' } }
    };
    // storia del canale 101 (dal più vecchio): Shelfgram in due parti con foto, didascalia "Titolo/Autore" + m4b,
    // due file sciolti (un libro ciascuno), un archivio (escluso); ids grandi come quelli veri di TDLib
    const M = 1048576, file = (id, size) => ({ id, size, expected_size: size, local: { path: '', is_downloading_completed: false } });
    const sg = (p) => '🎧 Libro A\n✍️ Autore A\n🎙️ Voce A\n📚 Saga A #2\n🔖 B0AAAAAAA1\n💿 Part ' + p + '/2';
    const storia = { 101: [
      { id: 1 * M, date: 1700000000, content: { '@type': 'messagePhoto', photo: { sizes: [{ photo: file(501, 900) }, { photo: file(502, 5000) }] }, caption: { text: '' } } },
      { id: 2 * M, date: 1700000001, content: { '@type': 'messageAudio', audio: { duration: 3600, file_name: 'Libro A - 01.mp3', audio: file(601, 5e7) }, caption: { text: sg(1) } } },
      { id: 3 * M, date: 1700000002, content: { '@type': 'messageAudio', audio: { duration: 3000, file_name: 'Libro A - 02.mp3', audio: file(602, 4e7) }, caption: { text: sg(2) } } },
      { id: 4 * M, date: 1700000100, content: { '@type': 'messageText', text: { text: 'Libro B\nAutore B' } } },
      { id: 5 * M, date: 1700000101, content: { '@type': 'messageDocument', document: { file_name: 'Libro B.m4b', document: file(603, 3e8) }, caption: { text: '' } } },
      { id: 5 * M + 1, date: 1700000150, content: { '@type': 'messageSticker', sticker: {} } },
      { id: 6 * M, date: 1700000200, content: { '@type': 'messageDocument', document: { file_name: 'Raccolta (Ciclo C, Vol. 3) - Autore C.mp3', document: file(604, 1e8) }, caption: { text: '' } } },
      { id: 7 * M, date: 1700000201, content: { '@type': 'messageAudio', audio: { duration: 1800, file_name: 'Altro titolo - Autore C.mp3', audio: file(605, 2e7) }, caption: { text: '' } } },
      { id: 8 * M, date: 1700000300, content: { '@type': 'messageDocument', document: { file_name: 'Archivio.zip', document: file(606, 1e9) }, caption: { text: '' } } }
    ] };
    window.TgFinto = {
      storia,
      capitoli: (uri, nome) => /01\.mp3$/.test(nome) ? [{ t: 0, n: 'Inizio' }, { t: 1200, n: 'Capitolo 2' }, { t: 2400, n: 'Capitolo 3' }] : [],
      st,
      stato: avvia => { if (avvia && !st.s) vai('authorizationStateWaitPhoneNumber'); return { disponibile: true, perche: '', stato: st.s }; },
      chiedi: q => {
        st.log.push(q['@type']);
        const err = m => ({ '@type': 'error', code: 400, message: m }), ok = { '@type': 'ok' };
        switch (q['@type']) {
          case 'setAuthenticationPhoneNumber':
            if (q.phone_number.replace(/\D/g, '').length < 8) return err('PHONE_NUMBER_INVALID');
            vai('authorizationStateWaitCode', { code_info: { phone_number: q.phone_number, type: { '@type': 'authenticationCodeTypeTelegramMessage', length: 5 } } }); return ok;
          case 'checkAuthenticationCode':
            if (q.code !== '12345') return err('PHONE_CODE_INVALID');
            vai('authorizationStateWaitPassword', { password_hint: 'suggerimento A' }); return ok;
          case 'checkAuthenticationPassword':
            if (q.password !== 'pw') return err('PASSWORD_HASH_INVALID');
            vai('authorizationStateReady'); return ok;
          case 'getMe': return { '@type': 'user', first_name: 'Utente', last_name: 'A', phone_number: '390000000000' };
          case 'loadChats': return err('Not Found');
          case 'getChats': return { '@type': 'chats', chat_ids: q.chat_list['@type'] === 'chatListMain' ? [104, 101, 103] : [102] };
          case 'getChat': return chat[q.chat_id];
          case 'downloadFile':
            if (!q.synchronous) { st.dl = (st.dl || []).concat(q.file_id); return { '@type': 'file', id: q.file_id, local: { is_downloading_completed: false, is_downloading_active: true, can_be_downloaded: true, path: '' } }; }
            return { '@type': 'file', id: q.file_id, local: { is_downloading_completed: true, path: icona } };
          case 'searchChatMessages': {
            const au = (d, n, t) => ({ content: { '@type': 'messageAudio', audio: { duration: d, file_name: n, title: t } } });
            const doc = n => ({ content: { '@type': 'messageDocument', document: { file_name: n } } });
            const f = q.filter['@type'];
            if (q.chat_id === 101) return { total_count: 3, messages: f.includes('Audio') ? [au(3600, 'Libro A parte 1.mp3'), au(3500, 'Libro A parte 2.mp3')] : [doc('Libro B.m4b')] };
            if (q.chat_id === 102) return { total_count: 3, messages: f.includes('Audio') ? [au(210, 'brano1.mp3', 'Brano A'), au(185, 'brano2.mp3', 'Brano B'), au(240, 'brano3.mp3', 'Brano C')] : [] };
            return { total_count: 0, messages: [] };
          }
          case 'getChatHistory': {
            const tutti = (storia[q.chat_id] || []).slice().sort((a, b) => b.id - a.id);
            const da = q.from_message_id ? tutti.filter(m => m.id <= q.from_message_id) : tutti;
            return { '@type': 'messages', total_count: da.length, messages: da.slice(0, q.limit) };
          }
          case 'openChat': case 'closeChat': return ok;
          case 'getMessage': return (storia[q.chat_id] || []).find(m => m.id === q.message_id) || err('Not Found');
          case 'deleteFile': case 'cancelDownloadFile': return ok;
          case 'logOut': vai('authorizationStateLoggingOut'); setTimeout(() => vai('authorizationStateClosed'), 60); return ok;
        }
        return err('non previsto ' + q['@type']);
      }
    };
  });
  const err = []; pg.on('pageerror', e => err.push(e.message));
  let ok = true; const v = (n, c, x) => { console.log((c ? 'OK   ' : 'NO   ') + n + (!c && x !== undefined ? '  → ' + JSON.stringify(x) : '')); ok = ok && c; };
  const foto = n => process.argv[2] ? pg.screenshot({ path: path.join(process.argv[2], 'tg-' + n + '.png') }) : null;
  const att = (ms = 300) => pg.waitForTimeout(ms);
  const clic = sel => pg.evaluate(s => { const e = document.querySelector(s); if (!e) throw new Error('manca ' + s); e.click(); }, sel);
  const testo = sel => pg.evaluate(s => (document.querySelector(s) || {}).textContent || '', sel);
  await pg.goto('http://127.0.0.1:8765/www/index.html'); await att(800);
  await pg.evaluate(() => { S.imp.sezione = 'libri'; S.imp.libSez = 'libreria'; vaiScheda('altro'); }); await att(500);
  v('Altro degli audiolibri: "Accedi a Telegram"', await pg.evaluate(() => !!document.querySelector('[data-a="tgAccedi"]')));
  await clic('[data-a="tgAccedi"]'); await att(400); await foto('1-numero');
  v('foglio: numero di telefono e nota sull\'API di Telegram', await pg.evaluate(() => !!$('#tg-tel') && /non ufficiale/.test($('#foglio .tg-nota').textContent)));
  await pg.fill('#tg-tel', '+39 12'); await clic('#tg-ok'); await att(300);
  v('numero troppo corto per Telegram: "Numero non valido"', /Numero non valido/.test(await testo('#foglio .tg-err')), await testo('#foglio'));
  await pg.fill('#tg-tel', '+39 000 0000000'); await clic('#tg-ok'); await att(400); await foto('2-codice');
  v('codice: dove è stato mandato', /Codice inviato su Telegram/.test(await testo('#foglio .tg-info')) && await pg.evaluate(() => !!$('#tg-cod')));
  await pg.fill('#tg-cod', '11111'); await clic('#tg-ok'); await att(300);
  v('codice sbagliato: avviso, si resta sul codice', /Codice sbagliato/.test(await testo('#foglio .tg-err')) && await pg.evaluate(() => !!$('#tg-cod')));
  await pg.fill('#tg-cod', '12345'); await pg.press('#tg-cod', 'Enter'); await att(400);
  v('password (verifica in due passaggi) con il suggerimento', await pg.evaluate(() => !!$('#tg-pw')) && /suggerimento A/.test(await testo('#foglio .tg-info')));
  await pg.fill('#tg-pw', 'no'); await clic('#tg-ok'); await att(300);
  v('password sbagliata: avviso', /Password sbagliata/.test(await testo('#foglio .tg-err')));
  await pg.fill('#tg-pw', 'pw'); await clic('#tg-ok'); await att(900); await foto('3-canali');
  v('accesso fatto: si apre la scelta dei canali', await pg.evaluate(() => !!$('#foglio .tg-canali')));
  const nomi = await pg.evaluate(() => [...document.querySelectorAll('#foglio [data-tgr] b, #foglio [data-tgr] .t')].map(x => x.firstChild.textContent));
  v('solo canali e gruppi (niente chat private), anche archiviati', JSON.stringify(nomi.sort()) === JSON.stringify(['Audiolibri A', 'Gruppo C', 'Musica B']), nomi);
  v('foto del canale scaricata e mostrata', await pg.evaluate(() => { const i = document.querySelector('[data-tgr="101"] img'); return !!i && /^data:image/.test(i.getAttribute('src')); }));
  await clic('[data-a="tgCanale"][data-id="101"]'); await clic('[data-a="tgCanale"][data-id="102"]'); await att(500); await foto('4-scelti');
  v('canale di audiolibri proposto in Audiolibri', await pg.evaluate(() => S.tg.canali['101'].dest === 'libri' && S.tg.canali['101'].prop === 'libri'), await pg.evaluate(() => S.tg.canali));
  v('canale di brani proposto in Musica', await pg.evaluate(() => S.tg.canali['102'].dest === 'musica'), await pg.evaluate(() => S.tg.canali));
  v('scelti in cima, spunta e Audiolibri/Musica', await pg.evaluate(() => document.querySelectorAll('#foglio .tg-c.on .tg-dest .seg button').length === 4 && document.querySelector('[data-tgr="101"] .tg-dest .on').dataset.v === 'libri'));
  await clic('[data-a="tgDest"][data-id="101"][data-v="musica"]'); await att(200);
  v('destinazione cambiata a mano e ricordata', await pg.evaluate(() => S.tg.canali['101'].dest === 'musica' && S.tg.canali['101'].scelta === true && document.querySelector('[data-tgr="101"] .tg-dest .on').dataset.v === 'musica'));
  await clic('[data-a="tgCanale"][data-id="102"]'); await att(200);
  v('tocco su un canale scelto: tolto', await pg.evaluate(() => !S.tg.canali['102'] && !document.querySelector('[data-tgr="102"] .tg-dest')));
  await pg.evaluate(() => chiudiFoglio()); await att(400); await pg.evaluate(() => render()); await att(300); await foto('5-altro');
  v('Altro: nome dell\'account, numero e canali scelti', /Utente A/.test(await testo('#vista')) && await pg.evaluate(() => /1/.test(document.querySelector('[data-a="tgCanali"] .v').textContent)));
  await pg.evaluate(() => { S.imp.sezione = 'musica'; render(); }); await att(300);
  v('anche in Altro della musica', await pg.evaluate(() => !!document.querySelector('[data-a="tgCanali"]')));
  await clic('[data-a="tgEsci"]'); await att(400); await clic('[data-a="confSi"]'); await att(500);
  v('uscita: logOut e di nuovo "Accedi a Telegram"', await pg.evaluate(() => TgFinto.st.log.includes('logOut') && !!document.querySelector('[data-a="tgAccedi"]') && S.tg.attivo === false));
  v('i canali scelti restano per il prossimo accesso', await pg.evaluate(() => !!S.tg.canali['101']));
  await pg.evaluate(() => { CANALE = 'play'; render(); }); await att(300);
  v('versione Play Store: niente Telegram', await pg.evaluate(() => !document.querySelector('[data-a="tgAccedi"]')));
  // ---- audiolibri dal canale 101 (di nuovo dentro, scelto per gli audiolibri)
  await pg.evaluate(() => { TgFinto.st.s = null; S.tg.attivo = true; });
  await pg.evaluate(() => { CANALE = 'github'; TgN.stato(true).then(tgAggiorna); }); await att(300);
  await pg.evaluate(() => TgFinto.chiedi({ '@type': 'checkAuthenticationPassword', password: 'pw' })); await att(300);
  await pg.evaluate(() => { S.tg.canali['101'].dest = 'libri'; S.tg.letto = 0; return tgAggiornaLibri(); }); await att(800);
  const libri = await pg.evaluate(() => Object.values(S.libri).filter(l => l.src === 'tg').map(l => ({ t: l.titolo, a: l.autore, n: l.narr, s: l.serie, p: l.parte, f: l.file.map(f => f.nome), cop: !!l.cop, asin: l.tg.asin })).sort((a, b) => a.t < b.t ? -1 : 1));
  v('4 libri dal canale (archivio escluso)', libri.length === 4, libri);
  const A = libri.find(x => x.t === 'Libro A') || {};
  v('formato Shelfgram: parti insieme e in ordine, autore, voce, serie, ASIN, copertina', A.a === 'Autore A' && A.n === 'Voce A' && A.s === 'Saga A' && A.p === '2' && A.asin === 'B0AAAAAAA1' && A.f.join() === 'Libro A - 01.mp3,Libro A - 02.mp3' && A.cop, A);
  const B = libri.find(x => x.t === 'Libro B') || {};
  v('didascalia "Titolo/Autore" + m4b', B.a === 'Autore B' && B.f.length === 1, B);
  const C = libri.find(x => /^Raccolta/.test(x.t)) || {};
  v('file sciolti: titolo, autore e serie dal nome', C.a === 'Autore C' && C.s === 'Ciclo C' && C.p === '3' && !!libri.find(x => x.t === 'Altro titolo' && x.a === 'Autore C'), libri);
  v('indirizzi tg://chat/messaggio', await pg.evaluate(() => Object.values(S.libri).filter(l => l.src === 'tg').every(l => l.file.every(f => /^tg:\/\/101\/\d+$/.test(f.uri)))));
  await pg.evaluate(() => { S.imp.sezione = 'libri'; S.imp.libSez = 'libreria'; vaiScheda('libreria'); }); await att(400); await foto('6-libreria');
  v('libreria: scheda Telegram con i libri', await pg.evaluate(() => !!document.querySelector('.fonte-l') || document.querySelectorAll('#vista .lib-c').length >= 4));
  // ascolto in streaming: prima i capitoli scritti nel file da cui si parte
  const idA0 = await pg.evaluate(() => Object.values(S.libri).find(l => l.titolo === 'Libro A').id);
  await pg.evaluate(id => ascoltaLibro(id, false), idA0); await att(500);
  v('capitoli del file letti prima dell\'ascolto', await pg.evaluate(id => { const f = S.libri[id].file[0]; return f.capL && f.cap && f.cap.length === 3 && f.cap[1].n === 'Capitolo 2'; }, idA0), await pg.evaluate(id => S.libri[id].file[0], idA0));
  v('il lettore riceve gli indirizzi tg://', await pg.evaluate(() => /^tg:\/\//.test(window._libroCaricato.elenco[0].url)));
  // "finito" in mezzo al libro (streaming interrotto): non è finito, riprende dal punto
  await pg.evaluate(id => { const l = S.libri[id]; l.file[0].dur = 3600; l.pos = { i: 0, t: 1500 }; l.gruppo = 'corrente'; S.libroOra = id; libroFinito(); }, idA0); await att(400);
  v('fine spuria in mezzo: non segnato finito, riparte da 1500 s', await pg.evaluate(id => S.libri[id].gruppo !== 'finito' && window._libroCaricato.pos === 1500, idA0), await pg.evaluate(id => [S.libri[id].gruppo, window._libroCaricato.pos], idA0));
  await pg.evaluate(id => { const l = S.libri[id]; l.file[1].dur = 3000; l.pos = { i: 1, t: 2990 }; VL.riprese = 0; libroFinito(); }, idA0); await att(300);
  v('fine vera (ultimo file, alla fine): segnato finito', await pg.evaluate(id => S.libri[id].gruppo === 'finito', idA0));
  await pg.evaluate(id => { const l = S.libri[id]; l.gruppo = 'nuovo'; l.pos = { i: 0, t: 0 }; Lettore.ferma && Lettore.ferma(); S.libroOra = null; }, idA0);
  // download di Libro A: TDLib scarica, l'aggiornamento del file dà il percorso
  const idA = await pg.evaluate(() => Object.values(S.libri).find(l => l.titolo === 'Libro A').id);
  await pg.evaluate(id => AZ.libMenu({ dataset: { id } }), idA); await att(400);
  v('menu del libro: Scarica', await pg.evaluate(() => !!document.querySelector('#foglio [data-a="tgScarica"]')));
  await clic('#foglio [data-a="tgScarica"]'); await att(400);
  v('download chiesto per le due parti', await pg.evaluate(() => JSON.stringify(TgFinto.st.dl) === '[601,602]'), await pg.evaluate(() => TgFinto.st.dl));
  await pg.evaluate(() => [601, 602].forEach((id, k) => TgFinto.emetti('tgFile', { file: { id, local: { is_downloading_completed: true, path: '/dati/tg/' + id + '.mp3', downloaded_size: 10 } } }))); await att(300);
  v('scaricato: il lettore usa i file sul telefono', await pg.evaluate(id => { const l = S.libri[id]; return l.file.every(f => f.loc) && elencoLibro(l)[0].url === '/dati/tg/601.mp3'; }, idA));
  await pg.evaluate(() => { S.tg.canali['101'].dest = 'musica'; return tgAggiornaLibri(); }); await att(500);
  v('canale passato alla musica: i suoi libri spariscono', await pg.evaluate(() => !Object.values(S.libri).some(l => l.src === 'tg')));
  v('nessun errore di pagina', !err.length, err);
  console.log(ok ? 'TUTTO OK' : 'QUALCOSA NON VA');
  await b.close(); process.exit(ok ? 0 : 1);
})();
