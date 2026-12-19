// Sincronizzazione tramite Telegram tra due telefoni simulati: TDLib finto con un "server" comune (Messaggi salvati e
// un canale dell'utente), scelta della destinazione da Altro, primo invio, modifica dello stesso messaggio, lettura
// dall'altro telefono, doppioni cancellati, spegnimento con eliminazione. In più: "In ascolto" e Musica per Android Auto.
// Uso: server come per le altre prove, poi NODE_PATH=/tmp/pw/node_modules node prove/sync-tg.js
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium', args: ['--no-sandbox'] });
  const err = [];
  // "server" di Telegram: messaggi per chat e file per id
  const chat = { 777: [], 201: [], 202: [] }, file = {}; let prossimo = 1, prossimoFile = 1, chiamate = [], rifiuta = false;
  const nuovoFile = (testo) => { const id = prossimoFile++; file[id] = testo; return { id, size: testo.length, local: { path: '', is_downloading_completed: false } }; };
  const doc = (q) => ({ '@type': 'messageDocument', document: { file_name: q.input_message_content.document.document.path.split('/').pop(), document: nuovoFile(q._testo) }, caption: { text: q.input_message_content.caption.text } });
  async function server(q) {
    chiamate.push(q['@type']);
    const e = m => ({ '@type': 'error', code: 400, message: m });
    switch (q['@type']) {
      case 'getMe': return { '@type': 'user', id: 777, first_name: 'Utente', last_name: 'A', phone_number: '390000000000' };
      case 'createPrivateChat': return { '@type': 'chat', id: 777 };
      case 'loadChats': return e('Not Found');
      case 'getChats': return { '@type': 'chats', chat_ids: q.chat_list['@type'] === 'chatListMain' ? [201, 202, 203] : [] };
      case 'getChat': return ({ 201: { id: 201, title: 'Canale A', type: { '@type': 'chatTypeSupergroup', is_channel: true, supergroup_id: 11 } },
        202: { id: 202, title: 'Canale B', type: { '@type': 'chatTypeSupergroup', is_channel: true, supergroup_id: 12 } },
        203: { id: 203, title: 'Gruppo C', type: { '@type': 'chatTypeBasicGroup' } } })[q.chat_id];
      case 'getSupergroup': return { '@type': 'supergroup', status: q.supergroup_id === 11 ? { '@type': 'chatMemberStatusCreator' } : { '@type': 'chatMemberStatusMember' } };
      case 'searchChatMessages': return { '@type': 'foundChatMessages', messages: (chat[q.chat_id] || []).filter(m => m.content['@type'] === 'messageDocument' && m.content.caption.text.includes(q.query)).slice().reverse() };
      case 'getChatHistory': return { '@type': 'messages', messages: (chat[q.chat_id] || []).slice().reverse().slice(0, q.limit) };
      case 'sendMessage': { const m = { '@type': 'message', id: prossimo++, date: Math.floor(Date.now() / 1000), edit_date: 0, content: doc(q) }; chat[q.chat_id].push(m); return m; }
      case 'editMessageMedia': { if (rifiuta) return e('MESSAGE_EDIT_TIME_EXPIRED'); const m = chat[q.chat_id].find(x => x.id === q.message_id); if (!m) return e('Message not found'); m.content = doc(q); m.edit_date = Math.floor(Date.now() / 1000); return m; }
      case 'deleteMessages': chat[q.chat_id] = chat[q.chat_id].filter(m => q.message_ids.indexOf(m.id) < 0); return { '@type': 'ok' };
      case 'downloadFile': return { '@type': 'file', id: q.file_id, local: { is_downloading_completed: true, path: '/tgfinto/' + q.file_id + '/sintonia-sync.json' } };
    }
    return e('non previsto ' + q['@type']);
  }
  async function telefono(nome) {
    const ctx = await b.newContext({ locale: 'it-IT', viewport: { width: 390, height: 844 } });
    const pg = await ctx.newPage();
    await pg.route('**/tgfinto/**', r => { const id = +new URL(r.request().url()).pathname.split('/')[2]; r.fulfill({ status: file[id] != null ? 200 : 404, contentType: 'application/json', body: file[id] || '' }); });
    await pg.exposeFunction('tgServer', server);
    await pg.addInitScript(() => {
      localStorage.setItem('sintonia-avvio', '1');
      window.TgFinto = {
        stato: () => ({ disponibile: true, stato: { '@type': 'authorizationStateReady' } }),
        chiedi: q => {
          const c = q.input_message_content;
          if (c && c['@type'] === 'inputMessageDocument') { // come TDLib vera: inputDocument con dentro il file
            const f = c.document && c.document['@type'] === 'inputDocument' && c.document.document;
            if (!f || !f.path) return { '@type': 'error', code: 400, message: 'InputFile is not specified' };
            q._testo = (window._tgFile || {})[f.path];
          }
          return tgServer(q);
        }
      };
    });
    pg.on('pageerror', e => err.push(nome + ': ' + e.message));
    await pg.goto('http://127.0.0.1:8765/www/index.html'); await pg.waitForTimeout(700);
    await pg.evaluate(() => { S.tg = { attivo: true, canali: {} }; });
    return pg;
  }
  let ok = true; const v = (n, c, x) => { console.log((c ? 'OK   ' : 'NO   ') + n + (!c && x !== undefined ? '  → ' + JSON.stringify(x) : '')); ok = ok && !!c; };
  const A = await telefono('A'), B = await telefono('B');
  await A.setInputFiles('#file', path.resolve(__dirname, 'dati/prova.opml'));
  await A.waitForSelector('text=Importazione finita', { timeout: 20000 });
  const info = await A.evaluate(() => {
    chiudiFoglio();
    const pids = Object.keys(S.podcast), e1 = S.ep[pids[0]][0];
    e1.pos = 100; salvaPuntata(e1); S.imp.vel = 1.5; salvaStato();
    return { n: pids.length, e1: e1.id };
  });
  // Altro: riga Telegram e scelta della destinazione
  await A.evaluate(() => { vaiScheda('altro'); }); await A.waitForTimeout(600);
  v('Altro: riga Telegram nella sincronizzazione', await A.evaluate(() => !!document.querySelector('[data-a="syncTgInt"]')));
  v('Altro: Google Drive solo fuori da Sintonia YT', await A.evaluate(() => !!document.querySelector('[data-a="syncInt"]') === (CANALE !== 'yt')));
  await A.evaluate(() => document.querySelector('[data-a="syncTgInt"]').click());
  await A.waitForSelector('#foglio [data-a="syncTgDest"]', { timeout: 5000 });
  const dest = await A.evaluate(() => [...document.querySelectorAll('#foglio [data-a="syncTgDest"]')].map(x => x.querySelector('.t').firstChild.textContent));
  v('destinazioni: Messaggi salvati e solo i canali dove si è amministratori', dest.join('|') === 'Messaggi salvati|Canale A', dest);
  await A.screenshot({ path: '/tmp/sint-synctg-dest.png' });
  await A.evaluate(() => document.querySelector('#foglio [data-a="syncTgDest"][data-id="777"]').click());
  await A.waitForFunction(() => S.imp.sync && !syncInCorso && !syncAccensione, null, { timeout: 15000 });
  v('A: primo invio nei Messaggi salvati', chat[777].length === 1 && JSON.parse(file[chat[777][0].content.document.document.id]).app === 'sintonia', chat[777].length);
  v('A: riga Telegram accesa col nome della chat', await A.evaluate(() => /Messaggi salvati/.test(document.querySelector('[data-a="syncTgInt"]').innerText) && !!document.querySelector('[data-a="syncTgInt"] .int.on')));
  await A.evaluate(() => document.querySelector('[data-a="syncTgInt"]').scrollIntoView({ block: 'center' })); await A.screenshot({ path: '/tmp/sint-synctg-altro.png' });
  // B sceglie la stessa chat e riceve tutto
  const b1 = await B.evaluate(async i => {
    S.imp.sync = true; S.imp.syncVia = 'tg'; S.imp.syncTg = { id: '777', t: 'Messaggi salvati' };
    await sincronizza('prova');
    return { n: Object.keys(S.podcast).length, e1: (puntata(i.e1) || {}).pos, vel: S.imp.vel };
  }, info);
  v('B: riceve podcast, avanzamento e impostazioni da Telegram', b1.n === info.n && b1.e1 === 100 && b1.vel === 1.5, b1);
  const msgId = chat[777][0].id;
  await B.evaluate(async i => { puntata(i.e1).pos = 300; salvaPuntata(puntata(i.e1)); await new Promise(r => setTimeout(r, 20)); await sincronizza('prova'); }, info);
  v('B: modifica lo stesso messaggio (niente messaggi nuovi)', chat[777].length === 1 && chat[777][0].id === msgId, chat[777].map(m => m.id));
  const a2 = await A.evaluate(async i => { await sincronizza('prova'); return puntata(i.e1).pos; }, info);
  v('A: riceve la modifica di B', a2 === 300, a2);
  const n0 = chiamate.filter(x => x === 'editMessageMedia' || x === 'sendMessage').length;
  await A.evaluate(() => sincronizza('prova'));
  v('senza modifiche non si riscrive', chiamate.filter(x => x === 'editMessageMedia' || x === 'sendMessage').length === n0);
  // doppione (due telefoni partiti insieme): si tiene il più recente e l'altro si cancella alla scrittura
  const vecchio = JSON.parse(JSON.stringify(chat[777][0])); vecchio.id = 999; vecchio.date -= 100; vecchio.edit_date = 0; chat[777].unshift(vecchio);
  await A.evaluate(async i => { puntata(i.e1).pos = 400; await sincronizza('prova'); }, info);
  v('doppione cancellato, resta un messaggio', chat[777].length === 1 && chat[777][0].id === msgId, chat[777].map(m => m.id));
  // messaggio non più modificabile: se ne manda uno nuovo e il vecchio si cancella
  rifiuta = true;
  await A.evaluate(async i => { puntata(i.e1).pos = 500; await sincronizza('prova'); }, info);
  rifiuta = false;
  v('modifica rifiutata: nuovo messaggio e vecchio cancellato', chat[777].length === 1 && chat[777][0].id !== msgId && JSON.parse(file[chat[777][0].content.document.document.id]).ep, chat[777].map(m => m.id));
  // spegnimento con eliminazione
  await B.evaluate(() => { vaiScheda('altro'); }); await B.waitForTimeout(400);
  await B.evaluate(() => document.querySelector('[data-a="syncTgInt"]').click());
  await B.waitForSelector('#foglio [data-a="confSi"]'); await B.evaluate(() => document.querySelector('#foglio [data-a="confSi"]').click());
  await B.waitForFunction(() => !S.imp.sync, null, { timeout: 5000 });
  v('B: spenta ed eliminati i messaggi', chat[777].length === 0, chat[777].length);
  // Android Auto: "In ascolto" con puntata iniziata, Musica recente
  const au = await A.evaluate(async i => {
    const e = puntata(i.e1); e.pos = 120; e.suonata = Date.now(); e.ascoltata = false;
    M.perId.m1 = { id: 'm1', url: 'content://media/1', titolo: 'Brano A', artista: 'Artista A', album: 'Album A' };
    M.perId.m2 = { id: 'm2', url: 'content://media/2', titolo: 'Brano B', artista: 'Artista A', album: 'Album A' };
    ricordaMusica([M.perId.m1, M.perId.m2], 'Album A');
    const d = datiAuto();
    return { rec: d.recenti, mus: d.musica, t: d.t.recenti };
  }, info);
  v('Auto: "In ascolto" con la puntata iniziata e la musica', au.rec.indexOf(info.e1) >= 0 && au.rec.some(x => /^mus:/.test(x)), au.rec);
  v('Auto: lista di musica con i brani', au.mus.length === 1 && au.mus[0].brani.length === 2 && au.mus[0].t === 'Album A', au.mus);
  v('nessun errore di pagina', !err.length, err);
  console.log(ok ? 'TUTTO OK' : 'CI SONO ERRORI');
  await b.close(); process.exit(ok ? 0 : 1);
})();
