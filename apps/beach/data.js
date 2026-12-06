'use strict';

/* =========================================================
   Beachplaner – feste Inhalte
   Kategorien, Serien, Packliste, Regeln, Handzeichen, Trainingsübungen
   ========================================================= */
self.BEACH = {};

self.BEACH.series = { d: 'Damen', h: 'Herren', m: 'Mixed' };
/* Reihenfolge der Kategorien von hoch nach niedrig */
self.BEACH.cats = ['German Beach Tour', 'Deutsche Beach-Volleyball Meisterschaften', 'ROCK the BEACH', 'Urlaubsguru Beach Cup', 'Premium', 'A+', 'A', 'B', 'C', 'D'];
self.BEACH.sources = {
  wvv: { label: 'WVV-Beachportal', short: 'WVV', color: '#1f7a8c' },
  dvv: { label: 'WVV Premium/A+/A (DVV-Portal)', short: 'WVV A', color: '#3a6ea5' },
  gbt: { label: 'German Beach Tour', short: 'GBT', color: '#c0392b' },
  own: { label: 'Eigene Turniere', short: 'Eigen', color: '#8e44ad' }
};
self.BEACH.status = {
  interessiert: { label: 'Interessiert', icon: '👀' },
  angemeldet: { label: 'Angemeldet', icon: '📝' },
  bestaetigt: { label: 'Bestätigt', icon: '✅' },
  abgesagt: { label: 'Abgesagt', icon: '✖️' }
};

self.BEACH.packlist = [
  { cat: 'Spielen', items: ['Beachvolleyball (Turnierball)', 'Sonnenbrille mit Band', 'Cap oder Visor', 'Sand-Socken (heißer oder kalter Sand)', 'Ersatz-Trikot / Turnier-Shirt', 'Knie- oder Sprunggelenk-Tape', 'Lizenz / Spielerpass (digital)'] },
  { cat: 'Sonne & Wetter', items: ['Sonnencreme LSF 50 (wasserfest)', 'Lippenpflege mit LSF', 'Pavillon oder Sonnenschirm', 'Regenjacke', 'Warme Jacke / Hoodie für Pausen', 'Handtücher (2–3)'] },
  { cat: 'Essen & Trinken', items: ['Wasser (mind. 3 Liter)', 'Elektrolyt-Pulver', 'Bananen und Obst', 'Müsliriegel / Nüsse', 'Belegte Brote', 'Kühltasche'] },
  { cat: 'Sonstiges', items: ['Startgeld (bar)', 'Handy-Ladekabel / Powerbank', 'Erste-Hilfe-Set und Blasenpflaster', 'Wechselkleidung und Duschzeug', 'Klappstuhl / Sitzkissen', 'Müllbeutel'] },
  { cat: 'Indoor (Winter)', items: ['Lange Hose fürs Aufwärmen', 'Hallenschuhe für den Weg', 'Sand-Socken gegen kalten Sand', 'Thermoskanne mit Tee'] }
];

self.BEACH.rules = [
  ['Team & Feld', 'Zwei Spieler·innen pro Team, keine Auswechslungen. Spielfeld 16 × 8 m, Netzhöhe Damen 2,24 m, Herren 2,43 m (Mixed meist 2,35 m, Jugend niedriger).'],
  ['Satz & Spiel', 'Sätze bis 21 Punkte (Entscheidungssatz bis 15), mindestens 2 Punkte Vorsprung. Gespielt wird auf zwei Gewinnsätze; bei vielen Turnieren der unteren Kategorien auch nur ein Satz bis 21 oder auf Zeit.'],
  ['Seitenwechsel', 'Alle 7 Punkte (im Entscheidungssatz alle 5 Punkte). Bei 21 Punkten zusammen gibt es eine technische Auszeit (internationale Turniere).'],
  ['Auszeit', 'Jedes Team hat pro Satz eine Auszeit von 30 Sekunden.'],
  ['Ballberührungen', 'Höchstens drei Berührungen pro Team, der Block zählt mit. Gleicher Spieler darf nicht zweimal nacheinander spielen (außer nach dem Block).'],
  ['Pritschen', 'Ein gepritschter Ball, der übers Netz geht, muss senkrecht zur Schulterachse gespielt werden. Doppelkontakt im Pritschen ist strenger als in der Halle; bei harten Angriffen ist er erlaubt.'],
  ['Lob (Poke)', 'Ein Lob mit offener Hand („Finger-Tip“) ist verboten. Erlaubt sind Poke (Fingerknöchel), Shot mit dem Handballen und gestreckte Finger zusammen.'],
  ['Netz & Linie', 'Netzberührung zwischen den Antennen ist ein Fehler, wenn sie das Spiel beeinflusst. Die Linie gehört zum Feld; es gibt keine Mittellinie, Übertreten unter dem Netz ist erlaubt, solange der Gegner nicht behindert wird.'],
  ['Aufschlag', 'Acht Sekunden nach dem Pfiff, Aufschlagreihenfolge innerhalb des Teams bleibt im Satz gleich. Abschirmen (Sichtblock) durch den Partner ist verboten.'],
  ['Schiedsrichter', 'In unteren Kategorien pfeifen oft die Teams selbst (Selbstschiedsrichter) – fair bleiben und Entscheidungen klar ansagen.']
];
self.BEACH.signals = [
  ['☝️ Ein Finger', 'Linienblock: der Blocker nimmt die Linie (den longline-Angriff) weg.'],
  ['✌️ Zwei Finger', 'Diagonalblock: der Blocker nimmt die Diagonale weg.'],
  ['✊ Faust', 'Kein Block: der Blocker zieht vom Netz zurück in die Abwehr.'],
  ['🖐️ Offene Hand', 'Ball-Block: Blocker springt auf den Ball, entscheidet spontan.'],
  ['🤏 Hand auf und zu („Blinken“)', 'Aufschlag auf den Spieler auf dieser Seite (linke Hand = linker Gegner, rechte Hand = rechter Gegner).'],
  ['Zeichen hinter dem Rücken', 'Linke Hand gilt für den Gegner auf der linken Seite, rechte Hand für den rechten.']
];

/* Trainingsübungen: s = Sommer (Sand), w = Winter (Halle/Sandhalle) */
self.BEACH.exercises = [
  { id: 'pass', name: 'Annahme in Zonen', type: 'technik', season: 'sw', min: 15, text: 'Partner schlägt auf, Annahme gezielt in eine markierte Zone (Handtuch) 1 m vor dem Netz. 3 × 10 Bälle pro Seite.' },
  { id: 'set', name: 'Zuspiel aus der Bewegung', type: 'technik', season: 'sw', min: 15, text: 'Nach Annahme in den Sand laufen, Ball zum Zuspieler; Zuspiel hoch und netznah zur Angriffsposition. Bagger- und Pritschzuspiel abwechseln.' },
  { id: 'shot', name: 'Shots: Cut, Line, Poke', type: 'technik', season: 'sw', min: 20, text: 'Angriff aus Zuspiel; jede Serie ein Ziel: kurzer Cut-Shot, Line-Shot hinter den Block, Poke ins Mittelfeld. 5 Serien à 6 Bälle.' },
  { id: 'block', name: 'Blockschritt & Drop', type: 'technik', season: 'sw', min: 15, text: 'Blockschritt am Netz, nach Zeichen Linie oder Diagonale blocken bzw. abdrehen (Drop) in die Abwehr.' },
  { id: 'defense', name: 'Abwehr-Reaktion', type: 'technik', season: 'sw', min: 15, text: 'Trainer/Partner schlägt von erhöhter Position; Abwehr aus tiefer Position, Sprawl und Hechtbagger in den Sand.' },
  { id: 'serve', name: 'Sprungflatteraufschlag', type: 'technik', season: 'sw', min: 15, text: 'Aufschlag auf Ziele (Linie, Mitte, kurz). 30 Aufschläge, Trefferquote notieren.' },
  { id: 'game', name: 'Spielform 2 gegen 2', type: 'spiel', season: 'sw', min: 40, text: 'Sätze bis 15 mit Sonderregeln (z. B. nur Shots, Punkt doppelt nach Block).' },
  { id: 'jump', name: 'Sprungkraft im Sand', type: 'athletik', season: 's', min: 20, text: 'Squat Jumps, Split Jumps, Box-Sprünge aus dem Sand: 4 Runden à 8 Wiederholungen, 90 s Pause.' },
  { id: 'sprint', name: 'Sandsprints', type: 'athletik', season: 's', min: 15, text: '6 × 8 m Sprint mit Richtungswechsel, Seitwärts-Shuffle und Rückwärtslauf; zwischen den Läufen 30 s Pause.' },
  { id: 'core', name: 'Rumpfkraft', type: 'athletik', season: 'sw', min: 15, text: 'Unterarmstütz, Seitstütz, Russian Twist, Dead Bug: 3 Runden à 40 s.' },
  { id: 'gym', name: 'Kraftraum: Beine & Schulter', type: 'athletik', season: 'w', min: 45, text: 'Kniebeuge, Ausfallschritt, Hip Thrust, Schulter-Außenrotation mit Band, Face Pulls. 3 × 8–12.' },
  { id: 'plyo', name: 'Plyometrie in der Halle', type: 'athletik', season: 'w', min: 25, text: 'Seilspringen, Hürdensprünge, Depth Jumps von niedriger Box. Auf weichem Boden, sauber landen.' },
  { id: 'mobility', name: 'Mobilität & Prävention', type: 'regeneration', season: 'sw', min: 15, text: 'Schulter-, Hüft- und Sprunggelenkmobilisation, Faszienrolle für Wade und Oberschenkel.' },
  { id: 'cool', name: 'Auslaufen & Dehnen', type: 'regeneration', season: 'sw', min: 10, text: 'Lockeres Laufen im Sand, danach Dehnung von Wade, Oberschenkel, Hüfte und Schulter.' }
];
self.BEACH.trainTypes = { technik: '🏐 Technik', athletik: '💪 Athletik', spiel: '⚔️ Spiel', regeneration: '🧘 Regeneration' };
