#!/usr/bin/env python3
"""
Lädt frei lizenzierte Naturaufnahmen und Musik von Wikimedia Commons
und schreibt den Katalog samt Nachweisen nach sounds/catalog.js.

Nur Lizenzen mit freier Weiterverwendung: CC0, gemeinfrei, CC BY, CC BY-SA.
Es wird bevorzugt die MP3-Fassung geladen, weil sie auf allen Geräten läuft (auch iPhone).

Aufruf (aus dem Ordner apps/relax):
  python3 tools/fetch_sounds.py                    # fehlende Aufnahmen laden
  python3 tools/fetch_sounds.py --force            # alle neu laden
  python3 tools/fetch_sounds.py --candidates sea-real   # Vorschläge ansehen
"""
import argparse
import html
import json
import os
import re
import ssl
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SOUNDS = os.path.join(ROOT, 'sounds')
SEARCH = os.path.join(ROOT, 'tools', 'sound_search.json')
CATALOG = os.path.join(SOUNDS, 'catalog.js')
API = 'https://commons.wikimedia.org/w/api.php'
UA = 'RelaxPWA-SoundFetcher/1.0 (open-licensed audio with attribution)'
MIN_SECS, MAX_SECS, MAX_BYTES = 45, 1200, 15_000_000

_cafile = os.environ.get('SSL_CERT_FILE') or os.environ.get('REQUESTS_CA_BUNDLE')
CTX = ssl.create_default_context(cafile=_cafile if _cafile and os.path.exists(_cafile) else None)


def get(url, params=None, binary=False):
    if params:
        url += '?' + urllib.parse.urlencode(params)
    # Vorschaubilder liegen auch unter upload.wikimedia.org (thumb.wikimedia.org ist oft nicht erreichbar)
    url = url.replace('://thumb.wikimedia.org/', '://upload.wikimedia.org/')
    for attempt in range(5):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': UA})
            with urllib.request.urlopen(req, context=CTX, timeout=60) as r:
                data = r.read()
                return data if binary else json.loads(data)
        except urllib.error.HTTPError as e:
            if e.code != 429 or attempt == 4:
                raise
            # Wikimedia bremst: die verlangte Wartezeit einhalten (mindestens 60 s)
            wait = max(60, int(e.headers.get('Retry-After') or 0))
            print(f'  … Wikimedia bittet um eine Pause, warte {wait} s', flush=True)
            time.sleep(wait)
        except Exception:  # noqa: BLE001
            if attempt == 4:
                raise
            time.sleep(10 * (attempt + 1))


def license_ok(name):
    n = (name or '').lower()
    if not n or re.search(r'\b(nc|nd)\b|-nc|-nd', n):
        return False
    return n.startswith('cc0') or 'public domain' in n or n.startswith('pd') or n.startswith('cc by') or n.startswith('cc-by')


def clean(text):
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', '', text or ''))).strip()


def info_params(**extra):
    p = {'action': 'query', 'format': 'json', 'prop': 'videoinfo',
         'viprop': 'url|size|mime|extmetadata|derivatives'}
    p.update(extra)
    return p


def to_candidate(page):
    vi = (page.get('videoinfo') or [{}])[0]
    meta = vi.get('extmetadata', {})
    mp3 = None
    if vi.get('mime') == 'audio/mpeg':
        mp3 = vi.get('url')
    for d in vi.get('derivatives') or []:
        if 'mpeg' in d.get('type', '') or d.get('transcodekey') == 'mp3':
            mp3 = mp3 or d.get('src')
    lic = meta.get('LicenseShortName', {}).get('value', '')
    return {
        'title': page.get('title', ''), 'duration': float(vi.get('duration') or 0), 'size': vi.get('size', 0),
        'mime': vi.get('mime', ''), 'mp3': mp3, 'source': vi.get('descriptionurl', ''),
        'license': lic, 'licenseUrl': meta.get('LicenseUrl', {}).get('value', ''),
        'author': clean(meta.get('Artist', {}).get('value', '')), 'ok': license_ok(lic), 'index': page.get('index', 99),
    }


def search(term, limit=25):
    data = get(API, info_params(generator='search', gsrsearch=f'{term} filetype:audio', gsrnamespace=6, gsrlimit=limit))
    pages = (data.get('query') or {}).get('pages', {}).values()
    return sorted((to_candidate(p) for p in pages), key=lambda c: c['index'])


def by_title(title):
    data = get(API, info_params(titles=title))
    pages = list((data.get('query') or {}).get('pages', {}).values())
    return to_candidate(pages[0]) if pages else None


def usable(c):
    return c and c['ok'] and c['mp3'] and MIN_SECS <= c['duration'] <= MAX_SECS and c['size'] <= MAX_BYTES * 3


def pick(cfg, taken):
    if cfg.get('file'):
        c = by_title(cfg['file'])
        if c and c['ok'] and c['mp3']:
            return c
        print(f'  ! Festgelegte Datei {cfg["file"]} nicht nutzbar')
    for term in cfg['terms']:
        for c in search(term):
            if c['title'] not in taken and usable(c):
                return c
    return None


def load_catalog():
    if not os.path.exists(CATALOG):
        return []
    m = re.search(r'self\.SOUND_CATALOG\s*=\s*(\[.*\]);', open(CATALOG, encoding='utf-8').read(), re.S)
    return json.loads(m.group(1)) if m else []


def save_catalog(items):
    with open(CATALOG, 'w', encoding='utf-8') as f:
        f.write('/* Wird von tools/fetch_sounds.py automatisch erzeugt. Nicht von Hand bearbeiten. */\n')
        f.write('self.SOUND_CATALOG = ' + json.dumps(items, ensure_ascii=False, indent=2) + ';\n')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--force', action='store_true')
    ap.add_argument('--only', nargs='*')
    ap.add_argument('--candidates', metavar='ID')
    args = ap.parse_args()
    cfg_all = {k: v for k, v in json.load(open(SEARCH, encoding='utf-8')).items() if not k.startswith('_')}

    if args.candidates:
        for term in cfg_all[args.candidates]['terms']:
            for c in search(term):
                flag = 'OK ' if usable(c) else '-- '
                print(f'{flag}{c["title"]} | {c["duration"]:.0f}s | {c["license"]} | {c["author"][:40]}')
        return

    catalog = {c['id']: c for c in load_catalog()}
    taken = {c['title'] for c in catalog.values()}
    missing = []
    for sid in (args.only or list(cfg_all)):
        cfg = cfg_all[sid]
        if sid in catalog and not args.force and os.path.exists(os.path.join(SOUNDS, catalog[sid]['file'])):
            print(f'= {sid}: vorhanden')
            continue
        print(f'… {sid}')
        try:
            c = pick(cfg, taken)
        except Exception as e:  # noqa: BLE001
            print(f'  ! Fehler: {e}'); missing.append(sid); continue
        if not c:
            print('  ! keine passende, frei lizenzierte Aufnahme gefunden'); missing.append(sid); continue
        data = get(c['mp3'], binary=True)
        if len(data) > MAX_BYTES:
            print(f'  ! zu groß ({len(data) // 1_000_000} MB), übersprungen'); missing.append(sid); continue
        fname = sid + '.mp3'
        with open(os.path.join(SOUNDS, fname), 'wb') as f:
            f.write(data)
        taken.add(c['title'])
        catalog[sid] = {'id': sid, 'name': cfg['name'], 'icon': cfg.get('icon', '🎧'), 'group': cfg['group'], 'file': fname,
                        'title': c['title'].replace('File:', ''), 'author': c['author'] or 'Unbekannt',
                        'license': c['license'], 'licenseUrl': c['licenseUrl'], 'source': c['source'],
                        'duration': round(c['duration'])}
        print(f'  ✓ {c["title"]} ({c["duration"]:.0f}s, {c["license"]}, {c["author"][:40]})')
        save_catalog(list(catalog.values()))
        time.sleep(20)

    save_catalog(list(catalog.values()))
    print(f'\nFertig. {len(catalog)} Aufnahmen im Katalog.')
    if missing:
        print('Ohne Aufnahme:', ', '.join(missing))
    print('Tipp: In sw.js die Cache-Version erhöhen, damit installierte Apps die neuen Klänge laden.')


if __name__ == '__main__':
    sys.exit(main())
