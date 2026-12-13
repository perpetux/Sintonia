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
      chiedi: function (q) { return Plug.tgChiedi({ q: q }).then(function (r) { return errore(r && r.r); }); }
    };
  }
  if (window.TgFinto) {
    TgFinto.emetti = emetti;
    return {
      on: function (f) { asc.push(f); },
      stato: function (avvia) { return Promise.resolve(TgFinto.stato(avvia)); },
      chiedi: function (q) { return Promise.resolve(TgFinto.chiedi(JSON.parse(JSON.stringify(q)))).then(errore); }
    };
  }
  return {
    on: function () {},
    stato: function () { return Promise.resolve({ disponibile: false, perche: 'browser' }); },
    chiedi: function () { return Promise.reject({ code: 0, message: 'browser' }); }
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
    if (im) im.outerHTML = cop({ titolo: c.t, id: c.id }, srcTg(p));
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
    if (sc[id]) { delete sc[id]; salvaStato(); ridisegnaCanale(id); return; }
    var c = VT.chat.find(function (x) { return x.id === id; });
    sc[id] = { t: c ? c.t : '', dest: 'libri', aggiunto: Date.now() };
    salvaStato(); ridisegnaCanale(id);
    tgProponi(id).then(function (dest) {
      var x = tgCanali()[id]; if (!x) return;
      if (!x.scelta) x.dest = dest;
      x.prop = dest; salvaStato(); ridisegnaCanale(id);
    });
  },
  tgDest: function (el) {
    var x = tgCanali()[el.dataset.id]; if (!x) return;
    x.dest = el.dataset.v; x.scelta = true; salvaStato(); ridisegnaCanale(el.dataset.id);
  },
  tgEsci: function () {
    conferma(T('Esci da Telegram?'), T('Esci'), true).then(function (si) {
      if (!si) return;
      TgN.chiedi({ '@type': 'logOut' }).catch(function () {});
      if (S.tg) S.tg.attivo = false;
      VT.me = null; VT.chat = null; VT.foto = {};
      salvaStato(); render();
    });
  }
};
Object.assign(AZ, AZT);
