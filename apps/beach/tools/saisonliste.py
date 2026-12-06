# Sammelt kommende Turniere (WVV-Beachportal + DVV-Portal). Höflich: wenige Abrufe, kurze Pausen.
# Aufruf im App-Ordner:  python3 tools/saisonliste.py --js > season.js
import re, json, time, html, sys, urllib.request, datetime
UA = {'User-Agent': 'Mozilla/5.0 (compatible; Beachplaner-Saisonliste/1.0)'}
def get(url):
    time.sleep(0.6)
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40) as r:
        return r.read().decode('utf-8', 'replace')
WVV = 'https://www.beachvolleyball.nrw'
SER = {'d': 'Damen', 'h': 'Herren', 'm': 'Mixed'}
def parse_wvv(s):
    out = []
    for m in re.finditer(r'\{_id:"(\w{17})",series:"(\w+)",category:"(\w+)"(.*?)resolvedName:"([^"]*)"', s, re.S):
        _id, ser, cat, body, rname = m.groups()
        g = lambda k: (re.search(k + r':\$R\[\d+\]=new Date\("([^"]+)"\)', body) or [None, None])[1]
        n = lambda k: (re.search(k + r':(\d+)', body) or [None, None])[1]
        city = (re.search(r'cityCache:"([^"]*)"', body) or [None, ''])[1]
        name = (re.search(r',name:"([^"]*)",publishedAt', body) or [None, rname])[1]
        out.append({'id': 'wvv-' + _id, 'src': 'wvv', 'url': f'{WVV}/tournaments/{_id}', 'series': ser, 'cat': cat.upper(), 'start': g('gameDate'), 'deadline': g('checkInDeadline'),
                    'maxTeams': int(n('maxTeams') or 0) or None, 'teams': int(n('teamCountCurrent') or 0), 'city': city, 'name': name or rname, 'state': (re.search(r'state:"(\w+)"', body) or [None, ''])[1]})
    return out
wvv = {}
for ser in SER:
    s = get(f'{WVV}/tournaments/upcoming?series={ser}')
    lst = parse_wvv(s)
    print('WVV', ser, len(lst), file=sys.stderr)
    if len(lst) >= 20:
        for cat in 'abcd':
            l2 = parse_wvv(get(f'{WVV}/tournaments/upcoming?series={ser}&category={cat}'))
            print('   ', cat, len(l2), file=sys.stderr); lst += l2
    for t in lst: wvv[t['id']] = t
# Details (Adresse, Koordinaten, Startgeld, Ausrichter) aus schema.org-Daten der Turnierseite
for t in wvv.values():
    try:
        s = get(t['url'])
        j = json.loads(re.findall(r'application/ld\+json">(.*?)</script>', s, re.S)[0])
        loc = j.get('location') or {}; adr = loc.get('address') or {}; geo = loc.get('geo') or {}
        t.update({'place': loc.get('name', ''), 'street': adr.get('streetAddress', ''), 'zip': adr.get('postalCode', ''), 'lat': geo.get('latitude'), 'lon': geo.get('longitude'),
                  'fee': (j.get('offers') or {}).get('price'), 'org': (j.get('organizer') or {}).get('name', ''), 'end': j.get('endDate')})
    except Exception as e:
        print('Detail-Fehler', t['url'], e, file=sys.stderr)
# DVV-Portal: German Beach Tour (kat=1) und Landesverbände (kat=2, nur WVV)
DVV = 'https://beach.volleyball-verband.de/public/'
def parse_dvv(s, kat):
    out = []; head = None
    for r in re.findall(r'<tr[^>]*>(.*?)</tr>', s, re.S):
        cells = [' '.join(html.unescape(re.sub('<[^>]+>', ' ', c)).split()) for c in re.findall(r'<t[dh][^>]*>(.*?)</t[dh]>', r, re.S)]
        if cells and cells[0] == 'Datum': head = cells; continue
        link = re.findall(r'tur-show\.php\?id=(\d+)', r)
        if not head or not link or len(cells) < len(head) - 1: continue
        c = dict(zip(head, cells))
        m = re.match(r'(\d\d)\.(\d\d)\.\s*-\s*(\d\d)\.(\d\d)\.(\d{4})', c.get('Datum', ''))
        if not m: continue
        d1, m1, d2, m2, y = m.groups(); y1 = int(y) - (1 if int(m1) > int(m2) else 0)
        kat_txt = c.get('Kategorie', '')
        lv = c.get('Bereich', 'DVV' if kat == 1 else '')
        cat = kat_txt.split('\\')[-1].replace('Kategorie ', '').strip()
        teams = c.get('Teams', '')
        out.append({'id': 'dvv-' + link[0], 'src': 'gbt' if kat == 1 else 'dvv', 'lv': lv, 'url': f'{DVV}tur-show.php?id={link[0]}', 'cat': cat,
                    'tour': kat_txt.split('\\')[0] if kat == 1 else '', 'series': {'Männer': 'h', 'Frauen': 'd', 'Mixed': 'm'}.get(c.get('Geschlecht', ''), c.get('Geschlecht', '')),
                    'start': f'{y1}-{m1}-{d1}', 'end': f'{y}-{m2}-{d2}', 'city': c.get('Ort', ''), 'teams': int(teams) if teams.isdigit() else None,
                    'name': (cat if kat == 1 else f'{c.get("Ort", "")} – Kategorie {cat}')})
    return out
dvv = []
YY = datetime.date.today().year % 100
for saison in (YY, YY + 1):
    dvv += parse_dvv(get(f'{DVV}tur.php?kat=1&saison={saison}'), 1)
    dvv += [t for t in parse_dvv(get(f'{DVV}tur.php?kat=2&saison={saison}'), 2) if t['lv'] == 'WVV']
today = datetime.date.today().isoformat()
allt = [t for t in list(wvv.values()) + dvv if (t.get('end') or t['start'] or '')[:10] >= today[:4] + '-01-01']
# Ausgabe: mit --js direkt als season.js (für die App), sonst als JSON
KEEP = ['id', 'src', 'lv', 'url', 'series', 'cat', 'tour', 'start', 'end', 'deadline', 'maxTeams', 'teams', 'city', 'name', 'place', 'street', 'zip', 'lat', 'lon', 'fee', 'org']
data = {'stand': datetime.datetime.now().isoformat(timespec='minutes'), 'tournaments': [{k: v for k, v in t.items() if k in KEEP and v not in (None, '', [])} for t in allt]}
if '--js' in sys.argv:
    print('/* Mitgelieferte Turnierliste (WVV-Beachportal und DVV-Beachportal), erzeugt mit tools/saisonliste.py.\n   Wird online über den Beach-Dienst ergänzt und aktualisiert. */\nself.BEACH_SEASON = ' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';')
else:
    print(json.dumps(data, ensure_ascii=False, indent=0))
