# App-Werkstatt – kleiner Store für Progressive Web Apps

Statische Website ohne Build-Schritt. Einfach alle Dateien auf einen Webserver mit **HTTPS** legen
(z. B. GitHub Pages, Netlify oder den Schulserver). PWAs lassen sich nur über HTTPS (oder `localhost`) installieren.

## Aufbau

```
index.html            Store-Startseite
apps.js               App-Katalog (hier neue Apps eintragen)
assets/               Store-Design, Logik und Logo
apps/countdown/       Erste App: Countdown mit Zwischenstopps
  index.html, app.css, app.js
  manifest.webmanifest   macht die App installierbar
  sw.js                  Service Worker für den Offline-Betrieb
  icons/                 App-Icons (SVG + PNG 192/512)
```

## Lokal testen

```bash
cd pwa-store
python3 -m http.server 8000
# → http://localhost:8000
```

## Neue App hinzufügen

1. Ordner `apps/countdown` als Vorlage nach `apps/<neue-app>` kopieren.
2. In `manifest.webmanifest` Name, Farben und Icons anpassen. In `sw.js` den Cache-Namen ändern (z. B. `meine-app-v1`).
3. In `apps.js` einen neuen Eintrag ergänzen.

## Updates ausliefern

Nach Änderungen an einer App in deren `sw.js` die Versionsnummer erhöhen (`countdown-v1` → `countdown-v2`),
damit installierte Apps die neuen Dateien laden.

## Countdown-App

- Ziel (Name, Datum, Uhrzeit) eingeben, der Countdown startet sofort und beim nächsten Öffnen automatisch.
- Zwischenstopps beim Einrichten oder später über „+ Zwischenstopp“ hinzufügen.
- Fortschrittsbalken mit Markierungen, hervorgehobener nächster Zwischenstopp, Konfetti beim Erreichen.
- Alle Daten liegen nur im `localStorage` des Geräts.

## Yoga-App (`apps/yoga/`)

- **Haltung des Tages** (wechselt um Mitternacht) und **Workout der Woche** (wechselt montags).
- 28 Haltungen und 8 Workouts. Die Inhalte stehen in `apps/yoga/data.js`.
- Geführter Player mit Timer, Signalton, optionaler Sprachansage und Wake Lock (der Bildschirm bleibt an).

### Fotos

Die Fotos kommen von **Wikimedia Commons**, nur unter freien Lizenzen (CC0, gemeinfrei, CC BY, CC BY-SA).
Urheber und Lizenz stehen unter jedem Bild und auf der Info-Seite.

- **Mitgelieferte Fotos** (`img/`, von Hand geprüft) haben Vorrang und funktionieren sofort offline.
- **Fehlende Fotos sucht die App selbst** im Browser über die Commons-API, mit denselben Suchbegriffen
  (`tools/image_search.json`) und Lizenzfiltern. Der Fund wird gemerkt und vom Service Worker für offline gespeichert.
  Passt ein automatisch gefundenes Foto nicht, zeigt „Anderes Foto zeigen“ das nächste passende.

Mit dem Skript lassen sich weitere Fotos fest in die App übernehmen. Wikimedia drosselt Cloud- und Server-Adressen
stark, daher das Skript am besten auf dem eigenen Rechner ausführen:

```bash
cd apps/yoga
python3 tools/fetch_images.py                        # fehlende Fotos laden
python3 tools/fetch_images.py --candidates vrksasana # Vorschläge für eine Haltung ansehen
```

Ein bestimmtes Foto legst du in `tools/image_search.json` fest, zum Beispiel mit `"file": "File:Name.jpg"`.
Danach `--only <id> --force` ausführen und in `sw.js` die Cache-Version erhöhen.

## Hochzeitsplaner (`apps/hochzeit/`)

- Bei der Einrichtung wählt ihr aus, was ihr plant: **Polterabend, Standesamt, kirchliche Trauung** (evangelisch, katholisch oder ökumenisch), **freie Trauung** und **Feier**. Alles ist optional und kann später ein- oder ausgeschaltet werden.
- Die Checkliste mit über 80 Aufgaben steht in `templates.js`. Fälligkeiten werden vom jeweiligen Termin zurückgerechnet (`offset` = Tage vorher).
- Gästeliste mit Einladungen pro Termin, Budget mit Dienstleistern und ein Tagesablauf für jeden Termin.
- Die Daten bleiben lokal. Über Einstellungen → Export/Import lassen sie sich zwischen beiden Partnern austauschen.

## Relax (`apps/relax/`)

- 11 Klänge werden live im Browser erzeugt (`synth.js`, Web Audio API): Regen, Gewitter, Meer, Wind, Bach, Lagerfeuer, Vögel, Grillen, Klangschale, Klangteppich und braunes Rauschen. Dafür braucht es keine Audiodateien und keine Lizenzen.
- Alle Klänge sind mischbar, jeweils mit eigener Lautstärke. Dazu kommen Stimmungen als Presets und ein Timer mit 30 Sekunden Ausblenden und optionalem Gong.
- Eigene Audiodateien werden in IndexedDB gespeichert und bleiben auf dem Gerät.
- Echte Aufnahmen und freie Musik von Wikimedia Commons (CC0, gemeinfrei, CC BY, CC BY-SA): Mit Internetverbindung
  sucht die App sie selbst (Suchbegriffe in `tools/sound_search.json`) und spielt die MP3-Fassung direkt von Wikimedia ab
  (Kachel „Aufnahme · online“, Nachweise im Info-Dialog). Fest mitliefern lassen sie sich mit dem Skript:

```bash
cd apps/relax
python3 tools/fetch_sounds.py                     # Aufnahmen laden, Katalog + Nachweise schreiben
python3 tools/fetch_sounds.py --candidates sea-real
```

## Babyphasen (`apps/baby/`)

- Einrichtung mit errechnetem Geburtstermin, dem ersten Tag der letzten Periode (Termin = + 280 Tage) oder direkt mit dem Geburtsdatum.
- **Schwangerschaft:** aktuelle Woche als „SSW 22+3“, Fortschritt, Größenvergleich mit Länge und Gewicht, Entwicklung des Babys, Infos für die Mutter und eine abhakbare Liste mit Vorsorge- und Organisationshinweisen (Inhalte in `data.js`, Wochen 4 bis 41).
- **Ultraschallbilder:** Mit Internetverbindung sucht die App ab der 6. Woche ein frei lizenziertes Beispielbild auf Wikimedia Commons, dessen Titel Ultraschall und genau diese Woche nennt (keine NC-/ND-Lizenzen), mit Bildnachweis und Knopf „anderes Bild“.
- **Nach der Geburt:** 25 Monatsporträts (Bewegung, Sprache, Gefühle & Kontakt, Tipp), Wachstumsschübe, Phasen wie Schreiphase, Fremdeln, Trennungsangst und Autonomiephase sowie U-Untersuchungen und Impftermine auf einer Zeitleiste.
- Für Frühgeborene lässt sich das korrigierte Alter (ab errechnetem Termin) verwenden.
- Alle Angaben sind Durchschnittswerte und ersetzen keine Beratung durch Hebamme oder Arzt.

