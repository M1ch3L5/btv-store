# Online-Zusagen einrichten (Cloudflare Worker)

Damit Gäste über ihren persönlichen Link zu- oder absagen können, braucht der Hochzeitsplaner einen kleinen Online-Dienst. Er speichert nur die Antworten (Zusage/Absage, Begleitung, Essen, Nachricht) und ist für eine Hochzeit kostenlos.

## 1. Konto anlegen
1. Auf https://dash.cloudflare.com ein kostenloses Konto anlegen.

## 2. Speicher anlegen
1. Links **Storage & Databases → KV** öffnen und **Create namespace** wählen.
2. Name: `hochzeit-rsvp`.

## 3. Worker anlegen
1. **Workers & Pages → Create → Create Worker**, Name z. B. `hochzeit-rsvp`, **Deploy**.
2. **Edit code**, den Inhalt von `worker.js` aus diesem Ordner einfügen und **Deploy** wählen.
3. Im Worker unter **Settings → Bindings → Add → KV namespace**: Variablenname `RSVP`, Namespace `hochzeit-rsvp`.
4. Unter **Settings → Variables and Secrets → Add**: Name `ALLOWED_ORIGINS`, Wert `https://m1ch3l5.github.io` (die Adresse eures App-Stores).
5. Die Adresse des Workers kopieren, z. B. `https://hochzeit-rsvp.dein-name.workers.dev`.

## 4. In der App verbinden
1. Im Hochzeitsplaner **Einstellungen → Online-Zusagen per Link** die Adresse einfügen.
2. **Verbindung prüfen** tippen. Danach erscheint in der Gästeliste bei jedem Gast ein 🔗 zum Teilen des Einladungslinks.
3. Antworten holt ihr mit **Online-Antworten abrufen** in die Gästeliste (online beantwortete Gäste tragen ein 🌐).

## Datenschutz
- Der Einladungslink enthält Vornamen, Termine und Ort, damit die Einladungsseite ohne weiteren Abruf funktioniert. Teilt ihn nur mit dem jeweiligen Gast.
- Der Dienst speichert nur die Antworten, keine Gästeliste. Abrufen kann sie nur, wer den geheimen Schlüssel aus eurer App hat. Die Einträge löschen sich nach zwei Jahren automatisch.
- Wenn ihr gemeinsam plant, gleicht eure Planung über „Datei abgleichen“ ab – dann kennen beide Geräte den Schlüssel.
