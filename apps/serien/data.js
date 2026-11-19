/* =========================================================
   Inhalte des Serienmarathon-Planers
   ========================================================= */
self.MARATHON = {};

/* Streaming-Anbieter in Deutschland. match: Namen, unter denen TVmaze Sender/Plattformen führt.
   Preise ändern sich oft – deshalb trägt man die eigenen Kosten selbst ein. */
self.MARATHON.providers = [
  { id: 'netflix', name: 'Netflix', color: '#e50914', match: ['netflix'] },
  { id: 'prime', name: 'Prime Video', color: '#00a8e1', match: ['prime video', 'amazon'] },
  { id: 'disney', name: 'Disney+', color: '#113ccf', match: ['disney+', 'disney plus', 'hulu', 'fx', 'abc', 'national geographic'] },
  { id: 'apple', name: 'Apple TV+', color: '#a2aaad', match: ['apple tv+', 'apple tv'] },
  { id: 'wow', name: 'WOW / Sky', color: '#7b2ff7', match: ['hbo', 'max', 'sky', 'showtime'] },
  { id: 'paramount', name: 'Paramount+', color: '#0064ff', match: ['paramount+', 'paramount', 'cbs'] },
  { id: 'rtl', name: 'RTL+', color: '#e2001a', match: ['rtl', 'vox'] },
  { id: 'joyn', name: 'Joyn', color: '#ff2d55', match: ['joyn', 'prosieben', 'sat.1'] },
  { id: 'ard', name: 'ARD Mediathek', color: '#004e8a', match: ['ard', 'das erste'] },
  { id: 'zdf', name: 'ZDF Mediathek', color: '#fa7d19', match: ['zdf', 'zdfneo', 'arte'] },
  { id: 'crunchyroll', name: 'Crunchyroll', color: '#f47521', match: ['crunchyroll'] },
  { id: 'other', name: 'Anderer / DVD', color: '#8a84aa', match: [] }
];

/* Checkliste – Vorschläge, alles editierbar */
self.MARATHON.checklist = [
  { cat: '📺 Streaming & Technik', items: [
    'Abo aktiv bzw. abgeschlossen (Probezeitraum nutzen?)',
    'Serie in die Merkliste gelegt',
    'Internet stabil (WLAN-Router in der Nähe, Neustart vorher)',
    'Folgen herunterladen, falls das Internet wackelt',
    'Ton und Untertitel einstellen (Originalton?)',
    'Autoplay nach Wunsch an- oder ausschalten',
    'Fernbedienung: frische Batterien',
    'Ladekabel und Mehrfachsteckdose bereitlegen'
  ] },
  { cat: '🛋️ Gemütlichkeit', items: [
    'Kuscheldecke und Kissen',
    'Bequeme Kleidung und warme Socken',
    'Licht dimmen, Bildschirm-Spiegelungen vermeiden',
    'Raum vorher lüften',
    'Sofa oder Bett frei räumen'
  ] },
  { cat: '👫 Gesellschaft', items: [
    'Freunde einladen und Uhrzeit absprechen',
    'Spoiler-Regel vereinbaren 🤫',
    'Handys stumm schalten',
    'Wer bringt was mit?'
  ] },
  { cat: '💚 Gesundheit', items: [
    'Wasserkaraffe in Reichweite',
    'Nach jeder Pause aufstehen und strecken',
    'Augen entlasten: in Pausen in die Ferne schauen',
    'Rechtzeitig schlafen gehen – die nächste Folge läuft nicht weg'
  ] },
  { cat: '✅ Danach', items: [
    'Abo kündigen, falls nicht mehr gebraucht',
    'Aufräumen und lüften',
    'Fazit: Wie war die Serie? Nächste Serie aussuchen'
  ] }
];

/* Einkaufsliste: Menge = ceil(Personen × Stunden / proPersonStunde) bzw. pro Tag.
   Grobe Erfahrungswerte, bewusst eher großzügig. */
self.MARATHON.shopping = [
  { id: 'wasser', text: 'Wasser / Schorle', unit: 'Flasche(n) à 1,5 l', perPH: 5 },        // 0,3 l pro Person und Stunde
  { id: 'soft', text: 'Softdrinks oder Eistee', unit: 'Flasche(n) à 1,5 l', perPH: 10 },
  { id: 'chips', text: 'Chips oder Salzstangen', unit: 'Tüte(n)', perPH: 5 },
  { id: 'popcorn', text: 'Popcorn (Mais oder Mikrowelle)', unit: 'Packung(en)', perPH: 6 },
  { id: 'suess', text: 'Süßes (Schokolade, Gummibärchen)', unit: 'Packung(en)', perPH: 5 },
  { id: 'obst', text: 'Obst oder Gemüsesticks mit Dip', unit: 'Portion(en)', perPH: 4 },
  { id: 'essen', text: 'Hauptmahlzeit (Pizza bestellen oder vorkochen)', unit: 'Portion(en)', perDay: 1, minHours: 4 },
  { id: 'fruehstueck', text: 'Frühstück an den Folgetagen', unit: 'Portion(en)', perNight: 1 }
];

self.MARATHON.tips = [
  'Plane Pausen fest ein: Nach zwei bis drei Folgen aufstehen, strecken, frische Luft.',
  'Viel trinken – beim Serienschauen vergisst man das schnell.',
  'Abwechslung bei den Snacks: Neben Chips tut auch etwas Obst gut.',
  'Wenn du müde wirst: Pausieren ist erlaubt. Die Serie wartet auf dich.',
  'Kein Spoiler-Risiko: Meide Social Media, bis du durch bist.'
];
