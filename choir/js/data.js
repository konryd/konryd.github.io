(function (global) {
  'use strict';

  const MASCOT_ASSETS = {
    conduct: './assets/mascots/dumbbell-conduct.svg',
    sing: './assets/mascots/dumbbell-sing.svg',
    tea: './assets/mascots/dumbbell-tea.svg',
    stretch: './assets/mascots/dumbbell-stretch.svg',
    headphones: './assets/mascots/dumbbell-headphones.svg',
    celebrate: './assets/mascots/dumbbell-celebrate.svg'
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
    }
  ];

  const ALT_SOP_SCORE = './musicxml/alt-sop-cde.musicxml';
  const ALT_SOP_BAS_SCORE = './musicxml/alt-sop-bas-cde.musicxml';
  const SOLO_SCORE = './musicxml/solo2-sab-abcde.musicxml';
  const ALT_AUDIO_40 = './assets/audio/alt_ex_1_2_bpm40.m4a';
  const SOP_AUDIO_40 = './assets/audio/sop_ex_1_2_bpm40.m4a';
  const BAS_AUDIO_40 = './assets/audio/bas_bpm40.m4a';
  const UPTEMPO_OPTIONS = [70, 80, 90, 100];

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
          hasMoreComing: true,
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
          hasMoreComing: true,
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
          hasMoreComing: true,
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
    getAllStations
  };
})(window);
