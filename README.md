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
