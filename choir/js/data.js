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
  const ALT_AUDIO_40 = './assets/audio/alt_ex_1_2_bpm40.m4a';
  const SOP_AUDIO_40 = './assets/audio/sop_ex_1_2_bpm40.m4a';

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
          hasMoreComing: true,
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
              title: 'Śpiewanie z drugim głosem',
              badge: 'turtle',
              badgeLabel: 'Wolno',
              mixBadge: 'Alt + cichy Sopran',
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
                },
                {
                  url: SOP_AUDIO_40,
                  gain: 0.25,
                  startBeatOffset: 18, // Soprano enters cleanly at Measure 10 (Section D)
                  bufferOffsetBeats: 0
                }
              ],
              tempo: 40,
              tempoOptions: [40],
              countInMeasures: 2,
              instruction: 'Naciśnij Odtwórz — po 2 pustych taktach śpiewaj alt; w sekcjach D i E usłyszysz w tle ciszej sopran.'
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
          hasMoreComing: true,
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
              title: 'Śpiewanie z drugim głosem',
              badge: 'turtle',
              badgeLabel: 'Wolno',
              mixBadge: 'Sopran + cichy Alt',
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
                },
                {
                  url: ALT_AUDIO_40,
                  gain: 0.25,
                  startBeatOffset: 0,
                  bufferOffsetBeats: 18 // Aligns Alto M10 (27.0s) directly with Soprano M10 (Section D)
                }
              ],
              tempo: 40,
              tempoOptions: [40],
              countInMeasures: 2,
              instruction: 'Naciśnij Odtwórz — po 2 pustych taktach śpiewaj sopran; w tle usłyszysz ciszej alt.'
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
