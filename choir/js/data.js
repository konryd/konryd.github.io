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
              scoreUrl: './musicxml/alt-cde.musicxml',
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
              scoreUrl: './musicxml/alt-cde.musicxml',
              audioUrl: './assets/audio/alt_ex_1_2_bpm40.m4a',
              tempo: 40,
              tempoOptions: [40],
              countInMeasures: 2,
              instruction: 'Naciśnij Odtwórz — po 2 pustych taktach metronomu usłyszysz melodię i możesz śpiewać razem z nagraniem.'
            }
          ]
        }
      ]
    },

    sopran: {
      id: 'sopran',
      name: 'Sopran',
      themeClass: 'theme-sopran',
      description: 'Wkrótce...',
      comingSoon: true,
      placeholderTitle: 'Wkrótce...',
      placeholderMessage: 'Próby dla sopranu są jeszcze w przygotowaniu. Zajrzyj tu niedługo!',
      sections: []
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
