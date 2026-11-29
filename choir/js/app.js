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
    bpmStepper: document.getElementById('bpm-stepper'),
    btnBpmDown: document.getElementById('btn-bpm-down'),
    btnBpmUp: document.getElementById('btn-bpm-up'),
    bpmSpeedIcon: document.getElementById('bpm-speed-icon'),
    exerciseTempoText: document.getElementById('exercise-tempo-text'),
    exerciseMixPill: document.getElementById('exercise-mix-pill'),
    exerciseRetryPill: document.getElementById('exercise-retry-pill'),
    scoreViewport: document.getElementById('score-viewport'),
    scoreCanvasHost: document.getElementById('score-canvas-host'),
    scoreSeeker: document.getElementById('score-seeker'),
    seekerTimeCurrent: document.getElementById('seeker-time-current'),
    seekerTimeTotal: document.getElementById('seeker-time-total'),
    lyricsPassDots: document.getElementById('lyrics-pass-dots'),
    lyricsPassCounter: document.getElementById('lyrics-pass-counter'),
    lyricsBody: document.getElementById('lyrics-body'),
    btnScorePlay: document.getElementById('btn-score-play'),
    btnScorePlayLabel: document.getElementById('btn-score-play-label'),
    iconPlay: document.getElementById('icon-play'),
    iconPause: document.getElementById('icon-pause'),
    btnScoreRestart: document.getElementById('btn-score-restart'),
    btnFinishExercise: document.getElementById('btn-finish-exercise'),

    introModal: document.getElementById('exercise-intro-modal'),
    introModalCode: document.getElementById('intro-modal-code'),
    introModalTitle: document.getElementById('intro-modal-title'),
    introModalText: document.getElementById('intro-modal-text'),
    btnIntroPlay: document.getElementById('btn-intro-play'),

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
    const altVoice = global.ChoirData.VOICES.alt;
    const sopranVoice = global.ChoirData.VOICES.sopran;

    const altAll = global.ChoirData.getAllStations(altVoice);
    if (altVoice.comingSoon) {
      els.progressBadgeAlt.textContent = 'Wkrótce...';
      els.progressBadgeAlt.classList.add('voice-card__progress--soon');
    } else {
      els.progressBadgeAlt.textContent = `${countCompletedForVoice('alt')} / ${altAll.length}`;
      els.progressBadgeAlt.classList.remove('voice-card__progress--soon');
    }

    const sopranAll = global.ChoirData.getAllStations(sopranVoice);
    if (sopranVoice.comingSoon) {
      els.progressBadgeSopran.textContent = 'Wkrótce...';
      els.progressBadgeSopran.classList.add('voice-card__progress--soon');
    } else {
      els.progressBadgeSopran.textContent = `${countCompletedForVoice('sopran')} / ${sopranAll.length}`;
      els.progressBadgeSopran.classList.remove('voice-card__progress--soon');
    }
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
    els.app.classList.remove('theme-alt', 'theme-sopran');
    const voice = global.ChoirData.VOICES[voiceId];
    if (voice && voice.themeClass) {
      els.app.classList.add(voice.themeClass);
    }
  }

  // ==================== SECTIONS & WINDING PATH ====================
  function openVoicePath(voiceId) {
    const voice = global.ChoirData.VOICES[voiceId];
    if (!voice) return;

    state.voiceId = voiceId;
    state.sectionId = null;
    state.stationId = null;
    applyVoiceTheme(voiceId);
    updateStreakUI();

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

    voice.sections.forEach((section) => {
      const sectionEl = document.createElement('div');
      sectionEl.className = 'path-section';

      const banner = document.createElement('div');
      banner.className = 'path-banner';
      banner.innerHTML = `
        <span class="path-banner__eyebrow">SEKCJA ${section.number}</span>
        <h2 class="path-banner__title">${section.title}</h2>
        <p class="path-banner__sub">${section.subtitle || ''}</p>
      `;
      sectionEl.appendChild(banner);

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
            sylEl.textContent = syl.text;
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

  function updateBpmUI() {
    const bpm = state.currentTempo;
    const opts = state.tempoOptions;
    const idx = opts.indexOf(bpm);

    els.exerciseTempoText.textContent = `${bpm} BPM`;

    let iconMarkup;
    let speedMode;
    if (bpm >= 70) {
      iconMarkup = RABBIT_SVG;
      speedMode = 'fast';
    } else if (bpm <= 40) {
      iconMarkup = TURTLE_SVG;
      speedMode = 'slow';
    } else {
      iconMarkup = METRONOME_SVG;
      speedMode = 'medium';
    }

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

  function stepTempo(delta) {
    const opts = state.tempoOptions;
    const curIdx = opts.indexOf(state.currentTempo);
    const nextIdx = Math.min(opts.length - 1, Math.max(0, curIdx + delta));
    if (nextIdx === curIdx) return;

    state.currentTempo = opts[nextIdx];
    if (state.activePlayer) {
      state.activePlayer.setTempo(state.currentTempo);
    }
    updateBpmUI();
  }

  // ==================== SINGLE EXERCISE RUNNER ====================
  function updatePlayButtonUI(isPlaying) {
    els.iconPlay.hidden = isPlaying;
    els.iconPause.hidden = !isPlaying;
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
    els.introModal.hidden = false;
  }

  function hideIntroModal() {
    els.introModal.hidden = true;
  }

  async function startExercise(sectionId, stationId) {
    const voice = getVoice();
    if (!voice) return;

    state.sectionId = sectionId;
    state.stationId = stationId;
    state.retryCount = 0;

    const entry = getStationEntry();
    if (!entry) return;
    const { section, station } = entry;

    teardownActivePlayer();
    hideRatingModal();

    state.tempoOptions = Array.isArray(station.tempoOptions) && station.tempoOptions.length
      ? station.tempoOptions
      : DEFAULT_TEMPO_OPTIONS;
    state.currentTempo = station.tempo || 40;
    updateBpmUI();

    els.exerciseSectionLabel.textContent = station.code
      ? `${station.code} · ${section.title}`
      : section.title;
    els.exerciseTopbarTitle.textContent = station.title;
    els.exerciseVoiceTag.textContent = voice.name;

    if (station.mixBadge) {
      els.exerciseMixPill.textContent = station.mixBadge;
      els.exerciseMixPill.hidden = false;
    } else {
      els.exerciseMixPill.hidden = true;
    }

    const trackConfigs = Array.isArray(station.audioTracks) && station.audioTracks.length
      ? station.audioTracks
      : (station.audioUrl
          ? [{ url: station.audioUrl, gain: 0.95, startBeatOffset: 0, bufferOffsetBeats: 0 }]
          : []);

    updateRetryBadge();
    updatePlayButtonUI(false);
    els.btnScorePlay.disabled = true;
    els.btnIntroPlay.disabled = true;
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
      const scorePromise = global.ChoirMusicXML.loadScore(
        station.scoreUrl,
        station.countInMeasures || 2,
        {
          partId: station.partId || null,
          trimLeadingRests: Boolean(station.trimLeadingRests)
        }
      );

      const tracksPromise = Promise.all(
        trackConfigs.map(async (tc) => {
          const res = await fetch(tc.url);
          if (!res.ok) throw new Error(`Błąd ładowania nagrania (${res.status})`);
          const arrayBuf = await res.arrayBuffer();
          const ctx = global.ChoirAudio.getContext();
          if (!ctx) throw new Error('Brak obsługi Web Audio API');
          const buffer = await ctx.decodeAudioData(arrayBuf);
          return {
            buffer,
            gain: tc.gain,
            startBeatOffset: tc.startBeatOffset || 0,
            bufferOffsetBeats: tc.bufferOffsetBeats || 0,
            baseTempo: tc.baseTempo || station.tempo || 40
          };
        })
      );

      const [score, decodedTracks] = await Promise.all([scorePromise, tracksPromise]);
      if (state.currentView !== 'exercise' || state.stationId !== station.id) return;

      const renderer = global.ChoirScoreRenderer.renderScore(els.scoreCanvasHost, score);
      state.activeScoreRenderer = renderer;

      const lyricsController = createLyricsController(score.lyricsModel);
      state.activeLyricsController = lyricsController;

      const player = global.ChoirRhythmPlayer.createPlayer({
        score,
        tempo: state.currentTempo,
        baseTempo: station.tempo || 40,
        audioTracks: decodedTracks,
        playRhythmHits: decodedTracks.length === 0,
        onProgress: (beat, _phase, isSeek) => {
          renderer.updateProgress(beat, true, Boolean(isSeek));
          lyricsController.updateProgress(beat);
          updateSeekerUI(beat, score.totalBeats, state.currentTempo);
        },
        onStateChange: (isPlaying) => {
          updatePlayButtonUI(isPlaying);
        },
        onComplete: () => {
          updatePlayButtonUI(false);
          updateSeekerUI(score.totalBeats, score.totalBeats, state.currentTempo);
          showRatingModal();
        }
      });

      state.activePlayer = player;
      els.btnScorePlay.disabled = false;
      els.btnIntroPlay.disabled = false;
      els.scoreSeeker.disabled = false;
      updateSeekerUI(0, score.totalBeats, state.currentTempo);
    } catch (err) {
      console.error(err);
      hideIntroModal();
      els.scoreCanvasHost.innerHTML = `<div class="score-loading score-loading--error">Nie udało się wczytać nut (${err.message || 'błąd'}).</div>`;
    }
  }

  function resetCurrentExercisePlayback() {
    if (state.activePlayer) {
      state.activePlayer.stop();
      updateSeekerUI(0, state.activePlayer.getTotalBeats(), state.currentTempo);
    }
    if (state.activeScoreRenderer) {
      state.activeScoreRenderer.resetVisuals();
    }
    if (state.activeLyricsController) {
      state.activeLyricsController.reset();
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
      resetCurrentExercisePlayback();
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
    if (state.activePlayer) {
      state.activePlayer.play();
    }
  });

  els.btnScorePlay.addEventListener('click', () => {
    global.ChoirAudio.unlock();
    if (!state.activePlayer) return;
    state.activePlayer.toggle();
  });

  els.btnScoreRestart.addEventListener('click', () => {
    global.ChoirAudio.unlock();
    global.ChoirAudio.playTap();
    resetCurrentExercisePlayback();
  });

  els.btnFinishExercise.addEventListener('click', () => {
    global.ChoirAudio.unlock();
    global.ChoirAudio.playTap();
    if (state.activePlayer && state.activePlayer.isPlaying()) {
      state.activePlayer.pause();
    }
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

  updateVoiceBadges();
  updateStreakUI();
})(window);
