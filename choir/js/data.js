(function (global) {
  'use strict';

  // Switch all dumbbell mascots to Santa Claus costumes from Dec 19 through Dec 29
  function isSantaSeason(now) {
    const d = now instanceof Date ? now : new Date();
    return d.getMonth() === 11 && d.getDate() >= 19 && d.getDate() <= 29;
  }

  // Switch all dumbbell mascots to New Year gala costumes from Dec 30 through Jan 3
  function isNewYearSeason(now) {
    const d = now instanceof Date ? now : new Date();
    return (d.getMonth() === 11 && d.getDate() >= 30) || (d.getMonth() === 0 && d.getDate() <= 3);
  }

  function getSeasonalMascotDir(now) {
    try {
      const params = new URLSearchParams(global.location && global.location.search ? global.location.search : '');
      const forced = params.get('mascot');
      if (forced === 'santa') return './assets/mascots/santa';
      if (forced === 'newyear') return './assets/mascots/newyear';
      if (forced === 'default') return './assets/mascots';
    } catch (_) {}
    if (isSantaSeason(now)) return './assets/mascots/santa';
    if (isNewYearSeason(now)) return './assets/mascots/newyear';
    return './assets/mascots';
  }

  const MASCOT_DIR = getSeasonalMascotDir();
  const SANTA_THEME_ACTIVE = MASCOT_DIR === './assets/mascots/santa';

  function isSantaThemeActive() {
    return SANTA_THEME_ACTIVE;
  }

  const MASCOT_ASSETS = {
    conduct: `${MASCOT_DIR}/dumbbell-conduct.svg`,
    sing: `${MASCOT_DIR}/dumbbell-sing.svg`,
    tea: `${MASCOT_DIR}/dumbbell-tea.svg`,
    stretch: `${MASCOT_DIR}/dumbbell-stretch.svg`,
    headphones: `${MASCOT_DIR}/dumbbell-headphones.svg`,
    celebrate: `${MASCOT_DIR}/dumbbell-celebrate.svg`,
    tuxedo: `${MASCOT_DIR}/dumbbell-tuxedo.svg`,
    opera: `${MASCOT_DIR}/dumbbell-opera.svg`,
    wizard: `${MASCOT_DIR}/dumbbell-wizard.svg`,
    disco: `${MASCOT_DIR}/dumbbell-disco.svg`,
    chef: `${MASCOT_DIR}/dumbbell-chef.svg`,
    pirate: `${MASCOT_DIR}/dumbbell-pirate.svg`
  };

  const BYSTANDER_POOL = [
    {
      id: 'stretch',
      image: MASCOT_ASSETS.stretch,
      alt: 'Hantel rozciąga się przed próbą'
    },
    {
      id: 'tea',
      image: MASCOT_ASSETS.tea,
      alt: 'Hantel popija ciepłą herbatę'
    },
    {
      id: 'sing',
      image: MASCOT_ASSETS.sing,
      alt: 'Hantel śpiewa z nut'
    },
    {
      id: 'headphones',
      image: MASCOT_ASSETS.headphones,
      alt: 'Hantel słucha muzyki w słuchawkach'
    },
    {
      id: 'conduct',
      image: MASCOT_ASSETS.conduct,
      alt: 'Hantel dyryguje chórem'
    },
    {
      id: 'celebrate',
      image: MASCOT_ASSETS.celebrate,
      alt: 'Hantel świętuje w koronie'
    },
    {
      id: 'tuxedo',
      image: MASCOT_ASSETS.tuxedo,
      alt: 'Hantel w smokingu, cylindrze i monoklu'
    },
    {
      id: 'opera',
      image: MASCOT_ASSETS.opera,
      alt: 'Hantel w operowym hełmie z rogami i pelerynie'
    },
    {
      id: 'wizard',
      image: MASCOT_ASSETS.wizard,
      alt: 'Hantel czarodziej z magiczną różdżką'
    },
    {
      id: 'disco',
      image: MASCOT_ASSETS.disco,
      alt: 'Hantel w stylu disco z gwiezdnymi okularami'
    },
    {
      id: 'chef',
      image: MASCOT_ASSETS.chef,
      alt: 'Hantel kucharz w czapce szefa kuchni'
    },
    {
      id: 'pirate',
      image: MASCOT_ASSETS.pirate,
      alt: 'Hantel pirat śpiewa szanty'
    }
  ];

  if (SANTA_THEME_ACTIVE) {
    BYSTANDER_POOL.push(
      {
        id: 'santa-reindeer',
        image: './assets/mascots/santa/reindeer.svg',
        alt: 'Świąteczny renifer Rudolf śpiewa kolędę'
      },
      {
        id: 'santa-snowman',
        image: './assets/mascots/santa/snowman.svg',
        alt: 'Uśmiechnięty bałwanek w cylindrze dyryguje'
      },
      {
        id: 'santa-tree',
        image: './assets/mascots/santa/christmas-tree.svg',
        alt: 'Wesoła choinka z gwiazdą i bombkami'
      },
      {
        id: 'santa-gingerbread',
        image: './assets/mascots/santa/gingerbread.svg',
        alt: 'Pierniczek z nutkami śpiewa w chórze'
      }
    );
  }

  const ALT_SOP_SCORE = './musicxml/alt-sop-cde.musicxml';
  const ALT_SOP_BAS_SCORE = './musicxml/alt-sop-bas-cde.musicxml';
  const SOLO_SCORE = './musicxml/all.musicxml';
  const ALL_SCORE = SOLO_SCORE;
  const ALL_A_L_SCORE = SOLO_SCORE;
  const ALL_A_K_SCORE = SOLO_SCORE;
  const KONTRALT_SCORE = './musicxml/kontralt-b-e.musicxml';
  const ALT_AUDIO_40 = './assets/audio/alt_ex_1_2_bpm40.m4a';
  const SOP_AUDIO_40 = './assets/audio/sop_ex_1_2_bpm40.m4a';
  const BAS_AUDIO_40 = './assets/audio/bas_bpm40.m4a';
  const UPTEMPO_OPTIONS = [70, 80, 90, 100];
  const ALTO_SEC3_TEMPO_OPTIONS = [10, 20, 30, 40, 50, 60, 70];
  const ALTO_SEC4_TEMPO_OPTIONS = [20, 30, 40, 50, 60, 70, 80];
  const SECTION_G_FULL_SEGMENTS = [
    { partId: 'P4', startMeasure: 49, endMeasure: 56, rehearsal: 'G' }
  ];
  const SOP_SECTION_H_FULL_SEGMENTS = [
    { partId: 'P3', startMeasure: 57, endMeasure: 64, rehearsal: 'H' },
    { partId: 'P3', startMeasure: 65, endMeasure: 72, chordPick: 'bottom' }
  ];
  const SOP_FADE_BEFORE_H = {
    partId: 'P4',
    startMeasure: 55,
    endMeasure: 56,
    targetStartBeat: 0,
    minGain: 0.08,
    maxGain: 0.45
  };
  const SOP_SECTION_H_TOP_SEGMENTS = [
    { partId: 'P3', startMeasure: 65, endMeasure: 72, rehearsal: 'H', chordPick: 'top' }
  ];
  const SOP_FADE_BEFORE_H2 = {
    partId: 'P3',
    startMeasure: 63,
    endMeasure: 64,
    targetStartBeat: 0,
    minGain: 0.08,
    maxGain: 0.48
  };
  const ALT_SECTION_IJK_SEGMENTS = [
    { partId: 'P4', startMeasure: 73, endMeasure: 80, rehearsal: 'I' },
    { partId: 'P4', startMeasure: 81, endMeasure: 88, rehearsal: 'J' },
    { partId: 'P4', startMeasure: 89, endMeasure: 96, rehearsal: 'K' }
  ];
  const SOP_SECTION_IJK_LOW_SEGMENTS = [
    { partId: 'P3', startMeasure: 73, endMeasure: 80, rehearsal: 'I' },
    { partId: 'P3', startMeasure: 81, endMeasure: 88, rehearsal: 'J' },
    { partId: 'P3', startMeasure: 89, endMeasure: 96, rehearsal: 'K', chordPick: 'bottom' }
  ];
  const SOP_SECTION_IJK_HIGH_SEGMENTS = [
    { partId: 'P3', startMeasure: 73, endMeasure: 80, rehearsal: 'I' },
    { partId: 'P3', startMeasure: 81, endMeasure: 88, rehearsal: 'J' },
    { partId: 'P3', startMeasure: 89, endMeasure: 96, rehearsal: 'K', chordPick: 'top' }
  ];
  const FADE_BEFORE_I = {
    partId: 'P4',
    startMeasure: 71,
    endMeasure: 72,
    targetStartBeat: 0,
    minGain: 0.08,
    maxGain: 0.45
  };

  function buildSectionL(prefix, sectionNumber, cfg) {
    const sNum = sectionNumber;
    const segments = [
      { partId: cfg.partId, startMeasure: 97, endMeasure: 104, rehearsal: 'L' }
    ];
    return {
      id: `${prefix}-sec-${sNum}`,
      number: sNum,
      title: 'Sekcja L',
      subtitle: cfg.subtitle,
      unlockAfterSections: cfg.unlockAfterSections || null,
      hasMoreComing: false,
      stations: [
        {
          id: `${prefix}-s${sNum}-e1`,
          code: `Ćwiczenie ${sNum}.1`,
          number: 1,
          title: 'Nuta po nucie',
          badge: 'focus',
          badgeLabel: 'Krok po kroku',
          type: 'step-score',
          scoreUrl: ALL_A_L_SCORE,
          partSegments: segments,
          disablePassCollapse: true,
          playRhythmHits: false,
          playPitchedNotes: true,
          tempo: 40,
          tempoOptions: [40],
          countInMeasures: 0,
          instruction: 'Przejdź przez sekcję L dźwięk po dźwięku (pierwsza wolta, bez repetycji). Użyj „Następna nuta”, „Ta nuta” (3 szybkie kliknięcia grają głośniej), „Poprz. 4” albo „Graj 40 BPM” dla bieżącej czwórki.'
        },
        {
          id: `${prefix}-s${sNum}-e2`,
          code: `Ćwiczenie ${sNum}.2`,
          number: 2,
          title: 'Bardzo wolno',
          badge: 'turtle',
          badgeLabel: 'Wolno',
          type: 'rhythm-score',
          scoreUrl: ALL_A_L_SCORE,
          partSegments: segments,
          disablePassCollapse: true,
          playRhythmHits: false,
          playPitchedNotes: true,
          tempo: 30,
          tempoOptions: [20, 30, 40, 50, 60, 70],
          countInMeasures: 1,
          eighthChirps: true,
          instruction: 'Zaśpiewaj sekcję L bardzo wolno z ósemkowym tykaniem (domyślnie 30 BPM, regulacja 20–70 BPM), pilnując czystych przebiegów szesnastkowych.'
        },
        {
          id: `${prefix}-s${sNum}-e3`,
          code: `Ćwiczenie ${sNum}.3`,
          number: 3,
          title: 'Szybko',
          badge: 'rabbit',
          badgeLabel: 'Szybko',
          type: 'rhythm-score',
          scoreUrl: ALL_A_L_SCORE,
          partSegments: segments,
          disablePassCollapse: true,
          fadeInCue: cfg.fadeInCue,
          playRhythmHits: false,
          playPitchedNotes: true,
          tempo: 70,
          tempoOptions: [60, 70, 80, 90, 100],
          countInMeasures: 2,
          instruction: 'Zaśpiewaj sekcję L w docelowym tempie (domyślnie 70 BPM, regulacja 60–100 BPM). Na odliczaniu cicho narasta końcówka sekcji K.'
        },
        {
          id: `${prefix}-s${sNum}-e4`,
          code: `Ćwiczenie ${sNum}.4`,
          number: 4,
          title: cfg.withBgTitle,
          badge: 'rabbit',
          badgeLabel: 'Szybko',
          mixBadge: cfg.mixBadge,
          type: 'rhythm-score',
          scoreUrl: ALL_A_L_SCORE,
          partSegments: segments,
          disablePassCollapse: true,
          backgroundVoices: cfg.backgroundVoices,
          playRhythmHits: false,
          playPitchedNotes: true,
          tempo: 70,
          tempoOptions: [60, 70, 80, 90, 100],
          countInMeasures: 2,
          instruction: cfg.withBgInstruction
        }
      ]
    };
  }

  function buildDrugaProbaSection(prefix, sectionNumber, hasMoreComing) {
    const sNum = sectionNumber;
    return {
      id: `${prefix}-sec-${sNum}`,
      number: sNum,
      title: 'Druga próba',
      subtitle: 'Sekcja G: „You will make a new sensation… go, go, go!”',
      hasMoreComing: Boolean(hasMoreComing),
      stations: [
        {
          id: `${prefix}-s${sNum}-e1`,
          code: `Ćwiczenie ${sNum}.1`,
          number: 1,
          title: 'Zanim zaczniemy',
          badge: 'sparkle',
          badgeLabel: 'Wstęp',
          type: 'slideshow',
          slides: [
            {
              mascot: 'opera',
              mascotAlt: 'Hantel w operowym hełmie',
              anim: 'drama',
              haloColor: 'rgba(244, 96, 85, 0.22)',
              text: 'To jest najtrudniejsza technicznie część utworu'
            },
            {
              mascot: 'stretch',
              mascotAlt: 'Hantel rozciąga się energicznie',
              anim: 'bounce',
              haloColor: 'rgba(20, 184, 166, 0.22)',
              text: 'Ale bez obaw - damy radę'
            },
            {
              mascot: 'tea',
              mascotAlt: 'Hantel ze spokojem popija herbatę',
              anim: 'float',
              haloColor: 'rgba(28, 176, 246, 0.22)',
              text: 'Wszystko się uda jeśli będziemy przyspieszać baaardzo powoli'
            },
            {
              mascot: 'headphones',
              mascotAlt: 'Hantel słucha dokładnie w słuchawkach',
              anim: 'groove',
              haloColor: 'rgba(139, 92, 246, 0.22)',
              text: 'Przy ćwiczeniach z melodii ("da-ba") skup się na precyzji dźwięku'
            },
            {
              mascot: 'celebrate',
              mascotAlt: 'Świętujący hantel w koronie',
              anim: 'bombastic',
              bombastic: true,
              haloColor: 'rgba(255, 200, 0, 0.42)',
              text: 'Obiecuję że efekt będzie niewiarygodny!'
            }
          ]
        },
        {
          id: `${prefix}-s${sNum}-e2`,
          code: `Ćwiczenie ${sNum}.2`,
          number: 2,
          title: 'Czytanie rytmiczne całego pasażu',
          badge: 'turtle',
          badgeLabel: 'Wolno',
          type: 'rhythm-score',
          scoreUrl: SOLO_SCORE,
          partSegments: SECTION_G_FULL_SEGMENTS,
          emphasizeSyllableWords: ['rhythm'],
          playRhythmHits: true,
          playPitchedNotes: false,
          tempo: 20,
          tempoOptions: ALTO_SEC3_TEMPO_OPTIONS,
          countInMeasures: 1,
          eighthChirps: true,
          instruction: 'Bardzo wolne, rytmiczne czytanie całego tekstu na głos („You will make a new sensation… go, go, go!”). Zwróć uwagę na wyraźne dwie sylaby w „rhy-thm”. Domyślne tempo 20 BPM możesz zmieniać od 10 do 70 BPM.'
        },
        {
          id: `${prefix}-s${sNum}-e3`,
          code: `Ćwiczenie ${sNum}.3`,
          number: 3,
          title: 'Nuta po nucie z tekstem',
          badge: 'focus',
          badgeLabel: 'Kroki',
          type: 'step-score',
          scoreUrl: SOLO_SCORE,
          partSegments: SECTION_G_FULL_SEGMENTS,
          emphasizeSyllableWords: ['rhythm'],
          countInMeasures: 0,
          instruction: 'Przechodź nuta po nucie we własnym tempie przyciskiem „Następna nuta”. Możesz też cofnąć się przed początek czwórki („Poprz. 4”), powtórzyć bieżący dźwięk („Ta nuta” — 3 szybkie kliknięcia grają głośniej i dłużej) lub posłuchać jednej czwórki w 40 BPM („Graj 40 BPM”).'
        },
        {
          id: `${prefix}-s${sNum}-e4`,
          code: `Ćwiczenie ${sNum}.4`,
          number: 4,
          title: 'Akcent 1 z 4 (da-ba)',
          badge: 'turtle',
          badgeLabel: 'Wolno',
          type: 'rhythm-score',
          scoreUrl: SOLO_SCORE,
          partSegments: SECTION_G_FULL_SEGMENTS,
          syllableMode: 'daba',
          sixteenthAccentCount: 1,
          referenceText: 'You will make a new sensation… go, go, go!',
          playRhythmHits: false,
          playPitchedNotes: true,
          tempo: 20,
          tempoOptions: ALTO_SEC3_TEMPO_OPTIONS,
          countInMeasures: 1,
          eighthChirps: true,
          instruction: 'Podkreśl (zaśpiewaj głośniej i wyraźniej) pierwszy dźwięk każdej czwórki szesnastek — w nutach oznaczony akcentem (>), a w tekście pogrubionym DA. Pozostałe 3 nuty w czwórce grają i śpiewaj ciszej (da-ba). Tempo 20 BPM (10–70 BPM).'
        },
        {
          id: `${prefix}-s${sNum}-e5`,
          code: `Ćwiczenie ${sNum}.5`,
          number: 5,
          title: 'Akcent 1–2 z 4 (da-ba)',
          badge: 'turtle',
          badgeLabel: 'Wolno',
          type: 'rhythm-score',
          scoreUrl: SOLO_SCORE,
          partSegments: SECTION_G_FULL_SEGMENTS,
          syllableMode: 'daba',
          sixteenthAccentCount: 2,
          referenceText: 'You will make a new sensation… go, go, go!',
          playRhythmHits: false,
          playPitchedNotes: true,
          tempo: 20,
          tempoOptions: ALTO_SEC3_TEMPO_OPTIONS,
          countInMeasures: 1,
          eighthChirps: true,
          instruction: 'Podkreśl (głośniej i wyraźniej) pierwsze dwa dźwięki każdej czwórki szesnastek — oznaczone w nutach akcentami (>) oraz pogrubionym DA-BA. Dwie pozostałe nuty w czwórce grają i śpiewaj ciszej (da-ba). Tempo 20 BPM (10–70 BPM).'
        },
        {
          id: `${prefix}-s${sNum}-e6`,
          code: `Ćwiczenie ${sNum}.6`,
          number: 6,
          title: 'Melodia na sylabach „da-ba”',
          badge: 'turtle',
          badgeLabel: 'Wolno',
          type: 'rhythm-score',
          scoreUrl: SOLO_SCORE,
          partSegments: SECTION_G_FULL_SEGMENTS,
          syllableMode: 'daba',
          referenceText: 'You will make a new sensation… go, go, go!',
          playRhythmHits: false,
          playPitchedNotes: true,
          tempo: 20,
          tempoOptions: ALTO_SEC3_TEMPO_OPTIONS,
          countInMeasures: 1,
          eighthChirps: true,
          instruction: 'Zaśpiewaj równą melodię całego pasażu na sylabach „da-ba” z podpowiedzią wysokości dźwięku. Domyślne tempo 20 BPM możesz regulować od 10 do 70 BPM.'
        },
        {
          id: `${prefix}-s${sNum}-e7`,
          code: `Ćwiczenie ${sNum}.7`,
          number: 7,
          title: 'Melodia z tekstem',
          badge: 'turtle',
          badgeLabel: 'Wolno',
          type: 'rhythm-score',
          scoreUrl: SOLO_SCORE,
          partSegments: SECTION_G_FULL_SEGMENTS,
          emphasizeSyllableWords: ['rhythm'],
          playRhythmHits: false,
          playPitchedNotes: true,
          tempo: 20,
          tempoOptions: ALTO_SEC3_TEMPO_OPTIONS,
          countInMeasures: 1,
          eighthChirps: true,
          instruction: 'Połącz melodię i tekst w całym pasażu („You will make a new sensation… go, go, go!”), z wyraźnym podziałem na dwie sylaby „rhy-thm”. Tempo 20 BPM z regulacją 10–70 BPM.'
        }
      ]
    };
  }

  function buildCalyPasazSection(prefix, sectionNumber, hasMoreComing) {
    const sNum = sectionNumber;
    return {
      id: `${prefix}-sec-${sNum}`,
      number: sNum,
      title: 'Cały pasaż razem',
      subtitle: 'Sekcja G w całości: „You will make a new sensation… go, go, go!”',
      hasMoreComing: Boolean(hasMoreComing),
      stations: [
        {
          id: `${prefix}-s${sNum}-e1`,
          code: `Ćwiczenie ${sNum}.1`,
          number: 1,
          title: 'Cały pasaż z pauzami co 4 nuty',
          badge: 'metronome',
          badgeLabel: '30 BPM',
          type: 'rhythm-score',
          scoreUrl: SOLO_SCORE,
          partSegments: SECTION_G_FULL_SEGMENTS,
          emphasizeSyllableWords: ['rhythm'],
          pauseAfterFourSixteenths: true,
          playRhythmHits: false,
          playPitchedNotes: true,
          tempo: 30,
          tempoOptions: ALTO_SEC4_TEMPO_OPTIONS,
          countInMeasures: 1,
          eighthChirps: true,
          instruction: 'Cały szybki pasaż w jednym ćwiczeniu z automatyczną pauzą po każdej czwórce szesnastek („You will make a” / „new sensation,” / …). Gdy pojawi się pauza, dotknij obszaru tekstu (lub kliknij „Dalej”), aby przejść do kolejnej czwórki, albo kliknij „Powtórz”, aby zagrać ją jeszcze raz. Domyślne tempo 30 BPM (regulacja 20–80 BPM).'
        },
        {
          id: `${prefix}-s${sNum}-e2`,
          code: `Ćwiczenie ${sNum}.2`,
          number: 2,
          title: 'Cały pasaż bez pauz',
          badge: 'metronome',
          badgeLabel: '30 BPM',
          type: 'rhythm-score',
          scoreUrl: SOLO_SCORE,
          partSegments: SECTION_G_FULL_SEGMENTS,
          emphasizeSyllableWords: ['rhythm'],
          playRhythmHits: false,
          playPitchedNotes: true,
          tempo: 30,
          tempoOptions: ALTO_SEC4_TEMPO_OPTIONS,
          countInMeasures: 1,
          eighthChirps: true,
          instruction: 'Zaśpiewaj cały szybki pasaż Sekcji G („You will make a new sensation… go, go, go!”) płynnie od początku do końca bez pauz. Domyślne tempo 30 BPM (regulacja 20–80 BPM).'
        }
      ]
    };
  }

  // Soft fade-in cues under the 2 count-in measures for parts that enter mid-song
  const SOLO_FADE_BEFORE_AND_THE = {
    partId: 'P1',
    startMeasure: 6,
    endMeasure: 8,
    endBeatInLast: 1.5,
    targetStartBeat: 0,
    minGain: 0.07,
    maxGain: 0.54
  };

  const SOLO_FADE_BEFORE_GO_GO = {
    partId: 'P1',
    startMeasure: 7,
    endMeasure: 8,
    endBeatInLast: 1.5,
    targetStartBeat: 0,
    minGain: 0.08,
    maxGain: 0.56
  };

  const KONTRALT_FADE_BEFORE_E = {
    partId: 'P4',
    startMeasure: 31,
    endMeasure: 32,
    targetStartBeat: 0,
    minGain: 0.08,
    maxGain: 0.46
  };

  // Section F merged into one continuous 8-measure soloist phrase (P2 M41-M44 + P1 M45-M48)
  const SOLO_SECTION_F_SEGMENTS = [
    { partId: 'P2', startMeasure: 41, endMeasure: 44, rehearsal: 'F' },
    { partId: 'P1', startMeasure: 45, endMeasure: 48 }
  ];

  const SOLO_PHRASES = [
    {
      index: 1,
      partId: 'P1',
      title: '„When I started… kinda mean”',
      referenceText: 'When I started… kinda mean',
      measureRange: { startMeasure: 1, endMeasure: 4 },
      fadeInCue: null
    },
    {
      index: 2,
      partId: 'P1',
      title: '„Suddenly… wider screen!”',
      referenceText: 'Suddenly… wider screen!',
      measureRange: { startMeasure: 5, endMeasure: 8 },
      fadeInCue: null
    },
    {
      index: 3,
      partId: 'P2',
      title: '„And the voice said… all four seasons!”',
      referenceText: 'And the voice said… all four seasons!',
      measureRange: { startMeasure: 8, endMeasure: 12 },
      fadeInCue: SOLO_FADE_BEFORE_AND_THE
    },
    {
      index: 4,
      partId: 'P2',
      title: '„Hit the road… of the rhythm of life.”',
      referenceText: 'Hit the road… of the rhythm of life.',
      measureRange: { startMeasure: 13, endMeasure: 16 },
      fadeInCue: null
    }
  ];

  function buildSoloPhraseStations(sectionNumber, cfg) {
    return SOLO_PHRASES.map((phrase) => ({
      id: `solo-s${sectionNumber}-e${phrase.index}`,
      code: `Ćwiczenie ${sectionNumber}.${phrase.index}`,
      number: phrase.index,
      title: phrase.title,
      badge: 'metronome',
      badgeLabel: '50 / 80 BPM',
      type: 'subpart-score',
      scoreUrl: SOLO_SCORE,
      partId: phrase.partId,
      measureRange: phrase.measureRange,
      fadeInCue: phrase.fadeInCue || null,
      syllableMode: cfg.syllableMode || null,
      referenceText: cfg.includeReference ? phrase.referenceText : null,
      playRhythmHits: Boolean(cfg.playRhythmHits),
      playPitchedNotes: Boolean(cfg.playPitchedNotes),
      countInMeasures: 2,
      tempo: 50,
      subparts: [
        { mode: 'play', bpm: 50 },
        { mode: 'play', bpm: 80 }
      ],
      instruction: cfg.buildInstruction(phrase)
    }));
  }

  function buildTempoTracks(builder) {
    const map = {};
    UPTEMPO_OPTIONS.forEach((bpm) => {
      map[bpm] = builder(bpm);
    });
    return map;
  }

  const VOICES = {
    alt: {
      id: 'alt',
      name: 'Alt',
      themeClass: 'theme-alt',
      description: 'Ciepła, głęboka barwa głosu',
      comingSoon: false,
      sections: [
        {
          id: 'alt-sec-1',
          number: 1,
          title: 'Pierwsza próba',
          subtitle: 'Sekcje C, D i E: 3 razy rytmicznie "And the rhythm of life..."',
          hasMoreComing: false,
          stations: [
            {
              id: 'alt-s1-e1',
              code: 'Ćwiczenie 1.1',
              number: 1,
              title: 'Rytmiczne czytanie na głos',
              badge: 'turtle',
              badgeLabel: 'Wolno',
              type: 'rhythm-score',
              scoreUrl: ALT_SOP_SCORE,
              partId: 'P2',
              trimLeadingRests: false,
              tempo: 40,
              tempoOptions: [30, 40, 50, 60],
              countInMeasures: 2,
              instruction: 'Naciśnij Odtwórz — po 2 pustych taktach metronomu czytaj tekst rytmicznie na głos.'
            },
            {
              id: 'alt-s1-e2',
              code: 'Ćwiczenie 1.2',
              number: 2,
              title: 'Śpiewanie z nagraniem',
              badge: 'turtle',
              badgeLabel: 'Wolno',
              type: 'audio-score',
              scoreUrl: ALT_SOP_SCORE,
              partId: 'P2',
              trimLeadingRests: false,
              audioTracks: [
                {
                  url: ALT_AUDIO_40,
                  gain: 0.95,
                  startBeatOffset: 0,
                  bufferOffsetBeats: 0
                }
              ],
              tempo: 40,
              tempoOptions: [40],
              countInMeasures: 2,
              instruction: 'Naciśnij Odtwórz — po 2 pustych taktach metronomu usłyszysz melodię i możesz śpiewać razem z nagraniem.'
            },
            {
              id: 'alt-s1-e3',
              code: 'Ćwiczenie 1.3',
              number: 3,
              title: 'Śpiewanie z innymi głosami',
              badge: 'turtle',
              badgeLabel: 'Wolno',
              mixBadge: 'Alt + cichy Sopran i Bas',
              type: 'audio-score',
              scoreUrl: ALT_SOP_BAS_SCORE,
              partId: 'P2',
              trimLeadingRests: false,
              audioTracks: [
                {
                  url: ALT_AUDIO_40,
                  gain: 1.0,
                  startBeatOffset: 0,
                  bufferOffsetBeats: 0
                },
                {
                  url: SOP_AUDIO_40,
                  gain: 0.19,
                  startBeatOffset: 18, // Soprano enters cleanly at Measure 10 (Section D)
                  bufferOffsetBeats: 0
                },
                {
                  url: BAS_AUDIO_40,
                  gain: 0.24,
                  startBeatOffset: 34, // Basso enters cleanly at Measure 18 (Section E)
                  bufferOffsetBeats: 0
                }
              ],
              tempo: 40,
              tempoOptions: [40],
              countInMeasures: 2,
              instruction: 'Naciśnij Odtwórz — po 2 pustych taktach śpiewaj alt; w sekcjach D i E usłyszysz w tle sopran, a w sekcji E również bas.'
            }
          ]
        },
        {
          id: 'alt-sec-2',
          number: 2,
          title: 'Po pierwszej próbie',
          subtitle: 'Alternatywne zakończenia frazy na końcu sekcji',
          hasMoreComing: false,
          stations: [
            {
              id: 'alt-s2-e1',
              code: 'Ćwiczenie 2.1',
              number: 1,
              title: 'Dwa zakończenia: „powerful beat!”',
              badge: 'focus',
              badgeLabel: 'Szczegół',
              type: 'variant-compare',
              tempo: 60,
              countInMeasures: 2,
              variants: [
                {
                  id: 'alt-beat-v1',
                  badge: 'Wariant 1',
                  title: 'Sekcje C i D — przejście dalej („And the”)',
                  captionHtml: 'powerful beat! And the…',
                  tempo: 60,
                  countInMeasures: 2,
                  pickupNotes: [
                    { beat: 2.00, step: 'E', alter: 0, octave: 4, durationBeats: 0.25, text: '', gainScale: 0.14 },
                    { beat: 2.25, step: 'E', alter: 0, octave: 4, durationBeats: 0.25, text: '', gainScale: 0.22 },
                    { beat: 2.50, step: 'E', alter: 0, octave: 4, durationBeats: 0.50, text: '', gainScale: 0.32 },
                    { beat: 3.00, step: 'E', alter: 0, octave: 4, durationBeats: 0.50, text: 'life', gainScale: 0.45 },
                    { beat: 3.50, step: 'D', alter: 0, octave: 4, durationBeats: 0.25, text: 'is', gainScale: 0.56 },
                    { beat: 3.75, step: 'E', alter: 0, octave: 4, durationBeats: 0.25, text: 'a', gainScale: 0.68 }
                  ],
                  focusScore: {
                    divisions: 4,
                    beatsPerMeasure: 2,
                    beatType: 4,
                    keyFifths: -4,
                    pxPerBeat: 152,
                    notes: [
                      { step: 'E', alter: 0, octave: 4, accidental: 'natural', duration: 1, type: '16th', beams: { 1: 'begin', 2: 'begin' }, lyric: { text: 'pow', syllabic: 'begin' } },
                      { step: 'F', alter: 0, octave: 4, duration: 1, type: '16th', beams: { 1: 'continue', 2: 'end' }, lyric: { text: 'er', syllabic: 'middle' } },
                      { step: 'F', alter: 0, octave: 4, duration: 2, type: 'eighth', beams: { 1: 'end' }, lyric: { text: 'ful', syllabic: 'end' } },
                      { step: 'F', alter: 0, octave: 4, duration: 2, type: 'eighth', beams: { 1: 'begin' }, lyric: { text: 'beat!', syllabic: 'single' } },
                      { step: 'F', alter: 0, octave: 4, duration: 1, type: '16th', beams: { 1: 'continue', 2: 'begin' }, lyric: { text: 'And', syllabic: 'single' } },
                      { step: 'G', alter: 0, octave: 4, duration: 1, type: '16th', beams: { 1: 'end', 2: 'end' }, lyric: { text: 'the', syllabic: 'single' } }
                    ]
                  }
                },
                {
                  id: 'alt-beat-v2',
                  badge: 'Wariant 2',
                  title: 'Sekcja E — finałowe glissando w górę',
                  captionHtml: 'powerful bea<strong>aat!</strong>',
                  tempo: 60,
                  countInMeasures: 2,
                  pickupNotes: [
                    { beat: 2.00, step: 'E', alter: 0, octave: 4, durationBeats: 0.25, text: '', gainScale: 0.14 },
                    { beat: 2.25, step: 'E', alter: 0, octave: 4, durationBeats: 0.25, text: '', gainScale: 0.22 },
                    { beat: 2.50, step: 'E', alter: 0, octave: 4, durationBeats: 0.50, text: '', gainScale: 0.32 },
                    { beat: 3.00, step: 'E', alter: 0, octave: 4, durationBeats: 0.50, text: 'life', gainScale: 0.45 },
                    { beat: 3.50, step: 'D', alter: 0, octave: 4, durationBeats: 0.25, text: 'is', gainScale: 0.56 },
                    { beat: 3.75, step: 'E', alter: 0, octave: 4, durationBeats: 0.25, text: 'a', gainScale: 0.68 }
                  ],
                  focusScore: {
                    divisions: 4,
                    beatsPerMeasure: 2,
                    beatType: 4,
                    keyFifths: -4,
                    pxPerBeat: 152,
                    notes: [
                      { step: 'E', alter: 0, octave: 4, accidental: 'natural', duration: 1, type: '16th', beams: { 1: 'begin', 2: 'begin' }, lyric: { text: 'pow', syllabic: 'begin' } },
                      { step: 'F', alter: 0, octave: 4, duration: 1, type: '16th', beams: { 1: 'continue', 2: 'end' }, lyric: { text: 'er', syllabic: 'middle' } },
                      { step: 'F', alter: 0, octave: 4, duration: 2, type: 'eighth', beams: { 1: 'end' }, lyric: { text: 'ful', syllabic: 'end' } },
                      { step: 'F', alter: 0, octave: 4, duration: 2, type: 'eighth', beams: { 1: 'begin' }, slurs: ['start'], lyric: { text: 'bea', syllabic: 'begin' } },
                      { step: 'G', alter: 0, octave: 4, duration: 2, type: 'eighth', beams: { 1: 'end' }, slurs: ['stop'], gainScale: 1.75, accentText: true, lyric: { text: 'aat!', syllabic: 'end' } }
                    ]
                  }
                }
              ],
              instruction: 'Porównaj dwa zakończenia altu na „powerful beat!” (60 BPM z narastającym wstępem „…life is a”). W drugim wariancie (Sekcja E) śpiewasz finałowe glissando w górę: „beaaat!”.'
            },
            {
              id: 'alt-s2-e2',
              code: 'Ćwiczenie 2.2',
              number: 2,
              title: 'Szybciej z innymi głosami',
              badge: 'rabbit',
              badgeLabel: 'Szybko',
              mixBadge: 'Alt + cichy Sopran i Bas',
              type: 'audio-score',
              scoreUrl: ALT_SOP_BAS_SCORE,
              partId: 'P2',
              trimLeadingRests: false,
              tempo: 70,
              tempoOptions: UPTEMPO_OPTIONS,
              countInMeasures: 2,
              audioTracksByTempo: buildTempoTracks((bpm) => [
                {
                  url: `./assets/audio/alt_bpm${bpm}.m4a`,
                  gain: 1.05,
                  startBeatOffset: 0,
                  bufferOffsetBeats: 0,
                  baseTempo: bpm
                },
                {
                  url: `./assets/audio/sop_bpm${bpm}.m4a`,
                  gain: 0.18,
                  startBeatOffset: 18,
                  bufferOffsetBeats: 0,
                  baseTempo: bpm
                },
                {
                  url: `./assets/audio/bas_bpm${bpm}.m4a`,
                  gain: 0.24,
                  startBeatOffset: 34,
                  bufferOffsetBeats: 0,
                  baseTempo: bpm
                }
              ]),
              instruction: 'Zaśpiewaj cały fragment szybciej z innymi głosami w tle. Domyślne tempo to 70 BPM — możesz je zwiększyć aż do 100 BPM.'
            }
          ]
        },
        buildDrugaProbaSection('alt', 3, false),
        buildCalyPasazSection('alt', 4, false),
        {
          id: 'alt-sec-5',
          number: 5,
          title: 'Sekcje I, J, K',
          subtitle: '„Flip your wings and fly up high! … You can do it if you try! … Like a bird up in the sky!”',
          unlockAfterSections: ['alt-sec-4'],
          hasMoreComing: false,
          stations: [
            {
              id: 'alt-s5-e1',
              code: 'Ćwiczenie 5.1',
              number: 1,
              title: 'Melodia z tekstem — wolno',
              badge: 'turtle',
              badgeLabel: 'Wolno',
              type: 'rhythm-score',
              scoreUrl: ALL_A_K_SCORE,
              partSegments: ALT_SECTION_IJK_SEGMENTS,
              fadeInCue: FADE_BEFORE_I,
              playRhythmHits: false,
              playPitchedNotes: true,
              tempo: 50,
              tempoOptions: [40, 50, 60, 70],
              countInMeasures: 2,
              instruction: 'Zaśpiewaj sekcje I, J i K jako jedną sekwencję w wolnym tempie (50 BPM, regulacja 40–70 BPM). Podczas 2 taktów odliczania cicho narasta końcówka sekcji H.'
            },
            {
              id: 'alt-s5-e2',
              code: 'Ćwiczenie 5.2',
              number: 2,
              title: 'Melodia z tekstem — szybko',
              badge: 'rabbit',
              badgeLabel: 'Szybko',
              type: 'rhythm-score',
              scoreUrl: ALL_A_K_SCORE,
              partSegments: ALT_SECTION_IJK_SEGMENTS,
              fadeInCue: FADE_BEFORE_I,
              playRhythmHits: false,
              playPitchedNotes: true,
              tempo: 70,
              tempoOptions: UPTEMPO_OPTIONS,
              countInMeasures: 2,
              instruction: 'Zaśpiewaj sekcje I, J i K szybciej (domyślnie 70 BPM, regulacja 70–100 BPM) — zwróć uwagę na przejście w dół w sekcji K („Like a bird up in the sky!”).'
            },
            {
              id: 'alt-s5-e3',
              code: 'Ćwiczenie 5.3',
              number: 3,
              title: 'Szybko z cichym sopranem w tle',
              badge: 'rabbit',
              badgeLabel: 'Szybko',
              mixBadge: 'Alt + cichy Sopran',
              type: 'rhythm-score',
              scoreUrl: ALL_A_K_SCORE,
              partSegments: ALT_SECTION_IJK_SEGMENTS,
              backgroundVoices: [
                {
                  partId: 'P3',
                  chordPick: 'bottom',
                  startMeasure: 71,
                  endMeasure: 96,
                  targetStartBeat: 0,
                  minGain: 0.06,
                  maxGain: 0.34,
                  fadeInEndBeat: 3.75,
                  steadyGain: 0.24
                }
              ],
              playRhythmHits: false,
              playPitchedNotes: true,
              tempo: 70,
              tempoOptions: UPTEMPO_OPTIONS,
              countInMeasures: 2,
              instruction: 'Zaśpiewaj sekcje I, J i K szybciej (70–100 BPM) z cichym sopranem w tle — w sekcji I śpiewacie razem, a w J i K głosy rozchodzą się w harmonii.'
            }
          ]
        },
        buildSectionL('alt', 6, {
          partId: 'P4',
          unlockAfterSections: ['alt-sec-5'],
          subtitle: 'Wokaliza „Du we du du…” (pierwsza wolta, bez repetycji)',
          fadeInCue: { partId: 'P4', startMeasure: 95, endMeasure: 96, targetStartBeat: 0, minGain: 0.08, maxGain: 0.45 },
          withBgTitle: 'Szybko z Sopranem i Kontraltem',
          mixBadge: 'Alt + Sopran i Kontralt',
          backgroundVoices: [
            { partId: 'P3', chordPick: 'bottom', startMeasure: 95, endMeasure: 104, targetStartBeat: 0, minGain: 0.06, maxGain: 0.34, fadeInEndBeat: 3.75, steadyGain: 0.24 },
            { partId: 'P5', startMeasure: 97, endMeasure: 104, targetStartBeat: 4, gain: 0.24 }
          ],
          withBgInstruction: 'Zaśpiewaj sekcję L szybciej (70–100 BPM) z cichym sopranem i kontraltem w tle — trzy głosy przeplatają się w szybkiej wokalizie.'
        }),
        {
          id: 'alt-sec-7',
          number: 7,
          title: 'Sekcje M, N, O',
          subtitle: 'Znany temat w a-moll („Rhythm of life…”) — w M unisono z sopranem, w N i O „To feel that…”',
          unlockAfterSections: ['alt-sec-6'],
          hasMoreComing: false,
          stations: [
            {
              id: 'alt-s7-e1',
              code: 'Ćwiczenie 7.1',
              number: 1,
              title: 'Własny głos (M, N, O)',
              badge: 'rabbit',
              badgeLabel: '70 BPM',
              type: 'rhythm-score',
              scoreUrl: ALL_SCORE,
              partSegments: [
                { partId: 'P4', startMeasure: 105, endMeasure: 105, startBeatInFirst: 1.5, keyFifths: 0, fillFirstMeasureLyrics: ['And', 'the'] },
                { partId: 'P4', startMeasure: 106, endMeasure: 113, rehearsal: 'M' },
                { partId: 'P4', startMeasure: 114, endMeasure: 121, rehearsal: 'N' },
                { partId: 'P4', startMeasure: 122, endMeasure: 130, rehearsal: 'O', endBeatInLast: 0.5, clearLastRehearsal: true }
              ],
              disablePassCollapse: true,
              emphasizeSyllableWords: ['rhythm'],
              playRhythmHits: false,
              playPitchedNotes: true,
              tempo: 70,
              tempoOptions: [60, 70, 80, 90, 100],
              countInMeasures: 1,
              instruction: 'Ten materiał znasz już z początku utworu, teraz przeniesiony wyżej do a-moll — ruszamy od razu w 70 BPM (regulacja 60–100 BPM). W sekcji M śpiewasz główną melodię, a w N i O przechodzisz na „To feel that…”. Zwróć uwagę na skok w górę na samym końcu O („feet!”).'
            },
            {
              id: 'alt-s7-e2',
              code: 'Ćwiczenie 7.2',
              number: 2,
              title: 'Z Sopranem i Kontraltem',
              badge: 'rabbit',
              badgeLabel: '70 BPM',
              mixBadge: 'Alt + Sopran i Kontralt',
              type: 'rhythm-score',
              scoreUrl: ALL_SCORE,
              partSegments: [
                { partId: 'P4', startMeasure: 105, endMeasure: 105, startBeatInFirst: 1.5, keyFifths: 0, fillFirstMeasureLyrics: ['And', 'the'] },
                { partId: 'P4', startMeasure: 106, endMeasure: 113, rehearsal: 'M' },
                { partId: 'P4', startMeasure: 114, endMeasure: 121, rehearsal: 'N' },
                { partId: 'P4', startMeasure: 122, endMeasure: 130, rehearsal: 'O', endBeatInLast: 0.5, clearLastRehearsal: true }
              ],
              backgroundVoices: [
                { partId: 'P3', startMeasure: 105, endMeasure: 130, startBeatInFirst: 1.5, endBeatInLast: 0.5, targetStartBeat: 2, gain: 0.24 },
                { partId: 'P5', startMeasure: 114, endMeasure: 130, endBeatInLast: 0.5, targetStartBeat: 20, gain: 0.24 }
              ],
              disablePassCollapse: true,
              emphasizeSyllableWords: ['rhythm'],
              playRhythmHits: false,
              playPitchedNotes: true,
              tempo: 70,
              tempoOptions: [60, 70, 80, 90, 100],
              countInMeasures: 1,
              instruction: 'Zaśpiewaj sekcje M, N i O z wyraźnie słyszalnymi pozostałymi głosami w tle (70–100 BPM): w M śpiewacie razem z sopranem, w N dołącza kontralt w unisonie z altem, a w O kontralt przechodzi na „Go, go, go!”.'
            },
            {
              id: 'alt-s7-e3',
              code: 'Ćwiczenie 7.3',
              number: 3,
              title: 'Różnica na końcu: N a O („feet!”)',
              badge: 'focus',
              badgeLabel: 'Szczegół',
              type: 'variant-compare',
              tempo: 70,
              countInMeasures: 2,
              variants: [
                {
                  id: 'alt-no-v1',
                  badge: 'Koniec N',
                  title: 'Koniec sekcji N — krótkie „feet!” i pauza',
                  captionHtml: 'tingle in your feet! <em>(pauza)</em>',
                  tempo: 70,
                  countInMeasures: 2,
                  pickupNotes: [
                    { beat: 2.50, step: 'B', alter: 0, octave: 3, durationBeats: 0.50, text: 'To', gainScale: 0.30 },
                    { beat: 3.00, step: 'B', alter: 0, octave: 3, durationBeats: 0.50, text: 'feel', gainScale: 0.48 },
                    { beat: 3.50, step: 'B', alter: 0, octave: 3, durationBeats: 0.50, text: 'that', gainScale: 0.68 }
                  ],
                  focusScore: {
                    divisions: 4,
                    beatsPerMeasure: 2,
                    beatType: 4,
                    keyFifths: 0,
                    pxPerBeat: 144,
                    notes: [
                      { step: 'B', alter: 0, octave: 3, duration: 1, type: '16th', beams: { 1: 'begin', 2: 'begin' }, lyric: { text: 'tin', syllabic: 'begin' } },
                      { step: 'C', alter: 0, octave: 4, duration: 1, type: '16th', beams: { 1: 'continue', 2: 'continue' }, lyric: { text: 'gle', syllabic: 'end' } },
                      { step: 'C', alter: 0, octave: 4, duration: 1, type: '16th', beams: { 1: 'continue', 2: 'continue' }, lyric: { text: 'in', syllabic: 'single' } },
                      { step: 'B', alter: 0, octave: 3, duration: 1, type: '16th', beams: { 1: 'end', 2: 'end' }, lyric: { text: 'your', syllabic: 'single' } },
                      { step: 'C', alter: 0, octave: 4, duration: 2, type: 'eighth', lyric: { text: 'feet!', syllabic: 'single' } },
                      { isRest: true, duration: 2, type: 'eighth' }
                    ]
                  }
                },
                {
                  id: 'alt-no-v2',
                  badge: 'Koniec O',
                  title: 'Koniec sekcji O — skok w górę po łuku (C4 → E4 → A4)',
                  captionHtml: 'tingle in your fee<strong>eeet!</strong> (w górę C→E→A)',
                  tempo: 70,
                  countInMeasures: 2,
                  pickupNotes: [
                    { beat: 2.50, step: 'B', alter: 0, octave: 3, durationBeats: 0.50, text: 'To', gainScale: 0.30 },
                    { beat: 3.00, step: 'B', alter: 0, octave: 3, durationBeats: 0.50, text: 'feel', gainScale: 0.48 },
                    { beat: 3.50, step: 'B', alter: 0, octave: 3, durationBeats: 0.50, text: 'that', gainScale: 0.68 }
                  ],
                  focusScore: {
                    divisions: 4,
                    beatsPerMeasure: 2,
                    beatType: 4,
                    keyFifths: 0,
                    pxPerBeat: 120,
                    measures: [
                      {
                        number: 129,
                        notes: [
                          { step: 'B', alter: 0, octave: 3, duration: 1, type: '16th', beams: { 1: 'begin', 2: 'begin' }, lyric: { text: 'tin', syllabic: 'begin' } },
                          { step: 'C', alter: 0, octave: 4, duration: 1, type: '16th', beams: { 1: 'continue', 2: 'continue' }, lyric: { text: 'gle', syllabic: 'end' } },
                          { step: 'C', alter: 0, octave: 4, duration: 1, type: '16th', beams: { 1: 'continue', 2: 'continue' }, lyric: { text: 'in', syllabic: 'single' } },
                          { step: 'B', alter: 0, octave: 3, duration: 1, type: '16th', beams: { 1: 'end', 2: 'end' }, lyric: { text: 'your', syllabic: 'single' } },
                          { step: 'C', alter: 0, octave: 4, duration: 2, type: 'eighth', beams: { 1: 'begin' }, slurs: ['start'], lyric: { text: 'fee', syllabic: 'begin' } },
                          { step: 'E', alter: 0, octave: 4, duration: 2, type: 'eighth', beams: { 1: 'end' }, gainScale: 1.5, accentText: true, lyric: { text: 'ee', syllabic: 'middle' } }
                        ]
                      },
                      {
                        number: 130,
                        notes: [
                          { step: 'A', alter: 0, octave: 4, duration: 2, type: 'eighth', slurs: ['stop'], gainScale: 1.75, accentText: true, lyric: { text: 'et!', syllabic: 'end' } },
                          { isRest: true, duration: 2, type: 'eighth' },
                          { isRest: true, duration: 4, type: 'quarter' }
                        ]
                      }
                    ]
                  }
                }
              ],
              instruction: 'Sekcje N i O brzmią w alcie identycznie aż do samego końca! Porównaj zakończenie na „tingle in your feet!” (70 BPM): w N kończysz krótko na C4 z pauzą, a w O zamiast pauzy wybijasz się płynnie w górę po łuku C4 → E4 → A4.'
            }
          ]
        },
        {
          id: 'alt-sec-8',
          number: 8,
          title: 'Sekcja P',
          subtitle: 'Wejście od „To feel that tingle in your feet!” po łuku w górę i nagłe urwanie na „in your…”',
          unlockAfterSections: ['alt-sec-7'],
          hasMoreComing: false,
          stations: [
            {
              id: 'alt-s8-e1',
              code: 'Ćwiczenie 8.1',
              number: 1,
              title: 'Melodia z tekstem — wolno',
              badge: 'turtle',
              badgeLabel: 'Wolno',
              type: 'rhythm-score',
              scoreUrl: ALL_SCORE,
              partSegments: [
                { partId: 'P4', startMeasure: 128, endMeasure: 129 },
                { partId: 'P4', startMeasure: 130, endMeasure: 137, rehearsal: 'P' }
              ],
              fadeInCue: { partId: 'P4', startMeasure: 126, endMeasure: 127, targetStartBeat: 0, minGain: 0.08, maxGain: 0.42 },
              disablePassCollapse: true,
              emphasizeSyllableWords: ['rhythm'],
              playRhythmHits: false,
              playPitchedNotes: true,
              tempo: 50,
              tempoOptions: [40, 50, 60, 70],
              countInMeasures: 2,
              instruction: 'Ćwiczenie wejścia w sekcję P w wolnym tempie (50 BPM, regulacja 40–70 BPM). Zaczynasz od „To feel that tingle in your feet!”, wybijasz się po łuku C4 → E4 → A4 na wysokie „To feel the rhythm of life!” i na końcu nagle urywasz frazę ósemkami na „tingle in your…”.'
            },
            {
              id: 'alt-s8-e2',
              code: 'Ćwiczenie 8.2',
              number: 2,
              title: 'Melodia z tekstem — szybko',
              badge: 'rabbit',
              badgeLabel: 'Szybko',
              type: 'rhythm-score',
              scoreUrl: ALL_SCORE,
              partSegments: [
                { partId: 'P4', startMeasure: 128, endMeasure: 129 },
                { partId: 'P4', startMeasure: 130, endMeasure: 137, rehearsal: 'P' }
              ],
              fadeInCue: { partId: 'P4', startMeasure: 126, endMeasure: 127, targetStartBeat: 0, minGain: 0.08, maxGain: 0.42 },
              disablePassCollapse: true,
              emphasizeSyllableWords: ['rhythm'],
              playRhythmHits: false,
              playPitchedNotes: true,
              tempo: 70,
              tempoOptions: [60, 70, 80, 90, 100],
              countInMeasures: 2,
              instruction: 'Zaśpiewaj wejście i całą sekcję P w docelowym tempie (domyślnie 70 BPM, regulacja 60–100 BPM) — pilnuj pewnego skoku w górę na przejściu do P i urwania tekstu na „your…”.'
            },
            {
              id: 'alt-s8-e3',
              code: 'Ćwiczenie 8.3',
              number: 3,
              title: 'Szybko z Sopranem i Kontraltem',
              badge: 'rabbit',
              badgeLabel: 'Szybko',
              mixBadge: 'Alt + Sopran i Kontralt',
              type: 'rhythm-score',
              scoreUrl: ALL_SCORE,
              partSegments: [
                { partId: 'P4', startMeasure: 128, endMeasure: 129 },
                { partId: 'P4', startMeasure: 130, endMeasure: 137, rehearsal: 'P' }
              ],
              backgroundVoices: [
                { partId: 'P3', startMeasure: 126, endMeasure: 137, targetStartBeat: 0, minGain: 0.06, maxGain: 0.30, fadeInEndBeat: 3.75, steadyGain: 0.24 },
                { partId: 'P5', startMeasure: 126, endMeasure: 137, targetStartBeat: 0, minGain: 0.06, maxGain: 0.30, fadeInEndBeat: 3.75, steadyGain: 0.24 }
              ],
              disablePassCollapse: true,
              emphasizeSyllableWords: ['rhythm'],
              playRhythmHits: false,
              playPitchedNotes: true,
              tempo: 70,
              tempoOptions: [60, 70, 80, 90, 100],
              countInMeasures: 2,
              instruction: 'Zaśpiewaj wejście i sekcję P (70–100 BPM) z sopranem i kontraltem w tle — wszystkie trzy głosy łączą się na akordzie w P i razem urywają frazę na „your…”.'
            }
          ]
        },
        {
          id: 'alt-sec-9',
          number: 9,
          title: 'Sekcje Q i R (Finał)',
          subtitle: '„Spread the wing…” → „Yes! We’ve got the rhythm of life!” → perkusyjne okrzyki „Yeah!” (×) i finałowe „Life!”',
          unlockAfterSections: ['alt-sec-8'],
          hasMoreComing: false,
          stations: [
            {
              id: 'alt-s9-e1',
              code: 'Ćwiczenie 9.1',
              number: 1,
              title: 'Melodia z tekstem — wolno',
              badge: 'turtle',
              badgeLabel: 'Wolno',
              type: 'rhythm-score',
              scoreUrl: ALL_SCORE,
              partSegments: [
                { partId: 'P4', startMeasure: 138, endMeasure: 143, rehearsal: 'Q' },
                { partId: 'P4', startMeasure: 144, endMeasure: 152, rehearsal: 'R' }
              ],
              fadeInCue: { partId: 'P4', startMeasure: 136, endMeasure: 137, targetStartBeat: 0, minGain: 0.08, maxGain: 0.42 },
              disablePassCollapse: true,
              emphasizeSyllableWords: ['rhythm'],
              playRhythmHits: false,
              playPitchedNotes: true,
              tempo: 50,
              tempoOptions: [40, 50, 60, 70],
              countInMeasures: 2,
              instruction: 'Finał utworu w wolnym tempie (50 BPM, regulacja 40–70 BPM). Uwaga: trzy nuty z krzyżykiem (×) na „Yeah!” w sekcji R to czysto perkusyjne okrzyki bez określonej wysokości dźwięku (w aplikacji sygnalizowane perkusyjnym bzyczkiem!), a na końcu trzymasz finałowe „Life!” przez pełne 2 takty.'
            },
            {
              id: 'alt-s9-e2',
              code: 'Ćwiczenie 9.2',
              number: 2,
              title: 'Melodia z tekstem — szybko',
              badge: 'rabbit',
              badgeLabel: 'Szybko',
              type: 'rhythm-score',
              scoreUrl: ALL_SCORE,
              partSegments: [
                { partId: 'P4', startMeasure: 138, endMeasure: 143, rehearsal: 'Q' },
                { partId: 'P4', startMeasure: 144, endMeasure: 152, rehearsal: 'R' }
              ],
              fadeInCue: { partId: 'P4', startMeasure: 136, endMeasure: 137, targetStartBeat: 0, minGain: 0.08, maxGain: 0.42 },
              disablePassCollapse: true,
              emphasizeSyllableWords: ['rhythm'],
              playRhythmHits: false,
              playPitchedNotes: true,
              tempo: 70,
              tempoOptions: [60, 70, 80, 90, 100],
              countInMeasures: 2,
              instruction: 'Zaśpiewaj sekcje Q i R w docelowym tempie (domyślnie 70 BPM, regulacja 60–100 BPM) — wyraźnie zaznacz trzy perkusyjne okrzyki „Yeah!” (×) przed finałowym „Life!”.'
            },
            {
              id: 'alt-s9-e3',
              code: 'Ćwiczenie 9.3',
              number: 3,
              title: 'Szybko z Sopranem i Kontraltem',
              badge: 'rabbit',
              badgeLabel: 'Szybko',
              mixBadge: 'Alt + Sopran i Kontralt',
              type: 'rhythm-score',
              scoreUrl: ALL_SCORE,
              partSegments: [
                { partId: 'P4', startMeasure: 138, endMeasure: 143, rehearsal: 'Q' },
                { partId: 'P4', startMeasure: 144, endMeasure: 152, rehearsal: 'R' }
              ],
              backgroundVoices: [
                { partId: 'P3', chordPick: 'bottom', startMeasure: 136, endMeasure: 152, targetStartBeat: 0, minGain: 0.06, maxGain: 0.30, fadeInEndBeat: 3.75, steadyGain: 0.22 },
                { partId: 'P3', chordPick: 'top', startMeasure: 144, endMeasure: 152, targetStartBeat: 16, gain: 0.20 },
                { partId: 'P5', startMeasure: 136, endMeasure: 152, targetStartBeat: 0, minGain: 0.06, maxGain: 0.30, fadeInEndBeat: 3.75, steadyGain: 0.24 }
              ],
              disablePassCollapse: true,
              emphasizeSyllableWords: ['rhythm'],
              playRhythmHits: false,
              playPitchedNotes: true,
              tempo: 70,
              tempoOptions: [60, 70, 80, 90, 100],
              countInMeasures: 2,
              instruction: 'Zaśpiewaj finałowe sekcje Q i R (70–100 BPM) z całym chórem w tle — w R wszystkie głosy wspólnie wykrzykują trzy perkusyjne „Yeah!” i rozkwitają w finałowym akordzie „Life!”.'
            }
          ]
        },
        {
          id: 'alt-sec-full',
          number: null,
          unnumbered: true,
          eyebrowLabel: 'CAŁY UTWÓR',
          title: 'Cały utwór (A–R)',
          subtitle: 'Kompletny utwór od początku do finału (A–R) z innymi głosami ciszej w tle',
          hasMoreComing: false,
          stations: [
            {
              id: 'alt-full-e1',
              hashSlug: 'caly',
              code: 'Cały utwór · A–R',
              number: 1,
              title: 'Całość utworu (A–R)',
              badge: 'rabbit',
              badgeLabel: '70 BPM',
              mixBadge: 'Alt + inne głosy',
              entryVoiceLabel: 'Alt',
              type: 'rhythm-score',
              scoreUrl: ALL_SCORE,
              partSegments: [
                { partId: 'P4', startMeasure: 1, endMeasure: 104 },
                { partId: 'P4', startMeasure: 97, endMeasure: 103, rehearsal: 'L2' },
                { partId: 'P4', startMeasure: 105, endMeasure: 152 }
              ],
              copyRehearsalsFromP1: true,
              disablePassCollapse: true,
              fullSongMode: true,
              highlightEntries: true,
              emphasizeSyllableWords: ['rhythm'],
              measureCues: [
                { measure: 1, label: 'Solo 1', tone: 'other' },
                { measure: 8, label: '+ Solo 2', tone: 'other' },
                { measure: 16, label: 'WCHODZI ALT!', tone: 'entry' },
                { measure: 25, label: '+ Sopran', tone: 'other' },
                { measure: 33, label: '+ Kontralt', tone: 'other' },
                { measure: 41, label: 'Solo 2 (pauza)', tone: 'other' },
                { measure: 45, label: '+ Solo 1', tone: 'other' },
                { measure: 49, label: 'WCHODZI ALT!', tone: 'entry' },
                { measure: 57, label: '+ Sopran', tone: 'other' },
                { measure: 73, label: 'Alt + Sopran', tone: 'other' },
                { measure: 81, label: '+ Harmonia', tone: 'other' },
                { measure: 97, label: '+ Kontralt (L)', tone: 'other' },
                { measure: 113, label: 'Sekcja M (unisono)', tone: 'other' },
                { measure: 121, label: '+ Kontralt (N)', tone: 'other' },
                { measure: 129, label: 'Sekcja O (Go, go!)', tone: 'other' },
                { measure: 137, label: 'Sekcja P (To feel…)', tone: 'other' },
                { measure: 145, label: 'Sekcja Q (Spread…)', tone: 'other' },
                { measure: 151, label: 'FINAŁ R (Yeah!)', tone: 'entry' }
              ],
              liveVoiceCues: [
                { fromMeasure: 1, label: 'Solo 1 (Sekcja A)' },
                { fromMeasure: 8, label: 'Solo 1 i Solo 2 (Sekcja B)' },
                { fromMeasure: 17, label: 'Sekcja C · Alt solo' },
                { fromMeasure: 25, label: 'Sekcja D · Alt + Sopran' },
                { fromMeasure: 33, label: 'Sekcja E · Alt + Sopran + Kontralt' },
                { fromMeasure: 41, label: 'Solo 2 (Sekcja F)' },
                { fromMeasure: 45, label: 'Solo 1 (Sekcja F)' },
                { fromMeasure: 49, label: 'Sekcja G · szybki pasaż' },
                { fromMeasure: 57, label: 'Sekcja H · pasaż pod Sopranem' },
                { fromMeasure: 73, label: 'Sekcja I · Alt + Sopran unisono' },
                { fromMeasure: 81, label: 'Sekcja J · Alt + Sopran' },
                { fromMeasure: 89, label: 'Sekcja K · Alt + Sopran' },
                { fromMeasure: 97, label: 'Sekcja L · Alt + Sopran + Kontralt' },
                { fromMeasure: 105, label: 'Sekcja L (powtórzenie, 2. wolta) · Alt + Sopran + Kontralt' },
                { fromMeasure: 113, label: 'Sekcja M · Alt + Sopran unisono (a-moll)' },
                { fromMeasure: 121, label: 'Sekcja N · Alt + Kontralt pod Sopranem' },
                { fromMeasure: 129, label: 'Sekcja O · Alt + Sopran + Kontralt („Go, go, go!”)' },
                { fromMeasure: 137, label: 'Sekcja P · 3 głosy razem („To feel the… in your…”)' },
                { fromMeasure: 145, label: 'Sekcja Q · „Spread the wing…”' },
                { fromMeasure: 151, label: 'Sekcja R · Finał („Yes! … Yeah! Yeah! Yeah! Life!”)' }
              ],
              restCues: [
                { label: 'Sekcje A–B · Grają Solo 1 i Solo 2 — zaraz wchodzi Alt', badge: 'PAUZA 16 t.' },
                { label: 'Sekcja F · Grają Solo 2 i Solo 1 — zaraz wchodzi Alt', badge: 'PAUZA 8 t.' }
              ],
              backgroundVoices: [
                { partId: 'P1', startMeasure: 1, endMeasure: 104, targetStartBeat: 4, gain: 0.34 },
                { partId: 'P2', startMeasure: 1, endMeasure: 104, targetStartBeat: 4, gain: 0.34 },
                { partId: 'P3', chordPick: 'bottom', startMeasure: 1, endMeasure: 104, targetStartBeat: 4, gain: 0.22 },
                { partId: 'P5', startMeasure: 1, endMeasure: 104, targetStartBeat: 4, gain: 0.24 },
                { partId: 'P3', chordPick: 'bottom', startMeasure: 97, endMeasure: 103, targetStartBeat: 212, gain: 0.22 },
                { partId: 'P5', startMeasure: 97, endMeasure: 103, targetStartBeat: 212, gain: 0.24 },
                { partId: 'P3', chordPick: 'bottom', startMeasure: 105, endMeasure: 152, targetStartBeat: 226, gain: 0.22 },
                { partId: 'P3', chordPick: 'top', startMeasure: 144, endMeasure: 152, targetStartBeat: 304, gain: 0.18 },
                { partId: 'P5', startMeasure: 105, endMeasure: 152, targetStartBeat: 226, gain: 0.24 }
              ],
              playRhythmHits: false,
              playPitchedNotes: true,
              tempo: 70,
              tempoOptions: [50, 60, 70, 80, 90, 100],
              countInMeasures: 2,
              instruction: 'Zaśpiewaj kompletny utwór od sekcji A aż do finału R (domyślnie 70 BPM, regulacja 50–100 BPM). Pozostałe głosy brzmią ciszej w tle, a przed Twoim wejściem narasta gradient całego tła.'
            }
          ]
        }
      ]
    },

    sopran: {
      id: 'sopran',
      name: 'Sopran',
      themeClass: 'theme-sopran',
      description: 'Jasna, wysoka linia melodyczna',
      comingSoon: false,
      sections: [
        {
          id: 'sop-sec-1',
          number: 1,
          title: 'Pierwsza próba',
          subtitle: 'Sekcje D i E: 2 razy "To feel the rhythm of life..."',
          hasMoreComing: false,
          stations: [
            {
              id: 'sop-s1-e1',
              code: 'Ćwiczenie 1.1',
              number: 1,
              title: 'Rytmiczne czytanie na głos',
              badge: 'turtle',
              badgeLabel: 'Wolno',
              type: 'rhythm-score',
              scoreUrl: ALT_SOP_SCORE,
              partId: 'P1',
              trimLeadingRests: true,
              tempo: 40,
              tempoOptions: [30, 40, 50, 60],
              countInMeasures: 2,
              instruction: 'Naciśnij Odtwórz — po 2 pustych taktach metronomu czytaj tekst rytmicznie na głos.'
            },
            {
              id: 'sop-s1-e2',
              code: 'Ćwiczenie 1.2',
              number: 2,
              title: 'Śpiewanie z nagraniem',
              badge: 'turtle',
              badgeLabel: 'Wolno',
              type: 'audio-score',
              scoreUrl: ALT_SOP_SCORE,
              partId: 'P1',
              trimLeadingRests: true,
              audioTracks: [
                {
                  url: SOP_AUDIO_40,
                  gain: 0.95,
                  startBeatOffset: 0,
                  bufferOffsetBeats: 0
                }
              ],
              tempo: 40,
              tempoOptions: [40],
              countInMeasures: 2,
              instruction: 'Naciśnij Odtwórz — po 2 pustych taktach metronomu usłyszysz melodię i możesz śpiewać razem z nagraniem.'
            },
            {
              id: 'sop-s1-e3',
              code: 'Ćwiczenie 1.3',
              number: 3,
              title: 'Śpiewanie z innymi głosami',
              badge: 'turtle',
              badgeLabel: 'Wolno',
              mixBadge: 'Sopran + cichy Alt i Bas',
              type: 'audio-score',
              scoreUrl: ALT_SOP_BAS_SCORE,
              partId: 'P1',
              trimLeadingRests: true,
              audioTracks: [
                {
                  url: SOP_AUDIO_40,
                  gain: 1.15,
                  startBeatOffset: 0,
                  bufferOffsetBeats: 0
                },
                {
                  url: ALT_AUDIO_40,
                  gain: 0.10,
                  startBeatOffset: -4, // Starts during the 2 count-in bars (M8..M9) and fades in smoothly!
                  bufferOffsetBeats: 14, // M8 beat 0 -> reaches M10 beat 0 right at Section D
                  fadeInBeats: 4
                },
                {
                  url: BAS_AUDIO_40,
                  gain: 0.20,
                  startBeatOffset: 16, // Basso enters cleanly at Measure 18 (Section E)
                  bufferOffsetBeats: 0
                }
              ],
              tempo: 40,
              tempoOptions: [40],
              countInMeasures: 2,
              instruction: 'Naciśnij Odtwórz — po 2 pustych taktach śpiewaj sopran; w tle usłyszysz alt, a w sekcji E również bas.'
            }
          ]
        },
        {
          id: 'sop-sec-2',
          number: 2,
          title: 'Po pierwszej próbie',
          subtitle: 'Szczegóły trudniejszych fraz i alternatywne zakończenia',
          hasMoreComing: false,
          stations: [
            {
              id: 'sop-s2-e1',
              code: 'Ćwiczenie 2.1',
              number: 1,
              title: 'Szczegół: „To feel the tingle in your fingers!”',
              badge: 'focus',
              badgeLabel: 'Szczegół',
              type: 'focus-drill',
              countInMeasures: 2,
              referenceText: null,
              subparts: [
                { mode: 'step', label: 'Kroki' },
                { mode: 'play', bpm: 60, label: '60 BPM' },
                { mode: 'play', bpm: 80, label: '80 BPM' }
              ],
              tempo: 60,
              tempoOptions: [60],
              focusScore: {
                divisions: 4,
                beatsPerMeasure: 2,
                beatType: 4,
                keyFifths: -4,
                pxPerBeat: 118,
                measures: [
                  {
                    number: 1,
                    notes: [
                      { isRest: true, duration: 2, type: 'eighth' },
                      { step: 'A', alter: -1, octave: 4, duration: 2, type: 'eighth', beams: {}, lyric: { text: 'To', syllabic: 'single' } },
                      { step: 'A', alter: -1, octave: 4, duration: 2, type: 'eighth', beams: { 1: 'begin' }, lyric: { text: 'feel', syllabic: 'single' } },
                      { step: 'A', alter: -1, octave: 4, duration: 2, type: 'eighth', beams: { 1: 'end' }, lyric: { text: 'the', syllabic: 'single' } }
                    ]
                  },
                  {
                    number: 2,
                    notes: [
                      { step: 'A', alter: -1, octave: 4, duration: 1, type: '16th', beams: { 1: 'begin', 2: 'begin' }, lyric: { text: 'tin', syllabic: 'begin' } },
                      { step: 'A', alter: -1, octave: 4, duration: 1, type: '16th', beams: { 1: 'continue', 2: 'continue' }, lyric: { text: 'gle', syllabic: 'end' } },
                      { step: 'A', alter: -1, octave: 4, duration: 1, type: '16th', beams: { 1: 'continue', 2: 'continue' }, lyric: { text: 'in', syllabic: 'single' } },
                      { step: 'A', alter: -1, octave: 4, duration: 1, type: '16th', beams: { 1: 'end', 2: 'end' }, lyric: { text: 'your', syllabic: 'single' } },
                      { step: 'B', alter: -1, octave: 4, duration: 2, type: 'eighth', beams: { 1: 'begin' }, lyric: { text: 'fin', syllabic: 'begin' } },
                      { step: 'A', alter: -1, octave: 4, duration: 2, type: 'eighth', beams: { 1: 'end' }, lyric: { text: 'gers!', syllabic: 'end' } }
                    ]
                  }
                ]
              },
              instruction: 'Zaśpiewaj całą frazę ze słowami „To feel the tingle in your fingers!”: najpierw dotykaj ekranu nuta po nucie, a potem zaśpiewaj w tempie 60 i 80 BPM.'
            },
            {
              id: 'sop-s2-e2',
              code: 'Ćwiczenie 2.2',
              number: 2,
              title: 'Dwa zakończenia: „tingle in your feet”',
              badge: 'focus',
              badgeLabel: 'Szczegół',
              type: 'variant-compare',
              tempo: 60,
              countInMeasures: 2,
              variants: [
                {
                  id: 'feet-v1',
                  badge: 'Wariant 1',
                  title: 'Sekcja D — krótkie „feet”',
                  captionHtml: 'tingle in your feet',
                  tempo: 60,
                  countInMeasures: 2,
                  pickupNotes: [
                    { beat: 2.5, step: 'G', alter: 0, octave: 4, durationBeats: 0.5, text: 'To', gainScale: 0.16 },
                    { beat: 3.0, step: 'G', alter: 0, octave: 4, durationBeats: 0.5, text: 'feel', gainScale: 0.36 },
                    { beat: 3.5, step: 'G', alter: 0, octave: 4, durationBeats: 0.5, text: 'the', gainScale: 0.62 }
                  ],
                  focusScore: {
                    divisions: 4,
                    beatsPerMeasure: 2,
                    beatType: 4,
                    keyFifths: -4,
                    pxPerBeat: 146,
                    notes: [
                      { step: 'G', alter: 0, octave: 4, duration: 1, type: '16th', beams: { 1: 'begin', 2: 'begin' }, lyric: { text: 'tin', syllabic: 'begin' } },
                      { step: 'A', alter: -1, octave: 4, duration: 1, type: '16th', beams: { 1: 'continue', 2: 'continue' }, lyric: { text: 'gle', syllabic: 'end' } },
                      { step: 'A', alter: -1, octave: 4, duration: 1, type: '16th', beams: { 1: 'continue', 2: 'continue' }, lyric: { text: 'in', syllabic: 'single' } },
                      { step: 'G', alter: 0, octave: 4, duration: 1, type: '16th', beams: { 1: 'end', 2: 'end' }, lyric: { text: 'your', syllabic: 'single' } },
                      { step: 'A', alter: -1, octave: 4, duration: 2, type: 'eighth', beams: {}, lyric: { text: 'feet', syllabic: 'single' } },
                      { isRest: true, duration: 2, type: 'eighth' }
                    ]
                  }
                },
                {
                  id: 'feet-v2',
                  badge: 'Wariant 2',
                  title: 'Sekcja E — glissando w górę',
                  captionHtml: 'tingle in your fee<strong>eet!</strong>',
                  tempo: 60,
                  countInMeasures: 2,
                  pickupNotes: [
                    { beat: 2.5, step: 'G', alter: 0, octave: 4, durationBeats: 0.5, text: 'To', gainScale: 0.16 },
                    { beat: 3.0, step: 'G', alter: 0, octave: 4, durationBeats: 0.5, text: 'feel', gainScale: 0.36 },
                    { beat: 3.5, step: 'G', alter: 0, octave: 4, durationBeats: 0.5, text: 'the', gainScale: 0.62 }
                  ],
                  focusScore: {
                    divisions: 4,
                    beatsPerMeasure: 2,
                    beatType: 4,
                    keyFifths: -4,
                    pxPerBeat: 146,
                    notes: [
                      { step: 'G', alter: 0, octave: 4, duration: 1, type: '16th', beams: { 1: 'begin', 2: 'begin' }, lyric: { text: 'tin', syllabic: 'begin' } },
                      { step: 'A', alter: -1, octave: 4, duration: 1, type: '16th', beams: { 1: 'continue', 2: 'continue' }, lyric: { text: 'gle', syllabic: 'end' } },
                      { step: 'A', alter: -1, octave: 4, duration: 1, type: '16th', beams: { 1: 'continue', 2: 'continue' }, lyric: { text: 'in', syllabic: 'single' } },
                      { step: 'G', alter: 0, octave: 4, duration: 1, type: '16th', beams: { 1: 'end', 2: 'end' }, lyric: { text: 'your', syllabic: 'single' } },
                      { step: 'A', alter: -1, octave: 4, duration: 2, type: 'eighth', beams: { 1: 'begin' }, slurs: ['start'], lyric: { text: 'fee', syllabic: 'begin' } },
                      { step: 'B', alter: -1, octave: 4, duration: 2, type: 'eighth', beams: { 1: 'end' }, slurs: ['stop'], gainScale: 1.75, accentText: true, lyric: { text: 'eet!', syllabic: 'end' } }
                    ]
                  }
                }
              ],
              instruction: 'Porównaj dwa zakończenia frazy „tingle in your feet” (60 BPM z narastającym wstępem „To feel the”). Zwróć uwagę na mocniejszy górny dźwięk w drugim wariancie: „feeeet!”.'
            },
            {
              id: 'sop-s2-e3',
              code: 'Ćwiczenie 2.3',
              number: 3,
              title: 'Szybciej z innymi głosami',
              badge: 'rabbit',
              badgeLabel: 'Szybko',
              mixBadge: 'Sopran + cichy Alt i Bas',
              type: 'audio-score',
              scoreUrl: ALT_SOP_BAS_SCORE,
              partId: 'P1',
              trimLeadingRests: true,
              tempo: 70,
              tempoOptions: UPTEMPO_OPTIONS,
              countInMeasures: 2,
              audioTracksByTempo: buildTempoTracks((bpm) => [
                {
                  url: `./assets/audio/sop_bpm${bpm}.m4a`,
                  gain: 1.15,
                  startBeatOffset: 0,
                  bufferOffsetBeats: 0,
                  baseTempo: bpm
                },
                {
                  url: `./assets/audio/alt_bpm${bpm}.m4a`,
                  gain: 0.13,
                  startBeatOffset: -4,
                  bufferOffsetBeats: 14,
                  fadeInBeats: 4,
                  baseTempo: bpm
                },
                {
                  url: `./assets/audio/bas_bpm${bpm}.m4a`,
                  gain: 0.20,
                  startBeatOffset: 16,
                  bufferOffsetBeats: 0,
                  baseTempo: bpm
                }
              ]),
              instruction: 'Zaśpiewaj cały fragment szybciej z altem i basem w tle. Domyślne tempo to 70 BPM — możesz je zwiększyć aż do 100 BPM.'
            }
          ]
        },
        buildDrugaProbaSection('sop', 3, false),
        buildCalyPasazSection('sop', 4, false),
        {
          id: 'sop-sec-5',
          number: 5,
          title: 'Sekcja H',
          subtitle: 'Cała linia główna sopranu: „You will make a new sensation… Like a Pied Piper blowing… go, go, go!”',
          hasMoreComing: false,
          stations: [
            {
              id: 'sop-s5-e1',
              code: 'Ćwiczenie 5.1',
              number: 1,
              title: 'Melodia z tekstem — wolno',
              badge: 'turtle',
              badgeLabel: 'Wolno',
              type: 'rhythm-score',
              scoreUrl: ALL_A_K_SCORE,
              partSegments: SOP_SECTION_H_FULL_SEGMENTS,
              fadeInCue: SOP_FADE_BEFORE_H,
              playRhythmHits: false,
              playPitchedNotes: true,
              tempo: 50,
              tempoOptions: [40, 50, 60, 70],
              countInMeasures: 2,
              instruction: 'Zaśpiewaj całą sekcję H (obie zwrotki na głównej melodii sopranu) w wolnym tempie (50 BPM, regulacja 40–70 BPM). Podczas 2 taktów odliczania cicho narasta końcówka sekcji G w alcie („go, go, go!”).'
            },
            {
              id: 'sop-s5-e2',
              code: 'Ćwiczenie 5.2',
              number: 2,
              title: 'Melodia z tekstem — szybko',
              badge: 'rabbit',
              badgeLabel: 'Szybko',
              type: 'rhythm-score',
              scoreUrl: ALL_A_K_SCORE,
              partSegments: SOP_SECTION_H_FULL_SEGMENTS,
              fadeInCue: SOP_FADE_BEFORE_H,
              playRhythmHits: false,
              playPitchedNotes: true,
              tempo: 70,
              tempoOptions: UPTEMPO_OPTIONS,
              countInMeasures: 2,
              instruction: 'Zaśpiewaj całą sekcję H szybciej (domyślnie 70 BPM, regulacja 70–100 BPM) — obie części mają tę samą melodię, zmienia się tylko tekst.'
            },
            {
              id: 'sop-s5-e3',
              code: 'Ćwiczenie 5.3',
              number: 3,
              title: 'Szybko z cichymi altami w tle',
              badge: 'rabbit',
              badgeLabel: 'Szybko',
              mixBadge: 'Sopran + cichy Alt',
              type: 'rhythm-score',
              scoreUrl: ALL_A_K_SCORE,
              partSegments: SOP_SECTION_H_FULL_SEGMENTS,
              backgroundVoices: [
                {
                  partId: 'P4',
                  startMeasure: 55,
                  endMeasure: 72,
                  targetStartBeat: 0,
                  minGain: 0.06,
                  maxGain: 0.36,
                  fadeInEndBeat: 3.75,
                  steadyGain: 0.24
                }
              ],
              playRhythmHits: false,
              playPitchedNotes: true,
              tempo: 70,
              tempoOptions: UPTEMPO_OPTIONS,
              countInMeasures: 2,
              instruction: 'Zaśpiewaj całą sekcję H szybciej (70–100 BPM) z cichymi altami w tle — partia altu wchodzi już na odliczaniu i towarzyszy przez cały fragment.'
            }
          ]
        },
        {
          id: 'sop-sec-6',
          number: 6,
          title: 'Sekcja H — wysoki sopran',
          optional: true,
          optionalLabel: 'Opcjonalna',
          subtitle: 'Górny głos w drugiej części sekcji H: „Like a Pied Piper blowing… go, go, go!”',
          hasMoreComing: false,
          stations: [
            {
              id: 'sop-s6-e1',
              code: 'Wstęp 6.1',
              number: 1,
              title: 'Zanim spróbujemy',
              badge: 'sparkle',
              badgeLabel: 'Opcjonalna',
              type: 'slideshow',
              slides: [
                {
                  mascot: 'opera',
                  mascotAlt: 'Hantel w operowym hełmie',
                  anim: 'drama',
                  haloColor: 'rgba(244, 96, 85, 0.22)',
                  text: 'Ta część dochodzi do wysokiego G, na granicy skali sopranu'
                },
                {
                  mascot: 'stretch',
                  mascotAlt: 'Hantel rozciąga się przed rozśpiewką',
                  anim: 'bounce',
                  haloColor: 'rgba(28, 176, 246, 0.24)',
                  text: 'Spróbujmy czy uda się ją wyciągnąć po rozśpiewce'
                },
                {
                  mascot: 'tea',
                  mascotAlt: 'Hantel ze spokojem popija herbatę',
                  anim: 'float',
                  haloColor: 'rgba(20, 184, 166, 0.24)',
                  text: 'Ta część jest opcjonalna - jeśli okaże się za wysoko, poradzimy sobie też bez niej'
                }
              ]
            },
            {
              id: 'sop-s6-e2',
              code: 'Ćwiczenie 6.2',
              number: 2,
              title: 'Melodia z tekstem — wolno',
              badge: 'turtle',
              badgeLabel: 'Wolno',
              type: 'rhythm-score',
              scoreUrl: ALL_A_K_SCORE,
              partSegments: SOP_SECTION_H_TOP_SEGMENTS,
              fadeInCue: SOP_FADE_BEFORE_H2,
              playRhythmHits: false,
              playPitchedNotes: true,
              tempo: 50,
              tempoOptions: [40, 50, 60, 70],
              countInMeasures: 2,
              instruction: 'Górny głos sopranu w drugiej części sekcji H („Like a Pied Piper blowing…”) w wolnym tempie (50 BPM, regulacja 40–70 BPM). Podczas odliczania cicho słychać poprzednią frazę.'
            },
            {
              id: 'sop-s6-e3',
              code: 'Ćwiczenie 6.3',
              number: 3,
              title: 'Melodia z tekstem — szybko',
              badge: 'rabbit',
              badgeLabel: 'Szybko',
              type: 'rhythm-score',
              scoreUrl: ALL_A_K_SCORE,
              partSegments: SOP_SECTION_H_TOP_SEGMENTS,
              fadeInCue: SOP_FADE_BEFORE_H2,
              playRhythmHits: false,
              playPitchedNotes: true,
              tempo: 70,
              tempoOptions: UPTEMPO_OPTIONS,
              countInMeasures: 2,
              instruction: 'Górny głos sopranu w drugiej części sekcji H w szybszym tempie (70 BPM, regulacja 70–100 BPM).'
            },
            {
              id: 'sop-s6-e4',
              code: 'Ćwiczenie 6.4',
              number: 4,
              title: 'Szybko z dolnym sopranem i altem',
              badge: 'rabbit',
              badgeLabel: 'Szybko',
              mixBadge: 'Sopran 1 + Sopran 2 i Alt',
              type: 'rhythm-score',
              scoreUrl: ALL_A_K_SCORE,
              partSegments: SOP_SECTION_H_TOP_SEGMENTS,
              backgroundVoices: [
                {
                  partId: 'P3',
                  chordPick: 'bottom',
                  startMeasure: 63,
                  endMeasure: 72,
                  targetStartBeat: 0,
                  minGain: 0.06,
                  maxGain: 0.36,
                  fadeInEndBeat: 3.75,
                  steadyGain: 0.28
                },
                {
                  partId: 'P4',
                  startMeasure: 63,
                  endMeasure: 72,
                  targetStartBeat: 0,
                  minGain: 0.05,
                  maxGain: 0.28,
                  fadeInEndBeat: 3.75,
                  steadyGain: 0.20
                }
              ],
              playRhythmHits: false,
              playPitchedNotes: true,
              tempo: 70,
              tempoOptions: UPTEMPO_OPTIONS,
              countInMeasures: 2,
              instruction: 'Górny głos sopranu w drugiej części sekcji H (70–100 BPM) z cichym dolnym sopranem i altem w tle.'
            }
          ]
        },
        {
          id: 'sop-sec-7',
          number: 7,
          title: 'Sekcje I, J, K',
          subtitle: 'Dolny sopran: „Flip your wings and fly up high! … You can do it if you try! … Like a bird up in the sky!”',
          unlockAfterSections: ['sop-sec-5', 'sop-sec-6'],
          hasMoreComing: false,
          stations: [
            {
              id: 'sop-s7-e1',
              code: 'Ćwiczenie 7.1',
              number: 1,
              title: 'Melodia z tekstem — wolno',
              badge: 'turtle',
              badgeLabel: 'Wolno',
              type: 'rhythm-score',
              scoreUrl: ALL_A_K_SCORE,
              partSegments: SOP_SECTION_IJK_LOW_SEGMENTS,
              fadeInCue: FADE_BEFORE_I,
              playRhythmHits: false,
              playPitchedNotes: true,
              tempo: 50,
              tempoOptions: [40, 50, 60, 70],
              countInMeasures: 2,
              instruction: 'Zaśpiewaj sekcje I, J i K (dolny głos w sekcji K) jako jedną sekwencję w wolnym tempie (50 BPM, regulacja 40–70 BPM). Podczas odliczania cicho narasta końcówka sekcji H.'
            },
            {
              id: 'sop-s7-e2',
              code: 'Ćwiczenie 7.2',
              number: 2,
              title: 'Melodia z tekstem — szybko',
              badge: 'rabbit',
              badgeLabel: 'Szybko',
              type: 'rhythm-score',
              scoreUrl: ALL_A_K_SCORE,
              partSegments: SOP_SECTION_IJK_LOW_SEGMENTS,
              fadeInCue: FADE_BEFORE_I,
              playRhythmHits: false,
              playPitchedNotes: true,
              tempo: 70,
              tempoOptions: UPTEMPO_OPTIONS,
              countInMeasures: 2,
              instruction: 'Zaśpiewaj sekcje I, J i K szybciej (domyślnie 70 BPM, regulacja 70–100 BPM).'
            },
            {
              id: 'sop-s7-e3',
              code: 'Ćwiczenie 7.3',
              number: 3,
              title: 'Szybko z cichym altem w tle',
              badge: 'rabbit',
              badgeLabel: 'Szybko',
              mixBadge: 'Sopran + cichy Alt',
              type: 'rhythm-score',
              scoreUrl: ALL_A_K_SCORE,
              partSegments: SOP_SECTION_IJK_LOW_SEGMENTS,
              backgroundVoices: [
                {
                  partId: 'P4',
                  startMeasure: 71,
                  endMeasure: 96,
                  targetStartBeat: 0,
                  minGain: 0.06,
                  maxGain: 0.34,
                  fadeInEndBeat: 3.75,
                  steadyGain: 0.24
                }
              ],
              playRhythmHits: false,
              playPitchedNotes: true,
              tempo: 70,
              tempoOptions: UPTEMPO_OPTIONS,
              countInMeasures: 2,
              instruction: 'Zaśpiewaj sekcje I, J i K szybciej (70–100 BPM) z cichym altem w tle — w sekcji I śpiewacie razem, a w J i K sopran szybuje nad altem.'
            }
          ]
        },
        {
          id: 'sop-sec-8',
          number: 8,
          title: 'Sekcje I, J, K — wysoki sopran',
          optional: true,
          optionalLabel: 'Opcjonalna',
          subtitle: 'Powtarza I i J ze zwykłego sopranu, a w sekcji K wchodzi na górny głos (do wysokiego A5)',
          unlockAfterSections: ['sop-sec-5', 'sop-sec-6'],
          hasMoreComing: false,
          stations: [
            {
              id: 'sop-s8-e1',
              code: 'Ćwiczenie 8.1',
              number: 1,
              title: 'Melodia z tekstem — wolno',
              badge: 'turtle',
              badgeLabel: 'Wolno',
              type: 'rhythm-score',
              scoreUrl: ALL_A_K_SCORE,
              partSegments: SOP_SECTION_IJK_HIGH_SEGMENTS,
              fadeInCue: FADE_BEFORE_I,
              playRhythmHits: false,
              playPitchedNotes: true,
              tempo: 50,
              tempoOptions: [40, 50, 60, 70],
              countInMeasures: 2,
              instruction: 'Opcjonalna wersja wysokiego sopranu (50 BPM, regulacja 40–70 BPM): sekcje I i J śpiewasz tak samo jak zwykły sopran, a w sekcji K przechodzisz na górny głos aż do wysokiego A5 na „Fly”.'
            },
            {
              id: 'sop-s8-e2',
              code: 'Ćwiczenie 8.2',
              number: 2,
              title: 'Melodia z tekstem — szybko',
              badge: 'rabbit',
              badgeLabel: 'Szybko',
              type: 'rhythm-score',
              scoreUrl: ALL_A_K_SCORE,
              partSegments: SOP_SECTION_IJK_HIGH_SEGMENTS,
              fadeInCue: FADE_BEFORE_I,
              playRhythmHits: false,
              playPitchedNotes: true,
              tempo: 70,
              tempoOptions: UPTEMPO_OPTIONS,
              countInMeasures: 2,
              instruction: 'Zaśpiewaj sekcje I, J i K w wersji wysokiego sopranu szybciej (70–100 BPM).'
            },
            {
              id: 'sop-s8-e3',
              code: 'Ćwiczenie 8.3',
              number: 3,
              title: 'Szybko z dolnym sopranem i altem',
              badge: 'rabbit',
              badgeLabel: 'Szybko',
              mixBadge: 'Sopran 1 + Sopran 2 i Alt',
              type: 'rhythm-score',
              scoreUrl: ALL_A_K_SCORE,
              partSegments: SOP_SECTION_IJK_HIGH_SEGMENTS,
              backgroundVoices: [
                {
                  partId: 'P4',
                  startMeasure: 71,
                  endMeasure: 96,
                  targetStartBeat: 0,
                  minGain: 0.06,
                  maxGain: 0.30,
                  fadeInEndBeat: 3.75,
                  steadyGain: 0.22
                },
                {
                  partId: 'P3',
                  chordPick: 'bottom',
                  startMeasure: 89,
                  endMeasure: 96,
                  targetStartBeat: 36,
                  gain: 0.26
                }
              ],
              playRhythmHits: false,
              playPitchedNotes: true,
              tempo: 70,
              tempoOptions: UPTEMPO_OPTIONS,
              countInMeasures: 2,
              instruction: 'Zaśpiewaj sekcje I, J i K w wersji wysokiego sopranu (70–100 BPM) z cichym altem w tle oraz dolnym sopranem dołączającym przy rozdzieleniu głosów w sekcji K.'
            }
          ]
        },
        buildSectionL('sop', 9, {
          partId: 'P3',
          unlockAfterSections: ['sop-sec-7', 'sop-sec-8'],
          subtitle: 'Wokaliza „Du we du du…” (pierwsza wolta, bez repetycji)',
          fadeInCue: { partId: 'P3', chordPick: 'bottom', startMeasure: 95, endMeasure: 96, targetStartBeat: 0, minGain: 0.08, maxGain: 0.45 },
          withBgTitle: 'Szybko z Altem i Kontraltem',
          mixBadge: 'Sopran + Alt i Kontralt',
          backgroundVoices: [
            { partId: 'P4', startMeasure: 95, endMeasure: 104, targetStartBeat: 0, minGain: 0.06, maxGain: 0.34, fadeInEndBeat: 3.75, steadyGain: 0.24 },
            { partId: 'P5', startMeasure: 97, endMeasure: 104, targetStartBeat: 4, gain: 0.24 }
          ],
          withBgInstruction: 'Zaśpiewaj sekcję L szybciej (70–100 BPM) z cichym altem i kontraltem w tle — trzy głosy przeplatają się w szybkiej wokalizie.'
        }),
        {
          id: 'sop-sec-10',
          number: 10,
          title: 'Sekcje M, N, O',
          subtitle: 'Znany temat „Rhythm of life…” w a-moll — trzykrotnie z nowym zakończeniem na końcu O',
          unlockAfterSections: ['sop-sec-9'],
          hasMoreComing: false,
          stations: [
            {
              id: 'sop-s10-e1',
              code: 'Ćwiczenie 10.1',
              number: 1,
              title: 'Własny głos (M, N, O)',
              badge: 'rabbit',
              badgeLabel: '70 BPM',
              type: 'rhythm-score',
              scoreUrl: ALL_SCORE,
              partSegments: [
                { partId: 'P3', startMeasure: 105, endMeasure: 105, startBeatInFirst: 1.5, keyFifths: 0 },
                { partId: 'P3', startMeasure: 106, endMeasure: 113, rehearsal: 'M' },
                { partId: 'P3', startMeasure: 114, endMeasure: 121, rehearsal: 'N' },
                { partId: 'P3', startMeasure: 122, endMeasure: 130, rehearsal: 'O', endBeatInLast: 0.5, clearLastRehearsal: true }
              ],
              disablePassCollapse: true,
              emphasizeSyllableWords: ['rhythm'],
              playRhythmHits: false,
              playPitchedNotes: true,
              tempo: 70,
              tempoOptions: [60, 70, 80, 90, 100],
              countInMeasures: 1,
              instruction: 'Ten temat dobrze już znasz — teraz w a-moll i od razu w tempie 70 BPM (regulacja 60–100 BPM). Sopran prowadzi główną melodię przez wszystkie trzy sekcje (M, N, O). Na samym końcu O zamiast „And the” zaśpiewaj płynny łuk w górę na „beat!” (A4 → B4 → C5).'
            },
            {
              id: 'sop-s10-e2',
              code: 'Ćwiczenie 10.2',
              number: 2,
              title: 'Z Altem i Kontraltem',
              badge: 'rabbit',
              badgeLabel: '70 BPM',
              mixBadge: 'Sopran + Alt i Kontralt',
              type: 'rhythm-score',
              scoreUrl: ALL_SCORE,
              partSegments: [
                { partId: 'P3', startMeasure: 105, endMeasure: 105, startBeatInFirst: 1.5, keyFifths: 0 },
                { partId: 'P3', startMeasure: 106, endMeasure: 113, rehearsal: 'M' },
                { partId: 'P3', startMeasure: 114, endMeasure: 121, rehearsal: 'N' },
                { partId: 'P3', startMeasure: 122, endMeasure: 130, rehearsal: 'O', endBeatInLast: 0.5, clearLastRehearsal: true }
              ],
              backgroundVoices: [
                { partId: 'P4', startMeasure: 105, endMeasure: 130, startBeatInFirst: 1.5, endBeatInLast: 0.5, targetStartBeat: 2, gain: 0.24 },
                { partId: 'P5', startMeasure: 114, endMeasure: 130, endBeatInLast: 0.5, targetStartBeat: 20, gain: 0.24 }
              ],
              disablePassCollapse: true,
              emphasizeSyllableWords: ['rhythm'],
              playRhythmHits: false,
              playPitchedNotes: true,
              tempo: 70,
              tempoOptions: [60, 70, 80, 90, 100],
              countInMeasures: 1,
              instruction: 'Zaśpiewaj sekcje M, N i O z wyraźnie słyszalnym altem i kontraltem w tle (70–100 BPM): w M alt śpiewa razem z Tobą unisono, w N alt i kontralt wchodzą z „To feel that…”, a w O kontralt dodaje „Go, go, go!”.'
            },
            {
              id: 'sop-s10-e3',
              code: 'Ćwiczenie 10.3',
              number: 3,
              title: 'Różnica na końcu: N a O („beat!”)',
              badge: 'focus',
              badgeLabel: 'Szczegół',
              type: 'variant-compare',
              tempo: 70,
              countInMeasures: 2,
              variants: [
                {
                  id: 'sop-no-v1',
                  badge: 'Koniec N',
                  title: 'Koniec sekcji N — przejście dalej („And the”)',
                  captionHtml: 'powerful beat! And the…',
                  tempo: 70,
                  countInMeasures: 2,
                  pickupNotes: [
                    { beat: 2.00, step: 'G', alter: 1, octave: 4, durationBeats: 0.25, text: '', gainScale: 0.14 },
                    { beat: 2.25, step: 'G', alter: 1, octave: 4, durationBeats: 0.25, text: '', gainScale: 0.22 },
                    { beat: 2.50, step: 'G', alter: 1, octave: 4, durationBeats: 0.50, text: '', gainScale: 0.32 },
                    { beat: 3.00, step: 'G', alter: 1, octave: 4, durationBeats: 0.50, text: 'life', gainScale: 0.45 },
                    { beat: 3.50, step: 'F', alter: 1, octave: 4, durationBeats: 0.25, text: 'is', gainScale: 0.56 },
                    { beat: 3.75, step: 'G', alter: 1, octave: 4, durationBeats: 0.25, text: 'a', gainScale: 0.68 }
                  ],
                  focusScore: {
                    divisions: 4,
                    beatsPerMeasure: 2,
                    beatType: 4,
                    keyFifths: 0,
                    pxPerBeat: 148,
                    notes: [
                      { step: 'G', alter: 1, octave: 4, accidental: 'sharp', duration: 1, type: '16th', beams: { 1: 'begin', 2: 'begin' }, lyric: { text: 'pow', syllabic: 'begin' } },
                      { step: 'A', alter: 0, octave: 4, duration: 1, type: '16th', beams: { 1: 'continue', 2: 'end' }, lyric: { text: 'er', syllabic: 'middle' } },
                      { step: 'A', alter: 0, octave: 4, duration: 2, type: 'eighth', beams: { 1: 'end' }, lyric: { text: 'ful', syllabic: 'end' } },
                      { step: 'A', alter: 0, octave: 4, duration: 2, type: 'eighth', beams: { 1: 'begin' }, lyric: { text: 'beat!', syllabic: 'single' } },
                      { step: 'A', alter: 0, octave: 4, duration: 1, type: '16th', beams: { 1: 'continue', 2: 'begin' }, lyric: { text: 'And', syllabic: 'single' } },
                      { step: 'B', alter: 0, octave: 4, duration: 1, type: '16th', beams: { 1: 'end', 2: 'end' }, lyric: { text: 'the', syllabic: 'single' } }
                    ]
                  }
                },
                {
                  id: 'sop-no-v2',
                  badge: 'Koniec O',
                  title: 'Koniec sekcji O — wznoszący łuk w górę (A4 → B4 → C5)',
                  captionHtml: 'powerful bea<strong>aaat!</strong> (w górę A→B→C)',
                  tempo: 70,
                  countInMeasures: 2,
                  pickupNotes: [
                    { beat: 2.00, step: 'G', alter: 1, octave: 4, durationBeats: 0.25, text: '', gainScale: 0.14 },
                    { beat: 2.25, step: 'G', alter: 1, octave: 4, durationBeats: 0.25, text: '', gainScale: 0.22 },
                    { beat: 2.50, step: 'G', alter: 1, octave: 4, durationBeats: 0.50, text: '', gainScale: 0.32 },
                    { beat: 3.00, step: 'G', alter: 1, octave: 4, durationBeats: 0.50, text: 'life', gainScale: 0.45 },
                    { beat: 3.50, step: 'F', alter: 1, octave: 4, durationBeats: 0.25, text: 'is', gainScale: 0.56 },
                    { beat: 3.75, step: 'G', alter: 1, octave: 4, durationBeats: 0.25, text: 'a', gainScale: 0.68 }
                  ],
                  focusScore: {
                    divisions: 4,
                    beatsPerMeasure: 2,
                    beatType: 4,
                    keyFifths: 0,
                    pxPerBeat: 120,
                    measures: [
                      {
                        number: 129,
                        notes: [
                          { step: 'G', alter: 1, octave: 4, accidental: 'sharp', duration: 1, type: '16th', beams: { 1: 'begin', 2: 'begin' }, lyric: { text: 'pow', syllabic: 'begin' } },
                          { step: 'A', alter: 0, octave: 4, duration: 1, type: '16th', beams: { 1: 'continue', 2: 'end' }, lyric: { text: 'er', syllabic: 'middle' } },
                          { step: 'A', alter: 0, octave: 4, duration: 2, type: 'eighth', beams: { 1: 'end' }, lyric: { text: 'ful', syllabic: 'end' } },
                          { step: 'A', alter: 0, octave: 4, duration: 2, type: 'eighth', beams: { 1: 'begin' }, slurs: ['start'], lyric: { text: 'bea', syllabic: 'begin' } },
                          { step: 'B', alter: 0, octave: 4, duration: 2, type: 'eighth', beams: { 1: 'end' }, gainScale: 1.5, accentText: true, lyric: { text: 'aa', syllabic: 'middle' } }
                        ]
                      },
                      {
                        number: 130,
                        notes: [
                          { step: 'C', alter: 0, octave: 5, duration: 2, type: 'eighth', slurs: ['stop'], gainScale: 1.75, accentText: true, lyric: { text: 'at!', syllabic: 'end' } },
                          { isRest: true, duration: 2, type: 'eighth' },
                          { isRest: true, duration: 4, type: 'quarter' }
                        ]
                      }
                    ]
                  }
                }
              ],
              instruction: 'Sekcje N i O brzmią w sopranie identycznie aż do samego końca! Porównaj zakończenie na „powerful beat!” (70 BPM): w N śpiewasz przedtakt „And the” do kolejnej zwrotki, a w O zamiast „And the” prowadzisz płynny łuk w górę A4 → B4 → C5.'
            }
          ]
        },
        {
          id: 'sop-sec-11',
          number: 11,
          title: 'Sekcja P',
          subtitle: 'Wejście od ostatniego „Yes! The rhythm…” po łuku w górę i nagłe urwanie na „in your…”',
          unlockAfterSections: ['sop-sec-10'],
          hasMoreComing: false,
          stations: [
            {
              id: 'sop-s11-e1',
              code: 'Ćwiczenie 11.1',
              number: 1,
              title: 'Melodia z tekstem — wolno',
              badge: 'turtle',
              badgeLabel: 'Wolno',
              type: 'rhythm-score',
              scoreUrl: ALL_SCORE,
              partSegments: [
                { partId: 'P3', startMeasure: 127, endMeasure: 129, startBeatInFirst: 1.5 },
                { partId: 'P3', startMeasure: 130, endMeasure: 137, rehearsal: 'P' }
              ],
              disablePassCollapse: true,
              emphasizeSyllableWords: ['rhythm'],
              playRhythmHits: false,
              playPitchedNotes: true,
              tempo: 50,
              tempoOptions: [40, 50, 60, 70],
              countInMeasures: 1,
              instruction: 'Ćwiczenie wejścia w sekcję P w wolnym tempie (50 BPM, regulacja 40–70 BPM). Zaczynasz od przedtaktu „Yes! The rhythm of life is a powerful beat!”, przechodzisz po łuku A4 → B4 → C5 na wysokie „To feel the rhythm of life!” (E5–F5) i na końcu nagle urywasz frazę ósemkami na „tingle in your…”.'
            },
            {
              id: 'sop-s11-e2',
              code: 'Ćwiczenie 11.2',
              number: 2,
              title: 'Melodia z tekstem — szybko',
              badge: 'rabbit',
              badgeLabel: 'Szybko',
              type: 'rhythm-score',
              scoreUrl: ALL_SCORE,
              partSegments: [
                { partId: 'P3', startMeasure: 127, endMeasure: 129, startBeatInFirst: 1.5 },
                { partId: 'P3', startMeasure: 130, endMeasure: 137, rehearsal: 'P' }
              ],
              disablePassCollapse: true,
              emphasizeSyllableWords: ['rhythm'],
              playRhythmHits: false,
              playPitchedNotes: true,
              tempo: 70,
              tempoOptions: [60, 70, 80, 90, 100],
              countInMeasures: 1,
              instruction: 'Zaśpiewaj wejście i całą sekcję P w docelowym tempie (domyślnie 70 BPM, regulacja 60–100 BPM) — pilnuj pewnego wejścia w górę na P i urwania tekstu na „your…”.'
            },
            {
              id: 'sop-s11-e3',
              code: 'Ćwiczenie 11.3',
              number: 3,
              title: 'Szybko z Altem i Kontraltem',
              badge: 'rabbit',
              badgeLabel: 'Szybko',
              mixBadge: 'Sopran + Alt i Kontralt',
              type: 'rhythm-score',
              scoreUrl: ALL_SCORE,
              partSegments: [
                { partId: 'P3', startMeasure: 127, endMeasure: 129, startBeatInFirst: 1.5 },
                { partId: 'P3', startMeasure: 130, endMeasure: 137, rehearsal: 'P' }
              ],
              backgroundVoices: [
                { partId: 'P4', startMeasure: 127, endMeasure: 137, targetStartBeat: 2, minGain: 0.06, maxGain: 0.30, fadeInEndBeat: 3.75, steadyGain: 0.24 },
                { partId: 'P5', startMeasure: 127, endMeasure: 137, targetStartBeat: 2, minGain: 0.06, maxGain: 0.30, fadeInEndBeat: 3.75, steadyGain: 0.24 }
              ],
              disablePassCollapse: true,
              emphasizeSyllableWords: ['rhythm'],
              playRhythmHits: false,
              playPitchedNotes: true,
              tempo: 70,
              tempoOptions: [60, 70, 80, 90, 100],
              countInMeasures: 1,
              instruction: 'Zaśpiewaj wejście i sekcję P (70–100 BPM) z altem i kontraltem w tle — wszystkie trzy głosy łączą się na akordzie w P i razem urywają frazę na „your…”.'
            }
          ]
        },
        {
          id: 'sop-sec-12',
          number: 12,
          title: 'Sekcje Q i R (Finał)',
          subtitle: '„Spread the wing…” → „Yes! We’ve got the rhythm of life!” (dolny sopran D5/C♯5), perkusyjne „Yeah!” (×) i „Life!”',
          unlockAfterSections: ['sop-sec-11'],
          hasMoreComing: false,
          stations: [
            {
              id: 'sop-s12-e1',
              code: 'Ćwiczenie 12.1',
              number: 1,
              title: 'Melodia z tekstem — wolno',
              badge: 'turtle',
              badgeLabel: 'Wolno',
              type: 'rhythm-score',
              scoreUrl: ALL_SCORE,
              partSegments: [
                { partId: 'P3', startMeasure: 138, endMeasure: 143, rehearsal: 'Q' },
                { partId: 'P3', startMeasure: 144, endMeasure: 152, rehearsal: 'R', chordPick: 'bottom' }
              ],
              fadeInCue: { partId: 'P3', startMeasure: 136, endMeasure: 137, targetStartBeat: 0, minGain: 0.08, maxGain: 0.42 },
              disablePassCollapse: true,
              emphasizeSyllableWords: ['rhythm'],
              playRhythmHits: false,
              playPitchedNotes: true,
              tempo: 50,
              tempoOptions: [40, 50, 60, 70],
              countInMeasures: 2,
              instruction: 'Finał utworu w wolnym tempie (50 BPM, regulacja 40–70 BPM; główna/dolna partia sopranu w R). Trzy nuty z krzyżykiem (×) na „Yeah!” to czysto perkusyjne okrzyki (sygnalizowane perkusyjnym bzyczkiem!), a finałowe „Life!” trzymasz przez 2 pełne takty.'
            },
            {
              id: 'sop-s12-e2',
              code: 'Ćwiczenie 12.2',
              number: 2,
              title: 'Melodia z tekstem — szybko',
              badge: 'rabbit',
              badgeLabel: 'Szybko',
              type: 'rhythm-score',
              scoreUrl: ALL_SCORE,
              partSegments: [
                { partId: 'P3', startMeasure: 138, endMeasure: 143, rehearsal: 'Q' },
                { partId: 'P3', startMeasure: 144, endMeasure: 152, rehearsal: 'R', chordPick: 'bottom' }
              ],
              fadeInCue: { partId: 'P3', startMeasure: 136, endMeasure: 137, targetStartBeat: 0, minGain: 0.08, maxGain: 0.42 },
              disablePassCollapse: true,
              emphasizeSyllableWords: ['rhythm'],
              playRhythmHits: false,
              playPitchedNotes: true,
              tempo: 70,
              tempoOptions: [60, 70, 80, 90, 100],
              countInMeasures: 2,
              instruction: 'Zaśpiewaj finałowe sekcje Q i R w docelowym tempie (domyślnie 70 BPM, regulacja 60–100 BPM) z trzema energicznymi, perkusyjnymi okrzykami „Yeah!” (×).'
            },
            {
              id: 'sop-s12-e3',
              code: 'Ćwiczenie 12.3',
              number: 3,
              title: 'Szybko z innymi głosami',
              badge: 'rabbit',
              badgeLabel: 'Szybko',
              mixBadge: 'Sopran + Sopran 1, Alt i Kontralt',
              type: 'rhythm-score',
              scoreUrl: ALL_SCORE,
              partSegments: [
                { partId: 'P3', startMeasure: 138, endMeasure: 143, rehearsal: 'Q' },
                { partId: 'P3', startMeasure: 144, endMeasure: 152, rehearsal: 'R', chordPick: 'bottom' }
              ],
              backgroundVoices: [
                { partId: 'P3', chordPick: 'top', startMeasure: 144, endMeasure: 152, targetStartBeat: 16, gain: 0.24 },
                { partId: 'P4', startMeasure: 136, endMeasure: 152, targetStartBeat: 0, minGain: 0.06, maxGain: 0.30, fadeInEndBeat: 3.75, steadyGain: 0.24 },
                { partId: 'P5', startMeasure: 136, endMeasure: 152, targetStartBeat: 0, minGain: 0.06, maxGain: 0.30, fadeInEndBeat: 3.75, steadyGain: 0.24 }
              ],
              disablePassCollapse: true,
              emphasizeSyllableWords: ['rhythm'],
              playRhythmHits: false,
              playPitchedNotes: true,
              tempo: 70,
              tempoOptions: [60, 70, 80, 90, 100],
              countInMeasures: 2,
              instruction: 'Zaśpiewaj finałowe sekcje Q i R (70–100 BPM) z górnym sopranem, altem i kontraltem w tle — wszystkie głosy łączą się na perkusyjnych „Yeah!” i finałowym akordzie „Life!”.'
            }
          ]
        },
        {
          id: 'sop-sec-13',
          number: 13,
          title: 'Sekcje Q i R — wysoki sopran',
          optional: true,
          optionalLabel: 'Opcjonalna',
          subtitle: 'Górny głos sopranu w finale R (F5/E5) z perkusyjnymi okrzykami „Yeah!” (×) i finałowym „Life!” na F5',
          unlockAfterSections: ['sop-sec-11'],
          hasMoreComing: false,
          stations: [
            {
              id: 'sop-s13-e1',
              code: 'Ćwiczenie 13.1',
              number: 1,
              title: 'Melodia z tekstem — wolno',
              badge: 'turtle',
              badgeLabel: 'Wolno',
              type: 'rhythm-score',
              scoreUrl: ALL_SCORE,
              partSegments: [
                { partId: 'P3', startMeasure: 138, endMeasure: 143, rehearsal: 'Q' },
                { partId: 'P3', startMeasure: 144, endMeasure: 152, rehearsal: 'R', chordPick: 'top' }
              ],
              fadeInCue: { partId: 'P3', startMeasure: 136, endMeasure: 137, targetStartBeat: 0, minGain: 0.08, maxGain: 0.42 },
              disablePassCollapse: true,
              emphasizeSyllableWords: ['rhythm'],
              playRhythmHits: false,
              playPitchedNotes: true,
              tempo: 50,
              tempoOptions: [40, 50, 60, 70],
              countInMeasures: 2,
              instruction: 'Opcjonalny górny sopran w finale (50 BPM, regulacja 40–70 BPM): w R śpiewasz górny głos (F5/E5), trzy perkusyjne okrzyki „Yeah!” (×) i finałowe „Life!” na F5.'
            },
            {
              id: 'sop-s13-e2',
              code: 'Ćwiczenie 13.2',
              number: 2,
              title: 'Melodia z tekstem — szybko',
              badge: 'rabbit',
              badgeLabel: 'Szybko',
              type: 'rhythm-score',
              scoreUrl: ALL_SCORE,
              partSegments: [
                { partId: 'P3', startMeasure: 138, endMeasure: 143, rehearsal: 'Q' },
                { partId: 'P3', startMeasure: 144, endMeasure: 152, rehearsal: 'R', chordPick: 'top' }
              ],
              fadeInCue: { partId: 'P3', startMeasure: 136, endMeasure: 137, targetStartBeat: 0, minGain: 0.08, maxGain: 0.42 },
              disablePassCollapse: true,
              emphasizeSyllableWords: ['rhythm'],
              playRhythmHits: false,
              playPitchedNotes: true,
              tempo: 70,
              tempoOptions: [60, 70, 80, 90, 100],
              countInMeasures: 2,
              instruction: 'Zaśpiewaj górny głos w sekcjach Q i R w docelowym tempie (70–100 BPM).'
            },
            {
              id: 'sop-s13-e3',
              code: 'Ćwiczenie 13.3',
              number: 3,
              title: 'Szybko z innymi głosami',
              badge: 'rabbit',
              badgeLabel: 'Szybko',
              mixBadge: 'Sopran 1 + Sopran 2, Alt i Kontralt',
              type: 'rhythm-score',
              scoreUrl: ALL_SCORE,
              partSegments: [
                { partId: 'P3', startMeasure: 138, endMeasure: 143, rehearsal: 'Q' },
                { partId: 'P3', startMeasure: 144, endMeasure: 152, rehearsal: 'R', chordPick: 'top' }
              ],
              backgroundVoices: [
                { partId: 'P3', chordPick: 'bottom', startMeasure: 144, endMeasure: 152, targetStartBeat: 16, gain: 0.25 },
                { partId: 'P4', startMeasure: 136, endMeasure: 152, targetStartBeat: 0, minGain: 0.06, maxGain: 0.30, fadeInEndBeat: 3.75, steadyGain: 0.22 },
                { partId: 'P5', startMeasure: 136, endMeasure: 152, targetStartBeat: 0, minGain: 0.06, maxGain: 0.30, fadeInEndBeat: 3.75, steadyGain: 0.22 }
              ],
              disablePassCollapse: true,
              emphasizeSyllableWords: ['rhythm'],
              playRhythmHits: false,
              playPitchedNotes: true,
              tempo: 70,
              tempoOptions: [60, 70, 80, 90, 100],
              countInMeasures: 2,
              instruction: 'Zaśpiewaj górny sopran w sekcjach Q i R (70–100 BPM) z dolnym sopranem, altem i kontraltem w tle.'
            }
          ]
        },
        {
          id: 'sop-sec-full',
          number: null,
          unnumbered: true,
          eyebrowLabel: 'CAŁY UTWÓR',
          title: 'Cały utwór (A–R)',
          subtitle: 'Kompletny utwór od początku do finału (A–R) — główna wersja sopranu oraz opcjonalny wysoki sopran',
          hasMoreComing: false,
          branches: [
            { id: 'full-low', label: 'Sopran', themeClass: 'path-branch--b' },
            { id: 'full-high', label: 'Wysoki (opcj.)', themeClass: 'path-branch--optional', optional: true }
          ],
          stations: [
            {
              id: 'sop-full-low',
              hashSlug: 'caly',
              code: 'Cały utwór · A–R',
              number: 1,
              branch: 'full-low',
              branchNumber: 1,
              title: 'Całość — Sopran',
              badge: 'rabbit',
              badgeLabel: '70 BPM',
              mixBadge: 'Sopran + inne głosy',
              entryVoiceLabel: 'Sopran',
              type: 'rhythm-score',
              scoreUrl: ALL_SCORE,
              partSegments: [
                { partId: 'P3', startMeasure: 1, endMeasure: 104, chordPick: 'bottom' },
                { partId: 'P3', startMeasure: 97, endMeasure: 103, rehearsal: 'L2', chordPick: 'bottom' },
                { partId: 'P3', startMeasure: 105, endMeasure: 152, chordPick: 'bottom' }
              ],
              copyRehearsalsFromP1: true,
              disablePassCollapse: true,
              fullSongMode: true,
              highlightEntries: true,
              emphasizeSyllableWords: ['rhythm'],
              measureCues: [
                { measure: 1, label: 'Solo 1', tone: 'other' },
                { measure: 8, label: '+ Solo 2', tone: 'other' },
                { measure: 17, label: 'Alt (pauza)', tone: 'other' },
                { measure: 25, label: 'WCHODZI SOPRAN!', tone: 'entry' },
                { measure: 33, label: '+ Kontralt', tone: 'other' },
                { measure: 41, label: 'Solo 2 (pauza)', tone: 'other' },
                { measure: 45, label: '+ Solo 1', tone: 'other' },
                { measure: 49, label: 'WCHODZI SOPRAN!', tone: 'entry' },
                { measure: 57, label: 'Melodia (H)', tone: 'other' },
                { measure: 73, label: 'Sopran + Alt', tone: 'other' },
                { measure: 81, label: '+ Harmonia', tone: 'other' },
                { measure: 97, label: '+ Kontralt (L)', tone: 'other' },
                { measure: 113, label: 'Sekcja M (unisono)', tone: 'other' },
                { measure: 121, label: '+ Kontralt (N)', tone: 'other' },
                { measure: 129, label: 'Sekcja O (Go, go!)', tone: 'other' },
                { measure: 137, label: 'Sekcja P (To feel…)', tone: 'other' },
                { measure: 145, label: 'Sekcja Q (Spread…)', tone: 'other' },
                { measure: 151, label: 'FINAŁ R (Yeah!)', tone: 'entry' }
              ],
              liveVoiceCues: [
                { fromMeasure: 1, label: 'Solo 1 (Sekcja A)' },
                { fromMeasure: 8, label: 'Solo 1 i Solo 2 (Sekcja B)' },
                { fromMeasure: 17, label: 'Alt solo (Sekcja C)' },
                { fromMeasure: 25, label: 'Sekcja D · Sopran + Alt' },
                { fromMeasure: 33, label: 'Sekcja E · Sopran + Alt + Kontralt' },
                { fromMeasure: 41, label: 'Solo 2 (Sekcja F)' },
                { fromMeasure: 45, label: 'Solo 1 (Sekcja F)' },
                { fromMeasure: 49, label: 'Sekcja G · szybki pasaż' },
                { fromMeasure: 57, label: 'Sekcja H · melodia nad Altem' },
                { fromMeasure: 73, label: 'Sekcja I · Sopran + Alt unisono' },
                { fromMeasure: 81, label: 'Sekcja J · Sopran nad Altem' },
                { fromMeasure: 89, label: 'Sekcja K · dolny Sopran + Alt' },
                { fromMeasure: 97, label: 'Sekcja L · Sopran + Alt + Kontralt' },
                { fromMeasure: 105, label: 'Sekcja L (powtórzenie, 2. wolta) · Sopran + Alt + Kontralt' },
                { fromMeasure: 113, label: 'Sekcja M · Sopran + Alt unisono (a-moll)' },
                { fromMeasure: 121, label: 'Sekcja N · Sopran nad Altem i Kontraltem' },
                { fromMeasure: 129, label: 'Sekcja O · Sopran + Alt + Kontralt („Go, go, go!”)' },
                { fromMeasure: 137, label: 'Sekcja P · 3 głosy razem („To feel the… in your…”)' },
                { fromMeasure: 145, label: 'Sekcja Q · „Spread the wing…”' },
                { fromMeasure: 151, label: 'Sekcja R · Finał („Yes! … Yeah! Yeah! Yeah! Life!”)' }
              ],
              restCues: [
                { label: 'Sekcje A–C · Grają Soliści i Alt — zaraz wchodzi Sopran', badge: 'PAUZA 24 t.' },
                { label: 'Sekcja F · Grają Solo 2 i Solo 1 — zaraz wchodzi Sopran', badge: 'PAUZA 8 t.' }
              ],
              backgroundVoices: [
                { partId: 'P1', startMeasure: 1, endMeasure: 104, targetStartBeat: 4, gain: 0.34 },
                { partId: 'P2', startMeasure: 1, endMeasure: 104, targetStartBeat: 4, gain: 0.34 },
                { partId: 'P4', startMeasure: 1, endMeasure: 104, targetStartBeat: 4, gain: 0.24 },
                { partId: 'P5', startMeasure: 1, endMeasure: 104, targetStartBeat: 4, gain: 0.24 },
                { partId: 'P4', startMeasure: 97, endMeasure: 103, targetStartBeat: 212, gain: 0.24 },
                { partId: 'P5', startMeasure: 97, endMeasure: 103, targetStartBeat: 212, gain: 0.24 },
                { partId: 'P4', startMeasure: 105, endMeasure: 152, targetStartBeat: 226, gain: 0.24 },
                { partId: 'P5', startMeasure: 105, endMeasure: 152, targetStartBeat: 226, gain: 0.24 },
                { partId: 'P3', chordPick: 'top', startMeasure: 144, endMeasure: 152, targetStartBeat: 304, gain: 0.22 }
              ],
              playRhythmHits: false,
              playPitchedNotes: true,
              tempo: 70,
              tempoOptions: [50, 60, 70, 80, 90, 100],
              countInMeasures: 2,
              instruction: 'Zaśpiewaj kompletny utwór od sekcji A aż do finału R w głównej (dolnej) partii sopranu (70 BPM, regulacja 50–100 BPM). Pozostałe głosy brzmią ciszej w tle.'
            },
            {
              id: 'sop-full-high',
              hashSlug: 'caly-wysoki',
              code: 'Opcjonalnie · A–R',
              number: 2,
              branch: 'full-high',
              branchNumber: 1,
              optionalSmall: true,
              title: 'Wysoki sopran',
              badge: 'rabbit',
              badgeLabel: '70 BPM',
              mixBadge: 'Sopran 1 + inne głosy',
              entryVoiceLabel: 'Sopran',
              type: 'rhythm-score',
              scoreUrl: ALL_SCORE,
              partSegments: [
                { partId: 'P3', startMeasure: 1, endMeasure: 104, chordPick: 'top' },
                { partId: 'P3', startMeasure: 97, endMeasure: 103, rehearsal: 'L2', chordPick: 'top' },
                { partId: 'P3', startMeasure: 105, endMeasure: 152, chordPick: 'top' }
              ],
              copyRehearsalsFromP1: true,
              disablePassCollapse: true,
              fullSongMode: true,
              highlightEntries: true,
              emphasizeSyllableWords: ['rhythm'],
              measureCues: [
                { measure: 1, label: 'Solo 1', tone: 'other' },
                { measure: 8, label: '+ Solo 2', tone: 'other' },
                { measure: 17, label: 'Alt (pauza)', tone: 'other' },
                { measure: 25, label: 'WCHODZI SOPRAN!', tone: 'entry' },
                { measure: 33, label: '+ Kontralt', tone: 'other' },
                { measure: 41, label: 'Solo 2 (pauza)', tone: 'other' },
                { measure: 45, label: '+ Solo 1', tone: 'other' },
                { measure: 49, label: 'WCHODZI SOPRAN!', tone: 'entry' },
                { measure: 57, label: 'Melodia (H)', tone: 'other' },
                { measure: 65, label: 'Górny głos (G5)', tone: 'entry' },
                { measure: 73, label: 'Sopran + Alt', tone: 'other' },
                { measure: 89, label: 'Górny głos (A5)', tone: 'entry' },
                { measure: 97, label: '+ Kontralt (L)', tone: 'other' },
                { measure: 113, label: 'Sekcja M (unisono)', tone: 'other' },
                { measure: 121, label: '+ Kontralt (N)', tone: 'other' },
                { measure: 129, label: 'Sekcja O (Go, go!)', tone: 'other' },
                { measure: 137, label: 'Sekcja P (To feel…)', tone: 'other' },
                { measure: 145, label: 'Sekcja Q (Spread…)', tone: 'other' },
                { measure: 151, label: 'FINAŁ R (F5, Yeah!)', tone: 'entry' }
              ],
              liveVoiceCues: [
                { fromMeasure: 1, label: 'Solo 1 (Sekcja A)' },
                { fromMeasure: 8, label: 'Solo 1 i Solo 2 (Sekcja B)' },
                { fromMeasure: 17, label: 'Alt solo (Sekcja C)' },
                { fromMeasure: 25, label: 'Sekcja D · Sopran + Alt' },
                { fromMeasure: 33, label: 'Sekcja E · Sopran + Alt + Kontralt' },
                { fromMeasure: 41, label: 'Solo 2 (Sekcja F)' },
                { fromMeasure: 45, label: 'Solo 1 (Sekcja F)' },
                { fromMeasure: 49, label: 'Sekcja G · szybki pasaż' },
                { fromMeasure: 57, label: 'Sekcja H · melodia nad Altem' },
                { fromMeasure: 65, label: 'Sekcja H · wysoki sopran (do G5)' },
                { fromMeasure: 73, label: 'Sekcja I · Sopran + Alt unisono' },
                { fromMeasure: 81, label: 'Sekcja J · Sopran nad Altem' },
                { fromMeasure: 89, label: 'Sekcja K · wysoki sopran (do A5)' },
                { fromMeasure: 97, label: 'Sekcja L · Sopran + Alt + Kontralt' },
                { fromMeasure: 105, label: 'Sekcja L (powtórzenie, 2. wolta) · Sopran + Alt + Kontralt' },
                { fromMeasure: 113, label: 'Sekcja M · Sopran + Alt unisono (a-moll)' },
                { fromMeasure: 121, label: 'Sekcja N · Sopran nad Altem i Kontraltem' },
                { fromMeasure: 129, label: 'Sekcja O · Sopran + Alt + Kontralt („Go, go, go!”)' },
                { fromMeasure: 137, label: 'Sekcja P · 3 głosy razem („To feel the… in your…”)' },
                { fromMeasure: 145, label: 'Sekcja Q · „Spread the wing…”' },
                { fromMeasure: 151, label: 'Sekcja R · Finał, górny sopran (F5)' }
              ],
              restCues: [
                { label: 'Sekcje A–C · Grają Soliści i Alt — zaraz wchodzi Sopran', badge: 'PAUZA 24 t.' },
                { label: 'Sekcja F · Grają Solo 2 i Solo 1 — zaraz wchodzi Sopran', badge: 'PAUZA 8 t.' }
              ],
              backgroundVoices: [
                { partId: 'P1', startMeasure: 1, endMeasure: 104, targetStartBeat: 4, gain: 0.34 },
                { partId: 'P2', startMeasure: 1, endMeasure: 104, targetStartBeat: 4, gain: 0.34 },
                { partId: 'P4', startMeasure: 1, endMeasure: 104, targetStartBeat: 4, gain: 0.24 },
                { partId: 'P5', startMeasure: 1, endMeasure: 104, targetStartBeat: 4, gain: 0.24 },
                { partId: 'P3', chordPick: 'bottom', startMeasure: 65, endMeasure: 72, targetStartBeat: 132, gain: 0.25 },
                { partId: 'P3', chordPick: 'bottom', startMeasure: 89, endMeasure: 96, targetStartBeat: 180, gain: 0.25 },
                { partId: 'P4', startMeasure: 97, endMeasure: 103, targetStartBeat: 212, gain: 0.24 },
                { partId: 'P5', startMeasure: 97, endMeasure: 103, targetStartBeat: 212, gain: 0.24 },
                { partId: 'P4', startMeasure: 105, endMeasure: 152, targetStartBeat: 226, gain: 0.24 },
                { partId: 'P5', startMeasure: 105, endMeasure: 152, targetStartBeat: 226, gain: 0.24 },
                { partId: 'P3', chordPick: 'bottom', startMeasure: 144, endMeasure: 152, targetStartBeat: 304, gain: 0.25 }
              ],
              playRhythmHits: false,
              playPitchedNotes: true,
              tempo: 70,
              tempoOptions: [50, 60, 70, 80, 90, 100],
              countInMeasures: 2,
              instruction: 'Opcjonalna wersja kompletnego utworu (A–R) z wysokim sopranem w drugiej połowie sekcji H (do G5), w sekcji K (do A5) oraz w finale R (F5). Domyślne tempo 70 BPM (regulacja 50–100 BPM).'
            }
          ]
        }
      ]
    },

    kontralt: {
      id: 'kontralt',
      name: 'Kontralt',
      themeClass: 'theme-kontralt',
      description: 'Ciepły niski głos żeński — „Go, go, go!” w sekcji E',
      comingSoon: false,
      sections: [
        {
          id: 'kontralt-sec-1',
          number: 1,
          title: 'Sekcja E: „Go, go, go!”',
          subtitle: 'Melodia z sekcji B przeniesiona niżej do f-moll (skala E♭3–B♭3)',
          hasMoreComing: false,
          stations: [
            {
              id: 'kontralt-s1-e1',
              code: 'Ćwiczenie 1.1',
              number: 1,
              title: 'Melodia z tekstem',
              badge: 'metronome',
              badgeLabel: '50 / 80 BPM',
              type: 'subpart-score',
              scoreUrl: KONTRALT_SCORE,
              partId: 'P5',
              measureRange: { startMeasure: 33, endMeasure: 40 },
              fadeInCue: KONTRALT_FADE_BEFORE_E,
              playRhythmHits: false,
              playPitchedNotes: true,
              countInMeasures: 2,
              tempo: 50,
              subparts: [
                { mode: 'play', bpm: 50 },
                { mode: 'play', bpm: 80 }
              ],
              instruction: 'Zaśpiewaj partię kontraltu w sekcji E z tekstem: „Go, go, go! Tell them ev’rything you know!” (50 i 80 BPM) — końcówka idzie w górę jak w sekcji B, unikając najniższych dźwięków basu.'
            },
            {
              id: 'kontralt-s1-e2',
              code: 'Ćwiczenie 1.2',
              number: 2,
              title: 'Z Altem i Sopranem w tle',
              badge: 'rabbit',
              badgeLabel: '70 / 90 BPM',
              mixBadge: 'Kontralt + cichy Alt i Sopran',
              type: 'subpart-score',
              scoreUrl: KONTRALT_SCORE,
              partId: 'P5',
              measureRange: { startMeasure: 33, endMeasure: 40 },
              backgroundVoices: [
                {
                  partId: 'P4',
                  startMeasure: 31,
                  endMeasure: 40,
                  targetStartBeat: 0,
                  minGain: 0.06,
                  maxGain: 0.35,
                  fadeInEndBeat: 3.75,
                  steadyGain: 0.24
                },
                {
                  partId: 'P3',
                  startMeasure: 31,
                  endMeasure: 40,
                  targetStartBeat: 0,
                  minGain: 0.05,
                  maxGain: 0.30,
                  fadeInEndBeat: 3.75,
                  steadyGain: 0.22
                }
              ],
              playRhythmHits: false,
              playPitchedNotes: true,
              countInMeasures: 2,
              tempo: 70,
              subparts: [
                { mode: 'play', bpm: 70 },
                { mode: 'play', bpm: 90 }
              ],
              instruction: 'Po 2 pustych taktach zaśpiewaj partię kontraltu w sekcji E (70 i 90 BPM) — w tle usłyszysz ciszej alt i sopran wchodzące już na odliczaniu.'
            }
          ]
        },
        buildSectionL('kontralt', 2, {
          partId: 'P5',
          unlockAfterSections: ['kontralt-sec-1'],
          subtitle: 'Rytmiczne „Tut tut tut…” i szybkie „du we” (pierwsza wolta, bez repetycji)',
          fadeInCue: { partId: 'P4', startMeasure: 95, endMeasure: 96, targetStartBeat: 0, minGain: 0.08, maxGain: 0.45 },
          withBgTitle: 'Szybko z Altem i Sopranem',
          mixBadge: 'Kontralt + Alt i Sopran',
          backgroundVoices: [
            { partId: 'P4', startMeasure: 95, endMeasure: 104, targetStartBeat: 0, minGain: 0.06, maxGain: 0.34, fadeInEndBeat: 3.75, steadyGain: 0.22 },
            { partId: 'P3', chordPick: 'bottom', startMeasure: 95, endMeasure: 104, targetStartBeat: 0, minGain: 0.05, maxGain: 0.30, fadeInEndBeat: 3.75, steadyGain: 0.22 }
          ],
          withBgInstruction: 'Zaśpiewaj sekcję L szybciej (70–100 BPM) z cichym altem i sopranem w tle — Twoje „Tut tut tut” trzyma puls pod szybką wokalizą wyższych głosów.'
        }),
        {
          id: 'kontralt-sec-3',
          number: 3,
          title: 'Sekcje M, N, O',
          subtitle: 'W sekcji M kontralt pauzuje; w N „To feel that…” unisono z altem, w O „Go, go, go!”',
          unlockAfterSections: ['kontralt-sec-2'],
          hasMoreComing: false,
          stations: [
            {
              id: 'kontralt-s3-e1',
              code: 'Ćwiczenie 3.1',
              number: 1,
              title: 'Własny głos (N i O)',
              badge: 'rabbit',
              badgeLabel: '70 BPM',
              type: 'rhythm-score',
              scoreUrl: ALL_SCORE,
              partSegments: [
                { partId: 'P5', startMeasure: 114, endMeasure: 121, rehearsal: 'N' },
                { partId: 'P5', startMeasure: 122, endMeasure: 130, rehearsal: 'O', endBeatInLast: 0.5, clearLastRehearsal: true }
              ],
              fadeInCue: { partId: 'P3', startMeasure: 112, endMeasure: 113, targetStartBeat: 0, minGain: 0.08, maxGain: 0.42 },
              disablePassCollapse: true,
              emphasizeSyllableWords: ['rhythm'],
              playRhythmHits: false,
              playPitchedNotes: true,
              tempo: 70,
              tempoOptions: [60, 70, 80, 90, 100],
              countInMeasures: 2,
              instruction: 'W sekcji M kontralt pauzuje (na 2 taktach odliczania cicho narasta końcówka M z sopranu i altu). Ruszamy od razu w 70 BPM (regulacja 60–100 BPM): w N śpiewasz „To feel that…” razem z altem, a w O przechodzisz na znane „Go, go, go! Tell them ev’rything you know!” z łukiem w górę na końcu (A3 → B3 → C4).'
            },
            {
              id: 'kontralt-s3-e2',
              code: 'Ćwiczenie 3.2',
              number: 2,
              title: 'Z Sopranem i Altem',
              badge: 'rabbit',
              badgeLabel: '70 BPM',
              mixBadge: 'Kontralt + Sopran i Alt',
              type: 'rhythm-score',
              scoreUrl: ALL_SCORE,
              partSegments: [
                { partId: 'P5', startMeasure: 114, endMeasure: 121, rehearsal: 'N' },
                { partId: 'P5', startMeasure: 122, endMeasure: 130, rehearsal: 'O', endBeatInLast: 0.5, clearLastRehearsal: true }
              ],
              backgroundVoices: [
                { partId: 'P3', startMeasure: 112, endMeasure: 130, endBeatInLast: 0.5, targetStartBeat: 0, minGain: 0.06, maxGain: 0.32, fadeInEndBeat: 3.75, steadyGain: 0.24 },
                { partId: 'P4', startMeasure: 112, endMeasure: 130, endBeatInLast: 0.5, targetStartBeat: 0, minGain: 0.06, maxGain: 0.32, fadeInEndBeat: 3.75, steadyGain: 0.24 }
              ],
              disablePassCollapse: true,
              emphasizeSyllableWords: ['rhythm'],
              playRhythmHits: false,
              playPitchedNotes: true,
              tempo: 70,
              tempoOptions: [60, 70, 80, 90, 100],
              countInMeasures: 2,
              instruction: 'Zaśpiewaj sekcje N i O z wyraźnie słyszalnym sopranem i altem w tle (70–100 BPM): w N wspierasz alt w „To feel that…”, a w O trzymasz mocny dół na „Go, go, go!”.'
            }
          ]
        },
        {
          id: 'kontralt-sec-4',
          number: 4,
          title: 'Sekcja P',
          subtitle: 'Wejście od „…ev’rything you know!” po łuku w górę i nagłe urwanie na „in your…”',
          unlockAfterSections: ['kontralt-sec-3'],
          hasMoreComing: false,
          stations: [
            {
              id: 'kontralt-s4-e1',
              code: 'Ćwiczenie 4.1',
              number: 1,
              title: 'Melodia z tekstem — wolno',
              badge: 'turtle',
              badgeLabel: 'Wolno',
              type: 'rhythm-score',
              scoreUrl: ALL_SCORE,
              partSegments: [
                { partId: 'P5', startMeasure: 127, endMeasure: 129 },
                { partId: 'P5', startMeasure: 130, endMeasure: 137, rehearsal: 'P' }
              ],
              fadeInCue: { partId: 'P5', startMeasure: 125, endMeasure: 126, targetStartBeat: 0, minGain: 0.08, maxGain: 0.42 },
              disablePassCollapse: true,
              emphasizeSyllableWords: ['rhythm'],
              playRhythmHits: false,
              playPitchedNotes: true,
              tempo: 50,
              tempoOptions: [40, 50, 60, 70],
              countInMeasures: 2,
              instruction: 'Ćwiczenie wejścia w sekcję P w wolnym tempie (50 BPM, regulacja 40–70 BPM). Zaczynasz od „ev’rything you know!”, prowadzisz łuk A3 → B3 → C4 na „To feel the rhythm of life!” (oktawę niżej od sopranu) i na końcu nagle urywasz frazę ósemkami na „tingle in your…”.'
            },
            {
              id: 'kontralt-s4-e2',
              code: 'Ćwiczenie 4.2',
              number: 2,
              title: 'Melodia z tekstem — szybko',
              badge: 'rabbit',
              badgeLabel: 'Szybko',
              type: 'rhythm-score',
              scoreUrl: ALL_SCORE,
              partSegments: [
                { partId: 'P5', startMeasure: 127, endMeasure: 129 },
                { partId: 'P5', startMeasure: 130, endMeasure: 137, rehearsal: 'P' }
              ],
              fadeInCue: { partId: 'P5', startMeasure: 125, endMeasure: 126, targetStartBeat: 0, minGain: 0.08, maxGain: 0.42 },
              disablePassCollapse: true,
              emphasizeSyllableWords: ['rhythm'],
              playRhythmHits: false,
              playPitchedNotes: true,
              tempo: 70,
              tempoOptions: [60, 70, 80, 90, 100],
              countInMeasures: 2,
              instruction: 'Zaśpiewaj wejście i całą sekcję P w docelowym tempie (domyślnie 70 BPM, regulacja 60–100 BPM) — pilnuj pewnego przejścia z „know!” do P i urwania tekstu na „your…”.'
            },
            {
              id: 'kontralt-s4-e3',
              code: 'Ćwiczenie 4.3',
              number: 3,
              title: 'Szybko z Sopranem i Altem',
              badge: 'rabbit',
              badgeLabel: 'Szybko',
              mixBadge: 'Kontralt + Sopran i Alt',
              type: 'rhythm-score',
              scoreUrl: ALL_SCORE,
              partSegments: [
                { partId: 'P5', startMeasure: 127, endMeasure: 129 },
                { partId: 'P5', startMeasure: 130, endMeasure: 137, rehearsal: 'P' }
              ],
              backgroundVoices: [
                { partId: 'P3', startMeasure: 125, endMeasure: 137, targetStartBeat: 0, minGain: 0.06, maxGain: 0.30, fadeInEndBeat: 3.75, steadyGain: 0.24 },
                { partId: 'P4', startMeasure: 125, endMeasure: 137, targetStartBeat: 0, minGain: 0.06, maxGain: 0.30, fadeInEndBeat: 3.75, steadyGain: 0.24 }
              ],
              disablePassCollapse: true,
              emphasizeSyllableWords: ['rhythm'],
              playRhythmHits: false,
              playPitchedNotes: true,
              tempo: 70,
              tempoOptions: [60, 70, 80, 90, 100],
              countInMeasures: 2,
              instruction: 'Zaśpiewaj wejście i sekcję P (70–100 BPM) z sopranem i altem w tle — trzy głosy spotykają się w pełnej harmonii na P i razem urywają frazę na „your…”.'
            }
          ]
        },
        {
          id: 'kontralt-sec-5',
          number: 5,
          title: 'Sekcje Q i R (Finał)',
          subtitle: '„Spread the wing…” → „Yes! We’ve got the rhythm of life!” → perkusyjne okrzyki „Yeah!” (×) i finałowe „Life!”',
          unlockAfterSections: ['kontralt-sec-4'],
          hasMoreComing: false,
          stations: [
            {
              id: 'kontralt-s5-e1',
              code: 'Ćwiczenie 5.1',
              number: 1,
              title: 'Melodia z tekstem — wolno',
              badge: 'turtle',
              badgeLabel: 'Wolno',
              type: 'rhythm-score',
              scoreUrl: ALL_SCORE,
              partSegments: [
                { partId: 'P5', startMeasure: 138, endMeasure: 143, rehearsal: 'Q' },
                { partId: 'P5', startMeasure: 144, endMeasure: 152, rehearsal: 'R' }
              ],
              fadeInCue: { partId: 'P5', startMeasure: 136, endMeasure: 137, targetStartBeat: 0, minGain: 0.08, maxGain: 0.42 },
              disablePassCollapse: true,
              emphasizeSyllableWords: ['rhythm'],
              playRhythmHits: false,
              playPitchedNotes: true,
              tempo: 50,
              tempoOptions: [40, 50, 60, 70],
              countInMeasures: 2,
              instruction: 'Finał utworu w wolnym tempie (50 BPM, regulacja 40–70 BPM). Trzy nuty z krzyżykiem (×) na „Yeah!” w sekcji R to czysto perkusyjne okrzyki bez wysokości dźwięku (wyrażone perkusyjnym bzyczkiem!), a na końcu trzymasz „Life!” przez 2 pełne takty.'
            },
            {
              id: 'kontralt-s5-e2',
              code: 'Ćwiczenie 5.2',
              number: 2,
              title: 'Melodia z tekstem — szybko',
              badge: 'rabbit',
              badgeLabel: 'Szybko',
              type: 'rhythm-score',
              scoreUrl: ALL_SCORE,
              partSegments: [
                { partId: 'P5', startMeasure: 138, endMeasure: 143, rehearsal: 'Q' },
                { partId: 'P5', startMeasure: 144, endMeasure: 152, rehearsal: 'R' }
              ],
              fadeInCue: { partId: 'P5', startMeasure: 136, endMeasure: 137, targetStartBeat: 0, minGain: 0.08, maxGain: 0.42 },
              disablePassCollapse: true,
              emphasizeSyllableWords: ['rhythm'],
              playRhythmHits: false,
              playPitchedNotes: true,
              tempo: 70,
              tempoOptions: [60, 70, 80, 90, 100],
              countInMeasures: 2,
              instruction: 'Zaśpiewaj finałowe sekcje Q i R w docelowym tempie (domyślnie 70 BPM, regulacja 60–100 BPM) z trzema perkusyjnymi okrzykami „Yeah!” (×).'
            },
            {
              id: 'kontralt-s5-e3',
              code: 'Ćwiczenie 5.3',
              number: 3,
              title: 'Szybko z Sopranem i Altem',
              badge: 'rabbit',
              badgeLabel: 'Szybko',
              mixBadge: 'Kontralt + Sopran i Alt',
              type: 'rhythm-score',
              scoreUrl: ALL_SCORE,
              partSegments: [
                { partId: 'P5', startMeasure: 138, endMeasure: 143, rehearsal: 'Q' },
                { partId: 'P5', startMeasure: 144, endMeasure: 152, rehearsal: 'R' }
              ],
              backgroundVoices: [
                { partId: 'P3', chordPick: 'bottom', startMeasure: 136, endMeasure: 152, targetStartBeat: 0, minGain: 0.06, maxGain: 0.30, fadeInEndBeat: 3.75, steadyGain: 0.22 },
                { partId: 'P3', chordPick: 'top', startMeasure: 144, endMeasure: 152, targetStartBeat: 16, gain: 0.20 },
                { partId: 'P4', startMeasure: 136, endMeasure: 152, targetStartBeat: 0, minGain: 0.06, maxGain: 0.30, fadeInEndBeat: 3.75, steadyGain: 0.24 }
              ],
              disablePassCollapse: true,
              emphasizeSyllableWords: ['rhythm'],
              playRhythmHits: false,
              playPitchedNotes: true,
              tempo: 70,
              tempoOptions: [60, 70, 80, 90, 100],
              countInMeasures: 2,
              instruction: 'Zaśpiewaj finałowe sekcje Q i R (70–100 BPM) z sopranem i altem w tle — wszystkie głosy łączą się na trzech perkusyjnych „Yeah!” i finałowym akordzie „Life!”.'
            }
          ]
        }
      ]
    },

    bas: {
      id: 'bas',
      name: 'Bas',
      themeClass: 'theme-bas',
      description: 'Głęboka, stabilna podstawa chóru',
      comingSoon: false,
      sections: [
        {
          id: 'bas-sec-1',
          number: 1,
          title: 'Pierwsza próba',
          subtitle: 'Sekcja E: „Go, go, go! Tell them ev’rything you know!”',
          hasMoreComing: true,
          stations: [
            {
              id: 'bas-s1-e1',
              code: 'Ćwiczenie 1.1',
              number: 1,
              title: 'Śpiewanie z nagraniem',
              badge: 'rabbit',
              badgeLabel: 'Szybko',
              type: 'audio-score',
              scoreUrl: ALT_SOP_BAS_SCORE,
              partId: 'P4',
              trimLeadingRests: true,
              tempo: 70,
              tempoOptions: UPTEMPO_OPTIONS,
              countInMeasures: 2,
              audioTracksByTempo: buildTempoTracks((bpm) => [
                {
                  url: `./assets/audio/bas_bpm${bpm}.m4a`,
                  gain: 1.05,
                  startBeatOffset: 0,
                  bufferOffsetBeats: 0,
                  baseTempo: bpm
                }
              ]),
              instruction: 'Naciśnij Odtwórz — po 2 pustych taktach śpiewaj partię basu z nagraniem. Możesz zwiększyć tempo z 70 aż do 100 BPM.'
            },
            {
              id: 'bas-s1-e2',
              code: 'Ćwiczenie 1.2',
              number: 2,
              title: 'Śpiewanie z innymi głosami',
              badge: 'rabbit',
              badgeLabel: 'Szybko',
              mixBadge: 'Bas + cichy Alt i Sopran',
              type: 'audio-score',
              scoreUrl: ALT_SOP_BAS_SCORE,
              partId: 'P4',
              trimLeadingRests: true,
              tempo: 70,
              tempoOptions: UPTEMPO_OPTIONS,
              countInMeasures: 2,
              audioTracksByTempo: buildTempoTracks((bpm) => [
                {
                  url: `./assets/audio/bas_bpm${bpm}.m4a`,
                  gain: 1.15,
                  startBeatOffset: 0,
                  bufferOffsetBeats: 0,
                  baseTempo: bpm
                },
                {
                  url: `./assets/audio/alt_bpm${bpm}.m4a`,
                  gain: 0.16,
                  startBeatOffset: -4, // Fades in smoothly over M16..M17 count-in
                  bufferOffsetBeats: 30, // M16 beat 0 -> lands cleanly on M18 (Section E)
                  fadeInBeats: 4,
                  baseTempo: bpm
                },
                {
                  url: `./assets/audio/sop_bpm${bpm}.m4a`,
                  gain: 0.14,
                  startBeatOffset: -4, // Fades in smoothly over M16..M17 count-in
                  bufferOffsetBeats: 12, // M16 is 12 beats after M10 -> lands cleanly on M18
                  fadeInBeats: 4,
                  baseTempo: bpm
                }
              ]),
              instruction: 'Po 2 pustych taktach śpiewaj bas — w tle usłyszysz ciszej alt i sopran wchodzące już na odliczaniu. Tempo możesz zmieniać w zakresie 70–100 BPM.'
            }
          ]
        }
      ]
    },

    solo: {
      id: 'solo',
      name: 'Soliści',
      themeClass: 'theme-solo',
      description: 'Partia solowa — sekcje A i B',
      comingSoon: false,
      sections: [
        {
          id: 'solo-sec-1',
          number: 1,
          title: 'Czytanie bez śpiewania',
          subtitle: '4 fragmenty tekstu — rytmiczne czytanie w tempie 50 i 80 BPM',
          hasMoreComing: false,
          stations: buildSoloPhraseStations(1, {
            playRhythmHits: true,
            playPitchedNotes: false,
            includeReference: false,
            buildInstruction: (p) => p.fadeInCue
              ? `Czytaj rytmicznie na głos fragment ${p.title} (50 i 80 BPM). Podczas odliczania cicho narasta końcówka poprzedniej frazy, żeby ułatwić wejście.`
              : `Czytaj rytmicznie na głos fragment ${p.title} bez śpiewania melodii — najpierw wolno (50 BPM), a potem szybciej (80 BPM).`
          })
        },
        {
          id: 'solo-sec-2',
          number: 2,
          title: 'Sama melodia',
          subtitle: 'Te same 4 fragmenty z melodią na sylabach da-ba (50 i 80 BPM)',
          hasMoreComing: false,
          stations: buildSoloPhraseStations(2, {
            syllableMode: 'daba',
            playRhythmHits: false,
            playPitchedNotes: true,
            includeReference: true,
            buildInstruction: (p) => p.fadeInCue
              ? `Zaśpiewaj samą melodię fragmentu ${p.title} na sylabach „da-ba” (50 i 80 BPM). Na odliczaniu cicho narasta melodia poprzedniej frazy.`
              : `Zaśpiewaj samą melodię fragmentu ${p.title} na sylabach „da-ba” z podpowiedzią wysokości dźwięku — w tempie 50 i 80 BPM.`
          })
        },
        {
          id: 'solo-sec-3',
          number: 3,
          title: 'Solo 1: „Go, go, go!”',
          subtitle: 'Nowa linia Solo 1 w sekcji B — dłuższe nuty i mniej tekstu (50 i 80 BPM)',
          hasMoreComing: false,
          stations: [
            {
              id: 'solo-s3-e1',
              code: 'Ćwiczenie 3.1',
              number: 1,
              title: '„Go, go, go! Tell them ev’rything you know!”',
              badge: 'metronome',
              badgeLabel: '50 / 80 BPM',
              type: 'subpart-score',
              scoreUrl: SOLO_SCORE,
              partId: 'P1',
              measureRange: { startMeasure: 9, endMeasure: 16 },
              fadeInCue: SOLO_FADE_BEFORE_GO_GO,
              playRhythmHits: false,
              playPitchedNotes: true,
              countInMeasures: 2,
              tempo: 50,
              subparts: [
                { mode: 'play', bpm: 50 },
                { mode: 'play', bpm: 80 }
              ],
              instruction: 'Zaśpiewaj drugą część partii Solo 1: „Go, go, go! Tell them ev’rything you know!” (50 i 80 BPM). Na odliczaniu cicho narasta poprzednia fraza („Spread the picture on a wider screen!”).'
            }
          ]
        },
        {
          id: 'solo-sec-4',
          number: 4,
          title: 'Melodia z tekstem',
          subtitle: 'Połączenie melodii i tekstu w 4 fragmentach (50 i 80 BPM)',
          hasMoreComing: false,
          stations: buildSoloPhraseStations(4, {
            playRhythmHits: false,
            playPitchedNotes: true,
            includeReference: false,
            buildInstruction: (p) => p.fadeInCue
              ? `Połącz melodię z tekstem we fragmencie ${p.title} (50 i 80 BPM). Podczas odliczania cicho narasta końcówka poprzedniej frazy.`
              : `Połącz melodię z tekstem we fragmencie ${p.title} — najpierw w tempie 50 BPM, a potem 80 BPM.`
          })
        },
        {
          id: 'solo-sec-5',
          number: 5,
          title: 'Cała partia razem',
          subtitle: 'Dwie ścieżki: 5a (Solo 1) i 5b (Solo 2) — osobno oraz z drugim głosem w tle (70 i 90 BPM)',
          hasMoreComing: false,
          branches: [
            { id: '5a', label: '5a · Solo 1', themeClass: 'path-branch--a' },
            { id: '5b', label: '5b · Solo 2', themeClass: 'path-branch--b' }
          ],
          stations: [
            {
              id: 'solo-s5a-e1',
              code: 'Ćwiczenie 5a.1',
              number: 1,
              branch: '5a',
              branchNumber: 1,
              title: 'Solo 1',
              badge: 'rabbit',
              badgeLabel: '70 / 90 BPM',
              type: 'subpart-score',
              scoreUrl: SOLO_SCORE,
              partId: 'P1',
              measureRange: { startMeasure: 1, endMeasure: 16 },
              playRhythmHits: false,
              playPitchedNotes: true,
              countInMeasures: 2,
              tempo: 70,
              subparts: [
                { mode: 'play', bpm: 70 },
                { mode: 'play', bpm: 90 }
              ],
              instruction: 'Zaśpiewaj całą partię Solo 1 — od „When I started” przez „wider screen!” aż po „Go, go, go! Tell them ev’rything you know!” w tempie 70 i 90 BPM.'
            },
            {
              id: 'solo-s5a-e2',
              code: 'Ćwiczenie 5a.2',
              number: 2,
              branch: '5a',
              branchNumber: 2,
              title: 'Solo 1 + ciche Solo 2',
              badge: 'rabbit',
              badgeLabel: '70 / 90 BPM',
              type: 'subpart-score',
              scoreUrl: SOLO_SCORE,
              partId: 'P1',
              measureRange: { startMeasure: 1, endMeasure: 16 },
              backgroundVoices: [
                {
                  partId: 'P2',
                  startMeasure: 8,
                  endMeasure: 16,
                  targetStartBeat: 18,
                  gain: 0.30
                }
              ],
              playRhythmHits: false,
              playPitchedNotes: true,
              countInMeasures: 2,
              tempo: 70,
              subparts: [
                { mode: 'play', bpm: 70 },
                { mode: 'play', bpm: 90 }
              ],
              instruction: 'Zaśpiewaj całą partię Solo 1 — w sekcji B („Go, go, go!”) w tle ciszej dołączy Solo 2. Najpierw 70 BPM, potem 90 BPM.'
            },
            {
              id: 'solo-s5b-e1',
              code: 'Ćwiczenie 5b.1',
              number: 3,
              branch: '5b',
              branchNumber: 1,
              title: 'Solo 2',
              badge: 'rabbit',
              badgeLabel: '70 / 90 BPM',
              type: 'subpart-score',
              scoreUrl: SOLO_SCORE,
              partId: 'P2',
              measureRange: { startMeasure: 8, endMeasure: 16 },
              fadeInCue: SOLO_FADE_BEFORE_AND_THE,
              playRhythmHits: false,
              playPitchedNotes: true,
              countInMeasures: 2,
              tempo: 70,
              subparts: [
                { mode: 'play', bpm: 70 },
                { mode: 'play', bpm: 90 }
              ],
              instruction: 'Zaśpiewaj całą partię Solo 2 — od przedtaktu „And the voice said…” aż do „of the rhythm of life.” w tempie 70 i 90 BPM. Podczas odliczania cicho narasta końcówka Solo 1.'
            },
            {
              id: 'solo-s5b-e2',
              code: 'Ćwiczenie 5b.2',
              number: 4,
              branch: '5b',
              branchNumber: 2,
              title: 'Solo 2 + ciche Solo 1',
              badge: 'rabbit',
              badgeLabel: '70 / 90 BPM',
              type: 'subpart-score',
              scoreUrl: SOLO_SCORE,
              partId: 'P2',
              measureRange: { startMeasure: 8, endMeasure: 16 },
              backgroundVoices: [
                {
                  partId: 'P1',
                  startMeasure: 6,
                  endMeasure: 16,
                  targetStartBeat: 0,
                  fadeInEndBeat: 5.5,
                  minGain: 0.07,
                  maxGain: 0.34,
                  steadyGain: 0.30
                }
              ],
              playRhythmHits: false,
              playPitchedNotes: true,
              countInMeasures: 2,
              tempo: 70,
              subparts: [
                { mode: 'play', bpm: 70 },
                { mode: 'play', bpm: 90 }
              ],
              instruction: 'Zaśpiewaj całą partię Solo 2 z cichszym Solo 1 w tle — końcówka Solo 1 narasta już na odliczaniu, a potem towarzyszy Ci w „Go, go, go!”. Tempo 70 i 90 BPM.'
            }
          ]
        },
        {
          id: 'solo-sec-6',
          number: 6,
          title: 'Sekcja F',
          subtitle: '„Go and spread the gospel in Milwaukee… Manhattan Bridge” — całość jako jedna partia',
          hasMoreComing: true,
          stations: [
            {
              id: 'solo-s6-e1',
              code: 'Ćwiczenie 6.1',
              number: 1,
              title: 'Czytanie bez śpiewania',
              badge: 'metronome',
              badgeLabel: '50 / 80 BPM',
              type: 'subpart-score',
              scoreUrl: SOLO_SCORE,
              partSegments: SOLO_SECTION_F_SEGMENTS,
              playRhythmHits: true,
              playPitchedNotes: false,
              countInMeasures: 2,
              tempo: 50,
              subparts: [
                { mode: 'play', bpm: 50 },
                { mode: 'play', bpm: 80 }
              ],
              instruction: 'Czytaj rytmicznie na głos całą sekcję F (od „Go and spread the gospel in Milwaukee” aż do „Manhattan Bridge”) w tempie 50 i 80 BPM.'
            },
            {
              id: 'solo-s6-e2',
              code: 'Ćwiczenie 6.2',
              number: 2,
              title: 'Melodia z tekstem (50 / 80 BPM)',
              badge: 'metronome',
              badgeLabel: '50 / 80 BPM',
              type: 'subpart-score',
              scoreUrl: SOLO_SCORE,
              partSegments: SOLO_SECTION_F_SEGMENTS,
              playRhythmHits: false,
              playPitchedNotes: true,
              countInMeasures: 2,
              tempo: 50,
              subparts: [
                { mode: 'play', bpm: 50 },
                { mode: 'play', bpm: 80 }
              ],
              instruction: 'Zaśpiewaj całą sekcję F z melodią i tekstem w tempie 50 i 80 BPM.'
            },
            {
              id: 'solo-s6-e3',
              code: 'Ćwiczenie 6.3',
              number: 3,
              title: 'Szybciej (70 / 90 BPM)',
              badge: 'rabbit',
              badgeLabel: '70 / 90 BPM',
              type: 'subpart-score',
              scoreUrl: SOLO_SCORE,
              partSegments: SOLO_SECTION_F_SEGMENTS,
              playRhythmHits: false,
              playPitchedNotes: true,
              countInMeasures: 2,
              tempo: 70,
              subparts: [
                { mode: 'play', bpm: 70 },
                { mode: 'play', bpm: 90 }
              ],
              instruction: 'Zaśpiewaj całą sekcję F płynnie w tempie 70 i 90 BPM.'
            }
          ]
        }
      ]
    }
  };

  function getAllStations(voice) {
    if (!voice || !Array.isArray(voice.sections)) return [];
    const out = [];
    voice.sections.forEach((sec) => {
      if (Array.isArray(sec.stations)) {
        sec.stations.forEach((st) => out.push({ section: sec, station: st }));
      }
    });
    return out;
  }

  global.ChoirData = {
    MASCOT_ASSETS,
    BYSTANDER_POOL,
    VOICES,
    isSantaSeason,
    isSantaThemeActive,
    isNewYearSeason,
    getAllStations
  };
})(window);
