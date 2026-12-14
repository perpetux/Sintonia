#!/usr/bin/env python3
"""Google Play Developer API con l'account di servizio (segreto PLAY_SERVICE_ACCOUNT_JSON).

  play.py tracce
      elenca i canali (test interno, chiuso, produzione…) con le versioni presenti
  play.py carica --aab F.aab --traccia NOME [--mappatura M.txt] [--note NOTE.txt] [--nome "1.3.0 (130)"]
      carica l'AAB, la mappatura di R8 e le note e manda la versione nel canale (revisione di Google)

Le note sono nel formato di Play Console: <it-IT>testo</it-IT><en-US>text</en-US>.
I messaggi escono anche come annotazioni di GitHub (::notice::), leggibili dall'API pubblica.
"""
import argparse
import json
import os
import re
import sys

from google.oauth2 import service_account
from google.auth.transport.requests import AuthorizedSession

PACCHETTO = 'com.perpetux.sintonia'
BASE = 'https://androidpublisher.googleapis.com/androidpublisher/v3/applications/' + PACCHETTO
UPLOAD = 'https://androidpublisher.googleapis.com/upload/androidpublisher/v3/applications/' + PACCHETTO


def avviso(testo, tipo='notice'):
    print(testo)
    if os.environ.get('GITHUB_ACTIONS'):
        print('::%s::%s' % (tipo, testo.replace('\n', '%0A')))


def sessione():
    info = json.loads(os.environ['PLAY_SERVICE_ACCOUNT_JSON'])
    cred = service_account.Credentials.from_service_account_info(
        info, scopes=['https://www.googleapis.com/auth/androidpublisher'])
    return AuthorizedSession(cred)


def ok(r):
    if r.status_code >= 300:
        avviso('Errore %s: %s' % (r.status_code, r.text[:600]), 'error')
        sys.exit(1)
    return r.json() if r.content else {}


def tracce(s):
    e = ok(s.post(BASE + '/edits'))['id']
    try:
        for t in ok(s.get('%s/edits/%s/tracks' % (BASE, e))).get('tracks', []):
            rel = ['%s %s %s' % (r.get('name', '?'), r.get('status'), ','.join(r.get('versionCodes', []))) for r in t.get('releases', [])]
            avviso('Canale %s: %s' % (t['track'], '; '.join(rel) or 'vuoto'))
    finally:
        s.delete('%s/edits/%s' % (BASE, e))


def note(file):
    if not file or not os.path.exists(file):
        return []
    t = open(file, encoding='utf-8').read()
    return [{'language': l, 'text': x.strip()[:500]} for l, x in re.findall(r'<([a-zA-Z-]+)>\s*(.*?)\s*</\1>', t, re.S)]


def carica(s, a):
    e = ok(s.post(BASE + '/edits'))['id']
    with open(a.aab, 'rb') as f:
        b = ok(s.post('%s/edits/%s/bundles?uploadType=media' % (UPLOAD, e), data=f,
                      headers={'Content-Type': 'application/octet-stream'}, timeout=900))
    vc = str(b['versionCode'])
    avviso('AAB caricato: versionCode %s' % vc)
    if a.mappatura and os.path.exists(a.mappatura):
        with open(a.mappatura, 'rb') as f:
            ok(s.post('%s/edits/%s/apks/%s/deobfuscationFiles/proguard?uploadType=media' % (UPLOAD, e, vc), data=f,
                      headers={'Content-Type': 'application/octet-stream'}, timeout=900))
        avviso('Mappatura di R8 caricata')
    rel = {'versionCodes': [vc], 'status': 'completed', 'name': a.nome or vc}
    n = note(a.note)
    if n:
        rel['releaseNotes'] = n
    ok(s.put('%s/edits/%s/tracks/%s' % (BASE, e, a.traccia), json={'track': a.traccia, 'releases': [rel]}))
    r = s.post('%s/edits/%s:commit' % (BASE, e))
    if r.status_code >= 300 and 'changesNotSentForReview' in r.text:
        r = s.post('%s/edits/%s:commit?changesNotSentForReview=true' % (BASE, e))
        ok(r)
        avviso('Versione %s nel canale %s, NON mandata in revisione: va inviata da Play Console (Panoramica della pubblicazione)' % (rel['name'], a.traccia), 'warning')
        return
    ok(r)
    avviso('Versione %s nel canale %s, mandata in revisione (note: %s)' % (rel['name'], a.traccia, ', '.join(x['language'] for x in n) or 'nessuna'))


if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('azione', choices=['tracce', 'carica'])
    p.add_argument('--aab')
    p.add_argument('--traccia')
    p.add_argument('--mappatura')
    p.add_argument('--note')
    p.add_argument('--nome')
    a = p.parse_args()
    if not os.environ.get('PLAY_SERVICE_ACCOUNT_JSON'):
        avviso('Segreto PLAY_SERVICE_ACCOUNT_JSON mancante', 'error')
        sys.exit(1)
    s = sessione()
    tracce(s) if a.azione == 'tracce' else carica(s, a)
