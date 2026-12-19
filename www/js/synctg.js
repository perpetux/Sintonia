/* Sincronizzazione tramite Telegram (versione GitHub, anche dove Google Drive non si può usare, come in Sintonia YT).
   Lo stesso file di Drive (sintonia-sync.json) sta come documento in un messaggio dei Messaggi salvati dell'utente
   oppure in un suo canale dove è amministratore. A ogni giro il documento del messaggio si sostituisce (editMessageMedia);
   se non si può modificare se ne manda uno nuovo e il vecchio si cancella. Il messaggio si ritrova dalla didascalia
   (#sintoniasync) e dal nome del file. Unione e regole sono quelle di sync.js. */
'use strict';

var SYNC_TG_TAG = '#sintoniasync';

var RemotoTg = {
  _msg: null, _altri: [],
  chat: function () {
    var d = S.imp.syncTg;
    if (!d || !d.id) throw new Error('telegram: nessuna chat scelta');
    return Number(d.id);
  },
  /* TDLib avviato e accesso fatto (all'avvio dell'app può volerci qualche secondo) */
  pronto: function () {
    return Promise.resolve(window.tgControlla ? tgControlla() : null).then(function () {
      if (!VT.disp) throw new Error('telegram non disponibile');
      var fino = Date.now() + 20000;
      return new Promise(function (ok, no) {
        (function prova() {
          if (tgPronto()) { ok(); return; }
          if (Date.now() > fino || /Closed|WaitPhone|WaitCode|WaitPassword/.test(tgTipo())) { no(new Error('telegram non collegato')); return; }
          setTimeout(prova, 500);
        })();
      });
    });
  },
  mio: function (m) {
    var c = m && m.content;
    return !!(c && c['@type'] === 'messageDocument' && c.document && c.document.file_name === SYNC_FILE);
  },
  /* il messaggio più recente con il file; gli altri (doppioni nati da due telefoni insieme) si cancellano alla scrittura */
  trova: function () {
    var chat = RemotoTg.chat();
    return TgN.chiedi({ '@type': 'searchChatMessages', chat_id: chat, query: SYNC_TG_TAG, from_message_id: 0, offset: 0, limit: 20,
      filter: { '@type': 'searchMessagesFilterDocument' } })
      .then(function (r) { return (r.messages || []).filter(RemotoTg.mio); }, function () { return []; })
      .then(function (l) {
        if (l.length) return l;
        return TgN.chiedi({ '@type': 'getChatHistory', chat_id: chat, from_message_id: 0, offset: 0, limit: 100, only_local: false })
          .then(function (r) { return (r.messages || []).filter(RemotoTg.mio); }, function () { return []; });
      })
      .then(function (l) {
        var quando = function (m) { return Math.max(m.date || 0, m.edit_date || 0); };
        l.sort(function (a, b) { return quando(b) - quando(a) || b.id - a.id; });
        RemotoTg._msg = l[0] || null;
        RemotoTg._altri = l.slice(1).map(function (m) { return m.id; });
        return RemotoTg._msg;
      });
  },
  leggi: function () {
    return RemotoTg.pronto().then(RemotoTg.trova).then(function (m) {
      if (!m) return null;
      var f = m.content.document.document;
      return TgN.chiedi({ '@type': 'downloadFile', file_id: f.id, priority: 16, offset: 0, limit: 0, synchronous: true })
        .then(function (x) {
          if (!x || !x.local || !x.local.path) throw new Error('telegram: file non scaricato');
          return fetch(srcTg(x.local.path) + (srcTg(x.local.path).indexOf('?') < 0 ? '?' : '&') + 'v=' + Date.now());
        })
        .then(function (r) { if (!r.ok) throw new Error('telegram: lettura ' + r.status); return r.json(); });
    });
  },
  scrivi: function (dati) {
    var chat = RemotoTg.chat();
    return RemotoTg.pronto().then(function () { return Sistema.tgFileTesto(SYNC_FILE, JSON.stringify(dati)); }).then(function (path) {
      var cont = { '@type': 'inputMessageDocument', // TDLib recente: il file sta dentro inputDocument
        document: { '@type': 'inputDocument', document: { '@type': 'inputFileLocal', path: path }, disable_content_type_detection: true },
        caption: { '@type': 'formattedText', text: 'Sintonia ' + SYNC_TG_TAG } };
      var vecchio = RemotoTg._msg;
      var nuovo = function () {
        return TgN.chiedi({ '@type': 'sendMessage', chat_id: chat, input_message_content: cont,
          options: { '@type': 'messageSendOptions', disable_notification: true } }).then(function () { RemotoTg._msg = null; });
      };
      var p = vecchio
        ? TgN.chiedi({ '@type': 'editMessageMedia', chat_id: chat, message_id: vecchio.id, input_message_content: cont })
          .then(function (x) { RemotoTg._msg = x; }, function () {
            return nuovo().then(function () { RemotoTg._altri.push(vecchio.id); });
          })
        : nuovo();
      return p.then(function () {
        var via = RemotoTg._altri; RemotoTg._altri = [];
        if (via.length) return TgN.chiedi({ '@type': 'deleteMessages', chat_id: chat, message_ids: via, revoke: true }).catch(function () {});
      });
    });
  },
  elimina: function () {
    return RemotoTg.pronto().then(RemotoTg.trova).then(function (m) {
      var ids = (m ? [m.id] : []).concat(RemotoTg._altri);
      RemotoTg._msg = null; RemotoTg._altri = [];
      if (ids.length) return TgN.chiedi({ '@type': 'deleteMessages', chat_id: RemotoTg.chat(), message_ids: ids, revoke: true });
    });
  }
};

/* ---------- dove: Messaggi salvati o un canale dove l'utente può scrivere e modificare ---------- */
var VST = { dest: null, carica: null };
function syncTgDest() {
  if (VST.carica) return VST.carica;
  VST.carica = TgN.chiedi({ '@type': 'getMe' }).then(function (me) {
    return TgN.chiedi({ '@type': 'createPrivateChat', user_id: me.id, force: false }).then(function (c) { return c.id; }, function () { return me.id; });
  }).then(function (salvati) {
    var l = [{ id: String(salvati), t: T('Messaggi salvati'), salvati: true }];
    return Promise.resolve(VT.chat || tgCaricaChat()).then(function () {
      var canali = (VT.chat || []).filter(function (c) { return c.canale; });
      return Promise.all(canali.map(function (c) {
        return TgN.chiedi({ '@type': 'getChat', chat_id: Number(c.id) }).then(function (x) {
          return TgN.chiedi({ '@type': 'getSupergroup', supergroup_id: x.type.supergroup_id });
        }).then(function (sg) {
          var st = sg && sg.status || {}, t = st['@type'] || '', r = st.rights || {};
          var ok = t === 'chatMemberStatusCreator' || t === 'chatMemberStatusAdministrator' && r.can_post_messages !== false && r.can_edit_messages !== false && r.can_delete_messages !== false;
          return ok ? { id: c.id, t: c.t } : null;
        }, function () { return null; });
      }));
    }).then(function (canali) { VST.dest = l.concat(canali.filter(Boolean)); VST.carica = null; return VST.dest; });
  }, function (e) { VST.carica = null; throw e; });
  return VST.carica;
}
function foglioSyncTg() {
  var h = '<div class="sync-tg"><h2>' + T('Sincronizza su Telegram') + '</h2>';
  if (!VST.dest) {
    apriFoglio(h + '<div class="vuoto"><div class="carica"></div></div></div>');
    syncTgDest().then(function () { if (foglioAperto && $('#foglio .sync-tg')) foglioSyncTg(); },
      function () { chiudiFoglio(); toast(T('Telegram non raggiungibile')); });
    return;
  }
  h += '<div class="lista">' + VST.dest.map(function (d) {
    return '<button class="voce" data-a="syncTgDest" data-id="' + esc(d.id) + '">' +
      I(d.salvati ? 'segnalibro' : 'chat', 22) +
      '<span class="t">' + esc(d.t) + (d.salvati ? '' : '<small>' + T('Canale') + '</small>') + '</span></button>';
  }).join('') + '</div>';
  apriFoglio(h + '</div>');
}

/* riga in Altro → Sincronizzazione (vedi syncRighe in sync.js): %SEGNO% e %INT% li mette syncRighe */
function syncTgRiga(attiva) {
  var dest = attiva && S.imp.syncTg ? S.imp.syncTg.t : '';
  return '<button class="voce" data-a="syncTgInt">' + I('chat', 22) + '<span class="t">Telegram' + (dest ? '<small>' + esc(dest) + '</small>' : '') + '</span>%SEGNO%%INT%</button>';
}
AZ.syncTgInt = function () {
  if (syncAccensione) return;
  if (S.imp.sync && syncSuTg()) {
    conferma(T('Eliminare anche i dati su Telegram?'), T('Elimina'), true).then(function (si) {
      (si ? Remoto.elimina().catch(function () { toast(T('Sincronizzazione non riuscita')); }) : Promise.resolve()).then(syncSpegni).then(render);
    });
    return;
  }
  if (!tgPronto()) { if (AZ.tgAccedi) AZ.tgAccedi(); return; }
  VST.dest = null;
  foglioSyncTg();
};
AZ.syncTgDest = function (el) {
  var d = (VST.dest || []).find(function (x) { return x.id === el.dataset.id; });
  if (!d) return;
  chiudiFoglio().then(function () {
    // da Drive a Telegram: Drive si spegne (i dati restano lì), poi primo giro su Telegram
    return S.imp.sync ? syncSpegni() : null;
  }).then(function () {
    syncAccensione = 'tg'; render();
    S.imp.sync = true; S.imp.syncVia = 'tg'; S.imp.syncTg = { id: d.id, t: d.t }; RemotoTg._msg = null; salvaStato();
    return sincronizza('accensione');
  }).then(function () { syncAccensione = false; toast(T('Sincronizzazione attiva')); render(); },
    function (e) {
      syncAccensione = false; S.imp.sync = false; S.imp.syncVia = ''; S.imp.syncTg = null; salvaStato();
      toast(T('Sincronizzazione non riuscita') + (e && e.message ? ' (' + e.message + ')' : '')); render();
    });
};
