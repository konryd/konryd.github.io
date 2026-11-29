(function (global) {
  'use strict';

  const STORAGE_KEY = 'konryd_choir_progress_v2';
  const STREAK_STORAGE_KEY = 'konryd_choir_streak_v1';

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
    isVariantCompare: false,
    variantControllers: [],
    focusSubparts: [],
    focusSubpartIndex: 0,
    focusPlayCounts: [],
    focusCountInBeats: 4,
    focusNotes: [],
    focusStepIndex: -1,
    focusPickupNotes: [],
    activeBystanders: [],
    activeScoreRenderer: null,
    activeLyricsController: null,
    activePlayer: null,
    completedStations: loadCompletedStations(),
    streak: loadStreak()
  };

  const els = {
    app: document.getElementById('app'),
    views: {
      voices: document.getElementById('view-voices'),
      path: document.getElementById('view-path'),
      exercise: document.getElementById('view-exercise'),
      celebration: document.getElementById('view-celebration')
    },
    streakPillHome: document.getElementById('streak-pill-home'),
    streakCountHome: document.getElementById('streak-count-home'),
    streakPillPath: document.getElementById('streak-pill-path'),
    streakCountPath: document.getElementById('streak-count-path'),

    voiceCards: document.querySelectorAll('.voice-card'),
    progressBadgeAlt: document.getElementById('progress-badge-alt'),
    progressBadgeSopran: document.getElementById('progress-badge-sopran'),
    progressBadgeBas: document.getElementById('progress-badge-bas'),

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
    scorePanel: document.getElementById('score-panel'),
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
    exerciseBody: document.querySelector('#view-exercise .exercise-body'),
    variantComparePanel: document.getElementById('variant-compare-panel'),
    playerControlsPrimary: document.getElementById('player-controls-primary'),
    btnScorePlay: document.getElementById('btn-score-play'),
    btnScorePlayLabel: document.getElementById('btn-score-play-label'),
    iconPlay: document.getElementById('icon-play'),
    iconPause: document.getElementById('icon-pause'),
    iconStepNext: document.getElementById('icon-step-next'),
    btnScoreRestart: document.getElementById('btn-score-restart'),
    focusNavControls: document.getElementById('focus-nav-controls'),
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

    ratingModal: document.getElementById('rating-modal'),
    btnCloseRatingModal: document.getElementById('btn-close-rating-modal'),
    ratingButtons: document.querySelectorAll('[data-rating]'),

    confettiCanvas: document.getElementById('confetti-canvas'),
    celebrationSubtitle: document.getElementById('celebration-subtitle'),
    statRatingStars: document.getElementById('stat-rating-stars'),
    statRating: document.getElementById('stat-rating'),
    statStreak: document.getElementById('stat-streak'),
    btnCelebrationBack: document.getElementById('btn-celebration-back'),
    btnCelebrationReplay: document.getElementById('btn-celebration-replay'),
    btnReplayFanfare: document.getElementById('btn-replay-fanfare')
  };

  // ==================== STREAK & STORAGE ====================
  function getLocalDateKey(date) {
    const d = date || new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function getYesterdayDateKey() {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return getLocalDateKey(d);
  }

  function formatStreakDays(count) {
    return count === 1 ? '1 dzień' : `${count} dni`;
  }

  function loadStreak() {
    try {
      const raw = global.localStorage.getItem(STREAK_STORAGE_KEY);
      if (!raw) return { count: 0, lastDate: null };
      const parsed = JSON.parse(raw);
      return {
        count: Number(parsed && parsed.count) || 0,
        lastDate: (parsed && typeof parsed.lastDate === 'string') ? parsed.lastDate : null
      };
    } catch (_) {
      return { count: 0, lastDate: null };
    }
  }

  function saveStreak() {
    try {
      global.localStorage.setItem(STREAK_STORAGE_KEY, JSON.stringify(state.streak));
    } catch (_) {
      // Ignore quota errors
    }
  }

  function getEffectiveStreak() {
    const today = getLocalDateKey();
    const yesterday = getYesterdayDateKey();
    if (state.streak.lastDate === today) {
      return { count: Math.max(1, state.streak.count), activeToday: true };
    }
    if (state.streak.lastDate === yesterday) {
      return { count: state.streak.count, activeToday: false };
    }
    return { count: 0, activeToday: false };
  }

  function recordPracticeForToday() {
    const today = getLocalDateKey();
    const yesterday = getYesterdayDateKey();
    if (state.streak.lastDate === today) {
      return getEffectiveStreak();
    }
    if (state.streak.lastDate === yesterday) {
      state.streak.count = (state.streak.count || 0) + 1;
    } else {
      state.streak.count = 1;
    }
    state.streak.lastDate = today;
    saveStreak();
    updateStreakUI();
    return getEffectiveStreak();
  }

  function updateStreakUI() {
    const { count, activeToday } = getEffectiveStreak();
    const label = `Seria: ${formatStreakDays(count)}`;

    if (els.streakCountHome && els.streakPillHome) {
      els.streakCountHome.textContent = String(count);
      els.streakPillHome.classList.toggle('streak-pill--active', activeToday);
      els.streakPillHome.setAttribute('aria-label', label);
    }
    if (els.streakCountPath && els.streakPillPath) {
      els.streakCountPath.textContent = String(count);
      els.streakPillPath.classList.toggle('streak-pill--active', activeToday);
      els.streakPillPath.setAttribute('aria-label', label);
    }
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
    const all = global.ChoirData.getAllStations(voice);
    return all.filter((item) => isStationCompleted(item.station.id)).length;
  }

  function updateVoiceBadges() {
    const pairs = [
      { id: 'alt', el: els.progressBadgeAlt },
      { id: 'sopran', el: els.progressBadgeSopran },
      { id: 'bas', el: els.progressBadgeBas }
    ];

    pairs.forEach(({ id, el }) => {
      const voice = global.ChoirData.VOICES[id];
      if (!voice || !el) return;
      const all = global.ChoirData.getAllStations(voice);
      if (voice.comingSoon) {
        el.textContent = 'Wkrótce...';
        el.classList.add('voice-card__progress--soon');
      } else {
        el.textContent = `${countCompletedForVoice(id)} / ${all.length}`;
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
  }

  function showView(viewName) {
    if (state.currentView === 'celebration' && viewName !== 'celebration') {
      global.ChoirConfetti.stop();
    }
    if (state.currentView === 'exercise' && viewName !== 'exercise') {
      teardownActivePlayer();
      hideIntroModal();
    }
    state.currentView = viewName;
    Object.keys(els.views).forEach((key) => {
      els.views[key].classList.toggle('view--active', key === viewName);
    });
  }

  function applyVoiceTheme(voiceId) {
    els.app.classList.remove('theme-alt', 'theme-sopran', 'theme-bas');
    const voice = global.ChoirData.VOICES[voiceId];
    if (voice && voice.themeClass) {
      els.app.classList.add(voice.themeClass);
    }
  }

  // ==================== HASH DEEP-LINK ROUTING ====================
  const VOICE_HASH_SLUGS = { alt: 'alt', sopran: 'sop', bas: 'bas' };
  const VOICE_HASH_ALIASES = { alt: 'alt', sop: 'sopran', sopran: 'sopran', bas: 'bas', basso: 'bas' };

  function buildVoiceHash(voiceId) {
    const slug = VOICE_HASH_SLUGS[voiceId] || voiceId;
    return slug ? `#${slug}` : '';
  }

  function buildStationHash(voiceId, section, station) {
    const slug = VOICE_HASH_SLUGS[voiceId] || voiceId;
    if (!slug || !section || !station) return '';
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
      return { type: 'voices' };
    }

    // 1. Direct voice link: #alt, #sop, #sopran
    if (VOICE_HASH_ALIASES[cleaned]) {
      return { type: 'voice', voiceId: VOICE_HASH_ALIASES[cleaned] };
    }

    // 2. Short exercise link: #sop-2-2, #sop-2.2, #sopran-2-2, #alt-1-3, #bas-1-1, #sop-s2-e2
    const match = cleaned.match(/^(alt|sop|sopran|bas|basso)[-/](?:s)?(\d+)[-.](?:e)?(\d+)$/);
    if (match) {
      const voiceId = VOICE_HASH_ALIASES[match[1]];
      const secNum = parseInt(match[2], 10);
      const exNum = parseInt(match[3], 10);
      const voice = global.ChoirData.VOICES[voiceId];
      if (voice && Array.isArray(voice.sections)) {
        const section = voice.sections.find((s) => s.number === secNum);
        const station = section && Array.isArray(section.stations)
          ? section.stations.find((st) => st.number === exNum)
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

    // 3. Exact station ID match: #sop-s2-e2, #alt-s1-e1
    const voiceIds = Object.keys(global.ChoirData.VOICES);
    for (const voiceId of voiceIds) {
      const voice = global.ChoirData.VOICES[voiceId];
      const all = global.ChoirData.getAllStations(voice);
      const found = all.find((item) => item.station.id.toLowerCase() === cleaned);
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

  function applyRouteFromHash() {
    const route = parseRouteHash(global.location.hash);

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
    const allStations = global.ChoirData.getAllStations(voice);
    const doneCount = countCompletedForVoice(voiceId);
    els.pathCompletedCount.textContent = `${doneCount}/${allStations.length}`;

    let totalSlots = 0;
    voice.sections.forEach((sec) => {
      totalSlots += sec.stations.length + (sec.hasMoreComing ? 1 : 0);
    });
    state.activeBystanders = pickRandomBystanders(Math.max(2, totalSlots));

    renderSections(voice);
    showView('path');
    els.pathScroll.scrollTop = 0;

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

    const allStations = global.ChoirData.getAllStations(voice);
    const firstUncompleted = allStations.find((item) => !isStationCompleted(item.station.id));
    const currentStationId = firstUncompleted
      ? firstUncompleted.station.id
      : (allStations[0] && allStations[0].station.id);

    const stageWidth = Math.min(els.pathScroll.clientWidth - 32 || global.innerWidth - 32, 440);
    const amplitude = Math.max(54, Math.min(84, stageWidth * 0.19));

    let bystanderCursor = 0;

    voice.sections.forEach((section, secIdx) => {
      const sectionEl = document.createElement('div');
      const themeIndex = ((secIdx) % 5) + 1;
      sectionEl.className = `path-section path-section--theme-${themeIndex}`;

      const bannerSticky = document.createElement('div');
      bannerSticky.className = 'path-banner-sticky';

      const banner = document.createElement('div');
      banner.className = 'path-banner';
      banner.innerHTML = `
        <span class="path-banner__eyebrow">SEKCJA ${section.number}</span>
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

      section.stations.forEach((station, index) => {
        const row = document.createElement('div');
        row.className = 'path-row';

        const dir = index % 2 === 0 ? -1 : 1;
        const offsetX = Math.round(dir * amplitude * 0.92);

        const stationWrap = document.createElement('div');
        stationWrap.className = 'station station--lesson';
        stationWrap.style.setProperty('--offset-x', `${offsetX}px`);

        const isDone = isStationCompleted(station.id);
        const earnedStars = getStationStars(station.id);
        const isCurrent = station.id === currentStationId;

        const nodeWrap = document.createElement('div');
        nodeWrap.className = 'lesson-node-wrap';
        nodeWrap.dataset.trailAnchor = 'true';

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
        } else if (station.badge === 'focus') {
          const focusBadge = document.createElement('span');
          focusBadge.className = 'station-focus-badge';
          focusBadge.title = 'Ćwiczenie szczegółowe';
          focusBadge.setAttribute('aria-label', 'Ćwiczenie szczegółowe');
          focusBadge.innerHTML = FOCUS_SVG;
          nodeWrap.appendChild(focusBadge);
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
        row.appendChild(stationWrap);

        const bystander = state.activeBystanders[bystanderCursor++];
        if (bystander) {
          const side = dir < 0 ? 'right' : 'left';
          row.appendChild(createBystanderElement(bystander, side));
        }

        nodesHost.appendChild(row);
      });

      if (section.hasMoreComing) {
        const nextIndex = section.stations.length;
        const dir = nextIndex % 2 === 0 ? -1 : 1;
        const offsetX = Math.round(dir * amplitude * 0.92);

        const row = document.createElement('div');
        row.className = 'path-row path-row--upcoming';

        const upcomingWrap = document.createElement('div');
        upcomingWrap.className = 'station station--upcoming';
        upcomingWrap.style.setProperty('--offset-x', `${offsetX}px`);

        const nodeWrap = document.createElement('div');
        nodeWrap.className = 'upcoming-node-wrap';
        nodeWrap.dataset.trailAnchor = 'true';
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

        const nextBystander = state.activeBystanders[bystanderCursor++];
        if (nextBystander) {
          const side = dir < 0 ? 'right' : 'left';
          row.appendChild(createBystanderElement(nextBystander, side));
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

      const anchors = nodesHost.querySelectorAll('[data-trail-anchor="true"]');
      if (anchors.length < 2) {
        trailSvg.innerHTML = '';
        return;
      }

      const points = Array.from(anchors).map((el) => {
        const r = el.getBoundingClientRect();
        return {
          x: r.left - stageRect.left + r.width / 2,
          y: r.top - stageRect.top + r.height / 2,
          isTail: el.dataset.trailTail === 'true'
        };
      });

      let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
      for (let i = 0; i < points.length - 1; i++) {
        const p0 = points[i];
        const p1 = points[i + 1];
        const midY = (p0.y + p1.y) / 2;
        d += ` C ${p0.x.toFixed(1)} ${midY.toFixed(1)}, ${p1.x.toFixed(1)} ${midY.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
      }

      let tailMarkup = '';
      const last = points[points.length - 1];
      if (last.isTail) {
        const targetX = stageRect.width * 0.5;
        const tailEndY = Math.min(stageRect.height - 6, last.y + 135);
        const midY = (last.y + tailEndY) / 2;
        const tailD = `M ${last.x.toFixed(1)} ${last.y.toFixed(1)} C ${last.x.toFixed(1)} ${midY.toFixed(1)}, ${targetX.toFixed(1)} ${midY.toFixed(1)}, ${targetX.toFixed(1)} ${tailEndY.toFixed(1)}`;
        const outerGradId = `trail-fade-outer-${stageIndex}`;
        const innerGradId = `trail-fade-inner-${stageIndex}`;
        tailMarkup = `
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
      }

      trailSvg.setAttribute('viewBox', `0 0 ${stageRect.width} ${stageRect.height}`);
      trailSvg.innerHTML = `
        ${tailMarkup}
        <path d="${d}" fill="none" stroke="#E2E8F0" stroke-width="14" stroke-linecap="round"/>
        <path d="${d}" fill="none" stroke="#CBD5E1" stroke-width="4" stroke-dasharray="10 12" stroke-linecap="round"/>
      `;
    });
  }

  // ==================== FULL-TEXT KARAOKE LYRICS (REPEATED 3×) ====================
  function createLyricsController(lyricsModel) {
    els.lyricsBody.innerHTML = '';
    els.lyricsPassDots.innerHTML = '';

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

    lyricsModel.lines.forEach((words) => {
      const lineEl = document.createElement('p');
      lineEl.className = 'lyrics-line';

      words.forEach((word, wIdx) => {
        const wordEl = document.createElement('span');
        wordEl.className = 'lyrics-word';
        if (word.hasScoop) wordEl.classList.add('lyrics-word--scoop');

        word.syllables.forEach((syl) => {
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
          } else {
            const sylEl = document.createElement('span');
            sylEl.className = 'lyrics-syl';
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
    });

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

  function spawnTapRipple(clientX, clientY) {
    if (!els.lyricsPanel) return;
    const rect = els.lyricsPanel.getBoundingClientRect();
    const x = typeof clientX === 'number' && clientX >= rect.left && clientX <= rect.right
      ? clientX - rect.left
      : rect.width / 2;
    const y = typeof clientY === 'number' && clientY >= rect.top && clientY <= rect.bottom
      ? clientY - rect.top
      : rect.height / 2;

    const ripple = document.createElement('span');
    ripple.className = 'tap-ripple';
    ripple.style.left = `${x.toFixed(1)}px`;
    ripple.style.top = `${y.toFixed(1)}px`;
    els.lyricsPanel.appendChild(ripple);
    global.setTimeout(() => ripple.remove(), 480);
  }

  function stepFocusNote(tapCoords) {
    if (!isCurrentFocusStepMode() || !state.focusNotes.length) return;
    const nextIdx = (state.focusStepIndex + 1) % state.focusNotes.length;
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
    if (nextIdx === state.focusNotes.length - 1) {
      state.focusPlayCounts[state.focusSubpartIndex] =
        (state.focusPlayCounts[state.focusSubpartIndex] || 0) + 1;
    }
    updateFocusCountInUI(-1);
    updateFocusReplayHint();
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
    if (!state.isFocusDrill || !state.focusSubparts.length) return;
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
    }
    renderFocusSubpartsUI();
    updatePlayButtonUI(false);
    updateFocusCountInUI(-1);
    updateFocusReplayHint();

    if (autoPlay && !isCurrentFocusStepMode() && state.activePlayer) {
      state.activePlayer.play();
    }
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
    if (els.playerControlsPrimary) {
      els.playerControlsPrimary.hidden = state.isVariantCompare || isStep;
    }
    if (els.lyricsPanel) {
      els.lyricsPanel.classList.toggle('lyrics-panel--tap-surface', isStep);
    }
    if (els.scorePanel) {
      els.scorePanel.classList.toggle('score-panel--tap-surface', isStep);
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

    if (!opts || !opts.skipHashPush) {
      setRouteHash(buildStationHash(state.voiceId, section, station), false);
    }

    teardownActivePlayer();
    hideRatingModal();

    state.isFocusDrill = station.type === 'focus-drill';
    state.isVariantCompare = station.type === 'variant-compare';
    state.focusSubparts = state.isFocusDrill && Array.isArray(station.subparts)
      ? station.subparts
      : [];
    state.focusSubpartIndex = 0;
    state.focusPlayCounts = state.focusSubparts.map(() => 0);
    state.focusNotes = [];
    state.focusStepIndex = -1;
    state.focusPickupNotes = state.isFocusDrill && station.pickupCue && Array.isArray(station.pickupCue.notes)
      ? station.pickupCue.notes
      : [];

    els.exerciseStatusBar.hidden = state.isFocusDrill || state.isVariantCompare;
    els.focusSubparts.hidden = !state.isFocusDrill;
    els.scorePanel.hidden = state.isVariantCompare;
    els.lyricsPanel.hidden = state.isVariantCompare;
    els.variantComparePanel.hidden = !state.isVariantCompare;
    els.playerControlsPrimary.hidden = state.isVariantCompare;
    els.focusCountin.hidden = !state.isFocusDrill;
    els.scoreSeekerBar.hidden = state.isFocusDrill || state.isVariantCompare;
    els.lyricsPanelHeader.hidden = state.isFocusDrill || state.isVariantCompare;
    els.lyricsFocusFooter.hidden = !state.isFocusDrill;
    els.btnScoreRestart.hidden = state.isFocusDrill || state.isVariantCompare;
    els.playerControlsPrimary.classList.toggle('player-controls__primary--single', state.isFocusDrill);
    els.focusNavControls.hidden = !state.isFocusDrill;
    els.btnFinishExercise.hidden = state.isFocusDrill;

    els.scorePanel.classList.toggle('score-panel--fit', state.isFocusDrill);
    els.scoreViewport.classList.toggle('score-viewport--fit', state.isFocusDrill);
    els.scoreCanvasHost.classList.toggle('score-canvas-host--fit', state.isFocusDrill);
    els.lyricsPanel.classList.toggle('lyrics-panel--focus', state.isFocusDrill);
    els.lyricsBody.classList.toggle('lyrics-body--focus', state.isFocusDrill);

    els.exerciseSectionLabel.textContent = station.code
      ? `${station.code} · ${section.title}`
      : section.title;
    els.exerciseTopbarTitle.textContent = station.title;
    els.exerciseVoiceTag.textContent = voice.name;

    if (state.isVariantCompare) {
      els.exerciseMixPill.hidden = true;
      updateRetryBadge();
      renderVariantCompareExercise(station);
      els.btnIntroPlay.disabled = false;
      showView('exercise');
      showIntroModal(station);
      return;
    }

    if (state.isFocusDrill) {
      const bpmSubparts = state.focusSubparts.filter((sp) => typeof sp.bpm === 'number');
      state.tempoOptions = bpmSubparts.map((sp) => sp.bpm);
      state.currentTempo = bpmSubparts[0] ? bpmSubparts[0].bpm : (station.tempo || 40);
      els.lyricsReference.textContent = station.referenceText ? `„${station.referenceText}”` : '';
      els.lyricsReference.hidden = !station.referenceText;
      renderFocusPickupCue();
      renderFocusSubpartsUI();
      updateFocusReplayHint();
      updateFocusCountInUI(-1);
    } else {
      state.tempoOptions = Array.isArray(station.tempoOptions) && station.tempoOptions.length
        ? station.tempoOptions
        : DEFAULT_TEMPO_OPTIONS;
      state.currentTempo = station.tempo || 40;
      updateBpmUI();
    }

    if (station.mixBadge && !state.isFocusDrill) {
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
            station.countInMeasures || 2,
            {
              partId: station.partId || null,
              trimLeadingRests: Boolean(station.trimLeadingRests)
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
      if (state.isFocusDrill) {
        const musicNotes = [];
        score.measures.forEach((m) => {
          if (m.isCountIn) return;
          m.notes.forEach((n) => {
            if (!n.isRest) musicNotes.push(n);
          });
        });
        state.focusNotes = musicNotes;
        updateFocusCountInUI(-1);
        updateFocusReplayHint();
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
          : undefined
      );
      state.activeScoreRenderer = renderer;

      const lyricsController = createLyricsController(score.lyricsModel);
      state.activeLyricsController = lyricsController;

      const player = global.ChoirRhythmPlayer.createPlayer({
        score,
        tempo: state.currentTempo,
        baseTempo: station.tempo || 40,
        audioTracks: decodedTracks,
        pickupNotes: state.isFocusDrill ? state.focusPickupNotes : [],
        playPitchedNotes: state.isFocusDrill,
        playRhythmHits: !state.isFocusDrill && decodedTracks.length === 0,
        onProgress: (beat, _phase, isSeek) => {
          renderer.updateProgress(beat, true, Boolean(isSeek));
          lyricsController.updateProgress(beat);
          if (state.isFocusDrill) {
            updateFocusCountInUI(beat);
          } else {
            updateSeekerUI(beat, score.totalBeats, state.currentTempo);
          }
        },
        onStateChange: (isPlaying) => {
          updatePlayButtonUI(isPlaying);
        },
        onComplete: () => {
          updatePlayButtonUI(false);
          if (state.isFocusDrill) {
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
    if (state.isFocusDrill) {
      updateFocusCountInUI(-1);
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

    // 1 star ("Teraz") -> retry immediately!
    if (choice === '1') {
      state.retryCount += 1;
      global.ChoirAudio.playRetry();
      updateRetryBadge();
      if (state.isVariantCompare) {
        state.variantControllers.forEach((vc) => vc.reset());
      } else if (state.isFocusDrill) {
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
    } else {
      state.lastStars = 0;
      global.ChoirAudio.playTap();
    }

    finishExercise();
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
      0: 'Ukończono'
    };

    const codePrefix = station.code ? `${station.code} · ` : '';
    els.celebrationSubtitle.textContent = `${voice.name} · ${codePrefix}${station.title}`;
    els.statRating.textContent = ratingLabels[state.lastStars] || 'Ukończono';
    els.statRatingStars.innerHTML = state.lastStars > 0 ? STAR_SVG.repeat(state.lastStars) : '';
    els.statRatingStars.hidden = state.lastStars <= 0;
    els.statStreak.textContent = formatStreakDays(streakInfo.count);

    showView('celebration');
    global.ChoirAudio.playFanfare();
    global.ChoirConfetti.start(els.confettiCanvas);
  }

  // ==================== EVENT LISTENERS ====================
  els.voiceCards.forEach((card) => {
    card.addEventListener('click', () => {
      global.ChoirAudio.unlock();
      global.ChoirAudio.playTap();
      openVoicePath(card.dataset.voice);
    });
  });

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
      openVoicePath(state.voiceId);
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
      if (state.currentView !== 'exercise' || !isCurrentFocusStepMode()) return;
      if (!els.introModal.hidden || !els.ratingModal.hidden) return;
      if (e.target.closest('button, input, a, .focus-subparts, .player-controls')) return;
      global.ChoirAudio.unlock();
      stepFocusNote({ x: e.clientX, y: e.clientY });
    });
  }

  document.addEventListener('keydown', (e) => {
    if (state.currentView !== 'exercise' || !isCurrentFocusStepMode()) return;
    if (!els.introModal.hidden || !els.ratingModal.hidden) return;
    if (e.code === 'Space' || e.code === 'ArrowRight') {
      e.preventDefault();
      global.ChoirAudio.unlock();
      stepFocusNote();
    }
  });

  els.btnScorePlay.addEventListener('click', () => {
    global.ChoirAudio.unlock();
    if (isCurrentFocusStepMode()) {
      stepFocusNote();
      return;
    }
    if (!state.activePlayer) return;
    state.activePlayer.toggle();
  });

  els.btnScoreRestart.addEventListener('click', () => {
    global.ChoirAudio.unlock();
    global.ChoirAudio.playTap();
    resetCurrentExercisePlayback();
  });

  els.btnFocusRedo.addEventListener('click', () => {
    global.ChoirAudio.unlock();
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
    if (!state.isFocusDrill) return;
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

  els.ratingButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      handleRatingChoice(btn.dataset.rating);
    });
  });

  els.btnCelebrationBack.addEventListener('click', () => {
    global.ChoirAudio.playTap();
    if (state.voiceId) {
      openVoicePath(state.voiceId);
    } else {
      showView('voices');
    }
  });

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

  updateVoiceBadges();
  updateStreakUI();
  if (global.location.hash) {
    applyRouteFromHash();
  }
})(window);
