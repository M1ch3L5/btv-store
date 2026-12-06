# BTV-App-Store – kleiner Store für Progressive Web Apps

Statische Website ohne Build-Schritt. Einfach alle Dateien auf einen Webserver mit **HTTPS** legen
(z. B. GitHub Pages, Netlify oder den Schulserver). PWAs lassen sich nur über HTTPS (oder `localhost`) installieren.

## Aufbau

```
index.html            Store-Startseite
apps.js               App-Katalog (hier neue Apps eintragen)
assets/               Store-Design, Logik und Logo
  pfau.svg, pfau-dunkel.svg, pfau.js   Pfau im Hintergrund (Store und alle Apps)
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
4. Für den Pfau im Hintergrund vor `</body>` `<script src="../../assets/pfau.js"></script>` einfügen und in `sw.js` die drei Dateien `../../assets/pfau.js`, `../../assets/pfau.svg`, `../../assets/pfau-dunkel.svg` in die Dateiliste aufnehmen.

## Pfau im Hintergrund

Eigene Zeichnung (flächig, Pfauenfarben mit BTV-Grün): ein halber Pfau mit aufgeschlagenem Rad am rechten Rand, Kopf vollständig sichtbar.
`assets/pfau.js` setzt ihn hinter den Inhalt aller Seiten. Er bleibt beim Scrollen stehen, ist auf dem Handy kleiner, nutzt im dunklen Modus
`pfau-dunkel.svg` und wird beim Drucken ausgeblendet. Über den Schalter „Pfau im Hintergrund“ unten im Store lässt er sich für Store und alle Apps
ausschalten (`localStorage` „btv.pfau“ = `aus`). Übungs-Player liegen mit eigenem Hintergrund darüber, dort ist er nicht zu sehen.

## Updates ausliefern

Nach Änderungen an einer App in deren `sw.js` die Versionsnummer erhöhen (`countdown-v1` → `countdown-v2`),
damit installierte Apps die neuen Dateien laden.

## Figur (Rückenschule, Rumpf & Beine, Fußfit, Roll dich fit)

Alle vier Apps nutzen denselben Figuren-Zeichner `figure.js` (jeweils als Kopie im App-Ordner, damit jede App offline eigenständig bleibt). Die Figur ist realistisch gezeichnet: Körperformen mit Licht- und Schattenverläufen, Gesicht im Profil, Pferdeschwanz, Hände, Turnschuhe, schwarz-grünes Shirt mit angedeutetem Pfauenfedermuster, Bodenschatten sowie gestaltete Matte, Stuhl, Wand, Box, Rolle und Ball. Jede Übung beschreibt nur Start- und Endhaltung (Hüfte, Schulter, Hände, Füße); Knie und Ellenbogen berechnet die inverse Kinematik, die Animation blendet zwischen beiden Haltungen. Bei Änderungen die Datei in alle vier Ordner kopieren und die Cache-Version in `sw.js` erhöhen.

## Countdown-App

- Ziel (Name, Datum, Uhrzeit) eingeben, der Countdown startet sofort und beim nächsten Öffnen automatisch.
- Zwischenstopps beim Einrichten oder später über „+ Zwischenstopp“ hinzufügen.
- Fortschrittsbalken mit Markierungen, hervorgehobener nächster Zwischenstopp, Konfetti beim Erreichen.
- Alle Daten liegen nur im `localStorage` des Geräts.

### Neu in Version 2.0 (Countdown)
- Mehrere Countdowns (`countdown.v2`, der alte Einzel-Countdown wird übernommen), Übersicht als Kacheln mit Restzeit und Fortschritt; Detailansicht wie bisher mit Zwischenstopps und Konfetti.
- Hintergrundbild je Countdown (verkleinert, in IndexedDB).
- Feiertage: werden für alle 16 Bundesländer selbst berechnet (Osterformel, auch offline); Schulferien kommen von der OpenHolidays-API (7 Tage zwischengespeichert). Automatisch vorgeschlagen werden nur der nächste Feiertag und die nächsten Ferien, alle weiteren (auch Heiligabend, Silvester, Valentinstag) aus einer Auswahlliste.
- Teilen: als Bild (1080 × 1080, mit Hintergrundbild) über das Teilen-Menü oder als Link `?neu=…`, über den man den Countdown samt Zwischenstopps übernehmen kann.

## Yoga-App (`apps/yoga/`)

- **Haltung des Tages** (wechselt um Mitternacht) und **Workout der Woche** (wechselt montags).
- 28 Haltungen und 8 Workouts. Die Inhalte stehen in `apps/yoga/data.js`.
- Geführter Player mit Timer, Signalton, optionaler Sprachansage und Wake Lock (der Bildschirm bleibt an).

### Neu in Version 1.3 (Yoga)
- Darstellung wählbar (Mehr → Darstellung oder Knopf bei den Haltungen): Foto oder animierte Figur (`figure.js` wie in den anderen Sport-Apps, Haltungen in `figposes.js`; seitlich geöffnete Haltungen vereinfacht in Seitenansicht). In Listen steht die Figur still, in Detail und Player bewegt sie sich.
- Tab „Atmen“: sechs Atemübungen mit pulsierendem Kreis (Wach-, Bauch-, Box-, kohärentes, 4-7-8-, Wechselatmung; Dauer wählbar) und vier geführte Meditationen (Text und Sprachansage) plus Stille-Timer mit Gong.
- Heute: ab 17 Uhr Abendroutine (Abend-Yoga + 4-7-8-Atmung), sonst Wach-Atmung; Programme (Yoga-Einstieg, Beweglich in 4 Wochen, Kraft & Gleichgewicht, je 3 Einheiten pro Woche).
- Tab „Mehr“: Verlauf (Serie, Übungstage, Minuten, 4-Wochen-Kalender, letzte Einheiten), Darstellung, Erinnerung morgens/abends als Kalendertermin, Info und Bildnachweise.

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

### Neu in Version 1.2 (Hochzeitsplaner)
- Sitzplan (`#/sitzplan`): runde oder eckige Tische mit Platzzahl, Gäste per Antippen zuordnen (Begleitung sitzt mit), Warnung bei Überbelegung, Hinweise zu Kindermenü und Essenswünschen, automatische Verteilung nach Seite und Gruppe.
- Online-Zusagen: persönlicher Link je Gast zu `rsvp.html` (Einladung mit Terminen, Zu-/Absage, Begleitung, Essen, Nachricht). Gespeichert wird über den Cloudflare-Worker in `rsvp-dienst/` (Anleitung dort); Abruf nur mit geheimem Schlüssel der App.
- Dienstleister in der Nähe (`#/dienstleister`): Fotograf, Florist, Konditorei, Braut-/Festmode, Friseur, Juwelier, Location, Druckerei über Overpass/OpenStreetMap; Übernahme als Budgetposten mit Kontakt.
- Druckansichten (Gästeliste, Ablaufplan, Budget, Sitzplan, Aufgaben) und CSV-Export für Excel; Planung per Teilen-Menü senden und „Datei abgleichen“ (Zusammenführen nach Änderungszeit) statt nur ersetzen.

## Relax (`apps/relax/`)

- 11 Klänge werden live im Browser erzeugt (`synth.js`, Web Audio API): Regen, Gewitter, Meer, Wind, Bach, Lagerfeuer, Vögel, Grillen, Klangschale, Klangteppich und braunes Rauschen. Dafür braucht es keine Audiodateien und keine Lizenzen.
- Alle Klänge sind mischbar, jeweils mit eigener Lautstärke. Dazu kommen Stimmungen als Presets und ein Timer mit 30 Sekunden Ausblenden und optionalem Gong.
- Eigene Audiodateien werden in IndexedDB gespeichert und bleiben auf dem Gerät.
- Internetradio (radio-browser.info, online): Die App holt Sender zu ruhigen Tags (Ambient, Meditation, Natur, Schlaf, Piano …) und filtert streng: Nachrichten, Talk, Pop, Rock, Schlager, Party usw. werden nicht angezeigt, nur funktionierende HTTPS-Streams. Liste wird 3 Tage zwischengespeichert.
- Atem-Begleiter (🫁) mit 4-6, 4-7-8, 5-5 und Box-Atmung; Einschlaf-Modus (😴) mit dunkler Uhr, Timer und Wecker, der Vögel und Bach über 90 Sekunden einblendet (App muss geöffnet bleiben, Handy am Ladekabel).
- Eigene Mischungen lassen sich unter einem Namen speichern.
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
- **Weiteres** (neuer Tab, `extra.js`):
  - *Tagebuch* mit Datum, Überschrift (Vorschläge für „erste Male“), Notiz, Foto und optionalen Messwerten. Fotos werden auf max. 1600 px verkleinert und in IndexedDB (`baby-fotos`) gespeichert.
  - *Wachstumskurven* für Gewicht, Länge und Kopfumfang mit P3–P97, P15–P85 und Median nach den WHO-Wachstumsstandards 0–24 Monate (LMS-Werte in `who.js`), getrennt für Mädchen und Jungen, bei Frühgeborenen mit korrigiertem Alter. Zu jeder Messung wird die ungefähre Perzentile angezeigt.
  - *U-Untersuchungen & Impfungen:* U1–U9 (Zeitfenster nach Kinder-Richtlinie), Neugeborenen-Screenings, STIKO-Impftermine (Stand 2025) und RSV-Prophylaxe passend zum Geburtsmonat. Abhakbar, offene Termine als `.ics` mit Erinnerung eine Woche vorher. Vor der Geburt voraussichtlich ab dem Termin berechnet; die Startseite zeigt den nächsten Termin.
  - *Mutterschutz & Fristen:* Schutzfrist 6 Wochen vor bis 8 (bzw. 12) Wochen nach der Geburt inklusive Verlängerung bei Frühgeburt; Fristen für Mutterschaftsgeld, Elternzeit, Standesamt, Krankenkasse, Elterngeld (3 Monate rückwirkend), Kindergeld und Kita, abhakbar und als `.ics`.
  - *Elterngeld-Schätzung* nach BEEG (Ersatzrate 65–100 %, 300–1.800 €, ElterngeldPlus, Geschwisterbonus, Mehrlingszuschlag) mit Link zum offiziellen Elterngeldrechner.
  - *Sichern & Übertragen:* JSON-Datei mit allen Angaben und Fotos; das Laden führt die Daten zusammen und ist auch direkt vom Willkommensbildschirm aus möglich.
- Alle Angaben sind Durchschnittswerte und ersetzen keine Beratung durch Hebamme oder Arzt.

## Blitzer-Warner (`apps/blitzer/`)

- **Tempolimit der Straße** (`plus.js`, online): Während der Warnung lädt die App die Straßen im Umkreis von 600 m mit Form und Tempo-Tags über Overpass (neu erst nach 350 m Fahrt) und ordnet die Position per Abstand und Fahrtrichtung zu. Ausgewertet werden `maxspeed`, `maxspeed:forward/backward`, `zone:maxspeed`, `source:maxspeed`, `maxspeed:type`, Schrittgeschwindigkeit in verkehrsberuhigten Bereichen und Autobahnen ohne Limit. Optionaler Hinweiston bei Überschreitung (höchstens alle 30 s).
- **Route vorab prüfen** (Tab „Route“): Adresssuche über Nominatim (nur auf Knopfdruck), Route über OSRM (FOSSGIS-Server, Ausweich: project-osrm.org). Blitzer, die höchstens 30 m neben der Linie liegen, werden mit Kilometer ab Start, Tempo und Hinweis „evtl. nur Gegenrichtung“ (wenn die eingetragene Blickrichtung abweicht) aufgelistet und auf einer eigenen Karte gezeigt.
- **Daten:** feste Blitzer (`highway=speed_camera`) aus OpenStreetMap über die Overpass-API, Lizenz ODbL. Gespeichert kompakt in IndexedDB (`data.js`, von App und Service Worker gemeinsam genutzt). Mobile Blitzer sind nicht enthalten.
- **Aktualisierung:** beim Öffnen (wenn älter als 24 h), beim Ereignis `online` und beim Wechsel ins WLAN (Network Information API, nur Chrome/Android), per Background Sync nach fehlgeschlagenem Laden und per Periodic Background Sync (nur installierte App in Chrome/Android). Einstellung „nur im WLAN“ überspringt automatische Updates über mobile Daten, soweit der Browser den Verbindungstyp meldet. Angezeigt wird, wie viele Blitzer neu, entfernt oder korrigiert wurden.
- **Grenzen einer Web-App:** Ein Browser kann nicht zuverlässig im Hintergrund auf „WLAN verbunden“ reagieren; auf dem iPhone gibt es keine Hintergrundaktualisierung. Die Warnung funktioniert nur mit eingeschaltetem Bildschirm und geöffneter App (Wake Lock).
- **Warnung:** GPS-Position, Fahrtrichtung aus GPS oder Bewegung, Umkreissuche über ein Raster; gewarnt wird bei Blitzern im Winkel von ±35° vor dem Fahrzeug, Abstand automatisch nach Tempo (50 km/h → 500 m) oder fest.
- **Rechtliches:** Für Fahrzeugführer ist die Nutzung während der Fahrt in Deutschland verboten (§ 23 Abs. 1c StVO). Die App verlangt vor jedem Start die Bestätigung, dass man nicht selbst fährt.
- Kartenbibliothek Leaflet 1.9.4 liegt in `vendor/leaflet/` (BSD-2-Lizenz), Kartenkacheln von tile.openstreetmap.org.

## Mutmacher (`apps/mutmacher/`)

- 373 selbst geschriebene Aufmunterungssprüche in `sprueche.js` (gemischte Reihenfolge, zum Lesen auch in `tools/sprueche-liste.md`). Ab dem Startdatum kommt jeden Tag der nächste Spruch, damit wiederholt sich innerhalb von 373 Tagen keiner.
- Der neue Spruch erscheint ab der gewählten Uhrzeit (am ersten Tag sofort), vorher sieht man den von gestern und einen Countdown.
- **Pünktliche Erinnerung:** Eine Web-App ohne Server kann keine Benachrichtigung zu einer festen Uhrzeit garantieren. Deshalb erzeugt die App eine Kalenderdatei (`.ics`) mit einem Termin plus Erinnerung pro Tag für alle 373 Tage. Zusätzlich: Benachrichtigung, wenn die App zur Uhrzeit offen ist, und per Periodic Background Sync (Chrome/Android, installierte App) gelegentlich im Hintergrund.
- Favoriten, Sammlung der bisherigen Sprüche, Teilen über das Teilen-Menü des Handys.
- **Eigene Sprüche** (Sammlung → „Eigene“): hinzufügen, bearbeiten, löschen, optional mit Urheber. Auf der Startseite erscheint auf Wunsch jeden Tag zusätzlich ein Spruch aus Favoriten und eigenen Sprüchen (🔀 für einen anderen).
- **Spruch als Bild** (`extras.js`): Canvas 1080 × 1350 px mit automatisch passender Schriftgröße, Farbwelten Sonne, Meer, Wald, Abend, Nacht und Papier; Teilen als Datei über das Teilen-Menü (Web Share API), sonst Download als PNG.
- **Zitat des Tages** (Einstellungen → Extras, standardmäßig aus): einmal am Tag `action=parse&page=Hauptseite` von de.wikiquote.org; die App sucht den Kasten „Zitat des Tages“ und löst Zitat und Urheber heraus (mit Quellenangabe, CC BY-SA). Das Zitat lässt sich als Bild teilen oder in die eigenen Sprüche übernehmen. Ausgeschaltet findet kein Abruf statt.

## Stimmungstagebuch (`apps/stimmung/`)

- Ein Eintrag pro Tag: Stimmung 1–5 (😞 bis 😄), optionale Stichworte und Notiz. Vergangene Tage lassen sich nachtragen oder ändern.
- **Verlauf:** Liniendiagramm für 7 und 30 Tage (Lücken an Tagen ohne Eintrag) und 12 Monatsdurchschnitte, mit Tooltip; Monatskalender in einer divergierenden Farbskala (Rot → Grau → Blau, zusätzlich Emoji und Text); Auswertung „Was dir guttut“ je Stichwort; Liste aller Einträge.
- **Aufmunterung:** Liegen die letzten N Tage (Standard 3) alle auf oder über dem Grenzwert (Standard „Gut“), erscheint eine Nachricht mit Konfetti, danach bei jeder weiteren vollen Woche der Serie. Jede Etappe nur einmal.
- Bei drei trüben Tagen in Folge erscheint ein behutsamer Hinweis mit der Nummer der TelefonSeelsorge.
- Erinnerung als täglich wiederkehrender Kalendertermin (`.ics`), Sicherung als JSON (mit Import) und Tabelle als CSV.

- **Faktoren** (`analyse.js`, in den Einstellungen einzeln abschaltbar): Schlafdauer (±0,5 Std.), Bewegung (Minuten), Stress und Energie (1–5), Bildschirmzeit, „Mit wem warst du zusammen?“ sowie eigene Stichworte.
- **Zusammenhänge:** Pearson-Korrelation (r) jedes Faktors mit der Stimmung (ab 7 Tagen) mit verständlichem Satz und Durchschnitt je Bereich (z. B. unter 6 / 6–7,5 / ab 7,5 Std. Schlaf); Stichworte und Menschen mit Unterschied zu Tagen ohne.
- **Jahr in Pixeln** (`#/jahr`): 12 × 31 Raster pro Jahr, Tippen öffnet den Tag, Jahreswechsel, bester Monat.
- **Bericht** (`#/bericht`): 30 Tage, 3 Monate, 12 Monate oder laufendes Jahr, optional mit Notizen; Drucken bzw. „Als PDF speichern“ über eine eigene Druckansicht. CSV enthält alle Faktoren.

## Serienmarathon (`apps/serien/`)

- **Serie:** Suche über die TVmaze-API (`api.tvmaze.com`, ohne Schlüssel, Daten CC BY-SA) mit Staffeln, Folgen und Laufzeiten; alternativ von Hand anlegen (Staffeln × Folgen × Minuten). Nach dem Anlegen liegen alle Daten lokal.
- **Anbieter:** Auswahl deutscher Streamingdienste mit Vorschlag aus dem Ursprungssender (`data.js`, Feld `match`) und Link zur JustWatch-Suche. Aktuelle Verfügbarkeit und Preise gibt es nicht als freie Daten, daher trägt man die Abo-Kosten selbst ein.
- **Zeitplan:** Folgenbereich wählen, Start, Stunden pro Tag, Pause nach X Folgen und Pausenlänge; die App verteilt die Folgen auf Tage und zeigt Uhrzeiten und das Ende.
- **Checkliste und Einkauf:** Vorschläge in fünf Bereichen (erweiterbar), Einkaufsliste mit Richtwerten pro Person und Stunde (`data.js`, `shopping`).
- **Schauen:** nächste Folge, Fortschritt, Abhaken und Pausen-Timer nach dem eingestellten Rhythmus.

- **Serien-Infos** (`plus.js`, online): TVmaze `shows/{id}?embed=nextepisode`, `akas` (deutscher Titel) und `episodes` (neue Folgen werden ergänzt), höchstens einmal am Tag. TVmaze kennt keine Streaming-Verfügbarkeit pro Land, deshalb verlinkt die App JustWatch und WerStreamt.es mit dem deutschen Titel.
- **Merkliste** aus der Suche (📌), „Weiterschauen“-Karte und Gesamtstatistik auf der Startseite.
- **Zusammen schauen:** Link (`#/zusammen/<base64>`) oder JSON-Datei mit Plan, Name und Fortschritt (Folgen als Staffel.Folge). Der Empfänger übernimmt den Plan oder aktualisiert den Stand des Freundes; Fortschrittsbalken für alle, Spoiler-Hinweis. Kein Server.
- **Spaß-Tab:** Serien-Bingo (4 × 4, Felder passend zu den Genres, eigene Karte pro Person, Erkennung von Reihen, Spalten, Diagonalen) und 8 Snack-Rezepte, deren Mengen sich an die Personenzahl anpassen und als Zutaten auf die Checkliste übernommen werden können.

## Tape-Anleitung (`apps/tape/`)

- 16 Techniken in `data.js`, jede mit Schritten, Material, Einsatzzweck und Videosuche:
  - Starres Tape: Sprunggelenk (Außenband), Handgelenk, Daumen (Skidaumen), Finger (Buddy-Taping).
  - Kinesio-Unterstützungstapes: Achillessehne, Kniescheibe, Knie-Seitenbänder, Sprunggelenk, Lymph-Tape bei Schwellung, unterer Rücken, Nacken, Schulter, Tennisarm, Wade, Oberschenkel hinten, Fußsohle.
- Auf der Startseite filterbar nach Tape-Art (starr / Kinesio) und Körperstelle.
- **Bilder:** eigene SVG-Zeichnungen (`bodies`) mit weicher Randschattierung (Hilfsfunktionen `shape`, `fine`, `glow`, `finger` in `data.js`), Knochenvorsprüngen, Sehnen, Muskelkonturen und Fingernägeln; jeder Schritt fügt Streifen als SVG-Pfad hinzu, gezeichnet mit Schatten und Tape-Struktur. Der aktuelle Streifen wird hervorgehoben und „aufgeklebt“ animiert, frühere bleiben blass sichtbar. Dadurch keine Bildlizenzen und komplett offline.
- **Videos:** Link zur YouTube-Suche je Technik statt fester Videos (die nicht geprüft werden können und offline gehen können).
- Grundlagen mit PECH-Regel, Tape-Arten, Sicherheitsregeln, Warnzeichen für einen Arztbesuch und Abnehmen.

### Neu in Version 1.2 (Tape-Anleitung)
- Auswahl nach Sportart (`TAPE.sports`): Volleyball, Beachvolleyball, Fußball, Handball, Basketball, Tennis & Badminton, Laufen, Klettern, Ski & Snowboard, Krafttraining, Radfahren – mit Begründung, warum die jeweilige Stelle häufig getapt wird. Auswahl wird gemerkt.
- Neue Techniken: Patellasehne („Springerknie“), Fingergelenk (H-Tape), Großzehe (Hallux valgus, Fuß von innen = gespiegelte Zeichnung `footin`), Iliosakralgelenk (Stern).
- Plastischere Zeichnungen: Lichtverlauf auf jeder Hautfläche, Hautton passend zur Übungsfigur.

## Rückenschule (`apps/ruecken/`)

- **41 Übungen** in `data.js` (Mobilisation, Kräftigung, Dehnung, Entspannung/Haltung) mit Anleitung, Tempo, Nutzen und Hinweisen.
- **Animierte Figur** (`figure.js`): Mensch in Seitenansicht, gezeichnet aus Hüfte, Schulter sowie Hand- und Fußpositionen; Knie und Ellenbogen berechnet eine inverse Kinematik. Jede Übung hat eine Start- und Endpose, die Figur bewegt sich weich dazwischen. Hilfsmittel wie Stuhl, Wand, Kiste und Theraband werden mitgezeichnet.
- **Übung des Tages:** reihum durch alle Übungen. **Workout des Tages** (genau 15 Min.) und **Workout der Woche** (genau 30 Min., wechselt montags) werden mit einem festen Zufallsstartwert aus Tag bzw. Woche zusammengestellt: Mobilisation → Kräftigung → Dehnung → Entspannung, Haltezeiten 20–90 s, inklusive 5 s Vorbereitung pro Übung/Seite.
- **Eigene Workouts:** Übungen hinzufügen, sortieren, Dauer wählen; Tages- und Wochenworkout lassen sich als eigenes Workout kopieren.
- **Player:** Vorbereitung und Haltephase mit Countdown, Seitenwechsel, Signalton, Sprachansage, Wake Lock; Serie und Gesamtminuten werden gespeichert.

### Neu in Version 1.1 (Rückenschule)
- Rücken-Check auf der Startseite (Schmerz 0–10, steif, ausstrahlend): 0–3 normales Workout, 4–6 oder steif sanftes Programm (10 Min., nur leichte Übungen, kaum Kräftigung), ab 7 oder ausstrahlend nur Entspannung (6 Min.) mit Warnzeichen.
- Programme: Rücken-Start (4 Wochen, 3×/Woche), Rücken-Stark (8 Wochen, 3×/Woche, 15–25 Min.), Büro-Rücken (4 Wochen, 5×/Woche); Fortschritt zählt beim Beenden einer Einheit.
- Tab „Mehr“: drei 2-Minuten-Büropausen, Pausen-Erinnerungen als wiederkehrende Kalendertermine (werktags, Zeitraum und Abstand wählbar), Ergonomie-Tipps (Arbeitsplatz, Sitzen, Handy, Heben, Schlafen, Autofahren, Stehen) und Info.

## Achte auf deinen Körper (`apps/koerper/`)

- **Profil:** Geburtsdatum, Fitness (sportlich / normal / unsportlich), Größe und Gewicht (Pflicht, der BMI wird daraus automatisch berechnet). **Wochenplan:** feste Aktivitäten pro Wochentag, die am jeweiligen Tag automatisch erscheinen und abgehakt werden.
- **Bewertung** (`app.js`): MET-Wert der Aktivität (`data.js`, nach dem Compendium of Physical Activities) × gefühlte Anstrengung, geteilt durch die geschätzte maximale Leistungsfähigkeit (14,5 − 0,105 × Alter, angepasst an Fitness und BMI) → relative Intensität: leicht < 40 %, moderat 40–59 %, intensiv 60–84 %, sehr intensiv ≥ 85 %.
- **Tagesempfehlung:** Belastungspunkte (Minuten × Zone 1–4) gegen Tagesziel und persönliche Tagesgrenze; Erholung nach zwei harten Tagen; Warnung, wenn die 7-Tage-Belastung mehr als 1,5-mal so hoch ist wie der 4-Wochen-Schnitt.
- **Wochenziele:** wahlweise eigene Ziele (Ausdauerminuten pro Woche mit optionaler Obergrenze, Kräftigungs- und Gleichgewichtstage; das Tagesziel ergibt sich daraus) oder nach WHO: 150–300 moderate Minuten (intensive zählen doppelt), Kräftigung an 2 Tagen, ab 65 Gleichgewicht an 3 Tagen; unter 18: 60 Minuten täglich.
- Grobe Orientierung, keine medizinische Diagnose; Hinweise auf Warnzeichen in „So rechnet die App“.

### Neu in Version 1.2 (Achte auf deinen Körper)
- 50 Aktivitäten, u. a. Volleyball (Training 4 MET, Spiel 6 MET) und Beachvolleyball (8 MET); „Meine Sportarten“ als Vorauswahl im Eintragen-Dialog und Schnellwahl auf der Startseite.
- Schritte: Live-Zähler über den Bewegungssensor (solange die App offen ist), Eingabe von Hand, Import aus Apple Health (`export.xml`, je Tag größte Quelle) oder CSV (Google Fit Takeout „Daily activity metrics“). Schritte über 2.000 zählen als Gehen (≈ 110 Schritte/Min.).
- Trinken (Richtwert 35 ml/kg, Gläser à 250 ml) und Schlaf; unter 6 Stunden Schlaf senkt die Tagesgrenze um 15 %.
- Wochenbericht (Tab „Woche“) mit Kennzahlen, Tagesdiagramm, Top-Aktivitäten und Tipps, druckbar als PDF.

## Rumpf & Beine (`apps/rumpf/`)

- Baut auf der Rückenschule auf (gleicher Figuren-Zeichner `figure.js` und Player).
- **43 Übungen** in `data.js`, jeweils mit `zone` (Rumpf/Beine) und `cat` (Mobilisation/Stabilisation): 28 aus der Rückenschule übernommen und eingeordnet, 15 neue, vor allem für die Beine (Einbeinstand, Standwaage, Zehenstand, tiefe Hocke, Beinpendeln, Wadendehnung, Brücke mit Marschieren, Bärenstand, Schiffchen, Bergsteiger …).
- **Workout des Tages** (`buildDaily` in `app.js`): fester Zufallsstartwert aus dem Datum, Reihenfolge Mobilisation Rumpf → Mobilisation Beine → Stabilisation Rumpf/Beine im Wechsel, höchstens 300 Sekunden inklusive 5 s Vorbereitung je Übung/Seite; Restzeit wird auf die Stabilisationsübungen verteilt (bis 45 s). Anspruchsvolle Übungen (Level 3) nur in eigenen Workouts.
- **Eigene Workouts** aus allen Übungen, das Tagesworkout lässt sich als Vorlage kopieren.

### Neu in Version 1.1 (Rumpf & Beine)
- Einstellungen-Tab: Dauer 5/10/15 Minuten, Schwierigkeit leicht/mittel/schwer (Übungsstufe, 25/30/35 s je Übung), automatische Steigerung (alle 2 Wochen +5 s, ab Stufe 2 schwerere Übungen, höchstens Stufe 4).
- Sportart-Vorbereitung (`data.js`, `RUMPF.sports`): feste Programme für Volleyball, Beachvolleyball, Fußball, Handball, Basketball, Laufen, Tennis/Badminton, Skifahren, Radfahren; mit Sportart enthält das Workout des Tages etwa zur Hälfte passende Übungen.
- 5 neue Übungen: Strecksprung mit weicher Landung, einbeinige Kniebeuge, Arme in Y-Form heben, Nordic Hamstring, einbeiniger Zehenstand.

## Studi-Kalender (`apps/studikalender/`)

- **Termin-Arten:** Vorlesung, Training, Spiel, Prüfung, Lerngruppe, Job, Sonstiges, jeweils mit eigenen Feldern (`TYPES` in `app.js`). Einmalig, wöchentlich oder alle 2 Wochen, mit Enddatum, Ausfallterminen und Option „nur in der Vorlesungszeit“.
- **Semester:** Vorlesungszeit und vorlesungsfreie Zeiten; gebundene Serien fallen außerhalb automatisch aus.
- **Wochenende:** beliebige Wochentage wählbar (Standard Do–So), farbig hervorgehoben in allen Ansichten.
- **Ansichten:** Heute & Demnächst (3 Wochen), Woche als Stundenplan-Raster (überlappende Termine nebeneinander, aktuelle Uhrzeit), Tag, Monat (vorlesungsfreie Tage schraffiert).
- **Überschneidungen:** werden beim Speichern (nächste 120 Tage) und in allen Ansichten markiert, auch mit Abo-Terminen.
- **Kalender-Abos:** `ics.js` liest iCalendar inklusive RRULE (DAILY/WEEKLY/MONTHLY/YEARLY, BYDAY, COUNT, UNTIL), EXDATE, geänderter Einzeltermine (RECURRENCE-ID) und abgesagter Termine; Abos werden für −90 bis +400 Tage aufgelöst und alle 6 Stunden bzw. beim Online-Gehen aktualisiert. Abo-Termine sind schreibgeschützt, einzeln ausblendbar.
- **Abo-Dienst** (`abo-dienst/worker.js`, Anleitung in `abo-dienst/ANLEITUNG.md`): Cloudflare Worker, der .ics-Dateien mit CORS-Kopfzeilen weiterreicht, nichts speichert, interne Adressen sperrt und sich per `ALLOWED_ORIGINS` auf die eigene App-Adresse beschränken lässt. Ohne Dienst versucht die App den direkten Abruf; sonst bleibt der .ics-Import.
- **Export:** eigene (optional auch Abo-) Termine als .ics mit Erinnerung; bei Spielen auf Wunsch zur Treffzeit.

- **Lernen** (Tab, `plus.js`): alle Prüfungen der nächsten 180 Tage mit Countdown und Zeitleiste der Prüfungsphase. Pro Prüfung ein Lernplan (Gesamtstunden, Beginn, max. Stunden pro Tag, Blocklänge, optional Wochenende/Feiertage): Die Blöcke werden in freie Zeiten zwischen 8 und 21 Uhr gelegt (15 Min. Puffer zu Terminen), zur Prüfung hin etwas dichter, und erscheinen als Termine der Art „Lernen“ in Woche und Monat. Abhaken, verpasste Blöcke, „Neu verteilen“ behält Erledigtes; Hinweis, wenn nicht alles passt.
- **Mensa** (Mehr → Mensa, online): Suche über den Standort oder eine Stadt (Nominatim) und OpenMensa `canteens?near[...]`; Speiseplan der Woche mit Preisgruppe und Filter vegetarisch/vegan, Kurzfassung auf der Startseite, 6 Stunden zwischengespeichert.
- **Feiertage & Ferien** (Mehr): gesetzliche Feiertage je Bundesland lokal berechnet, Schulferien von der OpenHolidays API (7 Tage Cache), beides als ganztägige Einträge abschaltbar; Vorlesungen mit „nur in der Vorlesungszeit“ fallen an Feiertagen aus.
- **Anpassbare Menüleiste** (`menu.js`): bis zu 5 frei gewählte Einträge (Heute, Tag, Woche, Monat, Lernen, Mensa, Ferien, Abos, Neuer Termin) plus „Mehr“ ganz rechts, mindestens 2. Reihenfolge per ▲▼, Live-Vorschau, Zurücksetzen; Bearbeiten unter Einstellungen → „Menü anpassen“ oder per langem Druck auf die Leiste. „Mehr“ zeigt automatisch alles Übrige und immer die Einstellungen. Wählbare Startseite (gilt beim Öffnen ohne Adresse und für das Logo). Standard: Heute · Woche · Monat · Lernen · Mehr.

## Fußfit (`apps/fussfit/`)

- **Belastung in Fußpunkten (FP):** Minuten × Belastung pro Minute der Aktivität (`data.js`: Stehen 1,0 · Gehen 1,2–1,5 · Laufen 3–4 · Springen 4,5 · Rad 0,4 · Schwimmen 0,2) × Schuhwerk × Untergrund × Gewicht (BMI ≥ 25: +10 %, ≥ 30: +20 %, ≥ 35: +30 %). Schritte: 105 Schritte ≈ 1 Gehminute.
- **Grenzen:** Tagesgrenze 750 FP × Sportlichkeit × Alter × Fußprobleme × Schmerzfaktor (−5 % je Schmerzpunkt der letzten 3 Tage); Wochengrenze = 5 × Tagesgrenze. Alternativ eigene Tages- und Wochengrenze (Einstellungen → Belastungsgrenze), wahlweise mit oder ohne Schmerz-Absenkung. Ampel bei 60/80/100 %; zusätzlich Warnungen bei Wochenüberlastung, schneller Steigerung (7 Tage vs. 4-Wochen-Schnitt) und Schmerzen.
- **Erfassung:** Aktivitäten mit Schuhen und Untergrund, Alltagsschritte, Live-Zähler (Steh-Timer, optional Schrittzählung über `devicemotion`, solange die App offen ist), Wochenplan mit optionaler Uhrzeit.
- **Vorausschau:** geplante Termine aus Wochenplan, Einzelterminen, Studi-Kalender (liest `studikal.v1` bei gleicher Store-Adresse: Training und Spiele), Kalender-Abos (über den Abo-Dienst des Studi-Kalenders) und .ics-Import; Sportart wird aus dem Titel erkannt.
- **Pausen:** Steh-Timer mit Ton, Vibration und Benachrichtigung samt geführtem Fußprogramm, Pausen-Countdowns (Füße hoch, Sitzen, Kühlen), Fußübungen mit animierter Figur, Pausen-Erinnerungen als .ics für Arbeitstage.
- **Weiteres:** täglicher Fuß-Check (Schmerz, Schwellung, Blasen, Taubheit; Hinweise bei Diabetes), Verlauf über 14 Tage und 12 Wochen, Schuh-Kilometer mit Hinweis ab 90 % der Lebensdauer, Sicherung und CSV-Export.


### Neu in Version 1.2 (Fußfit)
- Neue Aktivitäten mit Voreinstellung für Schuh und Untergrund (`def` in `data.js`): Volleyball (Halle, Hallenschuh), Beachvolleyball (barfuß, Sand), Fußball, Handball, Basketball, Hockey, Traillauf, Sprints, Aerobic, Zirkeltraining, Ballett/Turnen, Golf, Ski/Snowboard, Eislaufen, Klettern. Neue Schuhe (Hallenschuh, Stollen, Sandsocken, Kletterschuh, Ski-/Schlittschuh) und Untergrund Kunstrasen; Kalendertitel erkennen die neuen Sportarten.
- Schuh-Empfehlung (Verlauf) aus den häufigsten Aktivitäten der letzten 4 Wochen und dem Wochenplan, ergänzt um Hinweise zu den Fußproblemen im Profil und zum Gewicht.

## Roll dich fit (`apps/rollfit/`)

- **Übungen:** 44 Übungen für 15 Körperteile (`data.js`) mit großer Rolle, Mini-Rolle, Faszienball und Duoball; jede mit Anleitung, Tempo, Druck, typischen Fehlern, sanfterer und intensiverer Variante sowie Start-/Endpose für die animierte Figur. `figure.js` (Figur aus Rückenschule/Rumpf & Beine) zeichnet zusätzlich Rolle bzw. Ball (`tool`), die sich beim Rollen mitdreht.
- **Schwerpunkt:** Profil (Läufer, Radfahrer, Büro & Sitzen, Nach dem Krafttraining, Rücken & Nacken, Schwere Beine, Ball- & Hallensport, Ganzkörper) und/oder einzelne Körperteile, beides freiwillig; ohne Auswahl Ganzkörper.
- **Auswahl:** Übung des Tages (gewichtet nach Schwerpunkt und Intensität, nie zweimal hintereinander), Workout des Tages 5/10/15 Min. und Workout der Woche ca. 30 Min. – nur mit der eingestellten Ausstattung, nach Ausgangslage sortiert. Intensität sanft/normal/intensiv: 30/45/60 s je Stelle und bevorzugte Schwierigkeit.
- **Weiteres:** eigene Workouts, Verlauf (Serie, 4-Wochen-Kalender, Körperteile der letzten 30 Tage), Player mit Signalton und Sprachansage, Erinnerung als wiederkehrender Kalendereintrag (.ics), Hinweise zu Gegenanzeigen.

### Neu in Version 1.1 (Roll dich fit)
- Sportart-Profile (`sport: true` in `data.js`): Volleyball, Beachvolleyball, Fußball, Handball, Basketball, Tennis & Badminton, Schwimmen, Klettern & Bouldern, Ski & Snowboard, Tanzen & Turnen; in den Einstellungen getrennt von den Alltagsprofilen.
- „Vor dem Sport“ (bis 6 Stellen, je 20 s, nur rollende Übungen, zügig) und „Nach dem Sport“ (bis 7 Stellen, je mindestens 45 s, langsam) aus dem Schwerpunkt; ohne Schwerpunkt Waden, Oberschenkel, Gesäß, oberer Rücken, Schultern.

## Fernweh & Nähe (`apps/fernweh/`)

- **Einträge:** Treffen (von–bis, zählt für „Tage zusammen“), Alltag, Meilenstein, Brief (optional Zeitkapsel: beim Partner erst ab einem Datum lesbar). Text, Stimmung, Ort, bis zu 10 Bilder (auf 1600 px verkleinert, Vorschaubild 420 px).
- **Foto-Metadaten:** `exif.js` liest Aufnahmedatum und GPS aus JPEGs. Solange Datum/Ort nicht von Hand geändert wurden, übernimmt der Eintrag sie automatisch (Treffen: frühestes bis spätestes Foto). Ortsnamen und Ortssuche über OpenStreetMap Nominatim (höchstens 1 Anfrage/s, Zwischenspeicher); offline werden die Namen später nachgeholt.
- **Ansichten:** Heute (Countdown, zwei Uhren mit Zeitzonen und Entfernung, Jahrestag, „An diesem Tag“, Impulse), Timeline mit Filtern und Suche, Karte (Leaflet, Treffen-Route, Wohnorte), Galerie mit Bildansicht, Kalender, Statistik.
- **Speicher & Schutz:** `db.js` – IndexedDB; Schutz wählbar: keiner, PIN (PBKDF2-Hash) oder PIN + Verschlüsselung (AES-GCM, Schlüssel per PBKDF2; ohne Passwort keine Wiederherstellung). Automatische Sperre im Hintergrund.
- **Austausch:** eigene neue/alle Einträge als JSON-Datei (optional mit gemeinsamem Austausch-Passwort verschlüsselt) per Teilen-Menü oder Download; Import erkennt Doppelte, übernimmt neuere Fassungen und Löschungen des Partners. Komplette Sicherung inkl. Einstellungen.
- **Kalender:** Wiedersehen, Treffen und Jahrestag (jährlich) als .ics.

- **Wetter** (`weather.js`, online, abschaltbar): Open-Meteo mit auf zwei Nachkommastellen gerundeten Koordinaten der Wohnorte; unter jeder Uhr Symbol, Temperatur, Tiefst-/Höchstwert und Regenrisiko, Details mit gefühlter Temperatur, Wind, Sonnenauf- und -untergang (Ortszeit) und morgen. Ein kurzer Satz, wenn das Wetter sehr unterschiedlich ist. 30 Minuten Zwischenspeicher, doppelte Abrufe werden zusammengefasst.

## Schmöker (`apps/schmoeker/`)

- **Erfassen:** ISBN-Barcode per Kamera (`scan.js`: eingebauter `BarcodeDetector`, wo vorhanden, sonst ZXing `vendor/zxing.min.js`, Apache-2.0, wird erst beim Scannen geladen; Stapel-Modus legt jedes erkannte Buch direkt ins Regal), Barcode aus einem Foto, Online-Suche nach Titel/Autor, ISBN-Eingabe (10 oder 13 Ziffern mit Prüfziffer) oder von Hand mit Cover-Foto.
- **Buchdaten** (`data.js`, online, ohne Schlüssel): Google Books und Open Library parallel, Felder werden zusammengeführt; Cover werden nach Möglichkeit heruntergeladen und verkleinert gespeichert, sonst als Link angezeigt (der Service Worker merkt sich bis zu 400 Cover).
- **Pro Buch:** Regal oder Wunschliste, Format (Buch, E-Book, Hörbuch mit Stunden), Status mit Start-/Enddatum und Lesefortschritt (Seite bzw. Prozent), mehrfaches Lesen, 1–5 Sterne in halben Schritten, Notizen (automatisch gespeichert), Zitate mit Seite, Seitenfotos, Schlagwörter, Genre, Reihe/Band, Sprache, Standort, Verleihen mit Rückgabedatum und .ics-Erinnerung.
- **Regal:** Cover- oder Listenansicht, Volltextsuche, Statusfilter, weitere Filter (Bewertung, Schlagwort, Genre, Sprache, Format, Standort), Sortierung nach Hinzufügedatum, Titel, Autor (Nachname), Reihe & Band (mit Zwischenüberschriften), Jahr, Bewertung, Seiten, zuletzt gelesen.
- **Statistik:** Jahresleseziel mit Ring, Bücher/Seiten/Ø-Bewertung, gelesen pro Monat, Lieblingsgenres und -autor·innen, Jahresrückblick als Cover-Collage, Kennzahlen zum Regal.
- **Daten:** IndexedDB (`books`, `images`); Sicherung als JSON inklusive Bilder, CSV-Export (Semikolon, UTF-8 mit BOM), Goodreads-Import (Regale, Bewertungen, Lesedaten, Rezensionen; „to-read“ ohne eigenes Exemplar → Wunschliste).

## Beachplaner (`apps/beach/`)

- **Turnierquellen:** WVV-Beachportal `beachvolleyball.nrw` (Kategorien A–D, Damen/Herren/Mixed inkl. Indoor; Liste je Serie über `/tournaments/upcoming?series=…`, bei 20 Treffern zusätzlich je Kategorie; Details wie Adresse, Koordinaten, Startgeld, Ausrichter aus den schema.org-Daten der Turnierseite) und DVV-Beachportal `beach.volleyball-verband.de/public/tur.php` (German Beach Tour `kat=1`, Landesverbände `kat=2` gefiltert auf WVV; Spalten werden über die Kopfzeile zugeordnet). Doppelte Turniere aus beiden Portalen werden zusammengeführt.
- **Mitgelieferte Liste:** `season.js`, erzeugt mit `python3 tools/saisonliste.py --js > season.js` (im App-Ordner; wenige Abrufe mit Pausen). Danach Cache-Version in `sw.js` erhöhen.
- **Beach-Dienst** (`dienst/worker.js`, Anleitung `dienst/ANLEITUNG.md` und PDF `docs/Anleitung-Online-Dienste.pdf`, Schritt 4): Cloudflare Worker mit KV `BEACH`; `/turniere` (zwischengespeichert, Auffrischen alle 6 Stunden per Cron oder bei Bedarf, Details nur für neue Turniere, höchstens 25 pro Lauf; fällt eine Quelle aus, bleiben deren alte Daten), `/spieler?id=` (WVV-/DVV-Rang und -Punkte aus dem Spielerprofil), `/rangliste?liste=women|men|mixed` (Top 20), Team-Endpunkte mit SHA-256-geschütztem Schlüssel.
- **Kalender:** Quellen-, Serien- und Kategoriefilter, Indoor/draußen, Entfernung vom Wohnort (Ortssuche Open-Meteo), Favoriten, „Meine“, Suche; Meldeschluss-Hinweis 7 Tage vorher; `.ics` mit Turnier und Meldeschluss-Erinnerung.
- **Turnier:** Status (interessiert, angemeldet, bestätigt, abgesagt), Partner·in, Startgeld, Fahrt- und Übernachtungskosten, Notiz, Ergebnis (Platz, Spiele, Sätze, Ranglistenpunkte), Wetter am Turniertag (Open-Meteo, bis 16 Tage vorher: Temperatur, Regen, Wind, UV), Link zum Portal. Eigene Turniere anlegen und bearbeiten.
- **Saison:** Ziele, Ziel-Rang, Wochenraster mit Turnieren, Regenerationswochen (antippen) und Warnung bei zu vielen Turnierwochen hintereinander (einstellbar), Kosten, Ranglistenpunkte und Punkteverlauf.
- **Ergebnisse, Training, Winter, Rangliste, Packliste, Regeln.** Training mit Übungsbibliothek (Sommer/Winter) und Wochenauswertung; Winter = WVV-Indoor-Turniere Oktober–März mit Winterbilanz.
- **Heute & Kalender** (`kal.js`): Startseite mit nächstem Turnier (Countdown, Wetter), nächstem Training, Meldeschlüssen der Woche (gemerkt/interessiert) und Überschneidungen. Kalender mit Monats- und Wochenansicht: angemeldete/bestätigte Turniere automatisch, Trainingstermine (Kategorie Beach/Halle, Gruppe mit eigener Farbe, Trainer·in mit Telefon/E-Mail für Anruf oder Absage per SMS, Ort, einmalig/wöchentlich/14-täglich, bis-Datum, einzelne Termine ausfallen lassen), abonnierte Kalender (`ics.js`; Abruf über Beach-Dienst `/ics`, z. B. SpielerPlus-iCal-Link, oder .ics-Datei). Überschneidungen (Training/Abo am Turniertag, zwei Turniere, zeitliche Überlappung), Termin „ins Trainingsprotokoll“, Export des ganzen Kalenders (.ics, 6 Monate, mit Erinnerungen).
- **Filter:** eine Chip-Reihe D · C · B · A · A+ · Premium · German Beach Tour · Eigene (`chipOf()`), dazu Serien und weitere Filter.
- **Menü** (`menu.js`): bis zu 5 Einträge + „Mehr“, Reihenfolge, Startseite, langer Druck auf die Leiste; Standard Heute · Kalender · Turniere · Saison.
- **Push** (Beach-Dienst `/push/*`, Cron stündlich): Die App erzeugt das VAPID-Schlüsselpaar selbst (Einstellungen), der Dienst signiert ES256 und schickt einen Push ohne Inhalt; der Service Worker holt die Texte über `/push/pending`. Erinnerungen: Meldeschluss gemerkter Turniere, Vorabend eigener Turniere, 2 Stunden vor Trainings (nächste 14 Tage).
- **Modi:** Spieler·in, Team, Trainer·in/Verein (jederzeit umschaltbar). Team/Gruppe über den Beach-Dienst: Einladungslink `#/join/…`; jedes Mitglied speichert sein eigenes Dokument (Name, Status, Partner·innen, Ergebnisse – keine Notizen/Kosten). Trainer·innen verwalten zusätzlich Spieler·innen lokal und planen ein, wer wo spielt.

