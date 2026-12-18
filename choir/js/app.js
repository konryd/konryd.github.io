(function (global) {
  'use strict';

  const STORAGE_KEY = 'konryd_choir_progress_v2';
  const OPENED_STORAGE_KEY = 'konryd_choir_opened_v1';
  const STREAK_STORAGE_KEY = 'konryd_choir_streak_v1';
  const WELCOME_DISMISSED_KEY = 'konryd_choir_welcome_dismissed_v1';

  const TURTLE_SVG = `
    <svg viewBox="0 0 28 20" fill="none" aria-hidden="true">
      <ellipse cx="13" cy="11.5" rx="7.5" ry="5.5" fill="#14B8A6" stroke="#0F766E" stroke-width="1.8"/>
      <path d="M9.5 8.5L13 6.5L16.5 8.5L15.5 13H10.5L9.5 8.5Z" fill="#5EEAD4" opacity="0.65"/>
      <circle cx="23" cy="10.5" r="3" fill="#2DD4BF" stroke="#0F766E" stroke-width="1.6"/>
      <circle cx="24" cy="9.8" r="0.8" fill="#0F172A"/>
      <path d="M5.5 12.5L3 13.5" stroke="#0F766E" stroke-width="1.8" stroke-linecap="round"/>
      <rect x="7.5" y="15.5" width="3" height="3" rx="1.2" fill="#2DD4BF" stroke="#0F766E" stroke-width="1.4"/>
      <rect x="15.5" y="15.5" width="3" height="3" rx="1.2" fill="#2DD4BF" stroke="#0F766E" stroke-width="1.4"/>
    </svg>
  `;

  const METRONOME_SVG = `
    <svg viewBox="0 0 24 22" fill="none" aria-hidden="true">
      <path d="M7 19L10 3H14L17 19H7Z" fill="#E2E8F0" stroke="#475569" stroke-width="1.8" stroke-linejoin="round"/>
      <line x1="12" y1="16" x2="17.5" y2="5.5" stroke="#0D9488" stroke-width="2" stroke-linecap="round"/>
      <circle cx="15.6" cy="9" r="2.1" fill="#14B8A6"/>
      <line x1="5.5" y1="19" x2="18.5" y2="19" stroke="#475569" stroke-width="2" stroke-linecap="round"/>
    </svg>
  `;

  const RABBIT_SVG = `
    <svg viewBox="0 0 28 22" fill="none" aria-hidden="true">
      <ellipse cx="16.5" cy="4.5" rx="2" ry="4.5" transform="rotate(-14 16.5 4.5)" fill="#FFECEA" stroke="#D63E34" stroke-width="1.6"/>
      <ellipse cx="20.5" cy="5.2" rx="1.9" ry="4.3" transform="rotate(10 20.5 5.2)" fill="#FFECEA" stroke="#D63E34" stroke-width="1.6"/>
      <ellipse cx="12" cy="14" rx="6.8" ry="4.8" fill="#FFFFFF" stroke="#D63E34" stroke-width="1.7"/>
      <circle cx="4.6" cy="13.5" r="2.2" fill="#FFECEA" stroke="#D63E34" stroke-width="1.5"/>
      <circle cx="19.5" cy="11.2" r="4" fill="#FFFFFF" stroke="#D63E34" stroke-width="1.7"/>
      <circle cx="21" cy="10.4" r="0.9" fill="#0F172A"/>
      <path d="M9 18.5H15.5" stroke="#D63E34" stroke-width="1.8" stroke-linecap="round"/>
    </svg>
  `;

  const LYRIC_SCOOP_SVG = `
    <svg class="lyrics-scoop-svg" viewBox="0 0 18 8" fill="none" aria-hidden="true">
      <path d="M1.5 6.8C6.5 6.8 11.5 4.8 16.2 1.4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
    </svg>
  `;

  const STAR_SVG = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.4l2.93 5.94 6.56.95-4.75 4.63 1.12 6.53L12 17.36l-5.86 3.09 1.12-6.53-4.75-4.63 6.56-.95L12 2.4z"/></svg>`;

  const FOCUS_SVG = `
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" stroke="currentColor" stroke-width="2.2"/>
      <circle cx="12" cy="12" r="4.6" stroke="currentColor" stroke-width="2.1"/>
      <circle cx="12" cy="12" r="1.9" fill="currentColor"/>
    </svg>
  `;

  const SPARKLE_SVG = `
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2.2l2.2 6.6 6.6 2.2-6.6 2.2-2.2 6.6-2.2-6.6-6.6-2.2 6.6-2.2L12 2.2z"/>
    </svg>
  `;

  const STEP_ICON_SVG = `
    <svg viewBox="0 0 24 22" fill="none" aria-hidden="true">
      <path d="M9 16.5V5.5L17.5 3.5V12" stroke="#0F86C4" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="6.5" cy="16.5" r="2.7" fill="#1CB0F6" stroke="#0F86C4" stroke-width="1.6"/>
      <path d="M14.5 16.5H20.5M18 14L20.5 16.5L18 19" stroke="#0F86C4" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  `;

  const DEFAULT_TEMPO_OPTIONS = [30, 40, 50, 60];

  const state = {
    currentView: 'voices', // 'voices' | 'path' | 'exercise' | 'celebration'
    voiceId: null,
    sectionId: null,
    stationId: null,
    retryCount: 0,
    lastStars: 3,
    currentTempo: 40,
    tempoOptions: DEFAULT_TEMPO_OPTIONS,
    isFocusDrill: false,
    isStepScore: false,
    hasSubparts: false,
    isChunkPause: false,
    pauseChunks: [],
    pauseChunkIndex: 0,
    pauseChunkWaiting: false,
    isSlideshow: false,
    slides: [],
    slideIndex: 0,
    isVariantCompare: false,
    variantControllers: [],
    focusSubparts: [],
    focusSubpartIndex: 0,
    focusPlayCounts: [],
    focusCountInBeats: 4,
    focusNotes: [],
    focusStepIndex: -1,
    stepDivisions: [],
    stepPlayingDivIdx: -1,
    stepRepeatStreak: 0,
    stepRepeatEndMs: 0,
    focusPickupNotes: [],
    activeBystanders: [],
    activeScoreRenderer: null,
    activeLyricsController: null,
    activePlayer: null,
    completedStations: loadCompletedStations(),
    openedStations: loadOpenedStations(),
    streak: loadStreak()
  };

  const els = {
    app: document.getElementById('app'),
    views: {
      voices: document.getElementById('view-voices'),
      path: document.getElementById('view-path'),
      exercise: document.getElementById('view-exercise'),
      celebration: document.getElementById('view-celebration'),
      conductor: document.getElementById('view-conductor')
    },
    btnCloseConductor: document.getElementById('btn-close-conductor'),
    rehearsalVoiceModal: document.getElementById('rehearsal-voice-modal'),
    btnCloseRehearsalModal: document.getElementById('btn-close-rehearsal-modal'),
    rehearsalVoiceBtns: document.querySelectorAll('.rehearsal-voice-btn'),
    streakPillHome: document.getElementById('streak-pill-home'),
    streakCountHome: document.getElementById('streak-count-home'),
    streakPillPath: document.getElementById('streak-pill-path'),
    streakCountPath: document.getElementById('streak-count-path'),

    voiceCards: document.querySelectorAll('.voice-card'),
    progressBadgeAlt: document.getElementById('progress-badge-alt'),
    progressBadgeSopran: document.getElementById('progress-badge-sopran'),
    progressBadgeKontralt: document.getElementById('progress-badge-kontralt'),
    progressBadgeBas: document.getElementById('progress-badge-bas'),
    progressBadgeSolo: document.getElementById('progress-badge-solo'),

    btnBackVoices: document.getElementById('btn-back-voices'),
    pathVoiceTitle: document.getElementById('path-voice-title'),
    pathHeaderStat: document.querySelector('.path-header__stat'),
    pathCompletedCount: document.getElementById('path-completed-count'),
    pathScroll: document.getElementById('path-scroll'),
    pathSections: document.getElementById('path-sections'),

    btnCloseExercise: document.getElementById('btn-close-exercise'),
    exerciseSectionLabel: document.getElementById('exercise-section-label'),
    exerciseTopbarTitle: document.getElementById('exercise-topbar-title'),
    exerciseVoiceTag: document.getElementById('exercise-voice-tag'),
    exerciseStatusBar: document.getElementById('exercise-status-bar'),
    focusSubparts: document.getElementById('focus-subparts'),
    bpmStepper: document.getElementById('bpm-stepper'),
    btnBpmDown: document.getElementById('btn-bpm-down'),
    btnBpmUp: document.getElementById('btn-bpm-up'),
    bpmSpeedIcon: document.getElementById('bpm-speed-icon'),
    exerciseTempoText: document.getElementById('exercise-tempo-text'),
    exerciseMixPill: document.getElementById('exercise-mix-pill'),
    exerciseRetryPill: document.getElementById('exercise-retry-pill'),
    entryCueBanner: document.getElementById('entry-cue-banner'),
    entryCueText: document.getElementById('entry-cue-text'),
    entryCueCountdown: document.getElementById('entry-cue-countdown'),
    entryCueFill: document.getElementById('entry-cue-fill'),
    scorePanel: document.getElementById('score-panel'),
    scoreChunkBadge: document.getElementById('score-chunk-badge'),
    scoreChunkBadgeText: document.getElementById('score-chunk-badge-text'),
    focusCountin: document.getElementById('focus-countin'),
    focusCountinLabel: document.getElementById('focus-countin-label'),
    focusPickupCue: document.getElementById('focus-pickup-cue'),
    focusCountinBeats: document.getElementById('focus-countin-beats'),
    focusCountinDots: document.querySelectorAll('#focus-countin-beats [data-countin-beat]'),
    focusStepCounter: document.getElementById('focus-step-counter'),
    scoreViewport: document.getElementById('score-viewport'),
    scoreCanvasHost: document.getElementById('score-canvas-host'),
    scoreSeekerBar: document.getElementById('score-seeker-bar'),
    scoreSeeker: document.getElementById('score-seeker'),
    seekerTimeCurrent: document.getElementById('seeker-time-current'),
    seekerTimeTotal: document.getElementById('seeker-time-total'),
    lyricsPanel: document.getElementById('lyrics-panel'),
    lyricsPanelHeader: document.getElementById('lyrics-panel-header'),
    lyricsPassDots: document.getElementById('lyrics-pass-dots'),
    lyricsPassCounter: document.getElementById('lyrics-pass-counter'),
    lyricsBody: document.getElementById('lyrics-body'),
    lyricsFocusFooter: document.getElementById('lyrics-focus-footer'),
    lyricsReference: document.getElementById('lyrics-reference'),
    lyricsTapCue: document.getElementById('lyrics-tap-cue'),
    lyricsTapCueText: document.getElementById('lyrics-tap-cue-text'),
    lyricsReplayHint: document.getElementById('lyrics-replay-hint'),
    lyricsChunkCue: document.getElementById('lyrics-chunk-cue'),
    lyricsChunkCueText: document.getElementById('lyrics-chunk-cue-text'),
    exerciseBody: document.querySelector('#view-exercise .exercise-body'),
    variantComparePanel: document.getElementById('variant-compare-panel'),
    slideshowPanel: document.getElementById('slideshow-panel'),
    slideshowConfetti: document.getElementById('slideshow-confetti'),
    slideshowProgress: document.getElementById('slideshow-progress'),
    slideshowCard: document.getElementById('slideshow-card'),
    slideshowHalo: document.getElementById('slideshow-halo'),
    slideshowMascot: document.getElementById('slideshow-mascot'),
    slideshowText: document.getElementById('slideshow-text'),
    slideshowTapHint: document.getElementById('slideshow-tap-hint'),
    btnSlidePrev: document.getElementById('btn-slide-prev'),
    btnSlideNext: document.getElementById('btn-slide-next'),
    btnSlideNextLabel: document.getElementById('btn-slide-next-label'),
    playerControlsPrimary: document.getElementById('player-controls-primary'),
    btnScorePlay: document.getElementById('btn-score-play'),
    btnScorePlayLabel: document.getElementById('btn-score-play-label'),
    iconPlay: document.getElementById('icon-play'),
    iconPause: document.getElementById('icon-pause'),
    iconStepNext: document.getElementById('icon-step-next'),
    btnScoreRestart: document.getElementById('btn-score-restart'),
    chunkPauseBanner: document.getElementById('chunk-pause-banner'),
    chunkPauseCounter: document.getElementById('chunk-pause-counter'),
    chunkPauseText: document.getElementById('chunk-pause-text'),
    chunkPauseState: document.getElementById('chunk-pause-state'),
    stepScoreControls: document.getElementById('step-score-controls'),
    btnStepNext: document.getElementById('btn-step-next'),
    btnStepNextLabel: document.getElementById('btn-step-next-label'),
    btnStepPrevDiv: document.getElementById('btn-step-prev-div'),
    btnStepRepeat: document.getElementById('btn-step-repeat'),
    btnStepPlayDiv: document.getElementById('btn-step-play-div'),
    btnStepPlayDivLabel: document.getElementById('btn-step-play-div-label'),
    iconStepDivPlay: document.getElementById('icon-step-div-play'),
    iconStepDivStop: document.getElementById('icon-step-div-stop'),
    focusNavControls: document.getElementById('focus-nav-controls'),
    btnStepBack: document.getElementById('btn-step-back'),
    btnFocusRedo: document.getElementById('btn-focus-redo'),
    btnFocusNext: document.getElementById('btn-focus-next'),
    btnFocusNextLabel: document.getElementById('btn-focus-next-label'),
    btnFinishExercise: document.getElementById('btn-finish-exercise'),

    introModal: document.getElementById('exercise-intro-modal'),
    introModalCode: document.getElementById('intro-modal-code'),
    introModalTitle: document.getElementById('intro-modal-title'),
    introModalText: document.getElementById('intro-modal-text'),
    btnIntroPlay: document.getElementById('btn-intro-play'),
    btnIntroPlayLabel: document.getElementById('btn-intro-play-label'),

    btnWelcomeToggle: document.getElementById('btn-welcome-toggle'),
    welcomePanel: document.getElementById('welcome-panel'),

    ratingModal: document.getElementById('rating-modal'),
    btnCloseRatingModal: document.getElementById('btn-close-rating-modal'),
    ratingButtons: document.querySelectorAll('[data-rating]'),

    streakModal: document.getElementById('streak-modal'),
    btnCloseStreakModal: document.getElementById('btn-close-streak-modal'),
    streakModalFlameBadge: document.getElementById('streak-modal-flame-badge'),
    streakModalTitle: document.getElementById('streak-modal-title'),
    streakModalSubtitle: document.getElementById('streak-modal-subtitle'),
    streakFreezePopover: document.getElementById('streak-freeze-popover'),
    streakFreezePopoverText: document.getElementById('streak-freeze-popover-text'),
    btnCloseFreezePopover: document.getElementById('btn-close-freeze-popover'),
    btnStreakPrevMonth: document.getElementById('btn-streak-prev-month'),
    btnStreakNextMonth: document.getElementById('btn-streak-next-month'),
    streakCalendarMonth: document.getElementById('streak-calendar-month'),
    streakCalendarGrid: document.getElementById('streak-calendar-grid'),

    confettiCanvas: document.getElementById('confetti-canvas'),
    celebrationSubtitle: document.getElementById('celebration-subtitle'),
    statRatingStars: document.getElementById('stat-rating-stars'),
    statRating: document.getElementById('stat-rating'),
    statStreak: document.getElementById('stat-streak'),
    btnCelebrationBack: document.getElementById('btn-celebration-back'),
    btnCelebrationNext: document.getElementById('btn-celebration-next'),
    btnCelebrationNextLabel: document.getElementById('btn-celebration-next-label'),
    iconCelebrationNext: document.getElementById('icon-celebration-next'),
    btnCelebrationReplay: document.getElementById('btn-celebration-replay'),
    btnReplayFanfare: document.getElementById('btn-replay-fanfare')
  };

  // ==================== STREAK, AUTO-FREEZE & CALENDAR ====================
  const POLISH_MONTHS = [
    'Styczeń', 'Luty', 'Marzec', 'Kwiecień', 'Maj', 'Czerwiec',
    'Lipiec', 'Sierpień', 'Wrzesień', 'Październik', 'Listopad', 'Grudzień'
  ];
  const POLISH_MONTHS_SHORT_GEN = [
    'sty', 'lut', 'mar', 'kwi', 'maj', 'cze',
    'lip', 'sie', 'wrz', 'paź', 'lis', 'gru'
  ];

  function getLocalDateKey(date) {
    const d = date || new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function parseDateKey(dateKey) {
    const parts = String(dateKey || '').split('-').map((n) => parseInt(n, 10));
    if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null;
    return new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0, 0);
  }

  function shiftDateKey(dateKey, deltaDays) {
    const d = parseDateKey(dateKey);
    if (!d) return null;
    d.setDate(d.getDate() + deltaDays);
    return getLocalDateKey(d);
  }

  // ISO 8601 Monday-based week key ("YYYY-Www") so 1 freeze per calendar week (Mon–Sun)
  function getIsoWeekKey(dateKey) {
    const d = parseDateKey(dateKey);
    if (!d) return '';
    const tmp = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const dayNum = tmp.getUTCDay() || 7;
    tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil((((tmp - yearStart) / 86400000) + 1) / 7);
    return `${tmp.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
  }

  function formatShortPolishDate(dateKey) {
    const d = parseDateKey(dateKey);
    if (!d) return dateKey;
    return `${d.getDate()} ${POLISH_MONTHS_SHORT_GEN[d.getMonth()]}`;
  }

  function formatStreakDays(count) {
    return count === 1 ? '1 dzień' : `${count} dni`;
  }

  function normalizeDateList(list) {
    if (!Array.isArray(list)) return [];
    const unique = new Set();
    list.forEach((item) => {
      if (typeof item === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item)) {
        unique.add(item);
      }
    });
    return Array.from(unique).sort();
  }

  function loadStreak() {
    const empty = { practicedDates: [], frozenDates: [], count: 0, lastDate: null };
    try {
      const raw = global.localStorage.getItem(STREAK_STORAGE_KEY);
      if (!raw) return empty;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return empty;

      let practicedDates = normalizeDateList(parsed.practicedDates);
      const frozenDates = normalizeDateList(parsed.frozenDates);

      // Migrate legacy { count, lastDate } records cleanly without losing streak history
      if (!practicedDates.length && typeof parsed.lastDate === 'string' && parseDateKey(parsed.lastDate)) {
        const legacyCount = Math.max(1, Number(parsed.count) || 1);
        for (let i = legacyCount - 1; i >= 0; i--) {
          const dk = shiftDateKey(parsed.lastDate, -i);
          if (dk) practicedDates.push(dk);
        }
        practicedDates = normalizeDateList(practicedDates);
      }

      const practicedSet = new Set(practicedDates);
      const cleanFrozen = frozenDates.filter((d) => !practicedSet.has(d));

      return {
        practicedDates,
        frozenDates: cleanFrozen,
        count: Number(parsed.count) || 0,
        lastDate: practicedDates[practicedDates.length - 1] || null
      };
    } catch (_) {
      return empty;
    }
  }

  function saveStreak() {
    try {
      global.localStorage.setItem(STREAK_STORAGE_KEY, JSON.stringify(state.streak));
    } catch (_) {
      // Ignore quota errors
    }
  }

  // Automatically apply up to 1 streak freeze per ISO week (Mon–Sun) when a day is dropped,
  // with no lifetime cap, as long as the missed gap up to yesterday can be bridged cleanly.
  function reconcileStreakFreezes(todayKey) {
    const practiced = state.streak.practicedDates || [];
    const frozen = state.streak.frozenDates || [];
    if (!practiced.length) return false;

    const practicedSet = new Set(practiced);
    const frozenSet = new Set(frozen);
    const yesterdayKey = shiftDateKey(todayKey, -1);

    let lastPracticedBeforeToday = null;
    for (let i = practiced.length - 1; i >= 0; i--) {
      if (practiced[i] < todayKey) {
        lastPracticedBeforeToday = practiced[i];
        break;
      }
    }
    if (!lastPracticedBeforeToday || lastPracticedBeforeToday >= yesterdayKey) {
      return false;
    }

    const usedWeeks = new Set();
    frozen.forEach((d) => {
      const wk = getIsoWeekKey(d);
      if (wk) usedWeeks.add(wk);
    });

    const proposedFreezes = [];
    let cursor = shiftDateKey(lastPracticedBeforeToday, 1);
    let safety = 0;
    let bridgeable = true;

    while (cursor && cursor <= yesterdayKey && safety < 400) {
      safety += 1;
      if (!practicedSet.has(cursor) && !frozenSet.has(cursor)) {
        const wk = getIsoWeekKey(cursor);
        if (usedWeeks.has(wk)) {
          bridgeable = false;
          break;
        }
        usedWeeks.add(wk);
        proposedFreezes.push(cursor);
      }
      cursor = shiftDateKey(cursor, 1);
    }

    if (bridgeable && proposedFreezes.length > 0) {
      state.streak.frozenDates = normalizeDateList(frozen.concat(proposedFreezes));
      saveStreak();
      return true;
    }
    return false;
  }

  function getEffectiveStreak(todayOverride) {
    const todayKey = todayOverride || getLocalDateKey();
    reconcileStreakFreezes(todayKey);

    const practicedSet = new Set(state.streak.practicedDates || []);
    const frozenSet = new Set(state.streak.frozenDates || []);
    const activeToday = practicedSet.has(todayKey);
    const yesterdayKey = shiftDateKey(todayKey, -1);

    let cursor = activeToday ? todayKey : yesterdayKey;
    let count = 0;
    let usedFreezeInChain = false;
    let safety = 0;

    while (cursor && safety < 4000) {
      safety += 1;
      if (practicedSet.has(cursor)) {
        count += 1;
      } else if (frozenSet.has(cursor)) {
        usedFreezeInChain = true;
      } else {
        break;
      }
      cursor = shiftDateKey(cursor, -1);
    }

    const thisWeekKey = getIsoWeekKey(todayKey);
    const frozenThisWeekDate = (state.streak.frozenDates || []).find(
      (d) => getIsoWeekKey(d) === thisWeekKey
    ) || null;

    return {
      count,
      activeToday,
      protectedByFreeze: count > 0 && !activeToday && frozenSet.has(yesterdayKey),
      usedFreezeInChain,
      freezeAvailableThisWeek: !frozenThisWeekDate,
      frozenThisWeekDate,
      todayKey
    };
  }

  function recordPracticeForToday() {
    const todayKey = getLocalDateKey();
    reconcileStreakFreezes(todayKey);

    const practicedSet = new Set(state.streak.practicedDates || []);
    practicedSet.add(todayKey);
    state.streak.practicedDates = Array.from(practicedSet).sort();
    state.streak.frozenDates = (state.streak.frozenDates || []).filter((d) => d !== todayKey);

    const effective = getEffectiveStreak(todayKey);
    state.streak.count = effective.count;
    state.streak.lastDate = todayKey;
    saveStreak();
    updateStreakUI();
    updateWelcomeButtonStyle();
    return effective;
  }

  function updateStreakUI() {
    const { count, activeToday, protectedByFreeze } = getEffectiveStreak();
    const label = `Seria: ${formatStreakDays(count)} — otwórz kalendarz`;

    [
      { pill: els.streakPillHome, countEl: els.streakCountHome },
      { pill: els.streakPillPath, countEl: els.streakCountPath }
    ].forEach(({ pill, countEl }) => {
      if (!pill || !countEl) return;
      countEl.textContent = String(count);
      pill.classList.toggle('streak-pill--active', activeToday);
      pill.classList.toggle('streak-pill--frozen', !activeToday && protectedByFreeze);
      pill.setAttribute('aria-label', label);
    });
  }

  let streakCalYear = new Date().getFullYear();
  let streakCalMonth = new Date().getMonth();

  function showFreezePopover(dateKey) {
    if (!els.streakFreezePopover || !els.streakFreezePopoverText) return;
    if (dateKey) {
      els.streakFreezePopoverText.textContent =
        `Automatyczne zamrożenie (${formatShortPolishDate(dateKey)}) — uratowało serię po opuszczonym dniu (1 na tydzień, bez limitu łącznie).`;
    } else {
      els.streakFreezePopoverText.textContent =
        'Zamrożenie serii włącza się automatycznie po opuszczonym dniu (1 na tydzień, bez limitu łącznie).';
    }
    els.streakFreezePopover.hidden = false;
  }

  function hideFreezePopover() {
    if (els.streakFreezePopover) {
      els.streakFreezePopover.hidden = true;
    }
  }

  function renderStreakCalendar() {
    if (!els.streakCalendarGrid || !els.streakCalendarMonth) return;

    const today = new Date();
    const todayKey = getLocalDateKey(today);
    const curYear = today.getFullYear();
    const curMonth = today.getMonth();

    const effective = getEffectiveStreak(todayKey);

    if (els.streakModalTitle) {
      els.streakModalTitle.textContent = formatStreakDays(effective.count);
    }
    if (els.streakModalFlameBadge) {
      els.streakModalFlameBadge.classList.toggle('is-active', effective.activeToday);
      els.streakModalFlameBadge.classList.toggle('is-frozen', !effective.activeToday && effective.protectedByFreeze);
    }
    if (els.streakModalSubtitle) {
      if (effective.activeToday) {
        els.streakModalSubtitle.textContent = 'Dzisiejsza próba zaliczona — tak trzymaj!';
      } else if (effective.protectedByFreeze) {
        els.streakModalSubtitle.textContent = 'Wczorajszy dzień został automatycznie zamrożony. Poćwicz dzisiaj!';
      } else if (effective.count > 0) {
        els.streakModalSubtitle.textContent = 'Zrób dzisiaj ćwiczenie, aby przedłużyć serię.';
      } else {
        els.streakModalSubtitle.textContent = 'Zrób dzisiaj ćwiczenie, aby rozpocząć serię.';
      }
    }

    hideFreezePopover();

    els.streakCalendarMonth.textContent = `${POLISH_MONTHS[streakCalMonth]} ${streakCalYear}`;
    if (els.btnStreakNextMonth) {
      els.btnStreakNextMonth.disabled =
        streakCalYear > curYear || (streakCalYear === curYear && streakCalMonth >= curMonth);
    }

    const practicedSet = new Set(state.streak.practicedDates || []);
    const frozenSet = new Set(state.streak.frozenDates || []);

    const firstDay = new Date(streakCalYear, streakCalMonth, 1);
    const daysInMonth = new Date(streakCalYear, streakCalMonth + 1, 0).getDate();
    // Monday = 0 ... Sunday = 6
    const leadingBlanks = (firstDay.getDay() + 6) % 7;

    els.streakCalendarGrid.innerHTML = '';

    for (let i = 0; i < leadingBlanks; i++) {
      const blank = document.createElement('span');
      blank.className = 'streak-cal-day streak-cal-day--empty';
      blank.setAttribute('aria-hidden', 'true');
      els.streakCalendarGrid.appendChild(blank);
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const dateKey = `${streakCalYear}-${String(streakCalMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const isPracticed = practicedSet.has(dateKey);
      const isFrozen = frozenSet.has(dateKey);
      const isToday = dateKey === todayKey;
      const isFuture = dateKey > todayKey;

      const cell = document.createElement(isFrozen ? 'button' : 'span');
      if (isFrozen) {
        cell.type = 'button';
        cell.setAttribute('aria-label', `${formatShortPolishDate(dateKey)} — zamrożenie serii`);
        cell.addEventListener('click', () => {
          global.ChoirAudio.playTap();
          showFreezePopover(dateKey);
        });
      }
      cell.className = 'streak-cal-day';
      cell.textContent = String(day);

      if (isPracticed) {
        cell.classList.add('streak-cal-day--practiced');
        cell.title = `${formatShortPolishDate(dateKey)} — ćwiczenie`;
      } else if (isFrozen) {
        cell.classList.add('streak-cal-day--frozen');
        cell.title = `${formatShortPolishDate(dateKey)} — automatyczne zamrożenie serii`;
      } else if (isFuture) {
        cell.classList.add('streak-cal-day--future');
      }

      if (isToday) {
        cell.classList.add('streak-cal-day--today');
      }

      els.streakCalendarGrid.appendChild(cell);
    }
  }

  function openStreakModal() {
    if (!els.streakModal) return;
    const now = new Date();
    streakCalYear = now.getFullYear();
    streakCalMonth = now.getMonth();
    updateStreakUI();
    renderStreakCalendar();
    els.streakModal.hidden = false;
  }

  function closeStreakModal() {
    if (!els.streakModal) return;
    hideFreezePopover();
    els.streakModal.hidden = true;
  }

  function loadCompletedStations() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (_) {
      return {};
    }
  }

  function saveCompletedStations() {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(state.completedStations));
    } catch (_) {
      // Ignore quota errors
    }
  }

  function loadOpenedStations() {
    try {
      const raw = global.localStorage.getItem(OPENED_STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (_) {
      return {};
    }
  }

  function saveOpenedStations() {
    try {
      global.localStorage.setItem(OPENED_STORAGE_KEY, JSON.stringify(state.openedStations));
    } catch (_) {
      // Ignore quota errors
    }
  }

  function markStationOpened(stationId) {
    if (!stationId) return;
    if (!state.openedStations[stationId]) {
      state.openedStations[stationId] = true;
      saveOpenedStations();
    }
  }

  function isStationOpened(stationId) {
    return Boolean(state.openedStations[stationId] || state.completedStations[stationId]);
  }

  function isSectionUnlocked(voice, section, visited) {
    if (!section) return false;
    const reqs = section.unlockAfterSections;
    if (!Array.isArray(reqs) || reqs.length === 0) return true;
    // If the singer already opened/completed any exercise in this section (e.g. via deep link), keep it visible
    if (Array.isArray(section.stations) && section.stations.some((st) => isStationOpened(st.id))) {
      return true;
    }
    if (!voice || !Array.isArray(voice.sections)) return false;
    const seen = visited || new Set();
    if (seen.has(section.id)) return false;
    seen.add(section.id);
    return reqs.some((reqId) => {
      const prevSec = voice.sections.find((s) => s.id === reqId);
      if (!prevSec || !isSectionUnlocked(voice, prevSec, seen)) return false;
      return Array.isArray(prevSec.stations) && prevSec.stations.some((st) => isStationOpened(st.id));
    });
  }

  function getVisibleSections(voice) {
    if (!voice || !Array.isArray(voice.sections)) return [];
    return voice.sections.filter((sec) => isSectionUnlocked(voice, sec));
  }

  function getVisibleStations(voice) {
    const out = [];
    getVisibleSections(voice).forEach((sec) => {
      (sec.stations || []).forEach((st) => {
        out.push({ section: sec, station: st });
      });
    });
    return out;
  }

  function getStationStars(stationId) {
    const entry = state.completedStations[stationId];
    if (!entry) return 0;
    if (typeof entry === 'object' && typeof entry.stars === 'number') {
      return entry.stars;
    }
    return 0;
  }

  function isStationCompleted(stationId) {
    return Boolean(state.completedStations[stationId]);
  }

  function getVoice() {
    return state.voiceId ? global.ChoirData.VOICES[state.voiceId] : null;
  }

  function getStationEntry() {
    const voice = getVoice();
    if (!voice || !state.stationId) return null;
    const all = global.ChoirData.getAllStations(voice);
    return all.find((item) => item.station.id === state.stationId) || null;
  }

  function countCompletedForVoice(voiceId) {
    const voice = global.ChoirData.VOICES[voiceId];
    const visible = getVisibleStations(voice);
    return visible.filter((item) => isStationCompleted(item.station.id)).length;
  }

  function updateVoiceBadges() {
    const pairs = [
      { id: 'alt', el: els.progressBadgeAlt },
      { id: 'sopran', el: els.progressBadgeSopran },
      { id: 'kontralt', el: els.progressBadgeKontralt },
      { id: 'bas', el: els.progressBadgeBas },
      { id: 'solo', el: els.progressBadgeSolo }
    ];

    pairs.forEach(({ id, el }) => {
      const voice = global.ChoirData.VOICES[id];
      if (!voice || !el) return;
      const visible = getVisibleStations(voice);
      if (voice.comingSoon) {
        el.textContent = 'Wkrótce...';
        el.classList.add('voice-card__progress--soon');
      } else {
        el.textContent = `${countCompletedForVoice(id)} / ${visible.length}`;
        el.classList.remove('voice-card__progress--soon');
      }
    });
  }

  function pickRandomBystanders(count) {
    const pool = global.ChoirData.BYSTANDER_POOL.slice();
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = pool[i];
      pool[i] = pool[j];
      pool[j] = tmp;
    }

    const picked = [];
    for (let i = 0; i < count; i++) {
      const item = pool[i % pool.length];
      picked.push({
        image: item.image,
        alt: item.alt,
        nudgeY: Math.round((Math.random() * 24) - 4),
        tilt: Math.round((Math.random() * 6) - 3)
      });
    }
    return picked;
  }

  function teardownActivePlayer() {
    if (state.activePlayer) {
      state.activePlayer.destroy();
      state.activePlayer = null;
    }
    if (Array.isArray(state.variantControllers) && state.variantControllers.length) {
      state.variantControllers.forEach((vc) => {
        if (vc && vc.player) vc.player.destroy();
      });
      state.variantControllers = [];
    }
    if (els.variantComparePanel) {
      els.variantComparePanel.innerHTML = '';
    }
    state.activeScoreRenderer = null;
    state.activeLyricsController = null;
    state.updateFullSongCueUI = null;
    if (els.views && els.views.exercise) {
      els.views.exercise.classList.remove('is-full-song', 'is-waiting-rest', 'is-entry-ramp', 'is-entry-now');
      els.views.exercise.style.setProperty('--entry-ramp', '0');
    }
    if (els.entryCueBanner) {
      els.entryCueBanner.hidden = true;
      els.entryCueBanner.classList.remove('is-waiting', 'is-ramping', 'is-entry-now', 'is-singing');
    }
  }

  function showView(viewName) {
    if (state.currentView === 'celebration' && viewName !== 'celebration') {
      global.ChoirConfetti.stop();
    }
    if (state.currentView === 'exercise' && viewName !== 'exercise') {
      teardownActivePlayer();
      hideIntroModal();
    }
    if (state.currentView === 'conductor' && viewName !== 'conductor' && global.ChoirConductor) {
      global.ChoirConductor.close();
    }
    state.currentView = viewName;
    Object.keys(els.views).forEach((key) => {
      els.views[key].classList.toggle('view--active', key === viewName);
    });
  }

  function applyVoiceTheme(voiceId) {
    els.app.classList.remove('theme-alt', 'theme-sopran', 'theme-kontralt', 'theme-bas', 'theme-solo');
    const voice = global.ChoirData.VOICES[voiceId];
    if (voice && voice.themeClass) {
      els.app.classList.add(voice.themeClass);
    }
  }

  // ==================== HASH DEEP-LINK ROUTING ====================
  const VOICE_HASH_SLUGS = { alt: 'alt', sopran: 'sop', kontralt: 'kontralt', bas: 'bas', solo: 'solo' };
  const VOICE_HASH_ALIASES = {
    alt: 'alt',
    sop: 'sopran',
    sopran: 'sopran',
    kontralt: 'kontralt',
    contralto: 'kontralt',
    kontr: 'kontralt',
    bas: 'bas',
    basso: 'bas',
    solo: 'solo',
    solista: 'solo',
    solisci: 'solo',
    soloist: 'solo'
  };

  function buildVoiceHash(voiceId) {
    const slug = VOICE_HASH_SLUGS[voiceId] || voiceId;
    return slug ? `#${slug}` : '';
  }

  function buildStationHash(voiceId, section, station) {
    const slug = VOICE_HASH_SLUGS[voiceId] || voiceId;
    if (!slug || !section || !station) return '';
    if (station.hashSlug) {
      return `#${slug}-${station.hashSlug}`;
    }
    if (station.branch && station.branchNumber) {
      return `#${slug}-${station.branch}-${station.branchNumber}`;
    }
    return `#${slug}-${section.number}-${station.number}`;
  }

  function setRouteHash(newHash, replace) {
    const normalized = newHash || '';
    if (global.location.hash === normalized) return;
    try {
      const base = `${global.location.pathname}${global.location.search}`;
      const target = normalized ? `${base}${normalized}` : base;
      if (replace) {
        global.history.replaceState(null, '', target);
      } else {
        global.history.pushState(null, '', target);
      }
    } catch (_) {
      global.location.hash = normalized;
    }
  }

  function parseRouteHash(rawHash) {
    const cleaned = String(rawHash || '').replace(/^#\/?/, '').trim().toLowerCase();
    if (!cleaned) {
      return { type: 'voices', welcomePreview: null };
    }

    // Preview anchors for Day 1 (featured) vs Day 2+ (subtle) welcome Start button
    if (cleaned === 'preview-day1' || cleaned === 'welcome-day1') {
      return { type: 'voices', welcomePreview: 'day1' };
    }
    if (cleaned === 'preview-day2' || cleaned === 'welcome-day2') {
      return { type: 'voices', welcomePreview: 'day2' };
    }

    // 0. Conductor view (all voices tablet score): #dyrygent, #wszystkie, #all, #conductor
    if (cleaned === 'dyrygent' || cleaned === 'wszystkie' || cleaned === 'all' || cleaned === 'conductor') {
      return { type: 'conductor' };
    }

    // 0b. Multi-device live rehearsal follower view: #proba, #rehearsal
    if (cleaned === 'proba' || cleaned === 'rehearsal') {
      return { type: 'rehearsal' };
    }

    // 1. Direct voice link: #alt, #sop, #sopran
    if (VOICE_HASH_ALIASES[cleaned]) {
      return { type: 'voice', voiceId: VOICE_HASH_ALIASES[cleaned] };
    }

    // 2. Short exercise link: #sop-2-2, #alt-1-3, #kontralt-1-1, #bas-1-1, #solo-1-1, #solo-5a-1, #solo-5b-2
    const match = cleaned.match(/^(alt|sop|sopran|kontralt|contralto|kontr|bas|basso|solo|solista|solisci|soloist)[-/](?:s)?(\d+)([a-z]?)[-.](?:e)?(\d+)$/);
    if (match) {
      const voiceId = VOICE_HASH_ALIASES[match[1]];
      const secNum = parseInt(match[2], 10);
      const branchLetter = match[3] || '';
      const exNum = parseInt(match[4], 10);
      const voice = global.ChoirData.VOICES[voiceId];
      if (voice && Array.isArray(voice.sections)) {
        const section = voice.sections.find((s) => s.number === secNum);
        const branchId = branchLetter ? `${secNum}${branchLetter}` : null;
        const station = section && Array.isArray(section.stations)
          ? (branchId
              ? section.stations.find((st) => st.branch === branchId && st.branchNumber === exNum)
              : section.stations.find((st) => st.number === exNum))
          : null;
        if (section && station) {
          return {
            type: 'exercise',
            voiceId,
            sectionId: section.id,
            stationId: station.id
          };
        }
      }
    }

    // 3. Exact station ID or custom hashSlug match: #sop-s2-e2, #alt-caly, #sop-caly, #sop-caly-wysoki
    const voiceIds = Object.keys(global.ChoirData.VOICES);
    for (const voiceId of voiceIds) {
      const voice = global.ChoirData.VOICES[voiceId];
      const slug = VOICE_HASH_SLUGS[voiceId] || voiceId;
      const all = global.ChoirData.getAllStations(voice);
      const found = all.find((item) => {
        if (item.station.id.toLowerCase() === cleaned) return true;
        if (item.station.hashSlug) {
          const hs = item.station.hashSlug.toLowerCase();
          return cleaned === `${slug}-${hs}` || cleaned === `${voiceId}-${hs}`;
        }
        return false;
      });
      if (found) {
        return {
          type: 'exercise',
          voiceId,
          sectionId: found.section.id,
          stationId: found.station.id
        };
      }
    }

    return { type: 'voices' };
  }

  function showRehearsalVoiceModal() {
    if (!els.rehearsalVoiceModal) return;
    els.rehearsalVoiceModal.hidden = false;
  }

  function hideRehearsalVoiceModal() {
    if (!els.rehearsalVoiceModal) return;
    els.rehearsalVoiceModal.hidden = true;
  }

  function openConductorView(opts) {
    hideIntroModal();
    hideRatingModal();
    hideRehearsalVoiceModal();
    teardownActivePlayer();
    const isFollower = Boolean(opts && opts.mode === 'follower');
    showView('conductor');
    if (!(opts && opts.skipHashPush)) {
      setRouteHash(isFollower ? '#proba' : '#dyrygent');
    }
    if (global.ChoirConductor) {
      global.ChoirConductor.open({
        mode: isFollower ? 'follower' : 'conductor',
        focusVoice: opts && opts.focusVoice ? opts.focusVoice : null,
        onRequestVoiceChange: () => {
          showRehearsalVoiceModal();
        }
      });
    }
  }

  function applyRouteFromHash() {
    const route = parseRouteHash(global.location.hash);

    if (route.type === 'conductor') {
      if (state.currentView === 'conductor') return;
      openConductorView({ skipHashPush: true, mode: 'conductor' });
      return;
    }

    if (route.type === 'rehearsal') {
      showView('voices');
      showRehearsalVoiceModal();
      return;
    }

    if (route.type === 'exercise') {
      if (
        state.currentView === 'exercise' &&
        state.voiceId === route.voiceId &&
        state.stationId === route.stationId
      ) {
        return;
      }
      state.voiceId = route.voiceId;
      applyVoiceTheme(route.voiceId);
      updateStreakUI();
      startExercise(route.sectionId, route.stationId, { skipHashPush: true });
      return;
    }

    if (route.type === 'voice') {
      if (state.currentView === 'path' && state.voiceId === route.voiceId) {
        return;
      }
      hideIntroModal();
      hideRatingModal();
      teardownActivePlayer();
      openVoicePath(route.voiceId, { skipHashPush: true });
      return;
    }

    updateWelcomeButtonStyle(route.welcomePreview || null);
    if (state.currentView !== 'voices') {
      hideIntroModal();
      hideRatingModal();
      teardownActivePlayer();
      updateVoiceBadges();
      updateStreakUI();
      showView('voices');
    }
  }

  // ==================== SECTIONS & WINDING PATH ====================
  function openVoicePath(voiceId, opts) {
    const voice = global.ChoirData.VOICES[voiceId];
    if (!voice) return;

    state.voiceId = voiceId;
    state.sectionId = null;
    state.stationId = null;
    applyVoiceTheme(voiceId);
    updateStreakUI();

    if (!opts || !opts.skipHashPush) {
      setRouteHash(buildVoiceHash(voiceId), false);
    }

    els.pathVoiceTitle.textContent = voice.name;

    if (voice.comingSoon) {
      els.pathHeaderStat.hidden = true;
      state.activeBystanders = pickRandomBystanders(1);
      renderComingSoonVoice(voice);
      showView('path');
      els.pathScroll.scrollTop = 0;
      return;
    }

    els.pathHeaderStat.hidden = false;
    const visibleSections = getVisibleSections(voice);
    const visibleStations = getVisibleStations(voice);
    const doneCount = countCompletedForVoice(voiceId);
    els.pathCompletedCount.textContent = `${doneCount}/${visibleStations.length}`;

    let totalSlots = 0;
    visibleSections.forEach((sec) => {
      totalSlots += sec.stations.length + (sec.hasMoreComing ? 1 : 0);
    });
    state.activeBystanders = pickRandomBystanders(Math.max(2, totalSlots));

    renderSections(voice);
    showView('path');

    const focusStationId = opts && opts.focusStationId ? opts.focusStationId : null;
    if (focusStationId) {
      const targetEl = els.pathSections.querySelector(`[data-station-id="${focusStationId}"]`);
      if (targetEl) {
        const scrollRect = els.pathScroll.getBoundingClientRect();
        const targetRect = targetEl.getBoundingClientRect();
        const targetTopInScroll = (targetRect.top - scrollRect.top) + els.pathScroll.scrollTop;
        const desiredOffset = Math.max(140, els.pathScroll.clientHeight * 0.42);
        els.pathScroll.scrollTop = Math.max(0, targetTopInScroll - desiredOffset);
      } else {
        els.pathScroll.scrollTop = 0;
      }
    } else {
      els.pathScroll.scrollTop = 0;
    }

    requestAnimationFrame(() => {
      requestAnimationFrame(drawAllSectionTrails);
    });
  }

  function renderComingSoonVoice(voice) {
    els.pathSections.innerHTML = '';

    const mascot = state.activeBystanders[0] || global.ChoirData.BYSTANDER_POOL[0];
    const card = document.createElement('div');
    card.className = 'coming-soon-card';
    card.innerHTML = `
      <div class="coming-soon-card__mascot-wrap">
        <img src="${mascot.image}" alt="${mascot.alt}" class="coming-soon-card__mascot">
      </div>
      <span class="coming-soon-card__eyebrow">GŁOS: ${voice.name.toUpperCase()}</span>
      <h2 class="coming-soon-card__title">${voice.placeholderTitle || 'Wkrótce...'}</h2>
      <p class="coming-soon-card__text">${voice.placeholderMessage || 'Ta sekcja pojawi się wkrótce.'}</p>
      <button type="button" class="btn-duo btn-duo--secondary" id="btn-coming-soon-back">
        Wróć do wyboru głosu
      </button>
    `;

    card.querySelector('#btn-coming-soon-back').addEventListener('click', () => {
      global.ChoirAudio.playTap();
      updateVoiceBadges();
      showView('voices');
    });

    els.pathSections.appendChild(card);
  }

  function createBystanderElement(bystander, side) {
    const bystanderBtn = document.createElement('button');
    bystanderBtn.type = 'button';
    bystanderBtn.className = `path-bystander path-bystander--${side}`;
    bystanderBtn.style.setProperty('--nudge-y', `${bystander.nudgeY || 0}px`);
    bystanderBtn.style.setProperty('--tilt', `${bystander.tilt || 0}deg`);
    bystanderBtn.setAttribute('aria-label', bystander.alt);

    bystanderBtn.innerHTML = `
      <img src="${bystander.image}" alt="${bystander.alt}" class="path-bystander__img" loading="lazy">
    `;

    bystanderBtn.addEventListener('click', () => {
      global.ChoirAudio.unlock();
      global.ChoirAudio.playMascot();
      bystanderBtn.classList.remove('is-wiggling');
      void bystanderBtn.offsetWidth;
      bystanderBtn.classList.add('is-wiggling');
    });

    return bystanderBtn;
  }

  function renderSections(voice) {
    els.pathSections.innerHTML = '';

    const visibleSections = getVisibleSections(voice);
    const visibleStations = getVisibleStations(voice);
    const firstUncompleted = visibleStations.find((item) => !isStationCompleted(item.station.id));
    const currentStationId = firstUncompleted
      ? firstUncompleted.station.id
      : (visibleStations[0] && visibleStations[0].station.id);

    const stageWidth = Math.min(els.pathScroll.clientWidth - 32 || global.innerWidth - 32, 440);
    const amplitude = Math.max(54, Math.min(84, stageWidth * 0.19));

    let bystanderCursor = 0;

    visibleSections.forEach((section) => {
      const origSecIdx = voice.sections.indexOf(section);
      const sectionEl = document.createElement('div');
      const themeIndex = ((origSecIdx >= 0 ? origSecIdx : 0) % 6) + 1;
      sectionEl.className = `path-section path-section--theme-${themeIndex}`;

      const bannerSticky = document.createElement('div');
      bannerSticky.className = 'path-banner-sticky';

      const banner = document.createElement('div');
      banner.className = `path-banner${section.optional ? ' path-banner--optional' : ''}${section.unnumbered ? ' path-banner--fullsong' : ''}`;
      const eyebrowText = section.unnumbered
        ? (section.eyebrowLabel || 'CAŁY UTWÓR')
        : `SEKCJA ${section.number}`;
      const optionalBadgeMarkup = section.optional
        ? `<span class="path-banner__optional-badge">${section.optionalLabel || 'Opcjonalna'}</span>`
        : '';
      banner.innerHTML = `
        <div class="path-banner__eyebrow-row">
          <span class="path-banner__eyebrow">${eyebrowText}</span>
          ${optionalBadgeMarkup}
        </div>
        <h2 class="path-banner__title">${section.title}</h2>
        <p class="path-banner__sub">${section.subtitle || ''}</p>
      `;
      bannerSticky.appendChild(banner);
      sectionEl.appendChild(bannerSticky);

      const stage = document.createElement('div');
      stage.className = 'path-stage';

      const trailSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      trailSvg.setAttribute('class', 'path-trail-svg');
      trailSvg.setAttribute('aria-hidden', 'true');
      stage.appendChild(trailSvg);

      const nodesHost = document.createElement('div');
      nodesHost.className = 'path-nodes';
      stage.appendChild(nodesHost);

      function buildStationCard(station, isBranchNode) {
        const stationWrap = document.createElement('div');
        stationWrap.className = `station station--lesson${station.optionalSmall ? ' station--optional-small' : ''}`;
        stationWrap.dataset.stationId = station.id;

        const isDone = isStationCompleted(station.id);
        const earnedStars = getStationStars(station.id);
        const isCurrent = station.id === currentStationId;

        const nodeWrap = document.createElement('div');
        nodeWrap.className = 'lesson-node-wrap';
        if (isBranchNode) {
          nodeWrap.dataset.branchAnchor = 'true';
        } else {
          nodeWrap.dataset.trailAnchor = 'true';
        }

        if (isCurrent) {
          const bubble = document.createElement('span');
          bubble.className = 'lesson-start-bubble';
          bubble.textContent = isDone ? 'POWTÓRZ' : 'START';
          nodeWrap.appendChild(bubble);
        }

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'lesson-node-btn';
        if (isDone) btn.classList.add('lesson-node-btn--done');
        if (isCurrent) btn.classList.add('lesson-node-btn--current');
        btn.setAttribute('aria-label', `${station.code ? station.code + ': ' : ''}${station.title}`);

        if (isDone) {
          btn.innerHTML = `
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polyline points="20 6 9 17 4 12"/>
            </svg>
          `;
        } else {
          btn.innerHTML = `
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6z"/>
            </svg>
          `;
        }

        btn.addEventListener('click', () => {
          global.ChoirAudio.unlock();
          global.ChoirAudio.playTap();
          startExercise(section.id, station.id);
        });

        nodeWrap.appendChild(btn);

        if (station.badge === 'turtle') {
          const turtleBadge = document.createElement('span');
          turtleBadge.className = 'station-turtle-badge';
          turtleBadge.title = 'Wolne tempo';
          turtleBadge.setAttribute('aria-label', 'Wolne tempo');
          turtleBadge.innerHTML = TURTLE_SVG;
          nodeWrap.appendChild(turtleBadge);
        } else if (station.badge === 'rabbit') {
          const rabbitBadge = document.createElement('span');
          rabbitBadge.className = 'station-rabbit-badge';
          rabbitBadge.title = 'Szybsze tempo';
          rabbitBadge.setAttribute('aria-label', 'Szybsze tempo');
          rabbitBadge.innerHTML = RABBIT_SVG;
          nodeWrap.appendChild(rabbitBadge);
        } else if (station.badge === 'metronome') {
          const metroBadge = document.createElement('span');
          metroBadge.className = 'station-metronome-badge';
          metroBadge.title = 'Dwa tempa (50 / 80 BPM)';
          metroBadge.setAttribute('aria-label', 'Dwa tempa');
          metroBadge.innerHTML = METRONOME_SVG;
          nodeWrap.appendChild(metroBadge);
        } else if (station.badge === 'focus') {
          const focusBadge = document.createElement('span');
          focusBadge.className = 'station-focus-badge';
          focusBadge.title = 'Ćwiczenie szczegółowe';
          focusBadge.setAttribute('aria-label', 'Ćwiczenie szczegółowe');
          focusBadge.innerHTML = FOCUS_SVG;
          nodeWrap.appendChild(focusBadge);
        } else if (station.badge === 'sparkle') {
          const sparkleBadge = document.createElement('span');
          sparkleBadge.className = 'station-sparkle-badge';
          sparkleBadge.title = 'Wprowadzenie motywacyjne';
          sparkleBadge.setAttribute('aria-label', 'Wprowadzenie motywacyjne');
          sparkleBadge.innerHTML = SPARKLE_SVG;
          nodeWrap.appendChild(sparkleBadge);
        }

        stationWrap.appendChild(nodeWrap);

        const caption = document.createElement('div');
        caption.className = 'lesson-node-caption';
        const codeMarkup = station.code
          ? `<span class="lesson-node-caption__code">${station.code}</span>`
          : '';
        const starsMarkup = earnedStars > 0
          ? `<span class="station-earned-stars" aria-label="${earnedStars} z 3 gwiazdek">${STAR_SVG.repeat(earnedStars)}</span>`
          : '';
        caption.innerHTML = `
          ${codeMarkup}
          <span class="lesson-node-caption__title">${station.title}</span>
          ${starsMarkup}
        `;
        stationWrap.appendChild(caption);
        return stationWrap;
      }

      if (Array.isArray(section.branches) && section.branches.length >= 2) {
        stage.classList.add('path-stage--branched');
        nodesHost.classList.add('path-nodes--branched');

        // Render any shared pre-branch stations (e.g. motivational intro) centered above the fork hub
        const preBranchStations = section.stations.filter((st) => !st.branch);
        preBranchStations.forEach((station) => {
          const row = document.createElement('div');
          row.className = 'path-row path-row--prebranch';
          const stationWrap = buildStationCard(station, false);
          stationWrap.style.setProperty('--offset-x', '0px');
          row.appendChild(stationWrap);
          nodesHost.appendChild(row);
        });

        // Top-center visual fork hub where the road splits into branches
        const forkHub = document.createElement('div');
        forkHub.className = 'path-fork-hub';
        forkHub.dataset.forkOrigin = 'true';
        forkHub.setAttribute('aria-hidden', 'true');
        forkHub.innerHTML = `
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="5" r="2.2"/>
            <path d="M12 7.2v2.3c0 2.5-5 2.5-5 5.5v3.5"/>
            <path d="M12 9.5c0 2.5 5 2.5 5 5.5v3.5"/>
            <polyline points="4.5 16 7 18.5 9.5 16"/>
            <polyline points="14.5 16 17 18.5 19.5 16"/>
          </svg>
        `;
        nodesHost.appendChild(forkHub);

        const branchesGrid = document.createElement('div');
        branchesGrid.className = 'path-branches-grid';

        section.branches.forEach((branch) => {
          const branchCol = document.createElement('div');
          branchCol.className = `path-branch ${branch.themeClass || ''}`.trim();
          branchCol.dataset.branchId = branch.id;

          const branchPill = document.createElement('div');
          branchPill.className = 'path-branch__pill';
          branchPill.textContent = branch.label;
          branchCol.appendChild(branchPill);

          const branchNodes = document.createElement('div');
          branchNodes.className = 'path-branch__nodes';

          const branchStations = section.stations.filter((st) => st.branch === branch.id);
          branchStations.forEach((station) => {
            branchNodes.appendChild(buildStationCard(station, true));
          });

          branchCol.appendChild(branchNodes);
          branchesGrid.appendChild(branchCol);
        });

        nodesHost.appendChild(branchesGrid);
      } else {
        section.stations.forEach((station, index) => {
          const row = document.createElement('div');
          row.className = 'path-row';

          const dir = index % 2 === 0 ? -1 : 1;
          const offsetX = Math.round(dir * amplitude * 0.92);

          const stationWrap = buildStationCard(station, false);
          stationWrap.style.setProperty('--offset-x', `${offsetX}px`);
          row.appendChild(stationWrap);

          const bystander = state.activeBystanders[bystanderCursor++];
          if (bystander) {
            const side = dir < 0 ? 'right' : 'left';
            row.appendChild(createBystanderElement(bystander, side));
          }

          nodesHost.appendChild(row);
        });
      }

      if (section.hasMoreComing) {
        const isBranched = Array.isArray(section.branches) && section.branches.length >= 2;
        const nextIndex = section.stations.length;
        const dir = nextIndex % 2 === 0 ? -1 : 1;
        const offsetX = isBranched ? 0 : Math.round(dir * amplitude * 0.92);

        const row = document.createElement('div');
        row.className = 'path-row path-row--upcoming';

        const upcomingWrap = document.createElement('div');
        upcomingWrap.className = 'station station--upcoming';
        upcomingWrap.style.setProperty('--offset-x', `${offsetX}px`);

        const nodeWrap = document.createElement('div');
        nodeWrap.className = 'upcoming-node-wrap';
        if (isBranched) {
          nodeWrap.dataset.forkMerge = 'true';
        } else {
          nodeWrap.dataset.trailAnchor = 'true';
        }
        nodeWrap.dataset.trailTail = 'true';
        nodeWrap.innerHTML = `
          <div class="upcoming-node" aria-hidden="true">
            <span class="upcoming-node__dots">
              <span></span><span></span><span></span>
            </span>
          </div>
        `;
        upcomingWrap.appendChild(nodeWrap);

        const caption = document.createElement('div');
        caption.className = 'lesson-node-caption lesson-node-caption--upcoming';
        caption.innerHTML = `
          <span class="lesson-node-caption__title">Więcej wkrótce...</span>
          <span class="lesson-node-caption__meta">Kolejne ćwiczenia w drodze</span>
        `;
        upcomingWrap.appendChild(caption);

        const trailDots = document.createElement('div');
        trailDots.className = 'upcoming-trail-dots';
        trailDots.setAttribute('aria-hidden', 'true');
        trailDots.innerHTML = '<span></span><span></span><span></span>';
        upcomingWrap.appendChild(trailDots);

        row.appendChild(upcomingWrap);

        if (!isBranched) {
          const nextBystander = state.activeBystanders[bystanderCursor++];
          if (nextBystander) {
            const side = dir < 0 ? 'right' : 'left';
            row.appendChild(createBystanderElement(nextBystander, side));
          }
        }

        nodesHost.appendChild(row);
      }

      sectionEl.appendChild(stage);
      els.pathSections.appendChild(sectionEl);
    });
  }

  function drawAllSectionTrails() {
    if (state.currentView !== 'path') return;
    const stages = els.pathSections.querySelectorAll('.path-stage');
    stages.forEach((stage, stageIndex) => {
      const trailSvg = stage.querySelector('.path-trail-svg');
      const nodesHost = stage.querySelector('.path-nodes');
      if (!trailSvg || !nodesHost) return;

      const stageRect = stage.getBoundingClientRect();
      if (!stageRect.width || !stageRect.height) return;

      const centerPoint = (el) => {
        const r = el.getBoundingClientRect();
        return {
          x: r.left - stageRect.left + r.width / 2,
          y: r.top - stageRect.top + r.height / 2,
          isTail: el.dataset.trailTail === 'true'
        };
      };

      const buildSmoothPath = (pts) => {
        if (!pts.length) return '';
        let pathD = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
        for (let i = 0; i < pts.length - 1; i++) {
          const p0 = pts[i];
          const p1 = pts[i + 1];
          const midY = (p0.y + p1.y) / 2;
          pathD += ` C ${p0.x.toFixed(1)} ${midY.toFixed(1)}, ${p1.x.toFixed(1)} ${midY.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
        }
        return pathD;
      };

      const buildTailMarkup = (last) => {
        if (!last || !last.isTail) return '';
        const targetX = stageRect.width * 0.5;
        const tailEndY = Math.min(stageRect.height - 6, last.y + 135);
        const midY = (last.y + tailEndY) / 2;
        const tailD = `M ${last.x.toFixed(1)} ${last.y.toFixed(1)} C ${last.x.toFixed(1)} ${midY.toFixed(1)}, ${targetX.toFixed(1)} ${midY.toFixed(1)}, ${targetX.toFixed(1)} ${tailEndY.toFixed(1)}`;
        const outerGradId = `trail-fade-outer-${stageIndex}`;
        const innerGradId = `trail-fade-inner-${stageIndex}`;
        return `
          <defs>
            <linearGradient id="${outerGradId}" x1="0" y1="${last.y.toFixed(1)}" x2="0" y2="${tailEndY.toFixed(1)}" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="#E2E8F0" stop-opacity="0.9"/>
              <stop offset="100%" stop-color="#E2E8F0" stop-opacity="0"/>
            </linearGradient>
            <linearGradient id="${innerGradId}" x1="0" y1="${last.y.toFixed(1)}" x2="0" y2="${tailEndY.toFixed(1)}" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="#CBD5E1" stop-opacity="0.9"/>
              <stop offset="100%" stop-color="#CBD5E1" stop-opacity="0"/>
            </linearGradient>
          </defs>
          <path d="${tailD}" fill="none" stroke="url(#${outerGradId})" stroke-width="14" stroke-linecap="round"/>
          <path d="${tailD}" fill="none" stroke="url(#${innerGradId})" stroke-width="4" stroke-dasharray="8 12" stroke-linecap="round"/>
        `;
      };

      if (stage.classList.contains('path-stage--branched')) {
        const forkOriginEl = nodesHost.querySelector('[data-fork-origin="true"]');
        const forkMergeEl = nodesHost.querySelector('[data-fork-merge="true"]');
        const branchCols = Array.from(nodesHost.querySelectorAll('.path-branch'));
        const originPt = forkOriginEl ? centerPoint(forkOriginEl) : { x: stageRect.width / 2, y: 12 };
        const mergePt = forkMergeEl ? centerPoint(forkMergeEl) : null;

        const branchPaths = [];
        const preAnchors = Array.from(nodesHost.querySelectorAll('[data-trail-anchor="true"]'));
        if (preAnchors.length) {
          branchPaths.push(buildSmoothPath([...preAnchors.map(centerPoint), originPt]));
        }
        branchCols.forEach((col) => {
          const anchors = Array.from(col.querySelectorAll('[data-branch-anchor="true"]'));
          if (!anchors.length) return;
          const pts = [originPt, ...anchors.map(centerPoint)];
          if (mergePt) pts.push(mergePt);
          branchPaths.push(buildSmoothPath(pts));
        });

        const tailMarkup = buildTailMarkup(mergePt);
        const outerPaths = branchPaths
          .map((pd) => `<path d="${pd}" fill="none" stroke="#E2E8F0" stroke-width="14" stroke-linecap="round"/>`)
          .join('');
        const innerPaths = branchPaths
          .map((pd) => `<path d="${pd}" fill="none" stroke="#CBD5E1" stroke-width="4" stroke-dasharray="10 12" stroke-linecap="round"/>`)
          .join('');

        trailSvg.setAttribute('viewBox', `0 0 ${stageRect.width} ${stageRect.height}`);
        trailSvg.innerHTML = `${tailMarkup}${outerPaths}${innerPaths}`;
        return;
      }

      const anchors = nodesHost.querySelectorAll('[data-trail-anchor="true"]');
      if (anchors.length < 2) {
        trailSvg.innerHTML = '';
        return;
      }

      const points = Array.from(anchors).map(centerPoint);
      const d = buildSmoothPath(points);
      const tailMarkup = buildTailMarkup(points[points.length - 1]);

      trailSvg.setAttribute('viewBox', `0 0 ${stageRect.width} ${stageRect.height}`);
      trailSvg.innerHTML = `
        ${tailMarkup}
        <path d="${d}" fill="none" stroke="#E2E8F0" stroke-width="14" stroke-linecap="round"/>
        <path d="${d}" fill="none" stroke="#CBD5E1" stroke-width="4" stroke-dasharray="10 12" stroke-linecap="round"/>
      `;
    });
  }

  // ==================== FULL-TEXT KARAOKE LYRICS (REPEATED 3×) ====================
  function createLyricsController(lyricsModel, opts) {
    els.lyricsBody.innerHTML = '';
    els.lyricsPassDots.innerHTML = '';

    const emphasizeWords = new Set(
      (opts && Array.isArray(opts.emphasizeSyllableWords) ? opts.emphasizeSyllableWords : [])
        .map((w) => String(w).toLowerCase())
    );
    const fullSongMode = Boolean(opts && opts.fullSongMode);
    const restSpans = (opts && Array.isArray(opts.restSpans)) ? opts.restSpans : [];
    const restCues = (opts && Array.isArray(opts.restCues)) ? opts.restCues : [];
    const lineMeta = Array.isArray(lyricsModel.lineMeta) ? lyricsModel.lineMeta : [];

    const passCount = Math.max(1, lyricsModel.passCount || 3);
    const dotEls = [];
    for (let p = 0; p < passCount; p++) {
      const dot = document.createElement('span');
      dot.className = 'lyrics-pass-dot';
      if (p === 0) dot.classList.add('is-current');
      els.lyricsPassDots.appendChild(dot);
      dotEls.push(dot);
    }
    els.lyricsPassCounter.textContent = `1 / ${passCount}`;

    const syllableRefs = [];
    const scrollItems = [];
    const restCueRefs = [];
    let nextRestSpanIdx = 0;

    function maybeInsertRestCueBeforeBeat(firstBeatOfLine) {
      if (!fullSongMode) return;
      while (nextRestSpanIdx < restSpans.length && restSpans[nextRestSpanIdx].entryBeat <= firstBeatOfLine + 0.05) {
        const sp = restSpans[nextRestSpanIdx];
        const cfg = restCues[nextRestSpanIdx] || {};
        const cueEl = document.createElement('div');
        cueEl.className = 'lyrics-rest-cue';
        cueEl.innerHTML = `
          <span>${cfg.label || 'Pauza — słuchaj innych głosów'}</span>
          <span class="lyrics-rest-cue__badge">${cfg.badge || 'PAUZA'}</span>
        `;
        els.lyricsBody.appendChild(cueEl);
        const refObj = { el: cueEl, startBeat: sp.startBeat, endBeat: sp.endBeat, entryBeat: sp.entryBeat };
        restCueRefs.push(refObj);
        scrollItems.push({ el: cueEl, startBeat: sp.startBeat, endBeat: sp.endBeat, isRestCue: true });
        nextRestSpanIdx++;
      }
    }

    lyricsModel.lines.forEach((words, lineIdx) => {
      const firstTiming = words[0] && words[0].syllables[0] && words[0].syllables[0].timings[0];
      if (firstTiming) {
        maybeInsertRestCueBeforeBeat(firstTiming.startBeat);
      }

      const meta = lineMeta[lineIdx];
      if (fullSongMode && meta && meta.sectionRehearsal) {
        const secTag = document.createElement('span');
        secTag.className = 'lyrics-section-tag';
        secTag.textContent = `Sekcja ${meta.sectionRehearsal}`;
        els.lyricsBody.appendChild(secTag);
      }

      const lineEl = document.createElement('p');
      lineEl.className = 'lyrics-line';

      words.forEach((word, wIdx) => {
        const wordEl = document.createElement('span');
        wordEl.className = 'lyrics-word';
        if (word.hasScoop) wordEl.classList.add('lyrics-word--scoop');

        const normalizedWord = word.syllables
          .map((s) => s.text)
          .join('')
          .replace(/[^a-zA-Z]/g, '')
          .toLowerCase();
        const isSylSplitEmphasis = word.syllables.length >= 2 && emphasizeWords.has(normalizedWord);
        if (isSylSplitEmphasis) {
          wordEl.classList.add('lyrics-word--syl-split');
        }

        word.syllables.forEach((syl, sIdx) => {
          if (syl.hasScoop && syl.text.length > 1) {
            // Place the scoop strictly under the first letter ("Y" in "Yes!")
            const firstChar = syl.text.charAt(0);
            const restChars = syl.text.slice(1);

            const letterWrap = document.createElement('span');
            letterWrap.className = 'lyrics-scoop-letter';

            const firstEl = document.createElement('span');
            firstEl.className = 'lyrics-syl';
            firstEl.textContent = firstChar;
            letterWrap.appendChild(firstEl);

            const scoopWrap = document.createElement('span');
            scoopWrap.className = 'lyrics-scoop';
            scoopWrap.innerHTML = LYRIC_SCOOP_SVG;
            letterWrap.appendChild(scoopWrap);

            const restEl = document.createElement('span');
            restEl.className = 'lyrics-syl';
            restEl.textContent = restChars;

            wordEl.appendChild(letterWrap);
            wordEl.appendChild(restEl);

            syllableRefs.push({
              timings: syl.timings,
              firstEl,
              restEl,
              scoopEl: scoopWrap,
              splitRatio: 1 / syl.text.length
            });
          } else if (isSylSplitEmphasis) {
            const chunk = document.createElement('span');
            chunk.className = 'lyrics-syl-chunk';

            const sylEl = document.createElement('span');
            sylEl.className = 'lyrics-syl';
            sylEl.textContent = syl.text;
            chunk.appendChild(sylEl);
            wordEl.appendChild(chunk);

            if (sIdx < word.syllables.length - 1) {
              const sep = document.createElement('span');
              sep.className = 'lyrics-syl-sep';
              sep.textContent = '-';
              wordEl.appendChild(sep);
            }

            syllableRefs.push({
              timings: syl.timings,
              el: sylEl,
              chunkEl: chunk,
              scoopEl: null
            });
          } else {
            const sylEl = document.createElement('span');
            sylEl.className = 'lyrics-syl';
            if (syl.accentText) sylEl.classList.add('lyrics-syl--accent');
            else if (syl.softText) sylEl.classList.add('lyrics-syl--soft');
            sylEl.textContent = syl.displayHyphen ? `${syl.text}-` : syl.text;
            wordEl.appendChild(sylEl);

            syllableRefs.push({
              timings: syl.timings,
              el: sylEl,
              scoopEl: null
            });
          }
        });

        lineEl.appendChild(wordEl);
        if (wIdx < words.length - 1) {
          lineEl.appendChild(document.createTextNode(' '));
        }
      });

      els.lyricsBody.appendChild(lineEl);
      if (firstTiming) {
        scrollItems.push({ el: lineEl, startBeat: firstTiming.startBeat, isRestCue: false, lineIdx });
      }
    });

    const lineEls = Array.from(els.lyricsBody.querySelectorAll('.lyrics-line'));
    const lineBeatRanges = [];
    let sylCursor = 0;
    lyricsModel.lines.forEach((words, lineIdx) => {
      let count = 0;
      words.forEach((w) => { count += w.syllables.length; });
      const refsInLine = syllableRefs.slice(sylCursor, sylCursor + count);
      sylCursor += count;
      lineBeatRanges.push({
        el: lineEls[lineIdx],
        refs: refsInLine
      });
    });
    let lastScrolledKey = null;

    function getActivePassIndex(beat) {
      const ranges = lyricsModel.passRanges || [];
      if (!ranges.length) return 0;
      for (let i = ranges.length - 1; i >= 0; i--) {
        if (beat >= ranges[i].startBeat) {
          return i;
        }
      }
      return 0;
    }

    function updateProgress(beat) {
      const activePass = beat < 0 ? 0 : getActivePassIndex(beat);

      els.lyricsPassCounter.textContent = `${activePass + 1} / ${passCount}`;
      els.lyricsPassDots.setAttribute('aria-label', `Powtórzenie ${activePass + 1} z ${passCount}`);
      dotEls.forEach((dot, idx) => {
        dot.classList.toggle('is-done', idx < activePass);
        dot.classList.toggle('is-current', idx === activePass);
      });

      for (const ref of syllableRefs) {
        const timing = ref.timings[activePass];
        let progress = 0;
        let isPassed = false;

        if (timing && beat >= timing.startBeat) {
          isPassed = true;
          const dur = Math.max(0.05, timing.endBeat - timing.startBeat);
          progress = Math.min(1, Math.max(0, (beat - timing.startBeat) / dur));
        }

        if (ref.firstEl && ref.restEl) {
          const split = ref.splitRatio || 0.3;
          const firstPct = Math.min(100, (progress / split) * 100);
          const restPct = progress <= split ? 0 : Math.min(100, ((progress - split) / (1 - split)) * 100);
          ref.firstEl.style.setProperty('--fill', `${firstPct.toFixed(1)}%`);
          ref.firstEl.classList.toggle('is-passed', isPassed);
          ref.restEl.style.setProperty('--fill', `${restPct.toFixed(1)}%`);
          ref.restEl.classList.toggle('is-passed', progress > split);
          if (ref.scoopEl) {
            ref.scoopEl.classList.toggle('is-passed', isPassed);
          }
        } else if (ref.el) {
          ref.el.style.setProperty('--fill', `${(progress * 100).toFixed(1)}%`);
          ref.el.classList.toggle('is-passed', isPassed);
          if (ref.chunkEl) {
            ref.chunkEl.classList.toggle('is-passed', isPassed);
          }
        }
      }

      // Highlight active rest-cue cards in full-song mode
      for (const rc of restCueRefs) {
        const inSpan = beat >= rc.startBeat && beat < rc.entryBeat;
        const inRamp = beat >= rc.entryBeat - 4 && beat < rc.entryBeat;
        rc.el.classList.toggle('is-active', inSpan && !inRamp);
        rc.el.classList.toggle('is-ramping', inRamp);
      }

      // Auto-scroll long lyrics panels (full-song / 16-bar solo) to keep active line or rest cue visible
      if (els.lyricsPanel && els.lyricsPanel.scrollHeight > els.lyricsPanel.clientHeight + 8) {
        if (beat < 0) {
          lastScrolledKey = null;
          els.lyricsPanel.scrollTop = 0;
        } else {
          let targetEl = null;
          let targetKey = null;
          if (fullSongMode && scrollItems.length) {
            for (let i = 0; i < scrollItems.length; i++) {
              if (beat >= scrollItems[i].startBeat - 0.05) {
                targetEl = scrollItems[i].el;
                targetKey = `item-${i}`;
              }
            }
          } else {
            for (let i = 0; i < lineBeatRanges.length; i++) {
              const refs = lineBeatRanges[i].refs;
              if (!refs.length) continue;
              const firstT = refs[0].timings[activePass];
              if (firstT && beat >= firstT.startBeat) {
                targetEl = lineBeatRanges[i].el;
                targetKey = `line-${i}`;
              }
            }
          }
          if (targetEl && targetKey !== lastScrolledKey) {
            lastScrolledKey = targetKey;
            const panelRect = els.lyricsPanel.getBoundingClientRect();
            const lineRect = targetEl.getBoundingClientRect();
            const lineOffsetInPanel = (lineRect.top - panelRect.top) + els.lyricsPanel.scrollTop;
            const targetTop = Math.max(
              0,
              lineOffsetInPanel - els.lyricsPanel.clientHeight * 0.32
            );
            els.lyricsPanel.scrollTo({ top: targetTop, behavior: 'smooth' });
          }
        }
      }
    }

    function reset() {
      updateProgress(-1);
    }

    reset();
    return {
      updateProgress,
      reset
    };
  }

  // ==================== SEEKER & BPM STEPPER ====================
  function formatTimeSec(totalSeconds) {
    const clamped = Math.max(0, Math.floor(totalSeconds));
    const mins = Math.floor(clamped / 60);
    const secs = clamped % 60;
    return `${mins}:${String(secs).padStart(2, '0')}`;
  }

  function updateSeekerUI(currentBeat, totalBeats, bpm) {
    const safeTotal = Math.max(0.001, totalBeats || 1);
    const clampedBeat = Math.min(safeTotal, Math.max(0, currentBeat || 0));
    const ratio = clampedBeat / safeTotal;
    const pct = (ratio * 100).toFixed(2);

    els.scoreSeeker.value = String(Math.round(ratio * 1000));
    els.scoreSeeker.style.setProperty('--seek-pct', `${pct}%`);

    const bps = (bpm || state.currentTempo || 40) / 60;
    els.seekerTimeCurrent.textContent = formatTimeSec(clampedBeat / bps);
    els.seekerTimeTotal.textContent = formatTimeSec(safeTotal / bps);
  }

  function getSpeedMeta(bpm) {
    if (bpm >= 70) {
      return { iconMarkup: RABBIT_SVG, speedMode: 'fast' };
    }
    if (bpm <= 40) {
      return { iconMarkup: TURTLE_SVG, speedMode: 'slow' };
    }
    return { iconMarkup: METRONOME_SVG, speedMode: 'medium' };
  }

  function updateBpmUI() {
    const bpm = state.currentTempo;
    const opts = state.tempoOptions;
    const idx = opts.indexOf(bpm);

    els.exerciseTempoText.textContent = `${bpm} BPM`;

    const { iconMarkup, speedMode } = getSpeedMeta(bpm);

    els.bpmSpeedIcon.innerHTML = iconMarkup;
    els.bpmStepper.dataset.speed = speedMode;
    const isFixedTempo = opts.length <= 1;
    els.btnBpmDown.hidden = isFixedTempo;
    els.btnBpmUp.hidden = isFixedTempo;
    els.btnBpmDown.disabled = isFixedTempo || idx <= 0;
    els.btnBpmUp.disabled = isFixedTempo || idx < 0 || idx >= opts.length - 1;

    if (state.activePlayer) {
      updateSeekerUI(
        state.activePlayer.getCurrentBeat(),
        state.activePlayer.getTotalBeats(),
        bpm
      );
    }
  }

  function isCurrentFocusStepMode() {
    if (state.isStepScore) return true;
    if (!state.isFocusDrill) return false;
    const sp = state.focusSubparts[state.focusSubpartIndex];
    return Boolean(sp && sp.mode === 'step');
  }

  function renderFocusPickupCue() {
    if (!els.focusPickupCue) return;
    els.focusPickupCue.innerHTML = '';
    if (!state.focusPickupNotes.length) {
      els.focusPickupCue.hidden = true;
      return;
    }
    state.focusPickupNotes.forEach((pn, idx) => {
      const span = document.createElement('span');
      span.className = 'focus-pickup-word';
      span.dataset.pickupIdx = String(idx);
      span.textContent = pn.text || '';
      els.focusPickupCue.appendChild(span);
    });
  }

  function updateFocusCountInUI(beat) {
    if (!els.focusCountin || !els.focusCountinDots) return;

    if (isCurrentFocusStepMode()) {
      els.focusCountin.classList.remove('is-singing');
      els.focusCountinLabel.textContent = 'Nuta po nucie';
      if (els.focusCountinBeats) els.focusCountinBeats.hidden = true;
      if (els.focusPickupCue) els.focusPickupCue.hidden = true;
      if (els.focusStepCounter) {
        els.focusStepCounter.hidden = false;
        const total = state.focusNotes.length || 6;
        const cur = state.focusStepIndex >= 0 ? state.focusStepIndex + 1 : 0;
        els.focusStepCounter.textContent = `Nuta ${cur} / ${total}`;
      }
      return;
    }

    if (els.focusCountinBeats) els.focusCountinBeats.hidden = false;
    if (els.focusStepCounter) els.focusStepCounter.hidden = true;
    if (els.focusPickupCue) {
      els.focusPickupCue.hidden = state.focusPickupNotes.length === 0;
      const wordEls = els.focusPickupCue.querySelectorAll('.focus-pickup-word');
      wordEls.forEach((el, idx) => {
        const pn = state.focusPickupNotes[idx];
        if (!pn || beat < 0) {
          el.classList.remove('is-active', 'is-passed');
          return;
        }
        const endBeat = pn.beat + (pn.durationBeats || 0.5);
        el.classList.toggle('is-active', beat >= pn.beat && beat < endBeat);
        el.classList.toggle('is-passed', beat >= endBeat);
      });
    }

    if (beat < 0) {
      els.focusCountin.classList.remove('is-singing');
      els.focusCountinLabel.textContent = 'Odliczanie';
      els.focusCountinDots.forEach((dot) => {
        dot.classList.remove('is-active', 'is-passed');
      });
      return;
    }

    if (beat < state.focusCountInBeats) {
      const activeIdx = Math.floor(beat);
      els.focusCountin.classList.remove('is-singing');
      els.focusCountinLabel.textContent = 'Odliczanie';
      els.focusCountinDots.forEach((dot, idx) => {
        dot.classList.toggle('is-active', idx === activeIdx);
        dot.classList.toggle('is-passed', idx < activeIdx);
      });
    } else {
      els.focusCountin.classList.add('is-singing');
      els.focusCountinLabel.textContent = 'Śpiewaj!';
      els.focusCountinDots.forEach((dot) => {
        dot.classList.remove('is-active');
        dot.classList.add('is-passed');
      });
    }
  }

  function updateFocusReplayHint() {
    if (!els.lyricsReplayHint) return;

    if (isCurrentFocusStepMode()) {
      const total = state.focusNotes.length || 6;
      const nextSp = state.focusSubparts[state.focusSubpartIndex + 1];
      const nextTarget = nextSp && nextSp.bpm ? `${nextSp.bpm} BPM` : 'kolejnego etapu';
      if (els.lyricsTapCue) {
        els.lyricsTapCue.hidden = false;
        els.lyricsTapCue.classList.toggle('is-subtle', state.focusStepIndex >= 0);
      }
      if (state.focusStepIndex < 0) {
        if (els.lyricsTapCueText) {
          els.lyricsTapCueText.textContent = 'Dotknij dowolnego miejsca, aby zagrać nutę';
        }
        els.lyricsReplayHint.textContent = '';
        els.lyricsReplayHint.hidden = true;
      } else if (state.focusStepIndex >= total - 1) {
        if (els.lyricsTapCueText) {
          els.lyricsTapCueText.textContent = 'Dotknij ponownie od początku';
        }
        els.lyricsReplayHint.textContent = `Koniec frazy — powtórz lub przejdź do ${nextTarget}`;
        els.lyricsReplayHint.hidden = false;
      } else {
        if (els.lyricsTapCueText) {
          els.lyricsTapCueText.textContent = `Dotknij ekranu · nuta ${state.focusStepIndex + 1} / ${total}`;
        }
        els.lyricsReplayHint.textContent = '';
        els.lyricsReplayHint.hidden = true;
      }
      return;
    }

    if (els.lyricsTapCue) {
      els.lyricsTapCue.hidden = true;
    }
    els.lyricsReplayHint.hidden = false;

    const plays = state.focusPlayCounts[state.focusSubpartIndex] || 0;
    const isLast = state.focusSubpartIndex >= state.focusSubparts.length - 1;
    if (plays === 0) {
      els.lyricsReplayHint.textContent = 'Możesz odtwarzać dowolną liczbę razy';
    } else if (isLast) {
      els.lyricsReplayHint.textContent = `Odtworzono ${plays}× — powtórz lub zakończ`;
    } else {
      els.lyricsReplayHint.textContent = `Odtworzono ${plays}× — powtórz lub przejdź dalej`;
    }
  }

  function spawnTapRipple(clientX, clientY, variant) {
    if (!els.lyricsPanel) return;
    const rect = els.lyricsPanel.getBoundingClientRect();
    const x = typeof clientX === 'number' && clientX >= rect.left && clientX <= rect.right
      ? clientX - rect.left
      : rect.width / 2;
    const baseY = typeof clientY === 'number' && clientY >= rect.top && clientY <= rect.bottom
      ? clientY - rect.top
      : rect.height / 2;
    const y = baseY + (els.lyricsPanel.scrollTop || 0);

    const ripple = document.createElement('span');
    ripple.className = variant === 'teal' ? 'tap-ripple tap-ripple--teal' : 'tap-ripple';
    ripple.style.left = `${x.toFixed(1)}px`;
    ripple.style.top = `${y.toFixed(1)}px`;
    els.lyricsPanel.appendChild(ripple);
    global.setTimeout(() => ripple.remove(), 480);
  }

  function updateStepScoreControlsUI() {
    if (!state.isStepScore) return;
    const total = state.focusNotes.length || 0;
    const isPlayingDiv = Boolean(
      state.stepPlayingDivIdx >= 0 && state.activePlayer && state.activePlayer.isPlaying()
    );

    if (els.btnStepNextLabel) {
      if (!total) {
        els.btnStepNextLabel.textContent = 'Następna nuta';
      } else if (state.focusStepIndex >= total - 1) {
        const firstTxt = state.focusNotes[0] && state.focusNotes[0].lyric && state.focusNotes[0].lyric.text
          ? state.focusNotes[0].lyric.text.trim()
          : '';
        els.btnStepNextLabel.textContent = firstTxt
          ? `Od początku · „${firstTxt}”`
          : 'Od początku';
      } else {
        const nextNote = state.focusNotes[state.focusStepIndex + 1];
        const nextTxt = nextNote && nextNote.lyric && nextNote.lyric.text
          ? nextNote.lyric.text.trim()
          : '';
        els.btnStepNextLabel.textContent = nextTxt
          ? `Następna nuta · „${nextTxt}”`
          : 'Następna nuta';
      }
    }

    if (els.btnStepPrevDiv) {
      els.btnStepPrevDiv.disabled = state.focusStepIndex < 0 && !isPlayingDiv;
    }
    if (els.btnStepRepeat) {
      els.btnStepRepeat.disabled = state.focusStepIndex < 0;
    }
    if (els.btnStepPlayDiv) {
      els.btnStepPlayDiv.classList.toggle('is-playing', isPlayingDiv);
    }
    if (els.btnStepPlayDivLabel) {
      els.btnStepPlayDivLabel.textContent = isPlayingDiv ? 'Stop' : 'Graj 40 BPM';
    }
    if (els.iconStepDivPlay && els.iconStepDivStop) {
      if (isPlayingDiv) {
        els.iconStepDivPlay.setAttribute('hidden', '');
        els.iconStepDivStop.removeAttribute('hidden');
      } else {
        els.iconStepDivPlay.removeAttribute('hidden');
        els.iconStepDivStop.setAttribute('hidden', '');
      }
    }
  }

  function stopStepDivisionPlayback() {
    state.stepPlayingDivIdx = -1;
    if (state.activePlayer && state.activePlayer.isPlaying()) {
      state.activePlayer.pause();
    }
    updateStepScoreControlsUI();
  }

  function stepScoreNextNote() {
    if (!state.isStepScore || !state.focusNotes.length) return;
    stopStepDivisionPlayback();
    state.stepRepeatStreak = 0;
    state.stepRepeatEndMs = 0;

    const nextIdx = (state.focusStepIndex + 1) % state.focusNotes.length;
    state.focusStepIndex = nextIdx;
    const note = state.focusNotes[nextIdx];

    if (global.ChoirRhythmPlayer && global.ChoirRhythmPlayer.playSingleNote) {
      const durSec = Math.max(0.44, (note.durationBeats || 0.25) * 0.9);
      global.ChoirRhythmPlayer.playSingleNote(note.pitch, durSec, 1.0);
    }
    if (state.activeScoreRenderer) {
      state.activeScoreRenderer.updateProgress(note.startBeat + 0.001, true, true);
    }
    if (state.activeLyricsController) {
      state.activeLyricsController.updateProgress(note.endBeat - 0.001);
    }
    updateFocusCountInUI(-1);
    updateStepScoreControlsUI();
  }

  function stepScorePrevDivision() {
    if (!state.isStepScore || !state.focusNotes.length || !state.stepDivisions.length) return;
    stopStepDivisionPlayback();
    state.stepRepeatStreak = 0;
    state.stepRepeatEndMs = 0;
    if (state.focusStepIndex < 0) return;

    const curNote = state.focusNotes[state.focusStepIndex];
    const curDivIdx = typeof curNote.divisionIdx === 'number' ? curNote.divisionIdx : 0;
    const curDiv = state.stepDivisions[curDivIdx];
    const targetIdx = curDiv ? (curDiv.firstNoteIdx - 1) : -1;
    state.focusStepIndex = targetIdx;

    if (targetIdx < 0) {
      if (state.activeScoreRenderer) state.activeScoreRenderer.resetVisuals();
      if (state.activeLyricsController) state.activeLyricsController.reset();
    } else {
      const upcomingFirst = state.focusNotes[targetIdx + 1];
      const visualBeat = upcomingFirst
        ? Math.max(0, upcomingFirst.startBeat - 0.002)
        : state.focusNotes[targetIdx].endBeat - 0.001;
      if (state.activeScoreRenderer) {
        state.activeScoreRenderer.updateProgress(visualBeat, true, true);
      }
      if (state.activeLyricsController) {
        state.activeLyricsController.updateProgress(visualBeat);
      }
    }
    updateFocusCountInUI(-1);
    updateStepScoreControlsUI();
  }

  function stepScoreRepeatCurrentNote() {
    if (!state.isStepScore || !state.focusNotes.length || state.focusStepIndex < 0) return;
    stopStepDivisionPlayback();
    const note = state.focusNotes[state.focusStepIndex];
    if (!note) return;

    const nowMs = global.performance ? global.performance.now() : Date.now();
    const isRapidTap = nowMs <= state.stepRepeatEndMs + 120;
    state.stepRepeatStreak = isRapidTap ? (state.stepRepeatStreak + 1) : 1;
    const isBoosted = state.stepRepeatStreak >= 3;

    const durSec = isBoosted ? 1.45 : Math.max(0.44, (note.durationBeats || 0.25) * 0.9);
    const gainScale = isBoosted ? 1.85 : 1.0;
    const toneStyle = isBoosted ? 'accent' : null;

    state.stepRepeatEndMs = nowMs + durSec * 1000;
    if (isBoosted) {
      state.stepRepeatStreak = 0;
    }

    if (global.ChoirRhythmPlayer && global.ChoirRhythmPlayer.playSingleNote) {
      global.ChoirRhythmPlayer.playSingleNote(note.pitch, durSec, gainScale, toneStyle);
    }

    if (els.btnStepRepeat) {
      els.btnStepRepeat.classList.remove('is-boosted');
      if (isBoosted) {
        void els.btnStepRepeat.offsetWidth;
        els.btnStepRepeat.classList.add('is-boosted');
        global.setTimeout(() => {
          if (els.btnStepRepeat) els.btnStepRepeat.classList.remove('is-boosted');
        }, 650);
      }
    }
  }

  function stepScoreTogglePlayDivision() {
    if (!state.isStepScore || !state.stepDivisions.length || !state.activePlayer) return;
    if (state.activePlayer.isPlaying()) {
      stopStepDivisionPlayback();
      return;
    }

    state.stepRepeatStreak = 0;
    state.stepRepeatEndMs = 0;

    let targetDivIdx = 0;
    if (state.focusStepIndex >= 0 && state.focusNotes[state.focusStepIndex]) {
      const curDivIdx = state.focusNotes[state.focusStepIndex].divisionIdx;
      const curDiv = state.stepDivisions[curDivIdx];
      if (curDiv && state.focusStepIndex >= curDiv.lastNoteIdx) {
        // Already positioned between sections -> play the next section (or replay last if at end)
        targetDivIdx = Math.min(state.stepDivisions.length - 1, curDivIdx + 1);
      } else {
        targetDivIdx = curDivIdx;
      }
    }

    const targetDiv = state.stepDivisions[targetDivIdx];
    if (!targetDiv) return;

    state.stepPlayingDivIdx = targetDiv.index;
    state.activePlayer.setTempo(40);
    state.activePlayer.setStopBeat(targetDiv.endBeat);
    state.activePlayer.seekToBeat(targetDiv.startBeat);
    state.activePlayer.play();
    updateStepScoreControlsUI();
  }

  function stepFocusNote(tapCoords, delta) {
    if (!isCurrentFocusStepMode() || !state.focusNotes.length) return;
    const stepDelta = typeof delta === 'number' ? delta : 1;
    let nextIdx;
    if (stepDelta < 0) {
      nextIdx = state.focusStepIndex <= 0 ? 0 : state.focusStepIndex - 1;
    } else {
      nextIdx = (state.focusStepIndex + 1) % state.focusNotes.length;
    }
    state.focusStepIndex = nextIdx;
    const note = state.focusNotes[nextIdx];

    if (tapCoords) {
      spawnTapRipple(tapCoords.x, tapCoords.y);
    } else {
      spawnTapRipple();
    }

    if (global.ChoirRhythmPlayer && global.ChoirRhythmPlayer.playSingleNote) {
      const durSec = Math.max(0.38, (note.durationBeats || 0.25) * 0.9);
      global.ChoirRhythmPlayer.playSingleNote(note.pitch, durSec, 1.0);
    }

    if (state.activeScoreRenderer) {
      state.activeScoreRenderer.updateProgress(note.startBeat + 0.001, true, true);
    }
    if (state.activeLyricsController) {
      state.activeLyricsController.updateProgress(note.endBeat - 0.001);
    }
    if (!state.isStepScore && nextIdx === state.focusNotes.length - 1) {
      state.focusPlayCounts[state.focusSubpartIndex] =
        (state.focusPlayCounts[state.focusSubpartIndex] || 0) + 1;
    }
    updateFocusCountInUI(-1);
    if (els.btnStepBack) {
      els.btnStepBack.disabled = state.focusStepIndex <= 0;
    }
    if (state.isStepScore) {
      updateStepScoreControlsUI();
    } else {
      updateFocusReplayHint();
    }
  }

  function renderFocusSubpartsUI() {
    if (!els.focusSubparts) return;
    els.focusSubparts.innerHTML = '';
    const count = Math.max(1, state.focusSubparts.length);
    els.focusSubparts.style.gridTemplateColumns = `repeat(${count}, minmax(0, 1fr))`;

    state.focusSubparts.forEach((sp, idx) => {
      const isStep = sp.mode === 'step';
      const meta = isStep
        ? { iconMarkup: STEP_ICON_SVG, speedMode: 'step' }
        : getSpeedMeta(sp.bpm);
      const labelText = isStep ? (sp.label || 'Kroki') : `${sp.bpm} BPM`;
      const isActive = idx === state.focusSubpartIndex;
      const isDone = idx < state.focusSubpartIndex;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'focus-subpart-pill';
      btn.dataset.speed = meta.speedMode;
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
      if (isActive) btn.classList.add('is-active');
      if (isDone) btn.classList.add('is-done');
      btn.innerHTML = `
        <span class="focus-subpart-pill__icon" aria-hidden="true">${meta.iconMarkup}</span>
        <span class="focus-subpart-pill__bpm">${labelText}</span>
      `;
      btn.addEventListener('click', () => {
        if (idx === state.focusSubpartIndex) return;
        global.ChoirAudio.unlock();
        global.ChoirAudio.playTap();
        selectFocusSubpart(idx, false);
      });
      els.focusSubparts.appendChild(btn);
    });

    const isLast = state.focusSubpartIndex >= state.focusSubparts.length - 1;
    if (isLast) {
      els.btnFocusNextLabel.textContent = 'Zakończ i oceń';
    } else {
      const nextSubpart = state.focusSubparts[state.focusSubpartIndex + 1];
      const nextLabel = nextSubpart.bpm ? `${nextSubpart.bpm} BPM` : (nextSubpart.label || 'Dalej');
      els.btnFocusNextLabel.textContent = `Następny (${nextLabel})`;
    }
  }

  function selectFocusSubpart(nextIndex, autoPlay) {
    if (!state.hasSubparts || !state.focusSubparts.length) return;
    const clamped = Math.max(0, Math.min(state.focusSubparts.length - 1, nextIndex));
    state.focusSubpartIndex = clamped;
    state.focusStepIndex = -1;

    const sp = state.focusSubparts[clamped];
    if (sp && sp.bpm) {
      state.currentTempo = sp.bpm;
    }

    resetCurrentExercisePlayback();
    if (state.activePlayer && sp && sp.bpm) {
      state.activePlayer.setTempo(state.currentTempo);
      if (!state.isFocusDrill) {
        updateSeekerUI(0, state.activePlayer.getTotalBeats(), state.currentTempo);
      }
    }
    renderFocusSubpartsUI();
    updatePlayButtonUI(false);
    if (state.isFocusDrill) {
      updateFocusCountInUI(-1);
    }
    updateFocusReplayHint();

    if (autoPlay && !isCurrentFocusStepMode() && state.activePlayer) {
      state.activePlayer.play();
    }
  }

  function formatChunkLyricText(notes, emphasizeSet) {
    const words = [];
    let currentSyls = [];

    function flushWord() {
      if (!currentSyls.length) return;
      const rawJoined = currentSyls.join('');
      const norm = rawJoined.toLowerCase().replace(/[^a-z0-9ąćęłńóśźż]/gi, '');
      if (emphasizeSet && emphasizeSet.has(norm) && currentSyls.length > 1) {
        words.push(currentSyls.join('-'));
      } else {
        words.push(rawJoined);
      }
      currentSyls = [];
    }

    notes.forEach((n) => {
      if (n.isRest || !n.lyric || !n.lyric.text) return;
      const text = n.lyric.text.trim();
      if (!text) return;
      const sylType = n.lyric.syllabic || 'single';
      if (sylType === 'single') {
        flushWord();
        words.push(text);
      } else if (sylType === 'begin') {
        flushWord();
        currentSyls.push(text);
      } else if (sylType === 'middle') {
        currentSyls.push(text);
      } else if (sylType === 'end') {
        currentSyls.push(text);
        flushWord();
      } else {
        flushWord();
        words.push(text);
      }
    });
    flushWord();
    return words.join(' ');
  }

  function buildFourSixteenthChunks(score, emphasizeSyllableWords) {
    const chunks = [];
    const emphasizeSet = Array.isArray(emphasizeSyllableWords) && emphasizeSyllableWords.length
      ? new Set(emphasizeSyllableWords.map((w) => String(w).toLowerCase()))
      : null;

    score.measures.forEach((measure) => {
      if (measure.isCountIn) return;
      const beatsCount = Math.max(1, Math.round(measure.durationBeats || score.beatsPerMeasure || 2));
      const beatBuckets = Array.from({ length: beatsCount }, () => []);

      measure.notes.forEach((n) => {
        if (n.isRest) return;
        const bIdx = Math.min(beatsCount - 1, Math.max(0, Math.floor(n.offsetBeats + 0.0001)));
        beatBuckets[bIdx].push(n);
      });

      const isSixteenthBeat = (notes) =>
        notes.length === 4 && notes.every((n) => Math.abs((n.durationBeats || 0) - 0.25) < 0.02);

      const hasAnySixteenthBeat = beatBuckets.some(isSixteenthBeat);

      if (hasAnySixteenthBeat) {
        beatBuckets.forEach((notes, bIdx) => {
          if (!notes.length) return;
          const startBeat = measure.startBeat + bIdx;
          const endBeat = Math.min(measure.endBeat, startBeat + 1);
          chunks.push({
            startBeat,
            endBeat,
            isFourSixteenths: isSixteenthBeat(notes),
            label: formatChunkLyricText(notes, emphasizeSet)
          });
        });
      } else {
        const sounding = measure.notes.filter((n) => !n.isRest);
        if (sounding.length) {
          chunks.push({
            startBeat: measure.startBeat,
            endBeat: measure.endBeat,
            isFourSixteenths: false,
            label: formatChunkLyricText(sounding, emphasizeSet)
          });
        }
      }
    });

    return chunks;
  }

  function updateChunkPauseUI() {
    if (!state.isChunkPause || !state.pauseChunks.length) return;
    const total = state.pauseChunks.length;
    const idx = Math.max(0, Math.min(total - 1, state.pauseChunkIndex));
    const chunk = state.pauseChunks[idx];
    const isLast = idx >= total - 1;
    const nextChunk = !isLast ? state.pauseChunks[idx + 1] : null;
    const waiting = Boolean(state.pauseChunkWaiting);

    if (els.chunkPauseCounter) {
      els.chunkPauseCounter.textContent = `${idx + 1} / ${total}`;
    }
    if (els.chunkPauseText) {
      els.chunkPauseText.textContent = chunk.label ? `„${chunk.label}”` : `Część ${idx + 1}`;
    }
    if (els.chunkPauseState) {
      if (waiting) {
        els.chunkPauseState.textContent = isLast ? 'Koniec pasażu' : 'Pauza · Dalej';
      } else {
        els.chunkPauseState.textContent = chunk.isFourSixteenths ? 'Pauza po 4 nutach' : 'Pauza po frazie';
      }
    }
    if (els.chunkPauseBanner) {
      els.chunkPauseBanner.classList.remove('is-waiting');
      if (waiting) {
        void els.chunkPauseBanner.offsetWidth;
        els.chunkPauseBanner.classList.add('is-waiting');
      }
    }
    if (els.scorePanel) {
      els.scorePanel.classList.toggle('is-chunk-waiting', waiting);
    }
    if (els.scoreChunkBadge) {
      els.scoreChunkBadge.hidden = !waiting;
      if (waiting && els.scoreChunkBadgeText) {
        els.scoreChunkBadgeText.textContent = isLast
          ? `Koniec · ${idx + 1} / ${total}`
          : `Pauza · ${idx + 1} / ${total}`;
      }
    }
    if (els.lyricsPanel) {
      els.lyricsPanel.classList.toggle('lyrics-panel--chunk-waiting', waiting);
      if (waiting) {
        els.lyricsPanel.setAttribute('role', 'button');
        els.lyricsPanel.setAttribute(
          'aria-label',
          isLast
            ? 'Koniec pasażu — dotknij, aby zakończyć i ocenić'
            : `Dotknij, aby przejść dalej: ${nextChunk && nextChunk.label ? nextChunk.label : 'kolejna część'}`
        );
      } else {
        els.lyricsPanel.removeAttribute('role');
        els.lyricsPanel.removeAttribute('aria-label');
      }
    }
    if (els.lyricsChunkCue) {
      els.lyricsChunkCue.hidden = !waiting;
      if (waiting && els.lyricsChunkCueText) {
        els.lyricsChunkCueText.textContent = isLast
          ? 'Koniec pasażu — dotknij, aby ocenić'
          : (nextChunk && nextChunk.label
              ? `Dotknij tekstu → „${nextChunk.label}”`
              : 'Dotknij tekstu, aby przejść dalej');
      }
    }
    if (els.focusNavControls) {
      els.focusNavControls.classList.toggle('is-chunk-waiting', waiting);
    }
    if (els.btnFocusNextLabel) {
      els.btnFocusNextLabel.textContent = isLast ? 'Zakończ i oceń' : 'Dalej';
    }
  }

  function playChunkByIndex(index, includeCountIn) {
    if (!state.isChunkPause || !state.pauseChunks.length || !state.activePlayer) return;
    const clamped = Math.max(0, Math.min(state.pauseChunks.length - 1, index));
    state.pauseChunkIndex = clamped;
    state.pauseChunkWaiting = false;

    const chunk = state.pauseChunks[clamped];
    updateChunkPauseUI();

    if (state.activePlayer.isPlaying()) {
      state.activePlayer.pause();
    }
    state.activePlayer.setStopBeat(chunk.endBeat);
    const startBeat = (includeCountIn && clamped === 0) ? 0 : chunk.startBeat;
    state.activePlayer.seekToBeat(startBeat);
    state.activePlayer.play();
  }

  const decodedAudioBufferCache = new Map();

  function fetchAndDecodeAudioBuffer(url) {
    if (decodedAudioBufferCache.has(url)) {
      return decodedAudioBufferCache.get(url);
    }
    const promise = (async () => {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Błąd ładowania nagrania (${res.status})`);
      const arrayBuf = await res.arrayBuffer();
      const ctx = global.ChoirAudio.getContext();
      if (!ctx) throw new Error('Brak obsługi Web Audio API');
      return ctx.decodeAudioData(arrayBuf);
    })();
    promise.catch(() => {
      decodedAudioBufferCache.delete(url);
    });
    decodedAudioBufferCache.set(url, promise);
    return promise;
  }

  function resolveStationTrackConfigs(station, tempo) {
    if (station.audioTracksByTempo && station.audioTracksByTempo[tempo]) {
      return station.audioTracksByTempo[tempo];
    }
    if (Array.isArray(station.audioTracks) && station.audioTracks.length) {
      return station.audioTracks;
    }
    if (station.audioUrl) {
      return [{ url: station.audioUrl, gain: 0.95, startBeatOffset: 0, bufferOffsetBeats: 0 }];
    }
    return [];
  }

  function loadDecodedTracks(trackConfigs, fallbackTempo) {
    return Promise.all(
      trackConfigs.map(async (tc) => {
        const buffer = await fetchAndDecodeAudioBuffer(tc.url);
        return {
          buffer,
          gain: tc.gain,
          startBeatOffset: tc.startBeatOffset || 0,
          bufferOffsetBeats: tc.bufferOffsetBeats || 0,
          fadeInBeats: tc.fadeInBeats || 0,
          baseTempo: tc.baseTempo || fallbackTempo || 40
        };
      })
    );
  }

  async function stepTempo(delta) {
    const opts = state.tempoOptions;
    const curIdx = opts.indexOf(state.currentTempo);
    const nextIdx = Math.min(opts.length - 1, Math.max(0, curIdx + delta));
    if (nextIdx === curIdx) return;

    const nextTempo = opts[nextIdx];
    state.currentTempo = nextTempo;
    updateBpmUI();

    const entry = getStationEntry();
    const station = entry && entry.station;
    if (state.activePlayer && station && station.audioTracksByTempo && station.audioTracksByTempo[nextTempo]) {
      try {
        const decoded = await loadDecodedTracks(station.audioTracksByTempo[nextTempo], nextTempo);
        if (state.currentTempo !== nextTempo || !state.activePlayer) return;
        state.activePlayer.setTempo(nextTempo, decoded);
      } catch (err) {
        console.error('Nie udało się przełączyć tempa nagrania:', err);
      }
      return;
    }

    if (state.activePlayer) {
      state.activePlayer.setTempo(state.currentTempo);
    }
  }

  // ==================== SINGLE EXERCISE RUNNER ====================
  function syncFocusStepSurfaceUI() {
    const isStep = isCurrentFocusStepMode();
    const isFocusTapStep = isStep && !state.isStepScore;
    if (els.playerControlsPrimary) {
      els.playerControlsPrimary.hidden = state.isVariantCompare || state.isSlideshow || isStep;
    }
    if (els.lyricsPanel) {
      els.lyricsPanel.classList.toggle('lyrics-panel--tap-surface', isFocusTapStep);
      els.lyricsPanel.classList.remove('lyrics-panel--step-scroll');
    }
    if (els.scorePanel) {
      els.scorePanel.classList.toggle('score-panel--tap-surface', isFocusTapStep);
    }
    if (els.focusNavControls) {
      els.focusNavControls.classList.toggle('is-step-mode', isFocusTapStep);
    }
    if (els.btnStepBack) {
      els.btnStepBack.hidden = !isFocusTapStep;
      els.btnStepBack.disabled = !isFocusTapStep || state.focusStepIndex <= 0;
    }
  }

  function updatePlayButtonUI(isPlaying) {
    syncFocusStepSurfaceUI();
    if (isCurrentFocusStepMode()) {
      els.iconPlay.setAttribute('hidden', '');
      els.iconPause.setAttribute('hidden', '');
      if (els.iconStepNext) els.iconStepNext.setAttribute('hidden', '');
      els.btnScorePlay.classList.remove('is-playing');
      return;
    }

    if (els.iconStepNext) els.iconStepNext.setAttribute('hidden', '');
    if (isPlaying) {
      els.iconPlay.setAttribute('hidden', '');
      els.iconPause.removeAttribute('hidden');
    } else {
      els.iconPlay.removeAttribute('hidden');
      els.iconPause.setAttribute('hidden', '');
    }
    els.btnScorePlayLabel.textContent = isPlaying ? 'Pauza' : 'Odtwórz';
    els.btnScorePlay.classList.toggle('is-playing', isPlaying);
  }

  function updateRetryBadge() {
    if (state.retryCount > 0) {
      els.exerciseRetryPill.hidden = false;
      els.exerciseRetryPill.textContent = `Próba #${state.retryCount + 1}`;
    } else {
      els.exerciseRetryPill.hidden = true;
    }
  }

  function showIntroModal(station) {
    els.introModalCode.textContent = station.code || '';
    els.introModalCode.hidden = !station.code;
    els.introModalTitle.textContent = station.title;
    els.introModalText.textContent = station.instruction || '';
    if (els.btnIntroPlayLabel) {
      els.btnIntroPlayLabel.textContent = (isCurrentFocusStepMode() || state.isVariantCompare)
        ? 'Zacznij'
        : 'Odtwórz';
    }
    els.introModal.hidden = false;
  }

  function hideIntroModal() {
    els.introModal.hidden = true;
  }

  function renderCurrentSlide(shouldChime) {
    if (!state.isSlideshow || !state.slides.length || !els.slideshowPanel) return;
    const total = state.slides.length;
    const idx = Math.max(0, Math.min(total - 1, state.slideIndex));
    state.slideIndex = idx;
    const slide = state.slides[idx];
    const isLast = idx >= total - 1;
    const isBombastic = Boolean(slide.bombastic);

    if (els.slideshowProgress) {
      els.slideshowProgress.innerHTML = '';
      for (let i = 0; i < total; i++) {
        const seg = document.createElement('span');
        seg.className = 'slideshow-progress__seg';
        if (i < idx) seg.classList.add('is-done');
        if (i === idx) seg.classList.add('is-current');
        els.slideshowProgress.appendChild(seg);
      }
    }

    els.slideshowPanel.classList.remove('is-bombastic');
    if (isBombastic) {
      void els.slideshowPanel.offsetWidth;
      els.slideshowPanel.classList.add('is-bombastic');
    }

    if (els.slideshowHalo) {
      const haloColor = slide.haloColor || 'rgba(20, 184, 166, 0.18)';
      els.slideshowHalo.style.background = `radial-gradient(circle, ${haloColor} 0%, rgba(255, 255, 255, 0) 72%)`;
    }

    if (els.slideshowMascot) {
      const assets = global.ChoirData && global.ChoirData.MASCOT_ASSETS;
      const src = (assets && slide.mascot && assets[slide.mascot]) || (assets && assets.conduct) || './assets/mascots/dumbbell-conduct.svg';
      els.slideshowMascot.src = src;
      els.slideshowMascot.alt = slide.mascotAlt || 'Maskotka chóru';
      els.slideshowMascot.className = 'slideshow-mascot';
      void els.slideshowMascot.offsetWidth;
      const animName = isBombastic ? 'bombastic' : (slide.anim || 'bounce');
      els.slideshowMascot.classList.add(`slideshow-mascot--${animName}`);
    }

    if (els.slideshowText) {
      els.slideshowText.textContent = slide.text || '';
      els.slideshowText.style.animation = 'none';
      void els.slideshowText.offsetWidth;
      els.slideshowText.style.animation = '';
    }

    if (els.slideshowTapHint) {
      els.slideshowTapHint.textContent = isLast
        ? 'Dotknij ekranu lub kliknij Zaczynamy!'
        : `Slajd ${idx + 1} / ${total} · Dotknij ekranu, aby przejść dalej`;
    }

    if (els.btnSlidePrev) {
      els.btnSlidePrev.disabled = idx <= 0;
    }
    if (els.btnSlideNextLabel) {
      els.btnSlideNextLabel.textContent = isLast ? 'Zaczynamy!' : 'Dalej';
    }

    if (isBombastic && els.slideshowConfetti && global.ChoirConfetti) {
      global.ChoirConfetti.start(els.slideshowConfetti);
    }

    if (shouldChime && global.ChoirAudio && global.ChoirAudio.playSlideChime) {
      global.ChoirAudio.playSlideChime(idx, isBombastic);
    }
  }

  function advanceSlide(delta) {
    if (!state.isSlideshow || !state.slides.length) return;
    global.ChoirAudio.unlock();
    const nextIdx = state.slideIndex + delta;
    if (nextIdx < 0) return;
    if (nextIdx >= state.slides.length) {
      const voice = getVoice();
      const entry = getStationEntry();
      if (voice && entry) {
        const { station } = entry;
        const prevStars = getStationStars(station.id);
        state.completedStations[station.id] = {
          stars: prevStars,
          completedAt: new Date().toISOString()
        };
        saveCompletedStations();
        updateVoiceBadges();
        recordPracticeForToday();

        const nextEntry = getNextStationEntry(voice, station.id);
        if (nextEntry) {
          global.ChoirAudio.playTap();
          startExercise(nextEntry.section.id, nextEntry.station.id);
          return;
        }
        openVoicePath(state.voiceId, { focusStationId: station.id });
      }
      return;
    }
    state.slideIndex = nextIdx;
    renderCurrentSlide(true);
  }

  function renderVariantCompareExercise(station) {
    if (!els.variantComparePanel) return;
    els.variantComparePanel.innerHTML = '';
    state.variantControllers = [];

    const variants = Array.isArray(station.variants) ? station.variants : [];

    variants.forEach((variant) => {
      const tempo = variant.tempo || station.tempo || 60;
      const countInMeasures = variant.countInMeasures || station.countInMeasures || 2;
      const pickupNotes = Array.isArray(variant.pickupNotes) ? variant.pickupNotes : [];

      const score = global.ChoirMusicXML.buildFocusPhraseScore(
        Object.assign({}, variant.focusScore, {
          countInMeasures,
          tempo
        })
      );
      const countInBeats = score.countInMeasures * score.beatsPerMeasure;

      const card = document.createElement('div');
      card.className = 'variant-card';
      card.dataset.variantId = variant.id;

      const pickupMarkup = pickupNotes
        .map((pn, idx) => (pn.text
          ? `<span class="focus-pickup-word" data-pickup-idx="${idx}">${pn.text}</span>`
          : ''))
        .join('');

      card.innerHTML = `
        <div class="variant-card__header">
          <div class="variant-card__meta">
            <span class="variant-card__badge">${variant.badge || ''}</span>
            <span class="variant-card__title">${variant.title || ''}</span>
          </div>
          <button type="button" class="variant-play-btn" aria-label="Odtwórz ${variant.badge || ''}">
            <svg class="variant-play-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <polygon points="6 4 20 12 6 20 6 4"/>
            </svg>
            <svg class="variant-stop-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" hidden>
              <rect x="6" y="6" width="12" height="12" rx="2"/>
            </svg>
            <span class="variant-play-label">Odtwórz</span>
          </button>
        </div>
        <div class="variant-card__countin">
          <span class="variant-card__tempo">${tempo} BPM</span>
          <div class="focus-pickup-cue" aria-hidden="true">${pickupMarkup}</div>
          <div class="focus-countin__beats" aria-hidden="true">
            <span class="focus-countin__dot" data-countin-beat="0">1</span>
            <span class="focus-countin__dot" data-countin-beat="1">2</span>
            <span class="focus-countin__sep">|</span>
            <span class="focus-countin__dot" data-countin-beat="2">1</span>
            <span class="focus-countin__dot" data-countin-beat="3">2</span>
          </div>
        </div>
        <div class="variant-card__staff"></div>
        <p class="variant-card__caption">${variant.captionHtml || ''}</p>
      `;

      const playBtn = card.querySelector('.variant-play-btn');
      const playIcon = card.querySelector('.variant-play-icon');
      const stopIcon = card.querySelector('.variant-stop-icon');
      const playLabel = card.querySelector('.variant-play-label');
      const countinRow = card.querySelector('.variant-card__countin');
      const tempoLabel = card.querySelector('.variant-card__tempo');
      const pickupWordEls = card.querySelectorAll('.focus-pickup-word');
      const dotEls = card.querySelectorAll('[data-countin-beat]');
      const staffHost = card.querySelector('.variant-card__staff');

      const renderer = global.ChoirScoreRenderer.renderScore(staffHost, score, {
        fitWidth: true,
        hideCountInBars: true,
        pxPerBeat: (variant.focusScore && variant.focusScore.pxPerBeat) || 120
      });

      function setButtonPlaying(isPlaying) {
        if (isPlaying) {
          playIcon.setAttribute('hidden', '');
          stopIcon.removeAttribute('hidden');
        } else {
          playIcon.removeAttribute('hidden');
          stopIcon.setAttribute('hidden', '');
        }
        playLabel.textContent = isPlaying ? 'Stop' : 'Odtwórz';
        playBtn.classList.toggle('is-playing', isPlaying);
        card.classList.toggle('is-playing', isPlaying);
      }

      function updateVariantCountIn(beat) {
        pickupWordEls.forEach((el) => {
          const idx = parseInt(el.dataset.pickupIdx, 10);
          const pn = pickupNotes[idx];
          if (!pn || beat < 0) {
            el.classList.remove('is-active', 'is-passed');
            return;
          }
          const endBeat = pn.beat + (pn.durationBeats || 0.5);
          el.classList.toggle('is-active', beat >= pn.beat && beat < endBeat);
          el.classList.toggle('is-passed', beat >= endBeat);
        });

        if (beat < 0) {
          countinRow.classList.remove('is-singing');
          tempoLabel.textContent = `${tempo} BPM`;
          dotEls.forEach((dot) => dot.classList.remove('is-active', 'is-passed'));
          return;
        }

        if (beat < countInBeats) {
          const activeIdx = Math.floor(beat);
          countinRow.classList.remove('is-singing');
          tempoLabel.textContent = `${tempo} BPM`;
          dotEls.forEach((dot, idx) => {
            dot.classList.toggle('is-active', idx === activeIdx);
            dot.classList.toggle('is-passed', idx < activeIdx);
          });
        } else {
          countinRow.classList.add('is-singing');
          tempoLabel.textContent = 'Śpiewaj!';
          dotEls.forEach((dot) => {
            dot.classList.remove('is-active');
            dot.classList.add('is-passed');
          });
        }
      }

      const player = global.ChoirRhythmPlayer.createPlayer({
        score,
        tempo,
        baseTempo: tempo,
        audioTracks: [],
        pickupNotes,
        playPitchedNotes: true,
        playRhythmHits: false,
        onProgress: (beat, _phase, isSeek) => {
          renderer.updateProgress(beat, true, Boolean(isSeek));
          updateVariantCountIn(beat);
        },
        onStateChange: (isPlaying) => {
          setButtonPlaying(isPlaying);
        },
        onComplete: () => {
          setButtonPlaying(false);
        }
      });

      const controller = {
        id: variant.id,
        player,
        renderer,
        reset: () => {
          player.stop();
          renderer.resetVisuals();
          updateVariantCountIn(-1);
          setButtonPlaying(false);
        }
      };

      playBtn.addEventListener('click', () => {
        global.ChoirAudio.unlock();
        if (player.isPlaying()) {
          controller.reset();
          return;
        }
        state.variantControllers.forEach((other) => {
          if (other !== controller) {
            other.reset();
          }
        });
        controller.reset();
        player.play();
      });

      state.variantControllers.push(controller);
      els.variantComparePanel.appendChild(card);
    });
  }

  async function startExercise(sectionId, stationId, opts) {
    const voice = getVoice();
    if (!voice) return;

    state.sectionId = sectionId;
    state.stationId = stationId;
    state.retryCount = 0;

    const entry = getStationEntry();
    if (!entry) return;
    const { section, station } = entry;

    markStationOpened(station.id);
    updateVoiceBadges();

    if (!opts || !opts.skipHashPush) {
      setRouteHash(buildStationHash(state.voiceId, section, station), false);
    }

    teardownActivePlayer();
    hideRatingModal();

    state.isFocusDrill = station.type === 'focus-drill';
    state.isStepScore = station.type === 'step-score';
    state.isSlideshow = station.type === 'slideshow';
    state.slides = state.isSlideshow && Array.isArray(station.slides) ? station.slides : [];
    state.slideIndex = 0;
    state.hasSubparts = state.isFocusDrill || station.type === 'subpart-score';
    state.isChunkPause = Boolean(station.pauseAfterFourSixteenths);
    state.pauseChunks = [];
    state.pauseChunkIndex = 0;
    state.pauseChunkWaiting = false;
    state.isVariantCompare = station.type === 'variant-compare';
    state.focusSubparts = state.hasSubparts && Array.isArray(station.subparts)
      ? station.subparts
      : [];
    state.focusSubpartIndex = 0;
    state.focusPlayCounts = state.focusSubparts.map(() => 0);
    state.focusNotes = [];
    state.focusStepIndex = -1;
    state.stepDivisions = [];
    state.stepPlayingDivIdx = -1;
    state.stepRepeatStreak = 0;
    state.stepRepeatEndMs = 0;
    state.focusPickupNotes = state.isFocusDrill && station.pickupCue && Array.isArray(station.pickupCue.notes)
      ? station.pickupCue.notes
      : [];

    els.exerciseStatusBar.hidden = state.hasSubparts || state.isVariantCompare || state.isStepScore || state.isSlideshow;
    els.focusSubparts.hidden = !state.hasSubparts;
    els.scorePanel.hidden = state.isVariantCompare || state.isSlideshow;
    els.lyricsPanel.hidden = state.isVariantCompare || state.isSlideshow;
    els.variantComparePanel.hidden = !state.isVariantCompare;
    if (els.slideshowPanel) {
      els.slideshowPanel.hidden = !state.isSlideshow;
      els.slideshowPanel.classList.remove('is-bombastic');
    }
    const playerControlsWrap = els.playerControlsPrimary && els.playerControlsPrimary.parentElement;
    if (playerControlsWrap) {
      playerControlsWrap.hidden = state.isSlideshow;
    }
    els.playerControlsPrimary.hidden = state.isVariantCompare || state.isStepScore || state.isSlideshow;
    els.focusCountin.hidden = !(state.isFocusDrill || state.isStepScore);
    els.scoreSeekerBar.hidden = state.isFocusDrill || state.isVariantCompare || state.isStepScore || state.isSlideshow;
    els.lyricsPanelHeader.hidden = state.hasSubparts || state.isVariantCompare || state.isStepScore || state.isSlideshow;
    els.lyricsFocusFooter.hidden = !(state.hasSubparts || Boolean(station.referenceText));
    els.btnScoreRestart.hidden = state.hasSubparts || state.isVariantCompare || state.isStepScore || state.isSlideshow;
    els.playerControlsPrimary.classList.toggle('player-controls__primary--single', state.hasSubparts);
    if (els.chunkPauseBanner) {
      els.chunkPauseBanner.hidden = !state.isChunkPause;
      els.chunkPauseBanner.classList.remove('is-waiting');
    }
    if (els.scorePanel) {
      els.scorePanel.classList.remove('is-chunk-waiting');
    }
    if (els.scoreChunkBadge) {
      els.scoreChunkBadge.hidden = true;
    }
    if (els.lyricsPanel) {
      els.lyricsPanel.classList.remove('lyrics-panel--chunk-waiting');
      els.lyricsPanel.removeAttribute('role');
      els.lyricsPanel.removeAttribute('aria-label');
    }
    if (els.lyricsChunkCue) {
      els.lyricsChunkCue.hidden = true;
      els.lyricsChunkCue.classList.remove('lyrics-chunk-cue--step');
    }
    if (els.stepScoreControls) {
      els.stepScoreControls.hidden = !state.isStepScore;
    }
    els.focusNavControls.hidden = !(state.hasSubparts || state.isChunkPause);
    els.focusNavControls.classList.remove('is-chunk-waiting');
    els.btnFinishExercise.hidden = state.hasSubparts || state.isSlideshow;

    els.scorePanel.classList.toggle('score-panel--fit', state.isFocusDrill);
    els.scoreViewport.classList.toggle('score-viewport--fit', state.isFocusDrill);
    els.scoreCanvasHost.classList.toggle('score-canvas-host--fit', state.isFocusDrill);
    els.lyricsPanel.classList.toggle('lyrics-panel--focus', state.isFocusDrill);
    els.lyricsBody.classList.toggle('lyrics-body--focus', state.isFocusDrill);
    const isFullSong = Boolean(station.fullSongMode);
    els.lyricsPanel.classList.toggle('lyrics-panel--fullsong', isFullSong);
    if (els.views && els.views.exercise) {
      els.views.exercise.classList.toggle('is-full-song', isFullSong);
      els.views.exercise.classList.remove('is-waiting-rest', 'is-entry-ramp', 'is-entry-now');
      els.views.exercise.style.setProperty('--entry-ramp', '0');
    }
    if (els.entryCueBanner) {
      els.entryCueBanner.hidden = !isFullSong;
      els.entryCueBanner.classList.remove('is-waiting', 'is-ramping', 'is-entry-now', 'is-singing');
    }

    els.exerciseSectionLabel.textContent = station.code
      ? `${station.code} · ${section.title}`
      : section.title;
    els.exerciseTopbarTitle.textContent = station.title;
    els.exerciseVoiceTag.textContent = voice.name;

    if (state.isSlideshow) {
      els.exerciseMixPill.hidden = true;
      hideIntroModal();
      updateRetryBadge();
      showView('exercise');
      renderCurrentSlide(true);
      return;
    }

    if (state.isVariantCompare) {
      els.exerciseMixPill.hidden = true;
      updateRetryBadge();
      renderVariantCompareExercise(station);
      els.btnIntroPlay.disabled = false;
      showView('exercise');
      showIntroModal(station);
      return;
    }

    if (state.hasSubparts) {
      const bpmSubparts = state.focusSubparts.filter((sp) => typeof sp.bpm === 'number');
      state.tempoOptions = bpmSubparts.map((sp) => sp.bpm);
      state.currentTempo = bpmSubparts[0] ? bpmSubparts[0].bpm : (station.tempo || 50);
      els.lyricsReference.textContent = station.referenceText ? `„${station.referenceText}”` : '';
      els.lyricsReference.hidden = !station.referenceText;
      renderFocusPickupCue();
      renderFocusSubpartsUI();
      updateFocusReplayHint();
      if (state.isFocusDrill) {
        updateFocusCountInUI(-1);
      }
    } else {
      state.tempoOptions = Array.isArray(station.tempoOptions) && station.tempoOptions.length
        ? station.tempoOptions
        : DEFAULT_TEMPO_OPTIONS;
      state.currentTempo = station.tempo || 40;
      els.lyricsReference.textContent = station.referenceText ? `„${station.referenceText}”` : '';
      els.lyricsReference.hidden = !station.referenceText;
      if (els.lyricsTapCue) els.lyricsTapCue.hidden = true;
      if (els.lyricsReplayHint) els.lyricsReplayHint.hidden = true;
      updateBpmUI();
    }

    if (station.mixBadge && !state.hasSubparts) {
      els.exerciseMixPill.textContent = station.mixBadge;
      els.exerciseMixPill.hidden = false;
    } else {
      els.exerciseMixPill.hidden = true;
    }

    const trackConfigs = resolveStationTrackConfigs(station, state.currentTempo);

    updateRetryBadge();
    updatePlayButtonUI(false);
    els.btnScorePlay.disabled = true;
    els.btnIntroPlay.disabled = true;
    els.btnFocusRedo.disabled = true;
    els.btnFocusNext.disabled = true;
    els.scoreSeeker.disabled = true;
    els.scoreSeeker.value = '0';
    els.scoreSeeker.style.setProperty('--seek-pct', '0%');
    els.seekerTimeCurrent.textContent = '0:00';
    els.seekerTimeTotal.textContent = '--:--';
    els.scoreCanvasHost.innerHTML = `<div class="score-loading">${trackConfigs.length ? 'Ładowanie nut i nagrania...' : 'Ładowanie nut...'}</div>`;
    els.lyricsBody.innerHTML = '';

    showView('exercise');
    showIntroModal(station);
    els.scoreViewport.scrollLeft = 0;

    try {
      const scorePromise = state.isFocusDrill
        ? Promise.resolve(
            global.ChoirMusicXML.buildFocusPhraseScore(
              Object.assign({}, station.focusScore, {
                countInMeasures: station.countInMeasures || 2,
                tempo: state.currentTempo
              })
            )
          )
        : global.ChoirMusicXML.loadScore(
            station.scoreUrl,
            typeof station.countInMeasures === 'number' ? station.countInMeasures : 2,
            {
              partId: station.partId || null,
              chordPick: station.chordPick || null,
              copyRehearsalsFromP1: Boolean(station.copyRehearsalsFromP1),
              disablePassCollapse: Boolean(station.disablePassCollapse),
              trimLeadingRests: Boolean(station.trimLeadingRests),
              measureRange: station.measureRange || null,
              partSegments: station.partSegments || null,
              syllableMode: station.syllableMode || null,
              sixteenthAccentCount: station.sixteenthAccentCount || 0,
              fadeInCue: station.fadeInCue || null,
              backgroundVoices: station.backgroundVoices || null
            }
          );

      const tracksPromise = loadDecodedTracks(trackConfigs, state.currentTempo);

      const [score, decodedTracks] = await Promise.all([scorePromise, tracksPromise]);
      if (state.currentView !== 'exercise' || state.stationId !== station.id) return;

      // Quietly pre-warm other tempo buffers in the background so BPM stepping is instant
      if (station.audioTracksByTempo) {
        Object.keys(station.audioTracksByTempo).forEach((bpmKey) => {
          const bpmNum = parseInt(bpmKey, 10);
          if (bpmNum !== state.currentTempo) {
            loadDecodedTracks(station.audioTracksByTempo[bpmKey], bpmNum).catch(() => {});
          }
        });
      }

      state.focusCountInBeats = score.countInMeasures * score.beatsPerMeasure;
      if (state.isFocusDrill || state.isStepScore) {
        const musicNotes = [];
        score.measures.forEach((m) => {
          if (m.isCountIn) return;
          m.notes.forEach((n) => {
            if (n.isRest) return;
            if (n.ties && n.ties.includes('stop')) return;
            musicNotes.push(n);
          });
        });

        const divisions = [];
        if (state.isStepScore) {
          const rawChunks = buildFourSixteenthChunks(score, station.emphasizeSyllableWords);
          rawChunks.forEach((ch) => {
            const firstNoteIdx = musicNotes.findIndex(
              (n) => n.startBeat >= ch.startBeat - 0.001 && n.startBeat < ch.endBeat - 0.001
            );
            if (firstNoteIdx < 0) return;
            let lastNoteIdx = firstNoteIdx;
            for (let i = firstNoteIdx; i < musicNotes.length; i++) {
              if (musicNotes[i].startBeat < ch.endBeat - 0.001) {
                lastNoteIdx = i;
              } else {
                break;
              }
            }
            const divIdx = divisions.length;
            for (let i = firstNoteIdx; i <= lastNoteIdx; i++) {
              musicNotes[i].divisionIdx = divIdx;
            }
            divisions.push({
              index: divIdx,
              startBeat: ch.startBeat,
              endBeat: ch.endBeat,
              firstNoteIdx,
              lastNoteIdx,
              label: ch.label || ''
            });
          });
        }

        state.focusNotes = musicNotes;
        state.stepDivisions = divisions;
        updateFocusCountInUI(-1);
        if (state.isStepScore) {
          updateStepScoreControlsUI();
        } else {
          updateFocusReplayHint();
        }
      }

      const renderer = global.ChoirScoreRenderer.renderScore(
        els.scoreCanvasHost,
        score,
        state.isFocusDrill
          ? {
              fitWidth: true,
              hideCountInBars: true,
              pxPerBeat: (station.focusScore && station.focusScore.pxPerBeat) || 120
            }
          : (station.fullSongMode || station.measureCues || station.highlightEntries
              ? {
                  measureCues: station.measureCues || null,
                  highlightEntries: Boolean(station.highlightEntries)
                }
              : undefined)
      );
      state.activeScoreRenderer = renderer;

      const lyricsController = createLyricsController(score.lyricsModel, {
        emphasizeSyllableWords: station.emphasizeSyllableWords || null,
        fullSongMode: Boolean(station.fullSongMode),
        restSpans: score.restSpans || [],
        restCues: station.restCues || []
      });
      state.activeLyricsController = lyricsController;
      if (!state.hasSubparts && !state.isVariantCompare) {
        els.lyricsPanelHeader.hidden = (score.lyricsModel.passCount || 1) <= 1;
      }

      const fullSongRestSpans = Array.isArray(score.restSpans) ? score.restSpans : [];
      const fullSongLiveCues = Array.isArray(station.liveVoiceCues) ? station.liveVoiceCues : [];
      const countInTotalBeats = (score.countInMeasures || 0) * (score.beatsPerMeasure || 2);
      const entryVoiceName = station.entryVoiceLabel || voice.name || 'Głos';
      const entryVoiceBadge = entryVoiceName.toUpperCase();

      function updateFullSongCueUI(beat) {
        if (!station.fullSongMode || !els.entryCueBanner || !els.views.exercise) return;
        const viewEl = els.views.exercise;
        const banner = els.entryCueBanner;
        const beatsPerBar = score.beatsPerMeasure || 2;

        if (beat < 0) {
          viewEl.classList.remove('is-waiting-rest', 'is-entry-ramp', 'is-entry-now');
          viewEl.style.setProperty('--entry-ramp', '0');
          banner.classList.remove('is-waiting', 'is-ramping', 'is-entry-now', 'is-singing');
          els.entryCueText.textContent = 'Naciśnij Odtwórz — po 2 taktach zaczynają soliści';
          els.entryCueCountdown.textContent = '';
          els.entryCueFill.style.width = '0%';
          return;
        }

        if (beat < countInTotalBeats) {
          viewEl.classList.add('is-waiting-rest');
          viewEl.classList.remove('is-entry-ramp', 'is-entry-now');
          viewEl.style.setProperty('--entry-ramp', '0');
          banner.className = 'entry-cue-banner is-waiting';
          els.entryCueText.textContent = 'Odliczanie · zaraz zaczynają soliści';
          els.entryCueCountdown.textContent = `${Math.floor(beat) + 1} / ${countInTotalBeats}`;
          els.entryCueFill.style.width = '0%';
          return;
        }

        const currentMeasureNum = Math.floor((beat - countInTotalBeats) / beatsPerBar) + 1;
        let activeCueLabel = 'Wszystkie głosy';
        for (let i = fullSongLiveCues.length - 1; i >= 0; i--) {
          if (currentMeasureNum >= fullSongLiveCues[i].fromMeasure) {
            activeCueLabel = fullSongLiveCues[i].label;
            break;
          }
        }

        // Check if inside a long rest span or just entered
        let activeRest = null;
        let recentEntry = null;
        for (let i = 0; i < fullSongRestSpans.length; i++) {
          const sp = fullSongRestSpans[i];
          if (beat >= sp.startBeat && beat < sp.entryBeat) {
            activeRest = sp;
            break;
          }
          if (beat >= sp.entryBeat && beat < sp.entryBeat + 3.2) {
            recentEntry = sp;
          }
        }

        if (activeRest) {
          const beatsLeft = Math.max(0, activeRest.entryBeat - beat);
          const rampWindow = 4; // Last 2 measures (4 beats) ramp up the whole background gradient!
          if (beatsLeft <= rampWindow) {
            const ramp = Math.min(1, Math.max(0, 1 - (beatsLeft / rampWindow)));
            const curvedRamp = Math.pow(ramp, 1.15);
            viewEl.classList.remove('is-waiting-rest', 'is-entry-now');
            viewEl.classList.add('is-entry-ramp');
            viewEl.style.setProperty('--entry-ramp', curvedRamp.toFixed(3));
            banner.className = 'entry-cue-banner is-ramping';
            const countNum = Math.max(1, Math.ceil(beatsLeft));
            els.entryCueText.textContent = `Uwaga! Zaraz wchodzi ${entryVoiceName} (${activeCueLabel})`;
            els.entryCueCountdown.textContent = `Za ${countNum}…`;
            els.entryCueFill.style.width = `${(ramp * 100).toFixed(1)}%`;
          } else {
            viewEl.classList.add('is-waiting-rest');
            viewEl.classList.remove('is-entry-ramp', 'is-entry-now');
            viewEl.style.setProperty('--entry-ramp', '0');
            banner.className = 'entry-cue-banner is-waiting';
            const barsLeft = Math.ceil(beatsLeft / beatsPerBar);
            els.entryCueText.textContent = `Pauza · ${activeCueLabel}`;
            els.entryCueCountdown.textContent = `Wejście za ${barsLeft} t.`;
            const spanTotal = Math.max(1, activeRest.entryBeat - activeRest.startBeat);
            const pct = Math.min(100, Math.max(0, ((beat - activeRest.startBeat) / spanTotal) * 100));
            els.entryCueFill.style.width = `${pct.toFixed(1)}%`;
          }
        } else if (recentEntry) {
          const since = beat - recentEntry.entryBeat;
          const fade = Math.max(0, 1 - since / 3.2);
          viewEl.classList.remove('is-waiting-rest', 'is-entry-ramp');
          viewEl.classList.add('is-entry-now');
          viewEl.style.setProperty('--entry-ramp', (fade * 0.7).toFixed(3));
          banner.className = 'entry-cue-banner is-entry-now';
          els.entryCueText.textContent = `ŚPIEWAJ! · ${activeCueLabel}`;
          els.entryCueCountdown.textContent = entryVoiceBadge;
          els.entryCueFill.style.width = '100%';
        } else {
          viewEl.classList.remove('is-waiting-rest', 'is-entry-ramp', 'is-entry-now');
          viewEl.style.setProperty('--entry-ramp', '0');
          banner.className = 'entry-cue-banner is-singing';
          els.entryCueText.textContent = `Śpiewasz · ${activeCueLabel}`;
          els.entryCueCountdown.textContent = '';
          els.entryCueFill.style.width = '0%';
        }
      }

      state.updateFullSongCueUI = station.fullSongMode ? updateFullSongCueUI : null;
      if (station.fullSongMode) {
        updateFullSongCueUI(-1);
      }

      if (state.isChunkPause) {
        state.pauseChunks = buildFourSixteenthChunks(score, station.emphasizeSyllableWords);
        state.pauseChunkIndex = 0;
        state.pauseChunkWaiting = false;
        updateChunkPauseUI();
      }

      const usePitchedNotes = state.isFocusDrill || state.isStepScore || Boolean(station.playPitchedNotes);
      const useRhythmHits = station.playRhythmHits !== undefined
        ? Boolean(station.playRhythmHits)
        : (!usePitchedNotes && decodedTracks.length === 0);

      const player = global.ChoirRhythmPlayer.createPlayer({
        score,
        tempo: state.isStepScore ? 40 : state.currentTempo,
        baseTempo: state.isStepScore ? 40 : (station.tempo || state.currentTempo || 40),
        audioTracks: decodedTracks,
        pickupNotes: state.isFocusDrill
          ? state.focusPickupNotes
          : (Array.isArray(score.fadeInPickupNotes) ? score.fadeInPickupNotes : []),
        playPitchedNotes: usePitchedNotes,
        playRhythmHits: useRhythmHits,
        eighthChirps: Boolean(station.eighthChirps),
        stopAtBeat: (state.isChunkPause && state.pauseChunks.length)
          ? state.pauseChunks[0].endBeat
          : null,
        onStopBeat: () => {
          if (state.isStepScore) {
            const playingIdx = state.stepPlayingDivIdx;
            state.stepPlayingDivIdx = -1;
            if (playingIdx >= 0 && state.stepDivisions[playingIdx]) {
              state.focusStepIndex = state.stepDivisions[playingIdx].lastNoteIdx;
            }
            updateFocusCountInUI(-1);
            updateStepScoreControlsUI();
            return;
          }
          if (!state.isChunkPause) return;
          state.pauseChunkWaiting = true;
          updateChunkPauseUI();
          updatePlayButtonUI(false);
        },
        onProgress: (beat, _phase, isSeek) => {
          renderer.updateProgress(beat, true, Boolean(isSeek));
          lyricsController.updateProgress(beat);
          if (station.fullSongMode) {
            updateFullSongCueUI(beat);
          }
          if (state.isFocusDrill) {
            updateFocusCountInUI(beat);
          } else if (state.isStepScore) {
            if (state.stepPlayingDivIdx >= 0) {
              let liveIdx = -1;
              for (let i = 0; i < state.focusNotes.length; i++) {
                if (beat >= state.focusNotes[i].startBeat - 0.001) {
                  liveIdx = i;
                } else {
                  break;
                }
              }
              if (liveIdx >= 0) {
                state.focusStepIndex = liveIdx;
                updateFocusCountInUI(-1);
              }
            }
          } else {
            updateSeekerUI(beat, score.totalBeats, state.currentTempo);
          }
        },
        onStateChange: (isPlaying) => {
          updatePlayButtonUI(isPlaying);
          if (state.isStepScore) {
            if (!isPlaying) state.stepPlayingDivIdx = -1;
            updateStepScoreControlsUI();
          }
        },
        onComplete: () => {
          updatePlayButtonUI(false);
          if (state.hasSubparts) {
            if (!state.isFocusDrill) {
              updateSeekerUI(score.totalBeats, score.totalBeats, state.currentTempo);
            }
            state.focusPlayCounts[state.focusSubpartIndex] =
              (state.focusPlayCounts[state.focusSubpartIndex] || 0) + 1;
            updateFocusReplayHint();
          } else {
            updateSeekerUI(score.totalBeats, score.totalBeats, state.currentTempo);
            showRatingModal();
          }
        }
      });

      state.activePlayer = player;
      els.btnScorePlay.disabled = false;
      els.btnIntroPlay.disabled = false;
      els.btnFocusRedo.disabled = false;
      els.btnFocusNext.disabled = false;
      els.scoreSeeker.disabled = false;
      if (!state.isFocusDrill) {
        updateSeekerUI(0, score.totalBeats, state.currentTempo);
      }
    } catch (err) {
      console.error(err);
      hideIntroModal();
      els.scoreCanvasHost.innerHTML = `<div class="score-loading score-loading--error">Nie udało się wczytać nut (${err.message || 'błąd'}).</div>`;
    }
  }

  function resetCurrentExercisePlayback() {
    if (state.isChunkPause && state.pauseChunks.length) {
      state.pauseChunkIndex = 0;
      state.pauseChunkWaiting = false;
      if (state.activePlayer) {
        state.activePlayer.setStopBeat(state.pauseChunks[0].endBeat);
      }
      updateChunkPauseUI();
    }
    if (state.activePlayer) {
      state.activePlayer.stop();
      if (!state.isFocusDrill) {
        updateSeekerUI(0, state.activePlayer.getTotalBeats(), state.currentTempo);
      }
    }
    if (state.activeScoreRenderer) {
      state.activeScoreRenderer.resetVisuals();
    }
    if (state.activeLyricsController) {
      state.activeLyricsController.reset();
    }
    if (state.updateFullSongCueUI) {
      state.updateFullSongCueUI(-1);
    }
    if (state.isFocusDrill || state.isStepScore) {
      if (state.isStepScore) {
        state.focusStepIndex = -1;
        state.stepPlayingDivIdx = -1;
        state.stepRepeatStreak = 0;
        state.stepRepeatEndMs = 0;
      }
      updateFocusCountInUI(-1);
      if (state.isStepScore) {
        updateStepScoreControlsUI();
      }
    }
    updatePlayButtonUI(false);
  }

  function showRatingModal() {
    els.ratingModal.hidden = false;
  }

  function hideRatingModal() {
    els.ratingModal.hidden = true;
  }

  function handleRatingChoice(choice) {
    global.ChoirAudio.unlock();
    hideRatingModal();

    // Inline "Spróbuj jeszcze raz" -> retry immediately without finishing
    if (choice === 'retry') {
      state.retryCount += 1;
      global.ChoirAudio.playRetry();
      updateRetryBadge();
      if (state.isVariantCompare) {
        state.variantControllers.forEach((vc) => vc.reset());
      } else if (state.hasSubparts) {
        selectFocusSubpart(0, false);
      } else {
        resetCurrentExercisePlayback();
      }
      return;
    }

    if (choice === '3') {
      state.lastStars = 3;
      global.ChoirAudio.playStepDone('super');
    } else if (choice === '2') {
      state.lastStars = 2;
      global.ChoirAudio.playStepDone('ok');
    } else if (choice === '1') {
      state.lastStars = 1;
      global.ChoirAudio.playStepDone('ok');
    } else {
      state.lastStars = 0;
      global.ChoirAudio.playTap();
    }

    finishExercise();
  }

  function getNextStationEntry(voice, currentStationId) {
    if (!voice || !Array.isArray(voice.sections) || !currentStationId) return null;
    const all = global.ChoirData.getAllStations(voice);
    const curIdx = all.findIndex((item) => item.station.id === currentStationId);
    if (curIdx < 0) return null;

    const current = all[curIdx];
    const branch = current.station.branch || null;
    if (branch) {
      // 1. Next exercise on the exact same branch within the current section (e.g. 5a.1 -> 5a.2)
      const sameBranchNext = current.section.stations.find(
        (st) => st.branch === branch && st.branchNumber === (current.station.branchNumber || 0) + 1
      );
      if (sameBranchNext) {
        return { section: current.section, station: sameBranchNext };
      }

      // 2. Follow the same branch letter into the next section if branched (e.g. 5a.2 -> 6a.1, 5b.2 -> 6b.1)
      const secIdx = voice.sections.findIndex((s) => s.id === current.section.id);
      const nextSection = secIdx >= 0 ? voice.sections[secIdx + 1] : null;
      if (nextSection && Array.isArray(nextSection.stations) && nextSection.stations.length) {
        const branchLetter = branch.replace(/^\d+/, '');
        const matchingBranchStation = branchLetter
          ? nextSection.stations.find(
              (st) => st.branch && st.branch.endsWith(branchLetter) && st.branchNumber === 1
            )
          : null;
        return {
          section: nextSection,
          station: matchingBranchStation || nextSection.stations[0]
        };
      }
      return null;
    }

    return all[curIdx + 1] || null;
  }

  function finishExercise() {
    const voice = getVoice();
    const entry = getStationEntry();
    if (!voice || !entry) return;
    const { station } = entry;

    const prevStars = getStationStars(station.id);
    const savedStars = state.lastStars > 0 ? state.lastStars : prevStars;
    state.completedStations[station.id] = {
      stars: savedStars,
      completedAt: new Date().toISOString()
    };
    saveCompletedStations();
    updateVoiceBadges();

    const streakInfo = recordPracticeForToday();

    const ratingLabels = {
      3: 'Już jest dobrze',
      2: 'Za parę dni',
      1: 'Wkrótce',
      0: 'Ukończono'
    };

    const codePrefix = station.code ? `${station.code} · ` : '';
    els.celebrationSubtitle.textContent = `${voice.name} · ${codePrefix}${station.title}`;
    els.statRating.textContent = ratingLabels[state.lastStars] || 'Ukończono';
    els.statRatingStars.innerHTML = state.lastStars > 0 ? STAR_SVG.repeat(state.lastStars) : '';
    els.statRatingStars.hidden = state.lastStars <= 0;
    els.statStreak.textContent = formatStreakDays(streakInfo.count);

    const nextEntry = getNextStationEntry(voice, station.id);
    if (els.btnCelebrationNextLabel) {
      els.btnCelebrationNextLabel.textContent = nextEntry
        ? 'Następne ćwiczenie'
        : 'Wróć do ścieżki';
    }
    if (els.iconCelebrationNext) {
      if (nextEntry) {
        els.iconCelebrationNext.removeAttribute('hidden');
      } else {
        els.iconCelebrationNext.setAttribute('hidden', '');
      }
    }

    showView('celebration');
    global.ChoirAudio.playFanfare();
    global.ChoirConfetti.start(els.confettiCanvas);
  }

  // ==================== EVENT LISTENERS ====================
  els.voiceCards.forEach((card) => {
    card.addEventListener('click', () => {
      global.ChoirAudio.unlock();
      global.ChoirAudio.playTap();
      if (card.dataset.voice === 'conductor') {
        openConductorView({ mode: 'conductor' });
      } else if (card.dataset.voice === 'rehearsal') {
        showRehearsalVoiceModal();
      } else {
        openVoicePath(card.dataset.voice);
      }
    });
  });

  if (els.btnCloseRehearsalModal) {
    els.btnCloseRehearsalModal.addEventListener('click', () => {
      global.ChoirAudio.playTap();
      hideRehearsalVoiceModal();
    });
  }

  if (els.rehearsalVoiceModal) {
    els.rehearsalVoiceModal.addEventListener('click', (e) => {
      if (e.target === els.rehearsalVoiceModal) {
        hideRehearsalVoiceModal();
      }
    });
  }

  if (els.rehearsalVoiceBtns && els.rehearsalVoiceBtns.length) {
    els.rehearsalVoiceBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        global.ChoirAudio.unlock();
        global.ChoirAudio.playTap();
        const focusVoice = btn.dataset.focusVoice || 'alt';
        if (state.currentView === 'conductor' && global.ChoirConductor && global.ChoirConductor.getState().mode === 'follower') {
          hideRehearsalVoiceModal();
          global.ChoirConductor.setFollowerFocusVoice(focusVoice);
        } else {
          openConductorView({ mode: 'follower', focusVoice });
        }
      });
    });
  }

  if (els.btnCloseConductor) {
    els.btnCloseConductor.addEventListener('click', () => {
      global.ChoirAudio.playTap();
      if (global.ChoirConductor) global.ChoirConductor.close();
      updateVoiceBadges();
      showView('voices');
      setRouteHash('');
    });
  }

  els.btnBackVoices.addEventListener('click', () => {
    global.ChoirAudio.playTap();
    updateVoiceBadges();
    updateStreakUI();
    setRouteHash('', false);
    showView('voices');
  });

  els.btnCloseExercise.addEventListener('click', () => {
    global.ChoirAudio.playTap();
    hideIntroModal();
    hideRatingModal();
    teardownActivePlayer();
    if (state.voiceId) {
      openVoicePath(state.voiceId, { focusStationId: state.stationId });
    } else {
      setRouteHash('', false);
      showView('voices');
    }
  });

  els.btnBpmDown.addEventListener('click', () => {
    global.ChoirAudio.unlock();
    global.ChoirAudio.playTap();
    stepTempo(-1);
  });

  els.btnBpmUp.addEventListener('click', () => {
    global.ChoirAudio.unlock();
    global.ChoirAudio.playTap();
    stepTempo(1);
  });

  els.scoreSeeker.addEventListener('input', () => {
    if (!state.activePlayer) return;
    global.ChoirAudio.unlock();
    const ratio = parseFloat(els.scoreSeeker.value) / 1000;
    const targetBeat = ratio * state.activePlayer.getTotalBeats();
    if (state.isChunkPause && state.pauseChunks.length) {
      let matchedIdx = state.pauseChunks.length - 1;
      for (let i = 0; i < state.pauseChunks.length; i++) {
        if (targetBeat < state.pauseChunks[i].endBeat - 0.001) {
          matchedIdx = i;
          break;
        }
      }
      state.pauseChunkIndex = matchedIdx;
      state.pauseChunkWaiting = false;
      state.activePlayer.setStopBeat(state.pauseChunks[matchedIdx].endBeat);
      updateChunkPauseUI();
    }
    state.activePlayer.seekToBeat(targetBeat);
  });

  els.btnIntroPlay.addEventListener('click', () => {
    global.ChoirAudio.unlock();
    hideIntroModal();
    if (isCurrentFocusStepMode() || state.isVariantCompare) {
      return;
    }
    if (state.activePlayer) {
      state.activePlayer.play();
    }
  });

  if (els.exerciseBody) {
    els.exerciseBody.addEventListener('click', (e) => {
      if (state.currentView !== 'exercise' || !isCurrentFocusStepMode() || state.isStepScore) return;
      if (!els.introModal.hidden || !els.ratingModal.hidden) return;
      if (e.target.closest('button, input, a, .focus-subparts, .player-controls')) return;
      global.ChoirAudio.unlock();
      stepFocusNote({ x: e.clientX, y: e.clientY });
    });
  }

  if (els.btnStepNext) {
    els.btnStepNext.addEventListener('click', () => {
      global.ChoirAudio.unlock();
      stepScoreNextNote();
    });
  }

  if (els.btnStepPrevDiv) {
    els.btnStepPrevDiv.addEventListener('click', () => {
      global.ChoirAudio.unlock();
      global.ChoirAudio.playTap();
      stepScorePrevDivision();
    });
  }

  if (els.btnStepRepeat) {
    els.btnStepRepeat.addEventListener('click', () => {
      global.ChoirAudio.unlock();
      stepScoreRepeatCurrentNote();
    });
  }

  if (els.btnStepPlayDiv) {
    els.btnStepPlayDiv.addEventListener('click', () => {
      global.ChoirAudio.unlock();
      stepScoreTogglePlayDivision();
    });
  }

  if (els.lyricsPanel) {
    els.lyricsPanel.addEventListener('click', (e) => {
      if (state.currentView !== 'exercise' || !state.isChunkPause || !state.pauseChunks.length) return;
      if (!els.introModal.hidden || !els.ratingModal.hidden) return;
      if (!state.activePlayer || state.activePlayer.isPlaying()) return;
      global.ChoirAudio.unlock();
      spawnTapRipple(e.clientX, e.clientY, 'teal');
      if (state.pauseChunkWaiting) {
        if (state.pauseChunkIndex < state.pauseChunks.length - 1) {
          playChunkByIndex(state.pauseChunkIndex + 1, false);
        } else {
          showRatingModal();
        }
      } else {
        const chunk = state.pauseChunks[state.pauseChunkIndex];
        if (chunk) {
          state.activePlayer.setStopBeat(chunk.endBeat);
        }
        state.activePlayer.play();
      }
    });
  }

  if (els.btnSlidePrev) {
    els.btnSlidePrev.addEventListener('click', () => {
      advanceSlide(-1);
    });
  }

  if (els.btnSlideNext) {
    els.btnSlideNext.addEventListener('click', () => {
      advanceSlide(1);
    });
  }

  if (els.slideshowCard) {
    els.slideshowCard.addEventListener('click', () => {
      advanceSlide(1);
    });
  }

  document.addEventListener('keydown', (e) => {
    if (state.currentView !== 'exercise') return;
    if (!els.introModal.hidden || !els.ratingModal.hidden) return;
    if (state.isSlideshow) {
      if (e.code === 'Space' || e.code === 'ArrowRight' || e.code === 'Enter') {
        e.preventDefault();
        advanceSlide(1);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        advanceSlide(-1);
      }
      return;
    }
    if (state.isStepScore) {
      if (e.code === 'Space' || e.code === 'ArrowRight') {
        e.preventDefault();
        global.ChoirAudio.unlock();
        stepScoreNextNote();
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        global.ChoirAudio.unlock();
        stepScorePrevDivision();
      } else if (e.code === 'KeyR') {
        e.preventDefault();
        global.ChoirAudio.unlock();
        stepScoreRepeatCurrentNote();
      }
      return;
    }
    if (isCurrentFocusStepMode()) {
      if (e.code === 'Space' || e.code === 'ArrowRight') {
        e.preventDefault();
        global.ChoirAudio.unlock();
        stepFocusNote();
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        global.ChoirAudio.unlock();
        stepFocusNote(null, -1);
      }
      return;
    }
    if (state.isChunkPause && state.pauseChunks.length && state.activePlayer) {
      if (e.code === 'Space' || e.code === 'ArrowRight') {
        e.preventDefault();
        global.ChoirAudio.unlock();
        if (state.activePlayer.isPlaying()) return;
        spawnTapRipple(undefined, undefined, 'teal');
        if (state.pauseChunkWaiting) {
          if (state.pauseChunkIndex < state.pauseChunks.length - 1) {
            playChunkByIndex(state.pauseChunkIndex + 1, false);
          } else {
            showRatingModal();
          }
        } else {
          const chunk = state.pauseChunks[state.pauseChunkIndex];
          if (chunk) state.activePlayer.setStopBeat(chunk.endBeat);
          state.activePlayer.play();
        }
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyR') {
        e.preventDefault();
        global.ChoirAudio.unlock();
        playChunkByIndex(state.pauseChunkIndex, false);
      }
    }
  });

  els.btnScorePlay.addEventListener('click', () => {
    global.ChoirAudio.unlock();
    if (isCurrentFocusStepMode()) {
      stepFocusNote();
      return;
    }
    if (!state.activePlayer) return;
    if (state.isChunkPause && state.pauseChunks.length) {
      if (state.activePlayer.isPlaying()) {
        state.activePlayer.pause();
      } else if (state.pauseChunkWaiting) {
        if (state.pauseChunkIndex < state.pauseChunks.length - 1) {
          playChunkByIndex(state.pauseChunkIndex + 1, false);
        } else {
          playChunkByIndex(state.pauseChunkIndex, false);
        }
      } else {
        const chunk = state.pauseChunks[state.pauseChunkIndex];
        if (chunk) {
          state.activePlayer.setStopBeat(chunk.endBeat);
        }
        state.activePlayer.play();
      }
      return;
    }
    state.activePlayer.toggle();
  });

  els.btnScoreRestart.addEventListener('click', () => {
    global.ChoirAudio.unlock();
    global.ChoirAudio.playTap();
    resetCurrentExercisePlayback();
  });

  if (els.btnStepBack) {
    els.btnStepBack.addEventListener('click', () => {
      global.ChoirAudio.unlock();
      if (!isCurrentFocusStepMode() || state.focusStepIndex <= 0) return;
      stepFocusNote(null, -1);
    });
  }

  els.btnFocusRedo.addEventListener('click', () => {
    global.ChoirAudio.unlock();
    if (state.isChunkPause && state.pauseChunks.length) {
      playChunkByIndex(state.pauseChunkIndex, false);
      return;
    }
    if (isCurrentFocusStepMode()) {
      state.focusStepIndex = -1;
      resetCurrentExercisePlayback();
      stepFocusNote();
      return;
    }
    if (!state.activePlayer) return;
    resetCurrentExercisePlayback();
    state.activePlayer.play();
  });

  els.btnFocusNext.addEventListener('click', () => {
    global.ChoirAudio.unlock();
    global.ChoirAudio.playTap();
    if (state.isChunkPause && state.pauseChunks.length) {
      if (state.pauseChunkIndex < state.pauseChunks.length - 1) {
        playChunkByIndex(state.pauseChunkIndex + 1, false);
      } else {
        if (state.activePlayer && state.activePlayer.isPlaying()) {
          state.activePlayer.pause();
        }
        showRatingModal();
      }
      return;
    }
    if (state.isStepScore) {
      showRatingModal();
      return;
    }
    if (!state.hasSubparts) return;
    if (state.focusSubpartIndex < state.focusSubparts.length - 1) {
      selectFocusSubpart(state.focusSubpartIndex + 1, false);
    } else {
      if (state.activePlayer && state.activePlayer.isPlaying()) {
        state.activePlayer.pause();
      }
      showRatingModal();
    }
  });

  els.btnFinishExercise.addEventListener('click', () => {
    global.ChoirAudio.unlock();
    global.ChoirAudio.playTap();
    if (state.activePlayer && state.activePlayer.isPlaying()) {
      state.activePlayer.pause();
    }
    state.variantControllers.forEach((vc) => vc.reset());
    showRatingModal();
  });

  els.btnCloseRatingModal.addEventListener('click', () => {
    global.ChoirAudio.playTap();
    hideRatingModal();
  });

  function isWelcomeDismissed() {
    try {
      return global.localStorage.getItem(WELCOME_DISMISSED_KEY) === '1';
    } catch (_) {
      return false;
    }
  }

  function hasRecordedStreakHistory() {
    const practicedLen = state.streak && Array.isArray(state.streak.practicedDates)
      ? state.streak.practicedDates.length
      : 0;
    const count = (state.streak && state.streak.count) || 0;
    return practicedLen > 0 || count > 0;
  }

  function markWelcomeDismissed() {
    try {
      global.localStorage.setItem(WELCOME_DISMISSED_KEY, '1');
    } catch (_) {}
  }

  function updateWelcomeButtonStyle(previewMode) {
    if (!els.btnWelcomeToggle || !els.welcomePanel) return;
    const effectivePreview = previewMode !== undefined
      ? previewMode
      : (parseRouteHash(global.location.hash).welcomePreview || null);
    const isFeatured = effectivePreview === 'day1'
      ? true
      : (effectivePreview === 'day2' ? false : (!isWelcomeDismissed() && !hasRecordedStreakHistory()));
    const welcomeBox = els.btnWelcomeToggle.closest('.welcome-box');

    els.btnWelcomeToggle.classList.toggle('welcome-toggle--featured', isFeatured);
    els.btnWelcomeToggle.classList.toggle('welcome-toggle--subtle', !isFeatured);
    els.welcomePanel.classList.toggle('welcome-panel--subtle', !isFeatured);
    if (welcomeBox) {
      welcomeBox.classList.toggle('welcome-box--featured', isFeatured && els.welcomePanel.hidden);
    }

    els.btnWelcomeToggle.classList.remove('is-flickering');
    if (isFeatured && els.welcomePanel.hidden) {
      void els.btnWelcomeToggle.offsetWidth;
      els.btnWelcomeToggle.classList.add('is-flickering');
    }
  }

  if (els.btnWelcomeToggle && els.welcomePanel) {
    updateWelcomeButtonStyle();

    els.btnWelcomeToggle.addEventListener('click', () => {
      global.ChoirAudio.unlock();
      global.ChoirAudio.playTap();
      const willOpen = els.welcomePanel.hidden;
      const welcomeBox = els.btnWelcomeToggle.closest('.welcome-box');
      els.welcomePanel.hidden = !willOpen;
      els.btnWelcomeToggle.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
      els.btnWelcomeToggle.classList.toggle('is-open', willOpen);
      if (welcomeBox) {
        welcomeBox.classList.remove('welcome-box--featured');
      }
      if (!willOpen) {
        markWelcomeDismissed();
        updateWelcomeButtonStyle(null);
      }
    });
  }

  if (els.streakPillHome) {
    els.streakPillHome.addEventListener('click', () => {
      global.ChoirAudio.unlock();
      global.ChoirAudio.playTap();
      openStreakModal();
    });
  }

  if (els.streakPillPath) {
    els.streakPillPath.addEventListener('click', () => {
      global.ChoirAudio.unlock();
      global.ChoirAudio.playTap();
      openStreakModal();
    });
  }

  if (els.btnCloseStreakModal) {
    els.btnCloseStreakModal.addEventListener('click', () => {
      global.ChoirAudio.playTap();
      closeStreakModal();
    });
  }

  if (els.streakModal) {
    els.streakModal.addEventListener('click', (e) => {
      if (e.target === els.streakModal) {
        closeStreakModal();
      }
    });
  }

  if (els.btnCloseFreezePopover) {
    els.btnCloseFreezePopover.addEventListener('click', () => {
      global.ChoirAudio.playTap();
      hideFreezePopover();
    });
  }

  if (els.btnStreakPrevMonth) {
    els.btnStreakPrevMonth.addEventListener('click', () => {
      global.ChoirAudio.playTap();
      streakCalMonth -= 1;
      if (streakCalMonth < 0) {
        streakCalMonth = 11;
        streakCalYear -= 1;
      }
      renderStreakCalendar();
    });
  }

  if (els.btnStreakNextMonth) {
    els.btnStreakNextMonth.addEventListener('click', () => {
      global.ChoirAudio.playTap();
      streakCalMonth += 1;
      if (streakCalMonth > 11) {
        streakCalMonth = 0;
        streakCalYear += 1;
      }
      renderStreakCalendar();
    });
  }

  els.ratingButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      handleRatingChoice(btn.dataset.rating);
    });
  });

  els.btnCelebrationBack.addEventListener('click', () => {
    global.ChoirAudio.playTap();
    if (state.voiceId) {
      openVoicePath(state.voiceId, { focusStationId: state.stationId });
    } else {
      showView('voices');
    }
  });

  if (els.btnCelebrationNext) {
    els.btnCelebrationNext.addEventListener('click', () => {
      global.ChoirAudio.unlock();
      global.ChoirAudio.playTap();
      const voice = getVoice();
      const nextEntry = getNextStationEntry(voice, state.stationId);
      if (nextEntry) {
        startExercise(nextEntry.section.id, nextEntry.station.id);
      } else if (state.voiceId) {
        openVoicePath(state.voiceId, { focusStationId: state.stationId });
      } else {
        showView('voices');
      }
    });
  }

  els.btnCelebrationReplay.addEventListener('click', () => {
    global.ChoirAudio.unlock();
    global.ChoirAudio.playTap();
    if (state.sectionId && state.stationId) {
      startExercise(state.sectionId, state.stationId);
    }
  });

  els.btnReplayFanfare.addEventListener('click', () => {
    global.ChoirAudio.unlock();
    global.ChoirAudio.playFanfare();
    global.ChoirConfetti.start(els.confettiCanvas);
  });

  global.addEventListener('resize', () => {
    if (state.currentView === 'path' && state.voiceId) {
      const voice = global.ChoirData.VOICES[state.voiceId];
      if (voice && !voice.comingSoon) {
        renderSections(voice);
        requestAnimationFrame(drawAllSectionTrails);
      }
    }
  });

  global.addEventListener('hashchange', applyRouteFromHash);
  global.addEventListener('popstate', applyRouteFromHash);

  function applySeasonalMascots() {
    const assets = global.ChoirData && global.ChoirData.MASCOT_ASSETS;
    if (!assets) return;
    const homeMascot = document.querySelector('.voice-mascot');
    const celebrationMascot = document.querySelector('.celebration-mascot');
    const introMascot = document.querySelector('.intro-modal__mascot');
    if (homeMascot && assets.conduct) homeMascot.src = assets.conduct;
    if (celebrationMascot && assets.celebrate) celebrationMascot.src = assets.celebrate;
    if (introMascot && assets.sing) introMascot.src = assets.sing;
  }

  applySeasonalMascots();
  updateVoiceBadges();
  updateStreakUI();
  if (global.location.hash) {
    applyRouteFromHash();
  }
})(window);
