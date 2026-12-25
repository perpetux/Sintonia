/* Telegram (solo versione GitHub): accesso con l'account dell'utente (TDLib nella parte nativa, Tg.java) e scelta dei
   canali dove stanno audiolibri e musica. Le richieste sono quelle di TDLib (td_api.tl); la risposta {"@type":"error"}
   diventa un errore. Nel browser Telegram non c'è, salvo window.TgFinto (prove). */
'use strict';

ICONE.chat = '<path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 8.5 8.5 0 0 1-3.8-.9L3 21l1.9-5.7A8.4 8.4 0 0 1 12 3.1a8.4 8.4 0 0 1 9 8.4z"/>'; // Feather Icons (MIT)

var VT = { disp: null, perche: '', stato: null, rete: '', me: null, chat: null, carica: false, err: '', foto: {}, prop: {}, cambia: false, q: '' };

var TgN = (function () {
  var asc = [];
  function emetti(t, d) { asc.forEach(function (f) { f(t, d); }); }
  function errore(x) { if (!x || x['@type'] === 'error') throw x || { code: 0, message: 'vuoto' }; return x; }
  if (Plug) {
    ['tgStato', 'tgFile'].forEach(function (t) {
      try { Promise.resolve(Plug.addListener(t, function (d) { emetti(t, d); })).catch(function () {}); } catch (e) {}
    });
    return {
      on: function (f) { asc.push(f); },
      stato: function (avvia) { return Plug.tgStato({ avvia: !!avvia }); },
      chiedi: function (q) { return Plug.tgChiedi({ q: q }).then(function (r) { return errore(r && r.r); }); },
      capitoli: function (uri, nome) { return Plug.tgCapitoli({ uri: uri, nome: nome }).then(function (r) { return r && r.cap || []; }); }
    };
  }
  if (window.TgFinto) {
    TgFinto.emetti = emetti;
    return {
      on: function (f) { asc.push(f); },
      stato: function (avvia) { return Promise.resolve(TgFinto.stato(avvia)); },
      chiedi: function (q) { return Promise.resolve(TgFinto.chiedi(JSON.parse(JSON.stringify(q)))).then(errore); },
      capitoli: function (uri, nome) { return Promise.resolve(TgFinto.capitoli ? TgFinto.capitoli(uri, nome) : []); }
    };
  }
  return {
    on: function () {},
    stato: function () { return Promise.resolve({ disponibile: false, perche: 'browser' }); },
    chiedi: function () { return Promise.reject({ code: 0, message: 'browser' }); },
    capitoli: function () { return Promise.resolve([]); }
  };
})();

function tgTipo() { return VT.stato && VT.stato['@type'] || ''; }
function tgPronto() { return tgTipo() === 'authorizationStateReady'; }
function tgCanali() { if (!S.tg) S.tg = { canali: {} }; if (!S.tg.canali) S.tg.canali = {}; return S.tg.canali; }
function srcTg(p) { return p && NATIVO && window.Capacitor && Capacitor.convertFileSrc ? Capacitor.convertFileSrc(p) : p || ''; }

/* ---------- stato ---------- */
function tgAggiorna(d) {
  if (!d) return;
  VT.disp = !!d.disponibile; VT.perche = d.perche || '';
  if (d.stato) VT.stato = d.stato;
  if (d.rete) VT.rete = d.rete;
  var t = tgTipo();
  if (t === 'authorizationStateReady') {
    tgCanali();
    if (!S.tg.attivo) { S.tg.attivo = true; salvaStato(); }
    if (!VT.me) tgCaricaMe();
  }
  if (t === 'authorizationStateClosed' || t === 'authorizationStateLoggingOut') { VT.me = null; VT.chat = null; VT.foto = {}; }
  if (foglioAperto && $('#foglio .tg-f')) {
    if (t === 'authorizationStateReady') { chiudiFoglio().then(function () { toast(T('Collegato')); foglioCanali(); }); }
    else foglioTg();
  } else if (V.scheda === 'altro') render();
}
TgN.on(function (t, d) { if (t === 'tgStato') tgAggiorna(d); });

/* disponibile in questa build? (e, se l'utente l'aveva collegato, si riprende la sessione) */
function tgControlla() {
  if (VT.controllo) return VT.controllo;
  VT.controllo = TgN.stato(!!(S.tg && S.tg.attivo)).then(function (d) { tgAggiorna(d); return d; }, function () { VT.disp = false; });
  return VT.controllo;
}
function tgCaricaMe() {
  return TgN.chiedi({ '@type': 'getMe' }).then(function (u) {
    VT.me = { nome: [u.first_name, u.last_name].filter(Boolean).join(' '), tel: u.phone_number ? '+' + u.phone_number : '' };
    if (V.scheda === 'altro') render();
  }, function () {});
}

/* ---------- Altro ---------- */
function righeTelegram() {
  if (CANALE === 'play') return '';
  if (VT.disp === null) { tgControlla().then(function () { if (VT.disp && V.scheda === 'altro') render(); }); return ''; }
  if (!VT.disp) return '';
  var h = '<h3 class="sez">Telegram</h3><div class="lista">';
  if (!tgPronto()) {
    var attesa = S.tg && S.tg.attivo && (!VT.stato || tgTipo() === 'authorizationStateWaitTdlibParameters');
    return h + '<button class="voce" data-a="tgAccedi">' + I('chat', 22) + '<span class="t">' + T('Accedi a Telegram') + '</span>' +
      (attesa ? '<span class="v"><div class="carica"></div></span>' : I('freccia', 16, 2.2)) + '</button></div>';
  }
  var c = tgCanali(), n = Object.keys(c).length;
  return h + '<div class="voce">' + I('chat', 22) + '<span class="t">' + esc(VT.me ? VT.me.nome || VT.me.tel : 'Telegram') + (VT.me && VT.me.tel ? '<small>' + esc(VT.me.tel) + '</small>' : '') + '</span>' +
    (VT.rete && VT.rete !== 'connectionStateReady' ? '<span class="v"><div class="carica"></div></span>' : '') + '</div>' +
    '<button class="voce" data-a="tgCanali">' + I('griglia', 22) + '<span class="t">' + T('Canali') + '</span><span class="v">' + n + '</span>' + I('freccia', 16, 2.2) + '</button>' +
    (tgCanaliLibri().length ? '<button class="voce" data-a="tgAggiornaLibri">' + I('aggiorna', 22) + '<span class="t">' + T('Aggiorna gli audiolibri') + '</span><span class="v">' + (VTL.corso ? '<div class="carica"></div>' : S.tg.letto ? dataBreve(S.tg.letto) + ' ' + new Date(S.tg.letto).toTimeString().slice(0, 5) : '') + '</span></button>' : '') +
    '<button class="voce" data-a="tgEsci">' + I('esporta', 22) + '<span class="t">' + T('Esci') + '</span></button></div>';
}

/* ---------- accesso: numero, codice, password ---------- */
function foglioTg() {
  var t = tgTipo(), a = VT.stato || {}, h = '<div class="tg-f"><h2>' + T('Accedi a Telegram') + '</h2>';
  var err = VT.err ? '<p class="tg-err">' + esc(VT.err) + '</p>' : '';
  if (t === 'authorizationStateWaitPhoneNumber' || VT.cambia && /WaitCode|WaitPassword/.test(t)) {
    h += '<input class="campo" id="tg-tel" type="tel" inputmode="tel" autocomplete="tel" placeholder="' + T('Numero di telefono') + '" value="' + esc(VT.tel || '') + '" style="margin-top:12px">' + err +
      '<button class="btn" id="tg-ok" style="width:100%;margin-top:12px" data-a="tgNumero">' + T('Invia il codice') + '</button>' +
      '<p class="tg-nota">' + T('Collegamento non ufficiale tramite l\'API di Telegram') + '</p>';
  } else if (t === 'authorizationStateWaitCode') {
    var tipo = a.code_info && a.code_info.type && a.code_info.type['@type'] || '';
    var dove = /Sms/.test(tipo) ? T('Codice inviato per SMS') : /Call/.test(tipo) ? T('Codice in arrivo con una chiamata') : T('Codice inviato su Telegram');
    h += '<p class="tg-info">' + esc(dove) + (a.code_info && a.code_info.phone_number ? ' · +' + esc(String(a.code_info.phone_number).replace(/^\+/, '')) : '') + '</p>' +
      '<input class="campo" id="tg-cod" inputmode="numeric" autocomplete="one-time-code" placeholder="' + T('Codice') + '" style="margin-top:8px">' + err +
      '<button class="btn" id="tg-ok" style="width:100%;margin-top:12px" data-a="tgCodice">' + T('Accedi') + '</button>' +
      '<button class="btn l" style="width:100%;margin-top:6px" data-a="tgCambia">' + T('Cambia numero') + '</button>';
  } else if (t === 'authorizationStateWaitPassword') {
    h += (a.password_hint ? '<p class="tg-info">' + esc(a.password_hint) + '</p>' : '') +
      '<input class="campo" id="tg-pw" type="password" autocomplete="current-password" placeholder="' + T('Password di Telegram') + '" style="margin-top:8px">' + err +
      '<button class="btn" id="tg-ok" style="width:100%;margin-top:12px" data-a="tgPassword">' + T('Accedi') + '</button>';
  } else if (/WaitEmail|WaitRegistration|WaitPremium|WaitOtherDevice/.test(t)) {
    h += '<p class="tg-info">' + T('Accesso non possibile da qui: completalo nell\'app di Telegram e riprova') + '</p>' +
      '<button class="btn l" style="width:100%;margin-top:6px" data-a="tgCambia">' + T('Cambia numero') + '</button>';
  } else {
    h += '<div class="vuoto"><div class="carica"></div></div>';
  }
  var foc = document.activeElement && document.activeElement.id;
  apriFoglio(h + '</div>', function (f) {
    var c = f.querySelector('#tg-tel, #tg-cod, #tg-pw');
    if (c) {
      c.addEventListener('keydown', function (e) { if (e.key === 'Enter') { var b = $('#tg-ok'); if (b) b.click(); } });
      if (!foc || foc === c.id || !/^tg-/.test(foc)) setTimeout(function () { c.focus(); }, 80);
    }
  });
}
function tgErrore(e) {
  var m = String(e && e.message || '');
  if (/PHONE_NUMBER_INVALID|PHONE_NUMBER_BANNED/.test(m)) return T('Numero non valido');
  if (/PHONE_CODE_INVALID|PHONE_CODE_EMPTY/.test(m)) return T('Codice sbagliato');
  if (/PHONE_CODE_EXPIRED/.test(m)) return T('Codice scaduto');
  if (/PASSWORD_HASH_INVALID/.test(m)) return T('Password sbagliata');
  if (e && e.code === 429 || /FLOOD|Too Many/i.test(m)) return T('Troppi tentativi, riprova più tardi');
  return T('Telegram non raggiungibile');
}
function tgInvia(q, testo) {
  var b = $('#tg-ok'); if (b) b.innerHTML = '<div class="carica piccola"></div>';
  VT.err = '';
  return TgN.chiedi(q).then(function () { VT.cambia = false; }, function (e) {
    VT.err = tgErrore(e);
    if (b) b.textContent = testo;
    var p = $('#foglio .tg-err');
    if (p) p.textContent = VT.err; else if (b) b.insertAdjacentHTML('beforebegin', '<p class="tg-err">' + esc(VT.err) + '</p>');
  });
}

/* ---------- canali dei media ---------- */
function tgCaricaChat() {
  if (VT.carica) return VT.carica;
  var liste = [{ '@type': 'chatListMain' }, { '@type': 'chatListArchive' }];
  VT.carica = Promise.all(liste.map(function (cl) {
    return TgN.chiedi({ '@type': 'loadChats', chat_list: cl, limit: 300 }).catch(function () {})
      .then(function () { return TgN.chiedi({ '@type': 'getChats', chat_list: cl, limit: 500 }); })
      .then(function (r) { return r.chat_ids || []; }, function () { return []; });
  })).then(function (ll) {
    var ids = [];
    ll.forEach(function (l) { l.forEach(function (id) { if (ids.indexOf(id) < 0) ids.push(id); }); });
    return Promise.all(ids.map(function (id) { return TgN.chiedi({ '@type': 'getChat', chat_id: id }).catch(function () { return null; }); }));
  }).then(function (chat) {
    VT.chat = chat.filter(function (c) { return c && c.type && /chatTypeSupergroup|chatTypeBasicGroup/.test(c.type['@type']); }).map(function (c) {
      return { id: String(c.id), t: c.title || '', canale: !!c.type.is_channel, foto: c.photo && c.photo.small || null };
    });
    // i nomi dei canali scelti restano aggiornati
    var sc = tgCanali(); VT.chat.forEach(function (c) { if (sc[c.id] && c.t) sc[c.id].t = c.t; });
    VT.carica = false;
    VT.chat.forEach(tgFoto);
    if (foglioAperto && $('#foglio .tg-canali')) foglioCanali();
  }, function () { VT.carica = false; VT.chat = VT.chat || []; if (foglioAperto && $('#foglio .tg-canali')) foglioCanali(); });
  return VT.carica;
}
function tgFoto(c) {
  var f = c.foto; if (!f || VT.foto[c.id]) return;
  var metti = function (p) {
    VT.foto[c.id] = p;
    var im = document.querySelector('[data-tgf="' + c.id + '"]');
    if (im) im.innerHTML = cop({ titolo: c.t, id: c.id }, srcTg(p));
  };
  if (f.local && f.local.is_downloading_completed && f.local.path) { metti(f.local.path); return; }
  TgN.chiedi({ '@type': 'downloadFile', file_id: f.id, priority: 1, offset: 0, limit: 0, synchronous: true })
    .then(function (x) { if (x.local && x.local.path) metti(x.local.path); }, function () {});
}
function copTg(c) { return '<div class="c" data-tgf="' + c.id + '">' + cop({ titolo: c.t, id: c.id }, VT.foto[c.id] ? srcTg(VT.foto[c.id]) : '') + '</div>'; }

function rigaCanale(c) {
  var x = tgCanali()[c.id], dest = x ? x.dest || 'libri' : '';
  return '<div class="tg-c' + (x ? ' on' : '') + '" data-tgr="' + c.id + '">' +
    '<button class="voce" data-a="tgCanale" data-id="' + c.id + '">' + copTg(c) + '<span class="t">' + esc(c.t) + '<small>' + T(c.canale ? 'Canale' : 'Gruppo') + '</small></span>' +
    '<span class="tg-sp">' + (x ? I('spunta', 18, 2.6) : '') + '</span></button>' +
    (x ? '<div class="tg-dest"><div class="seg">' + [['libri', T('Audiolibri')], ['musica', T('Musica')]].map(function (v) {
      return '<button class="' + (v[0] === dest ? 'on' : '') + '" data-a="tgDest" data-id="' + c.id + '" data-v="' + v[0] + '">' + v[1] + '</button>';
    }).join('') + '</div>' + (x.prop ? '' : '<div class="carica piccola"></div>') + '</div>' : '') + '</div>';
}
function foglioCanali() {
  var h = '<div class="tg-canali"><h2>' + T('Canali') + '</h2>';
  if (!VT.chat) { tgCaricaChat(); apriFoglio(h + '<div class="vuoto"><div class="carica"></div></div></div>'); return; }
  var sc = tgCanali(), q = piega(VT.q || '');
  var l = VT.chat.filter(function (c) { return !q || piega(c.t).indexOf(q) >= 0; });
  l = l.filter(function (c) { return sc[c.id]; }).concat(l.filter(function (c) { return !sc[c.id]; }));
  if (VT.chat.length > 12) h += '<input class="campo" id="tg-cerca" type="search" placeholder="' + T('Cerca') + '" value="' + esc(VT.q || '') + '" style="margin:8px 0">';
  h += VT.chat.length ? '<div class="lista" id="tg-elenco">' + l.map(rigaCanale).join('') + '</div>' : '<div class="vuoto">' + I('chat', 44, 1.4) + '<span>' + T('Nessun canale') + '</span></div>';
  var foc = document.activeElement && document.activeElement.id === 'tg-cerca';
  apriFoglio(h + '</div>', function (f) {
    var c = f.querySelector('#tg-cerca'); if (!c) return;
    c.addEventListener('input', function () { VT.q = c.value; var x = piega(c.value); f.querySelectorAll('[data-tgr]').forEach(function (r) { var k = VT.chat.find(function (z) { return z.id === r.dataset.tgr; }); r.style.display = !x || k && piega(k.t).indexOf(x) >= 0 ? '' : 'none'; }); });
    if (foc) { c.focus(); c.setSelectionRange(c.value.length, c.value.length); }
  });
}
function ridisegnaCanale(id) {
  var r = document.querySelector('[data-tgr="' + id + '"]'), c = VT.chat && VT.chat.find(function (x) { return x.id === id; });
  if (r && c) r.outerHTML = rigaCanale(c);
}

/* destinazione proposta guardando gli ultimi audio e file del canale (durata, estensione, "parte 2", "cd1"...) */
function tgProponi(id) {
  var cerca = function (filtro) {
    return TgN.chiedi({ '@type': 'searchChatMessages', chat_id: Number(id), query: '', from_message_id: 0, offset: 0, limit: 50, filter: { '@type': filtro } })
      .catch(function () { return { total_count: 0, messages: [] }; });
  };
  return Promise.all([cerca('searchMessagesFilterAudio'), cerca('searchMessagesFilterDocument')]).then(function (r) {
    var libri = 0, musica = 0, parti = /\b(cap(itolo)?|parte|part|cd|disc|chapter|kapitel|chapitre)\s*\d/i;
    (r[0].messages || []).forEach(function (m) {
      var a = m.content && m.content.audio; if (!a) return;
      var nome = (a.file_name || '') + ' ' + (a.title || '');
      if (a.duration >= 1200 || parti.test(nome)) libri++; else if (a.duration > 0) musica++;
    });
    (r[1].messages || []).forEach(function (m) {
      var d = m.content && m.content.document; if (!d) return;
      var n = (d.file_name || '').toLowerCase();
      if (/\.(m4b|zip|rar|7z)$/.test(n)) libri++;
      else if (/\.(mp3|m4a|flac|ogg|opus|aac|wav)$/.test(n)) { if (parti.test(n)) libri++; else musica++; }
    });
    return musica > libri ? 'musica' : 'libri';
  });
}

var AZT = {
  tgAccedi: function () {
    VT.err = ''; VT.cambia = false;
    foglioTg();
    TgN.stato(true).then(tgAggiorna, function () {});
  },
  tgNumero: function () {
    var n = ($('#tg-tel').value || '').replace(/[^\d+]/g, '');
    VT.tel = n;
    if (n.replace(/\D/g, '').length < 6) { VT.err = T('Numero non valido'); foglioTg(); return; }
    tgInvia({ '@type': 'setAuthenticationPhoneNumber', phone_number: n }, T('Invia il codice'));
  },
  tgCodice: function () {
    var c = ($('#tg-cod').value || '').replace(/\D/g, ''); if (!c) return;
    tgInvia({ '@type': 'checkAuthenticationCode', code: c }, T('Accedi'));
  },
  tgPassword: function () {
    var p = $('#tg-pw').value || ''; if (!p) return;
    tgInvia({ '@type': 'checkAuthenticationPassword', password: p }, T('Accedi'));
  },
  tgCambia: function () { VT.cambia = true; VT.err = ''; foglioTg(); },
  tgCanali: function () { VT.q = ''; foglioCanali(); },
  tgCanale: function (el) {
    var id = el.dataset.id, sc = tgCanali();
    if (sc[id]) { delete sc[id]; salvaStato(); ridisegnaCanale(id); tgAggiornaPresto(); return; }
    var c = VT.chat.find(function (x) { return x.id === id; });
    sc[id] = { t: c ? c.t : '', dest: 'libri', aggiunto: Date.now() };
    salvaStato(); ridisegnaCanale(id);
    tgProponi(id).then(function (dest) {
      var x = tgCanali()[id]; if (!x) return;
      if (!x.scelta) x.dest = dest;
      x.prop = dest; salvaStato(); ridisegnaCanale(id); tgAggiornaPresto();
    });
  },
  tgDest: function (el) {
    var x = tgCanali()[el.dataset.id]; if (!x) return;
    x.dest = el.dataset.v; x.scelta = true; salvaStato(); ridisegnaCanale(el.dataset.id); tgAggiornaPresto();
  },
  tgEsci: function () {
    conferma(T('Esci da Telegram?'), T('Esci'), true).then(function (si) {
      if (!si) return;
      TgN.chiedi({ '@type': 'logOut' }).catch(function () {});
      if (S.tg) S.tg.attivo = false;
      // TDLib all'uscita cancella i file: i libri restano (posizione, serie) ma vanno riscaricati dopo un nuovo accesso
      Object.keys(S.libri).forEach(function (id) { var l = S.libri[id]; if (l.src === 'tg') l.file.forEach(function (f) { f.loc = ''; }); });
      VT.dl = {}; VTL.pronti = {};
      VT.me = null; VT.chat = null; VT.foto = {};
      salvaStato(); render();
    });
  }
};
Object.assign(AZ, AZT);

/* =====================================================================================================================
   Audiolibri dai canali (fase 2). Stessa logica del ponte Telegram → Audiobookshelf di casa (provata su un canale vero):
   il canale si legge dal più vecchio a "blocchi" = messaggi accessori (testo, foto) + file audio consecutivi o un album.
   Ogni file audio è un libro, tranne le "Parte i/n" che restano insieme (e i blocchi con una sola didascalia).
   Titolo e autore dalla didascalia (🎧/✍️, "Titolo\nAutore", formato Shelfgram con 🔖 ASIN) o dal nome del file.
   ===================================================================================================================== */
var TG_AUDIO = /\.(m4b|m4a|mp3|aac|ogg|opus|flac|wav)$/i, TG_EBOOK = /\.(epub|pdf)$/i, TG_ARCH = /\.(rar|zip|7z|\d{3})$/i;
var TG_PARTE = /(?:parte|part)\s*(\d+)\s*\/\s*(\d+)/i;
var TG_EMOJI = /^[^\w\[(«"']+/;
var TG_SEQ = '(?:vol(?:ume)?\\.?|libro|book|episodio|ep\\.?|parte|titolo|n\\.)', TG_NUM = '(\\d+(?:[.,]\\d+)?)';
var TG_ROMANI = { i: '1', ii: '2', iii: '3', iv: '4', v: '5', vi: '6', vii: '7', viii: '8', ix: '9', x: '10' };

function tgTesto(m) { var c = m.content || {}; return (c.caption && c.caption.text || c.text && c.text.text || '').trim(); }
function tgFile(m) { // {nome, file, dur, tit, aut} del file del messaggio (audio o documento)
  var c = m.content || {};
  if (c['@type'] === 'messageAudio' && c.audio) return { nome: c.audio.file_name || (c.audio.title || 'audio') + '.mp3', file: c.audio.audio, dur: c.audio.duration || 0, tit: c.audio.title || '', aut: c.audio.performer || '', mime: c.audio.mime_type || '' };
  if (c['@type'] === 'messageDocument' && c.document) return { nome: c.document.file_name || '', file: c.document.document, dur: 0, mime: c.document.mime_type || '' };
  return null;
}
function tgCarico(m) { var f = tgFile(m); return !!f && (TG_AUDIO.test(f.nome) || TG_EBOOK.test(f.nome) || TG_ARCH.test(f.nome)); }
function tgFotoMsg(m) { // la misura più piccola che basta per la copertina (≥ 360 px), non l'originale
  var c = m.content || {}; if (c['@type'] !== 'messagePhoto' || !c.photo) return null;
  var s = (c.photo.sizes || []).slice().sort(function (a, b) { return (a.width || 0) - (b.width || 0); });
  var x = s.find(function (z) { return (z.width || 0) >= 360; }) || s[s.length - 1];
  return x && x.photo || null;
}

/* didascalia → {titolo, autore, narr, serie, asin} (null se non è un formato riconosciuto) */
function tgDidascalia(t) {
  var righe = String(t || '').split('\n').map(function (x) { return x.trim(); }).filter(function (x) { return x && !TG_PARTE.test(x); });
  if (!righe.length) return null;
  var o = null, asin = /^🔖\s*([A-Z0-9]{10})\s*$/m.exec(t);
  for (var i = 0; i < Math.min(6, righe.length); i++) {
    if (righe[i].charAt(0) === '✍') { o = { titolo: righe[0].replace(TG_EMOJI, ''), autore: righe[i].replace(TG_EMOJI, '') }; break; }
  }
  var base = righe.filter(function (x) { return !/^(🔅|🔖)/.test(x); }); // righe aggiunte per serie e ASIN
  if (!o && base.length >= 2 && base.length <= 3 && base.every(function (x) { return x.length < 120; })) o = { titolo: base[0], autore: base[1] };
  if (!o) return null;
  righe.forEach(function (r) {
    if (/^🎙/.test(r) || /^🎤/.test(r)) o.narr = r.replace(TG_EMOJI, '');
    if (/^📚/.test(r)) o.serie = r.replace(TG_EMOJI, '');
  });
  if (asin) o.asin = asin[1];
  return o;
}
function tgPulisciSerie(n, seq) {
  n = String(n || '').replace(/\s*[\[(]\s*(italian edition|edizione italiana)\s*[\])]/i, '').replace(/_/g, ' ').replace(/\s+/g, ' ').replace(/^\d+\s+/, '').replace(/[\s,.:_(#-]+$/, '').trim();
  if (!n || n.length < 3 || n.length > 80 || /^(ep|parti?|vol|stagione|episodi?)\b/i.test(n) || /^[ivxlc]+$/i.test(n)) return null;
  if (seq) { seq = String(seq).replace(',', '.'); if (parseFloat(seq) > 200) return null; }
  return { n: n, p: seq || '' };
}
function tgSerieDidascalia(t) { // "🔅 Serie, vol 3" e "📚 Serie #3"
  var r = String(t || '').split('\n').map(function (x) { return x.trim(); }).find(function (x) { return /^(🔅|📚)/.test(x); });
  if (!r) return null;
  r = r.replace(TG_EMOJI, '').replace(/\([^)]*\)?/g, '').trim();
  var m = /^(.*?)\s*#\s*([\d.,]+)\s*$/.exec(r); if (m) return tgPulisciSerie(m[1], m[2]);
  m = new RegExp('^' + TG_SEQ + '\\s*' + TG_NUM + '\\s*[-–:]\\s*(.+)$', 'i').exec(r); if (m) return tgPulisciSerie(m[2], m[1]); // "Volume 3 - Serie"
  if (new RegExp('[,\\s]*' + TG_SEQ + '?\\s*\\d+\\s*(?:-|e|–)\\s*\\d+', 'i').test(r)) return tgPulisciSerie(r.split(',')[0].replace(/\s+\d+\s*(?:-|e|–).*$/, ''), null);
  if (r.indexOf(',') >= 0) {
    var p = r.split(','), k = new RegExp('^\\s*' + TG_SEQ + '?\\s*(\\d+(?:[.,]\\d+)?|[ivx]+)\\b', 'i').exec(p.slice(1).join(','));
    return tgPulisciSerie(p[0], k ? TG_ROMANI[k[1].toLowerCase()] || k[1] : null);
  }
  m = new RegExp('^(.+?)\\s+' + TG_SEQ + '?\\s*' + TG_NUM + '$', 'i').exec(r);
  return m ? tgPulisciSerie(m[1], m[2]) : tgPulisciSerie(r, null);
}
function tgSerieDide(dida) { for (var i = 0; i < dida.length; i++) { var s = tgSerieDidascalia(dida[i]); if (s) return s; } return null; }
function tgSerieNome(nome) {
  var s = nome.replace(/\.[^.]+$/, '').replace(/_ /g, ': ').replace(/_/g, ' ').replace(/\[(B0[A-Z0-9]{8}|\d{9}[\dX])\]/g, '').replace(/꞉/g, ':');
  var m = new RegExp('^[\\[(]\\s*(.+?)\\s*' + TG_NUM + '\\s*[\\])]').exec(s); if (m) return tgPulisciSerie(m[1], m[2]);
  m = new RegExp('\\(([^()]+?),?\\s*' + TG_SEQ + '\\s*' + TG_NUM + '\\)', 'i').exec(s); if (m) return tgPulisciSerie(m[1], m[2]);
  if (s.indexOf(':') >= 0) { m = new RegExp('^\\s*(.+?)[,\\s-]+' + TG_SEQ + '?\\s*' + TG_NUM + '\\b', 'i').exec(s.split(':').pop()); return m ? tgPulisciSerie(m[1], m[2]) : null; }
  m = new RegExp('^\\s*(.+?)\\s+-\\s*vol(?:ume)?\\.?\\s*' + TG_NUM + '\\b', 'i').exec(s);
  return m ? tgPulisciSerie(m[1], m[2]) : null;
}
function tgTitoloNome(nome) {
  var s = nome.replace(/\.[^.]+$/, '').replace(/_ /g, ': ').replace(/_/g, ' ').replace(/\s*\[[A-Z0-9]{10}\]/g, '').trim();
  var i = s.lastIndexOf(' - ');
  if (i > 0) { var a = s.slice(i + 3).trim(); if (a.length > 0 && a.length <= 60 && !/^\d+$/.test(a)) return { titolo: s.slice(0, i).trim(), autore: a }; }
  return { titolo: s, autore: '' };
}

/* messaggi (dal più vecchio) → blocchi di libro */
function tgBlocchi(msgs) {
  var out = [], cur = [];
  msgs.forEach(function (m, i) {
    cur.push(m);
    var nx = msgs[i + 1];
    if (tgCarico(m)) {
      var album = nx && m.media_album_id && m.media_album_id !== '0' && nx.media_album_id === m.media_album_id;
      var seguito = nx && tgCarico(nx) && (!m.media_album_id || m.media_album_id === '0') && (!nx.media_album_id || nx.media_album_id === '0');
      if (!album && !seguito) { out.push(cur); cur = []; }
    }
  });
  return out;
}
/* blocchi → libri {chiave, titolo, autore, narr, serie, parte, asin, foto, file: [{msg, nome, dur, dim, fid}]} */
function tgLibriDaBlocchi(chatId, blocchi) {
  var libri = [], visti = {};
  blocchi.forEach(function (b) {
    var audio = b.filter(function (m) { var f = tgFile(m); return f && TG_AUDIO.test(f.nome); });
    if (!audio.length) return; // solo ebook o archivi: non ancora
    var foto = b.map(tgFotoMsg).filter(Boolean)[0] || null;
    var dida = b.filter(function (m) { return !tgCarico(m) && tgTesto(m); }).map(tgTesto).concat(audio.map(tgTesto).filter(Boolean));
    var d = dida.length ? tgDidascalia(dida[0]) : null;
    var senzaParte = {}; audio.forEach(function (m) { senzaParte[tgTesto(m).replace(TG_PARTE, '').trim()] = 1; });
    var unico = Object.keys(senzaParte).length === 1 && (audio.length === 1 || audio.every(function (m) { return TG_PARTE.test(tgTesto(m)); }));
    var gruppi = unico ? [audio] : audio.map(function (m) { return [m]; });
    gruppi.forEach(function (g) {
      var f0 = tgFile(g[0]), dn = tgTitoloNome(f0.nome);
      var tit = unico && d ? d.titolo : f0.tit && g.length === 1 && !dn.autore ? f0.tit : dn.titolo;
      var aut = unico && d ? d.autore : dn.autore || f0.aut || '';
      var serieD = unico && dida.length ? tgSerieDide(dida) : null, serie = serieD || tgSerieNome(f0.nome);
      var asinK = unico && d && d.asin || (/\b(B0[A-Z0-9]{8})\b/.exec(f0.nome) || [])[1] || ''; // per la chiave: non cambiarla, cambierebbe l'id del libro
      var asin = asinK || unico && (/🔖\s*([A-Z0-9]{10})\b/.exec(dida.join('\n')) || [])[1] || '';
      // parti "i/n" in ordine di numero (l'ultima copia di ogni parte), altrimenti in ordine di messaggio
      var file = g.map(function (m) { var f = tgFile(m), p = TG_PARTE.exec(tgTesto(m)); return { msg: m.id, nome: f.nome, dur: f.dur, dim: f.file && (f.file.size || f.file.expected_size) || 0, fid: f.file && f.file.id, parte: p ? +p[1] : 0 }; });
      if (file.every(function (x) { return x.parte; })) { var per = {}; file.forEach(function (x) { per[x.parte] = x; }); file = Object.keys(per).sort(function (a, b) { return a - b; }).map(function (k) { return per[k]; }); }
      var chiave = asinK || chatId + ':' + g[0].id;
      if (visti[chiave]) { var i = libri.indexOf(visti[chiave]); if (i >= 0) libri.splice(i, 1); } // ricaricato: vale l'ultima copia
      var l = { chiave: chiave, titolo: tit || dn.titolo, autore: aut, narr: unico && d && d.narr || '', serie: serie ? serie.n : '', parte: serie ? serie.p : '', serieDa: serieD ? 'dida' : serie ? 'nome' : '', asin: asin, foto: unico ? foto : null, file: file, data: (g[0].date || 0) * 1000 };
      visti[chiave] = l; libri.push(l);
    });
  });
  return libri;
}

function tgUsabile() { return CANALE !== 'play' && VT.disp === true; }
function tgCanaliLibri() { if (!S.tg || !S.tg.canali) return []; var c = S.tg.canali; return Object.keys(c).filter(function (id) { return c[id].dest === 'libri'; }); }

/* tutti i messaggi del canale, dal più vecchio (TDLib li tiene anche in archivio sul telefono) */
function tgLeggiCanale(chatId) {
  var tutti = [];
  function pagina(da) {
    return TgN.chiedi({ '@type': 'getChatHistory', chat_id: Number(chatId), from_message_id: da, offset: 0, limit: 100, only_local: false }).then(function (r) {
      var l = (r.messages || []).filter(Boolean);
      l = l.filter(function (m) { return !tutti.length || m.id < tutti[tutti.length - 1].id; });
      if (!l.length) return tutti.reverse();
      tutti = tutti.concat(l);
      return pagina(l[l.length - 1].id);
    });
  }
  return TgN.chiedi({ '@type': 'openChat', chat_id: Number(chatId) }).catch(function () {})
    .then(function () { return pagina(0); })
    .then(function (l) { TgN.chiedi({ '@type': 'closeChat', chat_id: Number(chatId) }).catch(function () {}); return l; });
}

/* libri del canale → S.libri (src 'tg'); posizione, segnalibri e scelte fatte a mano restano */
function tgUnisciLibri(chatId, libri) {
  var visti = {};
  libri.forEach(function (x) {
    var id = 'b' + hash('tg|' + chatId + '|' + x.chiave), l = S.libri[id];
    if (!l) l = S.libri[id] = { id: id, src: 'tg', titolo: '', autore: '', file: [], pos: { i: 0, t: 0 }, gruppo: 'nuovo', aggiunto: x.data || Date.now(), ultimo: 0, segni: [] };
    visti[id] = 1;
    l.tg = { chat: String(chatId), asin: x.asin || '', foto: x.foto ? { id: x.foto.id } : null };
    if (!l.titoloMan) l.titolo = x.titolo;
    if (!l.autoreMan) l.autore = window.pulisciAutore ? pulisciAutore(x.autore) : x.autore;
    l.serieDa = x.serieDa || '';
    if (!l.serieMan) { var sa = x.serieDa !== 'dida' && l.serieAud; l.serie = sa ? sa.n : x.serie; l.parte = sa ? sa.p : x.parte; } // didascalia, poi Audible, poi nome del file
    l.narr = x.narr || l.narr || '';
    var vecchi = {}; l.file.forEach(function (f) { vecchi[f.uri] = f; });
    l.file = x.file.map(function (f) {
      var uri = 'tg://' + chatId + '/' + f.msg, o = vecchi[uri] || {};
      return { uri: uri, nome: f.nome, dur: o.dur || f.dur || 0, dim: f.dim, fid: f.fid, tipo: '', loc: o.loc || '', cap: o.cap, capL: o.capL };
    });
    if (l.pos.i >= l.file.length) l.pos = { i: 0, t: 0 };
  });
  // spariti dal canale: i progressi restano da parte (conservaLibro) e passano al libro "nuovo" che corrisponde.
  // Lettura molto più corta della precedente (TDLib a volte si ferma prima): non si toglie niente.
  var n = Object.keys(visti).length, prima = S.tg && S.tg.canali && S.tg.canali[chatId] && S.tg.canali[chatId].libri || 0;
  if (!prima || n >= prima * 0.9) Object.keys(S.libri).forEach(function (id) {
    var l = S.libri[id];
    if (l.src === 'tg' && l.tg && l.tg.chat === String(chatId) && !visti[id] && id !== S.libroOra) togliLibro(id);
  });
  riprendiLibri(Object.keys(visti));
  return Math.max(n, prima && n < prima * 0.9 ? prima : 0);
}
function tgCopertine() { return curaCopLibri(true); } // copie sparite, poi le foto mancanti (libri.js)
/* foto dei libri del canale: TDLib le scarica una alla volta, ognuna è subito copiata nei file dell'app e salvata nello stato.
   (2026-12-20) Ogni foto ha 30 s: prima una foto bloccata (rete, file non servito) fermava tutto il giro per sempre.
   Due fallimenti = l.fotoKo ≥ 2 → la copertina si cerca su Audible (copDaCercare). Prima i libri in ascolto e i più recenti. */
function tgFotoLibro(x, prio) {
  if (!x || x.cop || !x.tg || !x.tg.foto || !tgPronto()) return Promise.resolve(false);
  var fid = x.tg.foto.id, scaduto = false;
  var tempo = new Promise(function (ok) { setTimeout(function () { scaduto = true; ok(null); }, 30000); });
  var dl = TgN.chiedi({ '@type': 'downloadFile', file_id: fid, priority: prio || 1, offset: 0, limit: 0, synchronous: true }).catch(function () { return null; });
  return Promise.race([dl, tempo]).then(function (f) {
    if (scaduto) TgN.chiedi({ '@type': 'cancelDownloadFile', file_id: fid, only_if_pending: false }).catch(function () {});
    if (x.cop) return true;
    if (f && f.local && f.local.path && f.local.is_downloading_completed !== false) {
      x.cop = f.local.path; x.copV = Date.now(); delete x.fotoKo; salvaCopLibro(x); salvaCopL(); return true;
    }
    x.fotoKo = (x.fotoKo || 0) + 1; x.copCercata = 0; salvaCopL(); return false;
  });
}
function tgScaricaCopertine() {
  if (VT.copGiro) return VT.copGiro;
  var l = Object.keys(S.libri).map(function (id) { return S.libri[id]; })
    .filter(function (l) { return l.src === 'tg' && !l.copMan && !l.cop && l.tg && l.tg.foto && (l.fotoKo || 0) < 2; })
    .sort(function (a, b) { return (b.gruppo === 'corrente') - (a.gruppo === 'corrente') || (b.ultimo || 0) - (a.ultimo || 0) || (b.aggiunto || 0) - (a.aggiunto || 0); });
  if (!l.length) return Promise.resolve();
  VT.copGiro = l.reduce(function (p, x) {
    return p.then(function () {
      if (!S.libri[x.id]) return;
      return tgFotoLibro(x, 1).then(function (fatto) { if (fatto && inLibri()) ridisegnaLibri(); });
    });
  }, Promise.resolve()).then(function () { VT.copGiro = null; salvaStato(); if (inLibri()) rendiFermo(); }, function () { VT.copGiro = null; });
  return VT.copGiro;
}
var VTL = { corso: null };
function tgAggiornaLibri() {
  if (VTL.corso) return VTL.corso;
  if (!tgUsabile() || !tgPronto()) return Promise.resolve();
  var canali = tgCanaliLibri();
  // canali tolti: via i loro libri
  Object.keys(S.libri).forEach(function (id) { var l = S.libri[id]; if (l.src === 'tg' && (!l.tg || canali.indexOf(l.tg.chat) < 0) && id !== S.libroOra) togliLibro(id); });
  VL.scan = (VL.scan || 0) + 1; render();
  VTL.corso = canali.reduce(function (p, id) {
    return p.then(function () {
      return tgLeggiCanale(id).then(function (msgs) {
        var n = tgUnisciLibri(id, tgLibriDaBlocchi(id, tgBlocchi(msgs)));
        S.tg.canali[id].libri = n; S.tg.canali[id].letto = Date.now();
      }, function () {});
    });
  }, Promise.resolve()).then(function () {
    S.tg.letto = Date.now(); VTL.corso = null; VL.scan--; salvaStato(); rendiFermo();
    return tgCopertine();
  }, function () { VTL.corso = null; VL.scan--; render(); });
  return VTL.corso;
}

/* ---------- download per l'ascolto senza rete: li fa TDLib (files/tg-file), il libro tiene il percorso ---------- */
VT.dl = {}; // fid -> {libro, i, letti, totale}
function tgMenuLibro(l) {
  var tutti = l.file.length && l.file.every(function (f) { return f.loc; }), qualcuno = l.file.some(function (f) { return f.loc; });
  var inCorso = l.file.some(function (f) { return VT.dl[f.fid]; });
  return (qualcuno ? '<button data-a="tgTogliDl" data-id="' + l.id + '">' + I('cestino', 24) + T('Togli il download') + '</button>' : '') +
    (!tutti && !inCorso ? '<button data-a="tgScarica" data-id="' + l.id + '">' + I('scarica', 24) + T('Scarica') + '</button>' : '') +
    (inCorso ? '<button data-a="tgFermaDl" data-id="' + l.id + '">' + I('x', 24) + T('Ferma il download') + ' · ' + tgPercDl(l) + '%</button>' : '');
}
function tgPercDl(l) {
  var tot = 0, letti = 0;
  l.file.forEach(function (f) { tot += f.dim || 0; letti += f.loc ? f.dim || 0 : VT.dl[f.fid] ? VT.dl[f.fid].letti : 0; });
  return tot ? Math.min(99, Math.round(letti / tot * 100)) : 0;
}
TgN.on(function (t, d) {
  if (t !== 'tgFile' || !d || !d.file) return;
  var f = d.file, x = VT.dl[f.id]; if (!x) return;
  var l = S.libri[x.libro]; if (!l || !l.file[x.i]) { delete VT.dl[f.id]; return; }
  x.letti = f.local && f.local.downloaded_size || 0;
  if (f.local && f.local.is_downloading_completed && f.local.path) {
    l.file[x.i].loc = f.local.path; delete VT.dl[f.id]; salvaStato();
    if (l.file.every(function (z) { return z.loc; })) { toast(T('Scaricato') + ': ' + l.titolo); render(); }
  } else if (f.local && !f.local.is_downloading_active && !f.local.can_be_downloaded) { delete VT.dl[f.id]; toast(T('Download non riuscito')); }
});
function tgRifaiFid(l) { // gli id dei file valgono per questa sessione di TDLib: se mancano si rileggono dai messaggi
  return Promise.all(l.file.map(function (f) {
    if (f.fid) return null;
    var p = f.uri.replace('tg://', '').split('/');
    return TgN.chiedi({ '@type': 'getMessage', chat_id: Number(p[0]), message_id: Number(p[1]) }).then(function (m) { var x = tgFile(m); if (x && x.file) f.fid = x.file.id; }, function () {});
  }));
}

/* ---------- aggiornamenti ---------- */
var tgAggiornaPresto = rimbalzo(function () { tgAggiornaLibri(); }, 1500);
TgN.on(function (t) {
  if (t !== 'tgStato' || !tgPronto()) return;
  if (!S.tg.letto || Date.now() - S.tg.letto > 6 * 3600e3) tgAggiornaPresto();
  else setTimeout(function () { if (!VTL.corso) tgScaricaCopertine(); }, 3000); // foto rimaste a metà: si riprende subito, non fra 6 ore
});
Object.assign(AZ, {
  tgScarica: function (el) {
    var l = S.libri[el.dataset.id]; if (!l) return;
    chiudiFoglio();
    tgRifaiFid(l).then(function () {
      l.file.forEach(function (f, i) {
        if (f.loc || !f.fid) return;
        VT.dl[f.fid] = { libro: l.id, i: i, letti: 0 };
        TgN.chiedi({ '@type': 'downloadFile', file_id: f.fid, priority: 8, offset: 0, limit: 0, synchronous: false }).then(function (x) {
          if (x.local && x.local.is_downloading_completed && x.local.path) { f.loc = x.local.path; delete VT.dl[f.fid]; salvaStato(); }
        }, function () { delete VT.dl[f.fid]; });
      });
      toast(T('Download iniziato'));
    });
  },
  tgFermaDl: function (el) {
    var l = S.libri[el.dataset.id]; if (!l) return;
    l.file.forEach(function (f) { if (VT.dl[f.fid]) { TgN.chiedi({ '@type': 'cancelDownloadFile', file_id: f.fid, only_if_pending: false }).catch(function () {}); delete VT.dl[f.fid]; } });
    chiudiFoglio();
  },
  tgTogliDl: function (el) {
    var l = S.libri[el.dataset.id]; if (!l) return;
    l.file.forEach(function (f) { if (f.loc && f.fid) TgN.chiedi({ '@type': 'deleteFile', file_id: f.fid }).catch(function () {}); f.loc = ''; });
    salvaStato(); chiudiFoglio(); render();
  },
  tgAggiornaLibri: function () { S.tg.letto = 0; tgAggiornaLibri(); render(); }
});

/* ---------- prima dell'ascolto: capitoli scritti nei file (m4b, mp3 con CHAP), letti a pezzi senza scaricare tutto ----------
   Prima quelli del file da cui si parte (TDLib scarica un file per volta: dopo, lo streaming lo userebbe), poi gli altri. */
VTL.pronti = {};
function tgCapitoliFile(l, i) {
  var f = l.file[i]; if (!f || f.capL) return Promise.resolve();
  var tempo = new Promise(function (ok) { setTimeout(ok, 25000); });
  return Promise.race([TgN.capitoli(f.uri, f.nome).then(function (cap) {
    f.capL = true;
    if (cap && cap.length > 1) f.cap = cap.map(function (c) { return { t: c.t, n: String(c.n || '').trim() }; });
  }, function () {}), tempo]);
}
function tgPrepara(l) {
  var i = Math.min(l.pos.i || 0, l.file.length - 1);
  return tgCapitoliFile(l, i).then(function () {
    salvaStato();
    // gli altri file in coda, uno alla volta, saltando quello in ascolto
    setTimeout(function () {
      l.file.reduce(function (p, f, k) { return p.then(function () { return k === l.pos.i ? null : tgCapitoliFile(l, k); }); }, Promise.resolve())
        .then(function () { salvaStato(); if (S.libroOra === l.id && lettoreAperto && lettoreAperto()) renderLettore(); });
    }, 8000);
  });
}
