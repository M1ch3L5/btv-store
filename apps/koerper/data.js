/* =========================================================
   Aktivitäten mit MET-Werten
   MET = Vielfaches des Ruheumsatzes (1 MET ≈ ruhiges Sitzen).
   Werte gerundet nach dem „Compendium of Physical Activities“ (Ainsworth u. a.).
   s = zählt als Muskelkräftigung, b = trainiert Gleichgewicht (wichtig ab 65)
   ========================================================= */
self.KOERPER = {};
self.KOERPER.activities = [
  { id: 'spazieren', name: 'Spazierengehen', icon: '🚶', met: 3.0, group: 'Alltag' },
  { id: 'gehen', name: 'Zügig gehen', icon: '🚶‍♀️', met: 4.3, group: 'Ausdauer' },
  { id: 'nordic', name: 'Nordic Walking', icon: '🥢', met: 4.8, group: 'Ausdauer' },
  { id: 'wandern', name: 'Wandern', icon: '🥾', met: 6.0, group: 'Ausdauer', b: true },
  { id: 'joggen', name: 'Joggen (locker)', icon: '🏃', met: 7.0, group: 'Ausdauer' },
  { id: 'laufen', name: 'Laufen (zügig)', icon: '🏃‍♂️', met: 9.8, group: 'Ausdauer' },
  { id: 'rad', name: 'Radfahren (gemütlich)', icon: '🚲', met: 4.0, group: 'Ausdauer' },
  { id: 'rad-schnell', name: 'Radfahren (zügig)', icon: '🚴', met: 8.0, group: 'Ausdauer' },
  { id: 'schwimmen', name: 'Schwimmen (locker)', icon: '🏊', met: 6.0, group: 'Ausdauer' },
  { id: 'schwimmen-schnell', name: 'Schwimmen (zügig)', icon: '🏊‍♂️', met: 9.8, group: 'Ausdauer' },
  { id: 'rudern', name: 'Rudergerät', icon: '🚣', met: 7.0, group: 'Ausdauer', s: true },
  { id: 'crosstrainer', name: 'Crosstrainer', icon: '⚙️', met: 5.0, group: 'Ausdauer' },
  { id: 'treppen', name: 'Treppensteigen', icon: '🪜', met: 4.0, group: 'Alltag' },
  { id: 'kraft', name: 'Krafttraining (moderat)', icon: '🏋️', met: 3.5, group: 'Kraft', s: true },
  { id: 'kraft-hart', name: 'Krafttraining (intensiv)', icon: '🏋️‍♀️', met: 6.0, group: 'Kraft', s: true },
  { id: 'hiit', name: 'HIIT / Zirkeltraining', icon: '⏱️', met: 8.0, group: 'Kraft', s: true },
  { id: 'gymnastik', name: 'Gymnastik / Rückenschule', icon: '🤸', met: 3.5, group: 'Kraft', s: true, b: true },
  { id: 'pilates', name: 'Pilates', icon: '🧘‍♀️', met: 3.0, group: 'Kraft', s: true, b: true },
  { id: 'yoga', name: 'Yoga', icon: '🧘', met: 2.5, group: 'Beweglichkeit', b: true },
  { id: 'dehnen', name: 'Dehnen', icon: '🙆', met: 2.3, group: 'Beweglichkeit' },
  { id: 'taichi', name: 'Tai-Chi / Qigong', icon: '☯️', met: 3.0, group: 'Beweglichkeit', b: true },
  { id: 'tanzen', name: 'Tanzen', icon: '💃', met: 5.0, group: 'Ausdauer', b: true },
  { id: 'aerobic', name: 'Fitnesskurs / Aerobic', icon: '🎵', met: 7.3, group: 'Ausdauer' },
  { id: 'fussball', name: 'Fußball', icon: '⚽', met: 7.0, group: 'Spielsport' },
  { id: 'tennis', name: 'Tennis', icon: '🎾', met: 7.3, group: 'Spielsport', b: true },
  { id: 'badminton', name: 'Badminton', icon: '🏸', met: 5.5, group: 'Spielsport', b: true },
  { id: 'volleyball', name: 'Volleyball (Training)', icon: '🏐', met: 4.0, group: 'Spielsport', b: true },
  { id: 'volleyball-spiel', name: 'Volleyball (Spiel/Wettkampf)', icon: '🏐', met: 6.0, group: 'Spielsport', b: true },
  { id: 'beachvolleyball', name: 'Beachvolleyball', icon: '🏖️', met: 8.0, group: 'Spielsport', b: true },
  { id: 'handball', name: 'Handball', icon: '🤾', met: 8.0, group: 'Spielsport' },
  { id: 'hockey', name: 'Hockey', icon: '🏑', met: 7.8, group: 'Spielsport' },
  { id: 'tischtennis', name: 'Tischtennis', icon: '🏓', met: 4.0, group: 'Spielsport', b: true },
  { id: 'squash', name: 'Squash', icon: '🎾', met: 7.3, group: 'Spielsport' },
  { id: 'golf', name: 'Golf (zu Fuß)', icon: '⛳', met: 4.8, group: 'Spielsport' },
  { id: 'basketball', name: 'Basketball', icon: '🏀', met: 6.5, group: 'Spielsport' },
  { id: 'klettern', name: 'Klettern / Bouldern', icon: '🧗', met: 7.5, group: 'Kraft', s: true, b: true },
  { id: 'inline', name: 'Inlineskaten', icon: '🛼', met: 7.5, group: 'Ausdauer', b: true },
  { id: 'ski', name: 'Skilanglauf', icon: '⛷️', met: 9.0, group: 'Ausdauer' },
  { id: 'ski-alpin', name: 'Ski alpin', icon: '🎿', met: 5.3, group: 'Wasser & Schnee', b: true },
  { id: 'snowboard', name: 'Snowboard', icon: '🏂', met: 5.3, group: 'Wasser & Schnee', b: true },
  { id: 'eislaufen', name: 'Eislaufen', icon: '⛸️', met: 7.0, group: 'Wasser & Schnee', b: true },
  { id: 'sup', name: 'Stand-up-Paddling', icon: '🏄', met: 6.0, group: 'Wasser & Schnee', b: true },
  { id: 'kanu', name: 'Kanu / Kajak', icon: '🛶', met: 5.0, group: 'Wasser & Schnee' },
  { id: 'surfen', name: 'Wellenreiten', icon: '🌊', met: 3.0, group: 'Wasser & Schnee', b: true },
  { id: 'turnen', name: 'Turnen', icon: '🤸‍♀️', met: 3.8, group: 'Kraft', s: true, b: true },
  { id: 'kampfsport', name: 'Kampfsport (Judo, Karate …)', icon: '🥋', met: 10.3, group: 'Kraft', s: true, b: true },
  { id: 'boxen', name: 'Boxtraining', icon: '🥊', met: 7.8, group: 'Kraft', s: true },
  { id: 'reiten', name: 'Reiten', icon: '🏇', met: 5.5, group: 'Spielsport', b: true },
  { id: 'garten', name: 'Gartenarbeit', icon: '🌱', met: 3.8, group: 'Alltag', s: true },
  { id: 'haushalt', name: 'Hausputz', icon: '🧹', met: 3.3, group: 'Alltag' }
];

/* Gefühlte Anstrengung → Anpassung des MET-Werts */
self.KOERPER.feel = [
  { v: 1, label: 'locker', factor: 0.85, hint: 'Ich konnte mich problemlos unterhalten.' },
  { v: 2, label: 'normal', factor: 1, hint: 'Etwas außer Atem, Sprechen ging noch.' },
  { v: 3, label: 'hart', factor: 1.15, hint: 'Stark außer Atem, Sprechen fiel schwer.' }
];
