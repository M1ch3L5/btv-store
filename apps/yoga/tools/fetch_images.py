#!/usr/bin/env python3
"""
Lädt frei lizenzierte Yoga-Fotos von Wikimedia Commons und schreibt die
Bildnachweise nach img/credits.js.

Nur Lizenzen, die eine Weiterverwendung mit Namensnennung erlauben:
CC0, gemeinfrei (Public Domain), CC BY, CC BY-SA. Keine NC-/ND-Lizenzen.

Aufruf (aus dem Ordner apps/yoga):
  python3 tools/fetch_images.py                 # fehlende Fotos laden
  python3 tools/fetch_images.py --force         # alle neu laden
  python3 tools/fetch_images.py --only vrksasana --force
  python3 tools/fetch_images.py --candidates vrksasana   # Vorschläge ansehen

Ein bestimmtes Foto festlegen: in tools/image_search.json bei der Haltung
"file": "File:Dateiname.jpg" eintragen.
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
IMG = os.path.join(ROOT, 'img')
SEARCH = os.path.join(ROOT, 'tools', 'image_search.json')
CREDITS = os.path.join(IMG, 'credits.js')
API = 'https://commons.wikimedia.org/w/api.php'
UA = 'YogaPWA-ImageFetcher/1.0 (open-licensed images with attribution)'
WIDTH = 960  # Wikimedia liefert nur Standardbreiten aus (siehe https://w.wiki/GHai)

_cafile = os.environ.get('SSL_CERT_FILE') or os.environ.get('REQUESTS_CA_BUNDLE')
CTX = ssl.create_default_context(cafile=_cafile if _cafile and os.path.exists(_cafile) else None)

BAD_WORDS = re.compile(r'(drawing|illustration|diagram|icon|logo|svg|stamp|statue|sculpture|cartoon|clipart|'
                       r'poster|chart|sketch|relief|temple|painting|manuscript|book|page|cover|map)', re.I)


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


def license_ok(meta):
    name = meta.get('LicenseShortName', {}).get('value', '').lower()
    if not name:
        return False
    if '-nc' in name or ' nc' in name or '-nd' in name or ' nd' in name:
        return False
    return name.startswith('cc0') or 'public domain' in name or name.startswith('pd') or name.startswith('cc by') or name.startswith('cc-by')


def clean(text):
    text = re.sub(r'<[^>]+>', '', text or '')
    return re.sub(r'\s+', ' ', html.unescape(text)).strip()


def imageinfo_params(**extra):
    p = {
        'action': 'query', 'format': 'json', 'prop': 'imageinfo',
        'iiprop': 'url|size|mime|extmetadata', 'iiurlwidth': WIDTH,
    }
    p.update(extra)
    return p


def to_candidate(page):
    ii = (page.get('imageinfo') or [{}])[0]
    meta = ii.get('extmetadata', {})
    return {
        'title': page.get('title', ''),
        'width': ii.get('width', 0), 'height': ii.get('height', 0),
        'mime': ii.get('mime', ''),
        'thumb': ii.get('thumburl') or ii.get('url'),
        'source': ii.get('descriptionurl', ''),
        'license': meta.get('LicenseShortName', {}).get('value', ''),
        'licenseUrl': meta.get('LicenseUrl', {}).get('value', ''),
        'author': clean(meta.get('Artist', {}).get('value', '')),
        'ok': license_ok(meta),
        'index': page.get('index', 99),
    }


def search(term, limit=20):
    data = get(API, imageinfo_params(generator='search', gsrsearch=f'{term} filetype:bitmap',
                                     gsrnamespace=6, gsrlimit=limit))
    pages = (data.get('query') or {}).get('pages', {}).values()
    return sorted((to_candidate(p) for p in pages), key=lambda c: c['index'])


def by_title(title):
    data = get(API, imageinfo_params(titles=title))
    pages = list((data.get('query') or {}).get('pages', {}).values())
    return to_candidate(pages[0]) if pages else None


def usable(c):
    return (c and c['ok'] and c['mime'] in ('image/jpeg', 'image/png')
            and c['width'] >= 700 and c['height'] >= 500 and not BAD_WORDS.search(c['title']))


def pick(pid, cfg):
    if cfg.get('file'):
        c = by_title(cfg['file'])
        if c and c['ok']:
            return c
        print(f'  ! Festgelegtes Foto {cfg["file"]} nicht nutzbar (Lizenz?)')
    seen = set()
    for term in cfg['terms']:
        for c in search(term):
            if c['title'] in seen:
                continue
            seen.add(c['title'])
            if usable(c):
                return c
    return None


def load_credits():
    if not os.path.exists(CREDITS):
        return {}
    txt = open(CREDITS, encoding='utf-8').read()
    m = re.search(r'self\.CREDITS\s*=\s*(\{.*\});', txt, re.S)
    return json.loads(m.group(1)) if m else {}


def save_credits(credits):
    with open(CREDITS, 'w', encoding='utf-8') as f:
        f.write('/* Wird von tools/fetch_images.py automatisch erzeugt. Nicht von Hand bearbeiten. */\n')
        f.write('self.CREDITS = ' + json.dumps(credits, ensure_ascii=False, indent=2) + ';\n')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--force', action='store_true', help='vorhandene Fotos ersetzen')
    ap.add_argument('--only', nargs='*', help='nur diese Haltungen (IDs)')
    ap.add_argument('--candidates', metavar='ID', help='Fotovorschläge für eine Haltung anzeigen')
    ap.add_argument('--download-to', metavar='DIR', help='mit --candidates: Vorschaubilder hierhin laden')
    args = ap.parse_args()

    cfg_all = {k: v for k, v in json.load(open(SEARCH, encoding='utf-8')).items() if not k.startswith('_')}

    if args.candidates:
        cfg = cfg_all[args.candidates]
        n = 0
        for term in cfg['terms']:
            for c in search(term):
                n += 1
                flag = 'OK ' if usable(c) else '-- '
                print(f'{flag}[{n}] {c["title"]} | {c["width"]}x{c["height"]} | {c["license"]} | {c["author"][:40]}')
                if args.download_to and c['ok']:
                    os.makedirs(args.download_to, exist_ok=True)
                    ext = '.png' if c['thumb'].lower().endswith('.png') else '.jpg'
                    with open(os.path.join(args.download_to, f'{n:02d}{ext}'), 'wb') as f:
                        f.write(get(c['thumb'], binary=True))
        return

    credits = load_credits()
    ids = args.only or list(cfg_all)
    missing = []
    for pid in ids:
        if pid in credits and not args.force and os.path.exists(os.path.join(IMG, credits[pid]['file'])):
            print(f'= {pid}: vorhanden')
            continue
        print(f'… {pid}')
        try:
            c = pick(pid, cfg_all[pid])
        except Exception as e:  # noqa: BLE001
            print(f'  ! Fehler: {e}')
            missing.append(pid)
            continue
        if not c:
            print('  ! kein passendes, frei lizenziertes Foto gefunden')
            missing.append(pid)
            continue
        ext = '.png' if c['thumb'].lower().endswith('.png') else '.jpg'
        fname = pid + ext
        try:
            data = get(c['thumb'], binary=True)
        except Exception as e:  # noqa: BLE001
            print(f'  ! Download fehlgeschlagen: {e}')
            missing.append(pid)
            time.sleep(20)
            continue
        with open(os.path.join(IMG, fname), 'wb') as f:
            f.write(data)
        credits[pid] = {
            'file': fname, 'title': c['title'], 'author': c['author'] or 'Unbekannt',
            'license': c['license'], 'licenseUrl': c['licenseUrl'], 'source': c['source'],
        }
        print(f'  ✓ {c["title"]} ({c["license"]}, {c["author"][:50]})')
        save_credits(credits)
        time.sleep(20)

    save_credits(credits)
    print(f'\nFertig. {len(credits)} Fotos mit Nachweis.')
    if missing:
        print('Ohne Foto:', ', '.join(missing))
    print('Tipp: Nach neuen Fotos in sw.js die Cache-Version erhöhen.')


if __name__ == '__main__':
    sys.exit(main())
