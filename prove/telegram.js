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
    window.TgFinto = {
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
          case 'downloadFile': return { '@type': 'file', id: q.file_id, local: { is_downloading_completed: true, path: icona } };
          case 'searchChatMessages': {
            const au = (d, n, t) => ({ content: { '@type': 'messageAudio', audio: { duration: d, file_name: n, title: t } } });
            const doc = n => ({ content: { '@type': 'messageDocument', document: { file_name: n } } });
            const f = q.filter['@type'];
            if (q.chat_id === 101) return { total_count: 3, messages: f.includes('Audio') ? [au(3600, 'Libro A parte 1.mp3'), au(3500, 'Libro A parte 2.mp3')] : [doc('Libro B.m4b')] };
            if (q.chat_id === 102) return { total_count: 3, messages: f.includes('Audio') ? [au(210, 'brano1.mp3', 'Brano A'), au(185, 'brano2.mp3', 'Brano B'), au(240, 'brano3.mp3', 'Brano C')] : [] };
            return { total_count: 0, messages: [] };
          }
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
  await pg.evaluate(() => { S.imp.sezione = 'libri'; vaiScheda('altro'); }); await att(500);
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
  v('nessun errore di pagina', !err.length, err);
  console.log(ok ? 'TUTTO OK' : 'QUALCOSA NON VA');
  await b.close(); process.exit(ok ? 0 : 1);
})();
