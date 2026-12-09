(function (global) {
  'use strict';

  // Switch all dumbbell mascots to Santa Claus costumes strictly between Dec 20 and Dec 27
  function isSantaSeason(now) {
    const d = now instanceof Date ? now : new Date();
    return d.getMonth() === 11 && d.getDate() >= 20 && d.getDate() <= 27;
  }

  const MASCOT_DIR = isSantaSeason() ? './assets/mascots/santa' : './assets/mascots';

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

  const ALT_SOP_SCORE = './musicxml/alt-sop-cde.musicxml';
  const ALT_SOP_BAS_SCORE = './musicxml/alt-sop-bas-cde.musicxml';
  const SOLO_SCORE = './musicxml/all-a-h.musicxml';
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
        buildCalyPasazSection('alt', 4, true)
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
        buildCalyPasazSection('sop', 4, true)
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
          hasMoreComing: true,
          stations: [
            {
              id: 'kontralt-s1-e1',
              code: 'Ćwiczenie 1.1',
              number: 1,
              title: 'Sama melodia („da-ba”)',
              badge: 'metronome',
              badgeLabel: '50 / 80 BPM',
              type: 'subpart-score',
              scoreUrl: KONTRALT_SCORE,
              partId: 'P5',
              measureRange: { startMeasure: 33, endMeasure: 40 },
              fadeInCue: KONTRALT_FADE_BEFORE_E,
              syllableMode: 'daba',
              referenceText: 'Go, go, go! … Tell them ev’rything you know!',
              playRhythmHits: false,
              playPitchedNotes: true,
              countInMeasures: 2,
              tempo: 50,
              subparts: [
                { mode: 'play', bpm: 50 },
                { mode: 'play', bpm: 80 }
              ],
              instruction: 'Zaśpiewaj samą melodię kontraltu w sekcji E na sylabach „da-ba” (50 i 80 BPM). Podczas odliczania cicho narasta końcówka sekcji D w alcie, żeby ustawić tonację (zapis w kluczu wiolinowym z ósemką u dołu — brzmi oktawę niżej).'
            },
            {
              id: 'kontralt-s1-e2',
              code: 'Ćwiczenie 1.2',
              number: 2,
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
              id: 'kontralt-s1-e3',
              code: 'Ćwiczenie 1.3',
              number: 3,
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
    getAllStations
  };
})(window);
