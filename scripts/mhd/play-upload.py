#!/usr/bin/env python3
"""Nahrá AAB do interného testovania v Google Play (Play Developer API).

Použitie: play-upload.py <súbor.aab> <versionCode> <názov verzie> [verzia v CHANGELOG]
Servisný účet: JSON v premennej PLAY_JSON (secret PLAY_SERVICE_ACCOUNT_JSON).
Poznámky k vydaniu: PLAY_NOTES, inak z releases/CHANGELOG.txt.

- Len stopa „internal“ — do produkcie vydáva play-release.py po schválení.
- Commit s changesInReviewBehavior=ERROR_IF_IN_REVIEW: keď je v Play niečo v kontrole,
  skončí chybou, kontrolu nezruší a nič neodošle.
- Pri akejkoľvek chybe sa rozpracovaná zmena (edit) zmaže — v Play nič neostane.
"""
import importlib.util
import json
import os
import sys

import requests
from google.auth.transport.requests import Request
from google.oauth2 import service_account

spec = importlib.util.spec_from_file_location('play_release', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'play-release.py'))
pr = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pr)

TRACK = 'internal'
UPLOAD = pr.API.replace('/androidpublisher/v3/', '/upload/androidpublisher/v3/')


def main():
    aab, code, name = sys.argv[1], int(sys.argv[2]), sys.argv[3]
    notes = os.environ.get('PLAY_NOTES') or pr.whatsnew(sys.argv[4] if len(sys.argv) > 4 else name)
    creds = service_account.Credentials.from_service_account_info(
        json.loads(os.environ['PLAY_JSON']), scopes=['https://www.googleapis.com/auth/androidpublisher'])
    creds.refresh(Request())
    H = {'Authorization': f'Bearer {creds.token}'}

    def call(method, url, timeout=60, headers=None, **kw):
        r = requests.request(method, url, headers={**H, **(headers or {})}, timeout=timeout, **kw)
        if not r.ok:
            raise pr.PlayError(f'{method} {url.split("/edits")[-1] or "/edits"}: {r.status_code} {r.text[:600]}')
        return r.json() if r.text.strip() else {}

    edit = call('POST', pr.API)['id']
    try:
        for t in call('GET', f'{pr.API}/{edit}/tracks').get('tracks', []):
            for rel in t.get('releases', []):
                print(f"  v Play: {t['track']} – {rel.get('name')} {rel.get('versionCodes')} {rel.get('status')}")
        with open(aab, 'rb') as f:
            up = call('POST', f'{UPLOAD}/{edit}/bundles?uploadType=media', timeout=600,
                      headers={'Content-Type': 'application/octet-stream'}, data=f)
        if up.get('versionCode') != code:
            raise pr.PlayError(f"nahratý versionCode {up.get('versionCode')} nesedí s {code}")
        call('PUT', f'{pr.API}/{edit}/tracks/{TRACK}', json={'track': TRACK, 'releases': [{
            'name': name, 'versionCodes': [str(code)], 'status': 'completed',
            'releaseNotes': [{'language': 'sk', 'text': notes}]}]})
        call('POST', f'{pr.API}/{edit}:commit?changesInReviewBehavior=ERROR_IF_IN_REVIEW')
    except (pr.PlayError, requests.RequestException) as e:
        requests.delete(f'{pr.API}/{edit}', headers=H, timeout=60)
        if 'CHANGES_ALREADY_IN_REVIEW' in str(e):
            sys.exit('::error::V Google Play je už niečo v kontrole — nahratie sa nespravilo a kontrola beží ďalej. Skús po jej skončení.')
        sys.exit(f'::error::{e}')
    print(f'✓ {name} (versionCode {code}) je v stope „{TRACK}“.\nČo je nové:\n{notes}')


if __name__ == '__main__':
    main()
