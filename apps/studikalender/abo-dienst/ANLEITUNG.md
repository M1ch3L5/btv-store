# Abo-Dienst einrichten (ca. 10 Minuten, kostenlos)

Viele Kalender-Anbieter (Google Kalender, Uni-Portale, Vereins- und Ligaseiten) erlauben aus
Sicherheitsgründen nicht, dass eine Web-App ihre Abo-Links direkt abruft. Der Abo-Dienst holt den
Kalender stellvertretend ab und reicht ihn an die App weiter. Er speichert **nichts**.

Du brauchst dafür ein kostenloses Konto bei Cloudflare. Der kostenlose Tarif erlaubt
100.000 Abrufe pro Tag – das reicht für dich und deine Freunde locker.

## 1. Konto anlegen
1. Öffne **dash.cloudflare.com** und registriere dich (E-Mail und Passwort genügen).
2. Bestätige deine E-Mail-Adresse.

## 2. Worker erstellen
1. Im Menü links **Workers & Pages** (bzw. **Compute → Workers**) öffnen.
2. **Erstellen** → **Worker erstellen** → Vorlage **„Hello World“** wählen.
3. Einen Namen vergeben, zum Beispiel `studi-kalender-abo`, und **Bereitstellen** klicken.
4. Auf **Code bearbeiten** klicken, den gesamten Beispielcode löschen und den Inhalt der Datei
   **`worker.js`** aus diesem Ordner einfügen.
5. Oben rechts **Bereitstellen** klicken.

Deine Adresse sieht dann so aus: `https://studi-kalender-abo.DEINNAME.workers.dev`

## 3. Nur deine App zulassen (empfohlen)
1. Im Worker **Einstellungen → Variablen und Geheimnisse** öffnen.
2. **Hinzufügen**: Name `ALLOWED_ORIGINS`, Wert = Adresse deiner App ohne Pfad,
   zum Beispiel `https://deinname.github.io`
3. Speichern und bereitstellen.

Ohne diese Variable kann jede Webseite deinen Dienst benutzen – das funktioniert, ist aber
weniger sicher.

## 4. In der App eintragen
1. Studi-Kalender öffnen → **Einstellungen → Abo-Dienst**.
2. Die Worker-Adresse einfügen und **Verbindung testen** tippen.
3. Unter **Abos** deine Kalender-Links hinzufügen.

## Fragen
- **Kostet das etwas?** Nein, der kostenlose Tarif reicht.
- **Sieht Cloudflare meine Kalender?** Die Kalender laufen durch den Dienst hindurch, werden aber
  weder gespeichert noch protokolliert (Cloudflare speichert technisch nur kurz zwischen,
  maximal 5 Minuten, damit nicht jeder Aufruf den Kalender-Server belastet).
- **Geht es auch ohne?** Ja: Abo-Links, die den direkten Abruf erlauben, funktionieren auch so.
  Für alle anderen kannst du die .ics-Datei herunterladen und in der App importieren
  (ohne automatische Aktualisierung).
