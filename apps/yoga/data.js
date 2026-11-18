/* =========================================================
   Inhalte der Yoga-App: Haltungen und Workouts
   Wird von der App UND vom Service Worker geladen (self).
   Bilder: img/<id>.jpg – Nachweise in img/credits.js
   ========================================================= */
self.YOGA = {
  poses: [
    {
      id: 'tadasana', name: 'Berg', sanskrit: 'Tadasana', level: 'Einsteiger',
      focus: ['Haltung', 'Erdung'], hold: 30, sides: false,
      steps: [
        'Stelle dich aufrecht hin, die Füße hüftbreit oder geschlossen, das Gewicht gleichmäßig auf beiden Füßen.',
        'Spanne die Oberschenkel leicht an und richte das Becken neutral aus.',
        'Ziehe den Scheitel sanft nach oben, die Schultern sinken nach hinten unten.',
        'Lass die Arme locker neben dem Körper hängen, die Handflächen zeigen nach vorn.',
        'Atme ruhig und gleichmäßig durch die Nase.'
      ],
      benefits: ['Verbessert die Körperhaltung', 'Schult die Körperwahrnehmung', 'Ausgangspunkt für alle stehenden Haltungen'],
      caution: 'Bei niedrigem Blutdruck nicht zu lange regungslos stehen.'
    },
    {
      id: 'adho-mukha-svanasana', name: 'Herabschauender Hund', sanskrit: 'Adho Mukha Svanasana', level: 'Einsteiger',
      focus: ['Dehnung', 'Kraft'], hold: 45, sides: false,
      steps: [
        'Beginne im Vierfüßlerstand, die Hände schulterbreit, die Knie hüftbreit.',
        'Stelle die Zehen auf und schiebe beim Ausatmen das Becken nach oben und hinten.',
        'Drücke dich kräftig aus den Händen weg, der Rücken wird lang.',
        'Die Fersen ziehen Richtung Boden. Die Knie dürfen gebeugt bleiben, der lange Rücken ist wichtiger.',
        'Der Kopf hängt entspannt zwischen den Oberarmen.'
      ],
      benefits: ['Dehnt die Beinrückseiten und Waden', 'Kräftigt Arme und Schultern', 'Belebt den ganzen Körper'],
      caution: 'Bei Handgelenks- oder Schulterbeschwerden, hohem Blutdruck oder in der Spätschwangerschaft vorsichtig üben.'
    },
    {
      id: 'vrksasana', name: 'Baum', sanskrit: 'Vrksasana', level: 'Einsteiger',
      focus: ['Balance', 'Konzentration'], hold: 30, sides: true,
      steps: [
        'Starte im Berg und verlagere das Gewicht auf das linke Bein.',
        'Setze die rechte Fußsohle an die Innenseite des linken Unter- oder Oberschenkels, nicht aufs Knie.',
        'Drücke Fuß und Bein sanft gegeneinander, das Becken bleibt gerade.',
        'Lege die Hände vor der Brust zusammen oder strecke die Arme nach oben.',
        'Richte den Blick auf einen festen Punkt. Danach Seite wechseln.'
      ],
      benefits: ['Verbessert Gleichgewicht und Konzentration', 'Kräftigt Fußgewölbe und Beine', 'Öffnet die Hüfte'],
      caution: 'Den Fuß nie gegen das Kniegelenk drücken. Bei Unsicherheit eine Wand zum Abstützen nutzen.'
    },
    {
      id: 'balasana', name: 'Kind', sanskrit: 'Balasana', level: 'Einsteiger',
      focus: ['Entspannung', 'Rücken'], hold: 60, sides: false,
      steps: [
        'Knie dich hin, die großen Zehen berühren sich, die Knie sind etwa hüftbreit geöffnet.',
        'Setze das Gesäß auf die Fersen.',
        'Lege beim Ausatmen den Oberkörper zwischen den Oberschenkeln ab, die Stirn ruht am Boden.',
        'Strecke die Arme nach vorn aus oder lege sie neben den Körper.',
        'Atme tief in den Rücken hinein.'
      ],
      benefits: ['Beruhigt das Nervensystem', 'Entlastet den unteren Rücken', 'Sanfte Dehnung für Hüfte und Oberschenkel'],
      caution: 'Bei Knieproblemen eine gefaltete Decke zwischen Gesäß und Fersen legen.'
    },
    {
      id: 'virabhadrasana-ii', name: 'Krieger II', sanskrit: 'Virabhadrasana II', level: 'Einsteiger',
      focus: ['Kraft', 'Ausdauer'], hold: 30, sides: true,
      steps: [
        'Stelle die Füße etwa eine Beinlänge auseinander.',
        'Drehe den rechten Fuß 90 Grad nach außen, den linken leicht nach innen.',
        'Beuge das rechte Knie, bis es über dem Knöchel steht.',
        'Strecke die Arme auf Schulterhöhe zu den Seiten aus, die Schultern bleiben entspannt.',
        'Blicke über die rechte Hand. Danach Seite wechseln.'
      ],
      benefits: ['Kräftigt Beine und Gesäß', 'Öffnet Hüfte und Brustkorb', 'Stärkt die Ausdauer'],
      caution: 'Das Knie nicht über die Zehen hinausschieben und nicht nach innen kippen lassen.'
    },
    {
      id: 'marjaryasana-bitilasana', name: 'Katze-Kuh', sanskrit: 'Marjaryasana-Bitilasana', level: 'Einsteiger',
      focus: ['Rücken', 'Mobilität'], hold: 45, sides: false,
      steps: [
        'Komm in den Vierfüßlerstand, die Hände unter den Schultern, die Knie unter der Hüfte.',
        'Kuh: Beim Einatmen das Becken kippen, den Bauch sinken lassen und das Brustbein nach vorn schieben.',
        'Katze: Beim Ausatmen den Rücken rund machen, das Kinn zur Brust ziehen.',
        'Wechsle im eigenen Atemrhythmus fließend zwischen beiden Bewegungen.'
      ],
      benefits: ['Mobilisiert die gesamte Wirbelsäule', 'Löst Verspannungen im Rücken', 'Ideal zum Aufwärmen'],
      caution: 'Bei Nackenbeschwerden den Kopf nur sanft bewegen.'
    },
    {
      id: 'utkatasana', name: 'Stuhl', sanskrit: 'Utkatasana', level: 'Einsteiger',
      focus: ['Kraft', 'Beine'], hold: 30, sides: false,
      steps: [
        'Stehe mit geschlossenen oder hüftbreiten Füßen.',
        'Beuge beim Ausatmen die Knie, als würdest du dich auf einen Stuhl setzen.',
        'Das Gewicht ruht auf den Fersen, die Knie bleiben hinter den Zehen.',
        'Hebe die Arme neben den Ohren nach oben.',
        'Halte den Rücken lang, der Bauch ist leicht angespannt.'
      ],
      benefits: ['Kräftigt Oberschenkel, Gesäß und Rücken', 'Wärmt den Körper auf', 'Fördert die Ausdauer'],
      caution: 'Bei Knieschmerzen nur leicht in die Knie gehen.'
    },
    {
      id: 'bhujangasana', name: 'Kobra', sanskrit: 'Bhujangasana', level: 'Einsteiger',
      focus: ['Rücken', 'Öffnung'], hold: 20, sides: false,
      steps: [
        'Lege dich auf den Bauch, die Beine sind lang, die Fußrücken liegen am Boden.',
        'Setze die Hände neben die unteren Rippen, die Ellbogen bleiben nah am Körper.',
        'Hebe beim Einatmen Kopf und Brust an, vor allem aus der Kraft des Rückens.',
        'Die Schultern ziehen weg von den Ohren, der Nacken bleibt lang.',
        'Beim Ausatmen langsam ablegen.'
      ],
      benefits: ['Kräftigt die Rückenmuskulatur', 'Öffnet Brust und Schultern', 'Wirkt belebend'],
      caution: 'Bei Rückenproblemen oder in der Schwangerschaft nur wenig anheben.'
    },
    {
      id: 'trikonasana', name: 'Dreieck', sanskrit: 'Utthita Trikonasana', level: 'Einsteiger',
      focus: ['Dehnung', 'Balance'], hold: 30, sides: true,
      steps: [
        'Stelle die Füße etwa eine Beinlänge auseinander, den rechten Fuß nach außen gedreht.',
        'Strecke die Arme auf Schulterhöhe zu den Seiten aus.',
        'Schiebe den Oberkörper über das rechte Bein nach vorn und kippe ihn dann zur Seite.',
        'Die rechte Hand ruht an Schienbein, Knöchel oder einem Block, der linke Arm zeigt nach oben.',
        'Beide Beine bleiben gestreckt, die Brust öffnet sich zur Seite. Danach Seite wechseln.'
      ],
      benefits: ['Dehnt Beine, Hüfte und Flanken', 'Kräftigt die Rumpfmuskulatur', 'Öffnet den Brustkorb'],
      caution: 'Die Knie nicht überstrecken. Bei Nackenproblemen nach vorn statt nach oben blicken.'
    },
    {
      id: 'setu-bandha-sarvangasana', name: 'Brücke', sanskrit: 'Setu Bandha Sarvangasana', level: 'Einsteiger',
      focus: ['Rücken', 'Gesäß'], hold: 30, sides: false,
      steps: [
        'Lege dich auf den Rücken, stelle die Füße hüftbreit nah am Gesäß auf.',
        'Die Arme liegen neben dem Körper, die Handflächen zeigen nach unten.',
        'Drücke beim Einatmen die Füße in den Boden und hebe das Becken an.',
        'Die Knie bleiben parallel, sie fallen nicht nach außen.',
        'Beim Ausatmen Wirbel für Wirbel abrollen.'
      ],
      benefits: ['Kräftigt Gesäß und Rückenstrecker', 'Öffnet Brust und Hüftbeuger', 'Wirkt anregend'],
      caution: 'Den Kopf während der Haltung nicht drehen. Bei Nackenproblemen vorsichtig üben.'
    },
    {
      id: 'virabhadrasana-i', name: 'Krieger I', sanskrit: 'Virabhadrasana I', level: 'Mittel',
      focus: ['Kraft', 'Öffnung'], hold: 30, sides: true,
      steps: [
        'Mache aus dem Stand einen großen Schritt mit dem linken Bein nach hinten.',
        'Der hintere Fuß dreht etwa 45 Grad nach außen, die Ferse ist am Boden.',
        'Beuge das rechte Knie über den Knöchel, die Hüfte zeigt möglichst nach vorn.',
        'Hebe die Arme nach oben, die Schultern bleiben entspannt.',
        'Der Brustkorb hebt sich, der Blick geht nach vorn oder oben. Danach Seite wechseln.'
      ],
      benefits: ['Kräftigt Beine und Rücken', 'Dehnt die Hüftbeuger', 'Fördert Stabilität und Fokus'],
      caution: 'Bei hohem Blutdruck oder Schulterproblemen die Hände in die Hüften stützen.'
    },
    {
      id: 'phalakasana', name: 'Brett', sanskrit: 'Phalakasana', level: 'Einsteiger',
      focus: ['Kraft', 'Rumpf'], hold: 30, sides: false,
      steps: [
        'Setze die Hände schulterbreit unter die Schultern.',
        'Strecke die Beine nach hinten aus und stelle die Zehen auf.',
        'Der Körper bildet eine gerade Linie vom Kopf bis zu den Fersen.',
        'Spanne Bauch und Gesäß an, das Becken sinkt nicht durch.',
        'Atme ruhig weiter. Zur Erleichterung die Knie ablegen.'
      ],
      benefits: ['Kräftigt Rumpf, Arme und Schultern', 'Stabilisiert die Wirbelsäule', 'Vorbereitung für Armbalancen'],
      caution: 'Bei Handgelenksbeschwerden auf die Unterarme gehen.'
    },
    {
      id: 'uttanasana', name: 'Stehende Vorwärtsbeuge', sanskrit: 'Uttanasana', level: 'Einsteiger',
      focus: ['Dehnung', 'Entspannung'], hold: 30, sides: false,
      steps: [
        'Stehe mit hüftbreiten Füßen.',
        'Beuge dich beim Ausatmen aus der Hüfte nach vorn, der Rücken bleibt zunächst lang.',
        'Lass Oberkörper und Kopf hängen, die Hände berühren Boden, Schienbeine oder die Ellbogen.',
        'Beuge die Knie so weit, wie es angenehm ist.',
        'Zum Aufrichten die Knie beugen und langsam Wirbel für Wirbel aufrollen.'
      ],
      benefits: ['Dehnt die Beinrückseiten', 'Entspannt Nacken und Rücken', 'Beruhigt den Geist'],
      caution: 'Bei Bandscheibenproblemen die Knie deutlich beugen. Langsam aufrichten, damit kein Schwindel entsteht.'
    },
    {
      id: 'baddha-konasana', name: 'Schmetterling', sanskrit: 'Baddha Konasana', level: 'Einsteiger',
      focus: ['Hüfte', 'Dehnung'], hold: 60, sides: false,
      steps: [
        'Setze dich aufrecht hin und lege die Fußsohlen aneinander.',
        'Ziehe die Fersen so nah zum Becken, wie es angenehm ist.',
        'Umfasse die Füße mit den Händen und lass die Knie zu den Seiten sinken.',
        'Richte den Rücken auf. Für mehr Dehnung den langen Oberkörper leicht nach vorn neigen.'
      ],
      benefits: ['Öffnet Hüfte und Leisten', 'Dehnt die Innenseiten der Oberschenkel', 'Fördert eine aufrechte Sitzhaltung'],
      caution: 'Die Knie nicht nach unten drücken. Bei Leistenverletzungen Kissen unter die Knie legen.'
    },
    {
      id: 'utthita-parsvakonasana', name: 'Seitlicher Winkel', sanskrit: 'Utthita Parsvakonasana', level: 'Mittel',
      focus: ['Kraft', 'Dehnung'], hold: 30, sides: true,
      steps: [
        'Komm in den Krieger II mit gebeugtem rechten Knie.',
        'Lege den rechten Unterarm auf den Oberschenkel oder die rechte Hand neben den Fuß auf den Boden.',
        'Strecke den linken Arm schräg über das Ohr nach vorn.',
        'Vom linken Fuß bis zu den Fingerspitzen entsteht eine lange Linie.',
        'Drehe die Brust zur Decke. Danach Seite wechseln.'
      ],
      benefits: ['Dehnt die gesamte Körperseite', 'Kräftigt Beine und Rumpf', 'Öffnet Hüfte und Brust'],
      caution: 'Bei Nackenproblemen den Blick zum Boden richten.'
    },
    {
      id: 'paschimottanasana', name: 'Sitzende Vorwärtsbeuge', sanskrit: 'Paschimottanasana', level: 'Einsteiger',
      focus: ['Dehnung', 'Entspannung'], hold: 60, sides: false,
      steps: [
        'Setze dich mit ausgestreckten Beinen hin, die Füße sind aufgestellt.',
        'Hebe beim Einatmen die Arme und mache den Rücken lang.',
        'Neige dich beim Ausatmen aus der Hüfte nach vorn.',
        'Fasse Schienbeine, Knöchel oder Füße. Ein Gurt oder Handtuch hilft.',
        'Mit jedem Ausatmen ein wenig loslassen, ohne zu ziehen.'
      ],
      benefits: ['Dehnt die gesamte Körperrückseite', 'Beruhigt das Nervensystem', 'Gut für den Abend'],
      caution: 'Bei Rückenproblemen die Knie beugen und den Rücken lang halten.'
    },
    {
      id: 'navasana', name: 'Boot', sanskrit: 'Paripurna Navasana', level: 'Mittel',
      focus: ['Rumpf', 'Balance'], hold: 20, sides: false,
      steps: [
        'Setze dich mit angewinkelten Beinen hin, die Füße stehen am Boden.',
        'Lehne dich mit langem Rücken leicht zurück.',
        'Hebe die Füße an, bis die Schienbeine parallel zum Boden sind.',
        'Strecke die Arme parallel zum Boden nach vorn.',
        'Fortgeschrittene strecken die Beine, sodass ein „V“ entsteht.'
      ],
      benefits: ['Kräftigt die Bauch- und Hüftmuskulatur', 'Verbessert das Gleichgewicht', 'Stärkt den Rücken'],
      caution: 'Den Rücken nicht rund werden lassen. Bei Rückenbeschwerden die Knie gebeugt lassen.'
    },
    {
      id: 'malasana', name: 'Girlande', sanskrit: 'Malasana', level: 'Einsteiger',
      focus: ['Hüfte', 'Mobilität'], hold: 45, sides: false,
      steps: [
        'Stelle die Füße etwas weiter als hüftbreit auf, die Zehen zeigen leicht nach außen.',
        'Gehe tief in die Hocke.',
        'Lege die Handflächen vor der Brust zusammen und drücke die Ellbogen sanft gegen die Knie.',
        'Richte den Rücken auf und ziehe den Scheitel nach oben.',
        'Kommen die Fersen nicht zum Boden, eine gerollte Decke unterlegen.'
      ],
      benefits: ['Öffnet die Hüfte', 'Mobilisiert Sprunggelenke', 'Entlastet den unteren Rücken'],
      caution: 'Bei Knieproblemen auf einem Block sitzen.'
    },
    {
      id: 'ustrasana', name: 'Kamel', sanskrit: 'Ustrasana', level: 'Mittel',
      focus: ['Öffnung', 'Rücken'], hold: 20, sides: false,
      steps: [
        'Knie dich hüftbreit hin, die Oberschenkel stehen senkrecht.',
        'Lege die Hände ins Kreuz, die Finger zeigen nach unten.',
        'Hebe beim Einatmen das Brustbein und schiebe die Hüfte leicht nach vorn.',
        'Wer mag, führt die Hände nacheinander zu den Fersen.',
        'Zum Herauskommen die Hände ins Kreuz bringen und mit dem Brustkorb voran aufrichten.'
      ],
      benefits: ['Öffnet Brust und Schultern', 'Dehnt die Hüftbeuger', 'Wirkt stark belebend'],
      caution: 'Bei Rücken-, Nacken- oder Blutdruckproblemen nur leicht nach hinten neigen.'
    },
    {
      id: 'dhanurasana', name: 'Bogen', sanskrit: 'Dhanurasana', level: 'Mittel',
      focus: ['Rücken', 'Öffnung'], hold: 20, sides: false,
      steps: [
        'Lege dich auf den Bauch.',
        'Beuge die Knie und fasse mit den Händen die Fußgelenke von außen.',
        'Drücke beim Einatmen die Füße in die Hände und hebe Brust und Oberschenkel an.',
        'Die Knie bleiben etwa hüftbreit.',
        'Ruhig weiteratmen, dann langsam ablegen.'
      ],
      benefits: ['Kräftigt die gesamte Rückenmuskulatur', 'Öffnet Brust und Hüftbeuger', 'Stärkt die Haltung'],
      caution: 'Nicht bei akuten Rückenproblemen oder in der Schwangerschaft üben.'
    },
    {
      id: 'eka-pada-rajakapotasana', name: 'Taube', sanskrit: 'Eka Pada Rajakapotasana (Vorstufe)', level: 'Mittel',
      focus: ['Hüfte', 'Dehnung'], hold: 60, sides: true,
      steps: [
        'Bringe aus dem herabschauenden Hund das rechte Knie hinter das rechte Handgelenk.',
        'Lege das rechte Schienbein schräg ab, das linke Bein ist lang nach hinten gestreckt.',
        'Richte das Becken gerade aus. Bei Bedarf ein Kissen unter die rechte Gesäßhälfte legen.',
        'Richte dich auf oder lege den Oberkörper über dem Bein ab.',
        'In die Hüfte atmen. Danach Seite wechseln.'
      ],
      benefits: ['Öffnet die Hüfte tief', 'Dehnt Gesäß und Hüftbeuger', 'Kann den unteren Rücken entlasten'],
      caution: 'Bei Knieschmerzen den Fuß näher zur Hüfte ziehen oder die liegende Variante üben.'
    },
    {
      id: 'virabhadrasana-iii', name: 'Krieger III', sanskrit: 'Virabhadrasana III', level: 'Fortgeschritten',
      focus: ['Balance', 'Kraft'], hold: 20, sides: true,
      steps: [
        'Starte im Krieger I mit dem rechten Bein vorn.',
        'Verlagere das Gewicht auf das rechte Bein und kippe den Oberkörper nach vorn.',
        'Hebe das linke Bein, bis Oberkörper und Bein parallel zum Boden sind.',
        'Die Arme zeigen nach vorn oder liegen am Körper, die Hüfte bleibt gerade.',
        'Fixiere einen Punkt am Boden. Danach Seite wechseln.'
      ],
      benefits: ['Trainiert das Gleichgewicht', 'Kräftigt Beine, Gesäß und Rücken', 'Fördert die Konzentration'],
      caution: 'Das Standbein nicht überstrecken. Hände an einer Stuhllehne abstützen, falls nötig.'
    },
    {
      id: 'ardha-chandrasana', name: 'Halbmond', sanskrit: 'Ardha Chandrasana', level: 'Fortgeschritten',
      focus: ['Balance', 'Öffnung'], hold: 20, sides: true,
      steps: [
        'Starte im Dreieck mit dem rechten Bein vorn.',
        'Beuge das rechte Knie und setze die rechte Hand etwa 30 cm vor dem Fuß auf Boden oder Block.',
        'Strecke das rechte Bein und hebe das linke Bein parallel zum Boden.',
        'Öffne Hüfte und Brust zur Seite, der linke Arm zeigt nach oben.',
        'Langsam zurück ins Dreieck. Danach Seite wechseln.'
      ],
      benefits: ['Fördert Gleichgewicht und Koordination', 'Kräftigt Beine und Rumpf', 'Öffnet Hüfte und Brust'],
      caution: 'Einen Block unter die Hand legen und anfangs an einer Wand üben.'
    },
    {
      id: 'bakasana', name: 'Krähe', sanskrit: 'Bakasana', level: 'Fortgeschritten',
      focus: ['Kraft', 'Balance'], hold: 15, sides: false,
      steps: [
        'Gehe in die Hocke und setze die Hände schulterbreit vor dir auf, die Finger gespreizt.',
        'Beuge die Ellbogen leicht nach hinten und setze die Knie weit oben an die Oberarme.',
        'Verlagere das Gewicht nach vorn auf die Hände, der Blick geht nach vorn.',
        'Hebe erst einen, dann beide Füße vom Boden.',
        'Ein Kissen vor dem Kopf nimmt die Angst vor dem Umfallen.'
      ],
      benefits: ['Kräftigt Arme, Handgelenke und Rumpf', 'Schult Balance und Mut', 'Stärkt die Konzentration'],
      caution: 'Nicht bei Handgelenks- oder Schulterverletzungen üben.'
    },
    {
      id: 'natarajasana', name: 'Tänzer', sanskrit: 'Natarajasana', level: 'Fortgeschritten',
      focus: ['Balance', 'Öffnung'], hold: 20, sides: true,
      steps: [
        'Stehe auf dem linken Bein und beuge das rechte Knie.',
        'Fasse mit der rechten Hand den rechten Fuß oder Knöchel von innen.',
        'Strecke den linken Arm nach vorn oben.',
        'Drücke den Fuß in die Hand und neige den Oberkörper langsam nach vorn, das Bein hebt sich nach hinten.',
        'Halte die Hüfte gerade. Danach Seite wechseln.'
      ],
      benefits: ['Verbessert das Gleichgewicht', 'Öffnet Brust, Schultern und Hüftbeuger', 'Kräftigt das Standbein'],
      caution: 'Bei Rückenproblemen nur wenig nach vorn neigen.'
    },
    {
      id: 'supta-matsyendrasana', name: 'Liegender Drehsitz', sanskrit: 'Supta Matsyendrasana', level: 'Einsteiger',
      focus: ['Rücken', 'Entspannung'], hold: 45, sides: true,
      steps: [
        'Lege dich auf den Rücken und ziehe das rechte Knie zur Brust.',
        'Führe das Knie mit der linken Hand über den Körper nach links Richtung Boden.',
        'Strecke den rechten Arm zur Seite aus und blicke nach rechts.',
        'Beide Schultern bleiben möglichst am Boden.',
        'Mit jedem Ausatmen tiefer entspannen. Danach Seite wechseln.'
      ],
      benefits: ['Löst Verspannungen in der Wirbelsäule', 'Entspannt den unteren Rücken', 'Wirkt beruhigend'],
      caution: 'Bei Bandscheibenproblemen nur sanft drehen und ein Kissen unter das Knie legen.'
    },
    {
      id: 'urdhva-mukha-svanasana', name: 'Heraufschauender Hund', sanskrit: 'Urdhva Mukha Svanasana', level: 'Mittel',
      focus: ['Öffnung', 'Kraft'], hold: 15, sides: false,
      steps: [
        'Lege dich auf den Bauch, die Fußrücken liegen am Boden.',
        'Setze die Hände neben die Taille.',
        'Strecke beim Einatmen die Arme und hebe Oberkörper, Becken und Oberschenkel vom Boden.',
        'Nur Hände und Fußrücken berühren den Boden.',
        'Die Schultern ziehen nach hinten unten, die Brust öffnet sich nach vorn.'
      ],
      benefits: ['Kräftigt Arme und Rücken', 'Öffnet Brust und Bauch', 'Verbessert die Haltung'],
      caution: 'Bei Rücken- oder Handgelenksproblemen stattdessen die Kobra üben.'
    },
    {
      id: 'savasana', name: 'Totenstellung', sanskrit: 'Savasana', level: 'Einsteiger',
      focus: ['Entspannung'], hold: 180, sides: false,
      steps: [
        'Lege dich bequem auf den Rücken.',
        'Die Beine liegen etwas auseinander, die Füße fallen locker nach außen.',
        'Die Arme liegen leicht abgespreizt neben dem Körper, die Handflächen zeigen nach oben.',
        'Schließe die Augen und lass jede Spannung los.',
        'Beobachte den natürlichen Atem, ohne ihn zu verändern.'
      ],
      benefits: ['Tiefe Entspannung für Körper und Geist', 'Senkt Stress', 'Schließt jede Yoga-Einheit ab'],
      caution: 'Bei Rückenbeschwerden eine Rolle unter die Knie legen.'
    }
  ],

  /* Workouts: Abfolge von Haltungen. secs = Haltezeit pro Seite.
     Haltungen mit sides: true werden automatisch rechts und links geübt. */
  workouts: [
    {
      id: 'morgen-erwachen', name: 'Sanft erwachen', level: 'Einsteiger',
      description: 'Ein ruhiger Start in den Tag: Wirbelsäule mobilisieren, Beine wecken, Atem vertiefen.',
      steps: [
        ['marjaryasana-bitilasana', 45], ['balasana', 30], ['adho-mukha-svanasana', 40],
        ['uttanasana', 30], ['tadasana', 20], ['vrksasana', 25], ['bhujangasana', 20],
        ['supta-matsyendrasana', 30], ['savasana', 60]
      ]
    },
    {
      id: 'kraft-balance', name: 'Kraft & Balance', level: 'Mittel',
      description: 'Stehende Haltungen für starke Beine und ein stabiles Gleichgewicht.',
      steps: [
        ['tadasana', 20], ['utkatasana', 30], ['virabhadrasana-i', 30], ['virabhadrasana-ii', 30],
        ['utthita-parsvakonasana', 25], ['vrksasana', 30], ['virabhadrasana-iii', 20],
        ['phalakasana', 30], ['balasana', 30], ['savasana', 90]
      ]
    },
    {
      id: 'rueckenfit', name: 'Rücken entspannt', level: 'Einsteiger',
      description: 'Sanfte Übungen gegen Verspannungen, ideal nach einem langen Tag am Schreibtisch.',
      steps: [
        ['balasana', 45], ['marjaryasana-bitilasana', 60], ['adho-mukha-svanasana', 30],
        ['bhujangasana', 20], ['balasana', 30], ['setu-bandha-sarvangasana', 30],
        ['supta-matsyendrasana', 45], ['savasana', 120]
      ]
    },
    {
      id: 'hueftoeffner', name: 'Offene Hüften', level: 'Mittel',
      description: 'Lockert Hüfte und Leisten, wohltuend für alle, die viel sitzen.',
      steps: [
        ['marjaryasana-bitilasana', 40], ['adho-mukha-svanasana', 30], ['malasana', 45],
        ['virabhadrasana-ii', 30], ['trikonasana', 30], ['eka-pada-rajakapotasana', 50],
        ['baddha-konasana', 60], ['supta-matsyendrasana', 30], ['savasana', 90]
      ]
    },
    {
      id: 'starker-rumpf', name: 'Starke Mitte', level: 'Mittel',
      description: 'Rumpfstabilität für einen gesunden Rücken und mehr Kraft im Alltag.',
      steps: [
        ['marjaryasana-bitilasana', 30], ['phalakasana', 30], ['adho-mukha-svanasana', 30],
        ['navasana', 20], ['setu-bandha-sarvangasana', 30], ['phalakasana', 30],
        ['navasana', 20], ['balasana', 30], ['savasana', 90]
      ]
    },
    {
      id: 'herz-oeffnen', name: 'Brust öffnen', level: 'Mittel',
      description: 'Rückbeugen, die Brust und Schultern weiten, gegen Rundrücken und Müdigkeit.',
      steps: [
        ['marjaryasana-bitilasana', 40], ['bhujangasana', 20], ['urdhva-mukha-svanasana', 15],
        ['adho-mukha-svanasana', 30], ['virabhadrasana-i', 30], ['ustrasana', 20],
        ['balasana', 30], ['dhanurasana', 20], ['setu-bandha-sarvangasana', 30], ['savasana', 90]
      ]
    },
    {
      id: 'gleichgewicht-plus', name: 'Balance für Fortgeschrittene', level: 'Fortgeschritten',
      description: 'Anspruchsvolle Balancehaltungen für Konzentration und Körperbeherrschung.',
      steps: [
        ['tadasana', 20], ['vrksasana', 30], ['trikonasana', 30], ['ardha-chandrasana', 20],
        ['virabhadrasana-iii', 20], ['natarajasana', 20], ['malasana', 30], ['bakasana', 15],
        ['balasana', 30], ['savasana', 90]
      ]
    },
    {
      id: 'abendruhe', name: 'Zur Ruhe kommen', level: 'Einsteiger',
      description: 'Langsame Dehnungen und lange Entspannung für einen erholsamen Abend.',
      steps: [
        ['balasana', 60], ['marjaryasana-bitilasana', 40], ['uttanasana', 30],
        ['baddha-konasana', 60], ['paschimottanasana', 60], ['supta-matsyendrasana', 45],
        ['savasana', 180]
      ]
    }
  ]
};
