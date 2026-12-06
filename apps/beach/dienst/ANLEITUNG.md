# Beach-Dienst einrichten (Cloudflare Worker, ca. 15 Minuten, kostenlos)

Der Beach-Dienst holt für den Beachplaner automatisch die Turniertermine aus dem
WVV-Beachportal (beachvolleyball.nrw) und dem DVV-Beachportal, lädt Rang und Punkte aus
deinem WVV-Spielerprofil und die Top-20-Ranglisten und teilt Team- und Vereinsdaten.
Ohne den Dienst nutzt die App die mitgelieferte Turnierliste.

Du brauchst ein kostenloses Cloudflare-Konto (dasselbe wie für Abo-Dienst und Online-Zusagen).

## 1. Speicher anlegen
1. Im Cloudflare-Dashboard links **Speicher und Datenbanken → KV** öffnen.
2. **Namespace erstellen**, Name: `beach-dienst`.

## 2. Worker erstellen
1. **Workers & Pages → Erstellen → Worker erstellen**, Vorlage „Hello World“.
2. Name: `beach-dienst` → **Bereitstellen**.
3. **Code bearbeiten**, den Beispielcode komplett löschen und den Inhalt von `worker.js`
   aus diesem Ordner einfügen → **Bereitstellen**.

## 3. Einstellungen des Workers
1. **Einstellungen → Bindungen → Hinzufügen → KV-Namespace**:
   Variablenname `BEACH`, Namespace `beach-dienst`.
2. **Einstellungen → Variablen und Geheimnisse → Hinzufügen** (Typ Text):
   Name `ALLOWED_ORIGINS`, Wert `https://m1ch3l5.github.io`
3. **Einstellungen → Trigger → Cron-Trigger hinzufügen** (empfohlen):
   „Stündlich“ auswählen (Cron-Ausdruck `0 * * * *`). Termine werden dabei höchstens alle
   6 Stunden neu geladen; stündlich braucht es für pünktliche Push-Erinnerungen.
4. Jeweils speichern bzw. **Bereitstellen**.

## 4. Testen
- Im Browser `https://beach-dienst.DEINNAME.workers.dev/ping` öffnen → `{"ok":true,…}`.
- `…/turniere` zeigt die gesammelten Turniere als Text (beim ersten Aufruf dauert es
  einige Sekunden).

## 5. In der App eintragen
1. Beachplaner → **Mehr → Einstellungen & Sicherung → Beach-Dienst**.
2. Worker-Adresse einfügen → **Verbindung testen**.
3. Für Team oder Verein: **Mehr → Team** → anlegen → **Einladen**. Wer den Link öffnet,
   übernimmt die Dienst-Adresse automatisch.

## 6. Push-Erinnerungen (optional)
1. Beachplaner auf dem iPhone zum Home-Bildschirm hinzufügen und von dort öffnen (ab iOS 16.4).
2. In der App: Einstellungen → Push-Erinnerungen → „Push-Schlüssel erzeugen“.
3. Im Worker unter **Variablen und Geheimnisse**: `VAPID_PUBLIC` (Text, erster Wert) und
   `VAPID_PRIVATE` (Geheimnis, zweiter Wert) eintragen → **Bereitstellen**.
4. In der App „Push-Erinnerungen einschalten“ → „Test-Nachricht“.

## 7. Vereinskalender / SpielerPlus
In der App unter Mehr → Kalender-Einstellungen den iCal-Abo-Link eintragen. Der Dienst holt
den Kalender (Endpunkt `/ics`) und reicht ihn an die App weiter, gespeichert wird dabei nichts.

## Fragen
- **Kostet das etwas?** Nein. Der kostenlose Tarif reicht (100.000 Aufrufe pro Tag,
  KV-Speicher mit 1.000 Schreibvorgängen pro Tag).
- **Belastet das die Portale?** Kaum: Der Dienst ruft alle 6 Stunden wenige Seiten ab und
  holt Turnierdetails nur für neue Turniere, höchstens 25 pro Durchlauf.
- **Was wird gespeichert?** Die öffentlichen Turnierdaten, die Top-20-Ranglisten und
  die Team-Daten (Name, Turnier-Status, Partner·innen, Ergebnisse). Team-Daten sind nur mit
  dem geheimen Schlüssel aus dem Einladungslink lesbar und löschen sich nach gut einem Jahr
  ohne Nutzung.
- **Ändert ein Portal seinen Aufbau?** Dann liefert der Dienst für diese Quelle weiter die
  zuletzt gültigen Daten; der Worker muss dann angepasst werden.
