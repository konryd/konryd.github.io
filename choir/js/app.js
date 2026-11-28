(function (global) {
  'use strict';

  const STORAGE_KEY = 'konryd_choir_progress_v2';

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

  const state = {
    currentView: 'voices', // 'voices' | 'path' | 'exercise' | 'celebration'
    voiceId: null,
    sectionId: null,
    stationId: null,
    retryCount: 0,
    lastRating: 'super',
    activeBystanders: [],
    activeScoreRenderer: null,
    activePlayer: null,
    completedStations: loadCompletedStations()
  };

  const els = {
    app: document.getElementById('app'),
    views: {
      voices: document.getElementById('view-voices'),
      path: document.getElementById('view-path'),
      exercise: document.getElementById('view-exercise'),
      celebration: document.getElementById('view-celebration')
    },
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
    exerciseTurtlePill: document.getElementById('exercise-turtle-pill'),
    exerciseTempoText: document.getElementById('exercise-tempo-text'),
    exerciseRetryPill: document.getElementById('exercise-retry-pill'),
    livePhasePill: document.getElementById('live-phase-pill'),
    exerciseInstruction: document.getElementById('exercise-instruction'),
    scoreViewport: document.getElementById('score-viewport'),
    scoreCanvasHost: document.getElementById('score-canvas-host'),
    btnScorePlay: document.getElementById('btn-score-play'),
    btnScorePlayLabel: document.getElementById('btn-score-play-label'),
    iconPlay: document.getElementById('icon-play'),
    iconPause: document.getElementById('icon-pause'),
    btnScoreRestart: document.getElementById('btn-score-restart'),
    btnFinishExercise: document.getElementById('btn-finish-exercise'),

    ratingModal: document.getElementById('rating-modal'),
    ratingButtons: document.querySelectorAll('[data-rating]'),

    confettiCanvas: document.getElementById('confetti-canvas'),
    celebrationSubtitle: document.getElementById('celebration-subtitle'),
    statRating: document.getElementById('stat-rating'),
    statAttempts: document.getElementById('stat-attempts'),
    btnCelebrationBack: document.getElementById('btn-celebration-back'),
    btnCelebrationReplay: document.getElementById('btn-celebration-replay'),
    btnReplayFanfare: document.getElementById('btn-replay-fanfare')
  };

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
    return all.filter((item) => Boolean(state.completedStations[item.station.id])).length;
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
  }

  function showView(viewName) {
    if (state.currentView === 'celebration' && viewName !== 'celebration') {
      global.ChoirConfetti.stop();
    }
    if (state.currentView === 'exercise' && viewName !== 'exercise') {
      teardownActivePlayer();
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

    // Count total bystander slots across all sections and freshly randomize on every re-open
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
    const firstUncompleted = allStations.find((item) => !state.completedStations[item.station.id]);
    const currentStationId = firstUncompleted
      ? firstUncompleted.station.id
      : (allStations[0] && allStations[0].station.id);

    const stageWidth = Math.min(els.pathScroll.clientWidth - 32 || global.innerWidth - 32, 440);
    const amplitude = Math.max(54, Math.min(84, stageWidth * 0.19));

    let bystanderCursor = 0;

    voice.sections.forEach((section) => {
      const sectionEl = document.createElement('div');
      sectionEl.className = 'path-section';

      // Section header card
      const banner = document.createElement('div');
      banner.className = 'path-banner';
      banner.innerHTML = `
        <span class="path-banner__eyebrow">SEKCJA ${section.number}</span>
        <h2 class="path-banner__title">${section.title}</h2>
        <p class="path-banner__sub">${section.subtitle || ''}</p>
      `;
      sectionEl.appendChild(banner);

      // Section winding path stage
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

        const isDone = Boolean(state.completedStations[station.id]);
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
        btn.setAttribute('aria-label', `${station.title}${station.badgeLabel ? ' (' + station.badgeLabel + ')' : ''}`);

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

        // Small turtle badge pinned to the corner of the station node for slow exercises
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
        const metaMarkup = station.badge === 'turtle'
          ? `<span class="lesson-node-caption__meta lesson-node-caption__meta--turtle">Wolne tempo</span>`
          : '';
        caption.innerHTML = `
          <span class="lesson-node-caption__title">${station.title}</span>
          ${metaMarkup}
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

      // Next station teaser implying more exercises to come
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

    els.exerciseSectionLabel.textContent = section.title;
    els.exerciseTopbarTitle.textContent = station.title;
    els.exerciseVoiceTag.textContent = voice.name;
    els.exerciseInstruction.textContent = station.instruction || '';
    els.livePhasePill.textContent = 'Gotowe';
    els.livePhasePill.classList.remove('is-countin', 'is-singing');

    if (station.badge === 'turtle') {
      els.exerciseTurtlePill.hidden = false;
      els.exerciseTempoText.textContent = `${station.badgeLabel || 'Wolno'} · ${station.tempo || 70} BPM`;
    } else {
      els.exerciseTurtlePill.hidden = true;
    }

    updateRetryBadge();
    updatePlayButtonUI(false);
    els.btnScorePlay.disabled = true;
    els.scoreCanvasHost.innerHTML = '<div class="score-loading">Ładowanie nut...</div>';

    showView('exercise');
    els.scoreViewport.scrollLeft = 0;

    try {
      const score = await global.ChoirMusicXML.loadScore(station.scoreUrl, station.countInMeasures || 2);
      // Bail if user navigated away while loading
      if (state.currentView !== 'exercise' || state.stationId !== station.id) return;

      const renderer = global.ChoirScoreRenderer.renderScore(els.scoreCanvasHost, score);
      state.activeScoreRenderer = renderer;

      const player = global.ChoirRhythmPlayer.createPlayer({
        score,
        tempo: station.tempo || score.tempo || 70,
        onProgress: (beat, phase) => {
          renderer.updateProgress(beat, true);
          if (phase.isCountIn) {
            els.livePhasePill.textContent = `Odliczanie: takt ${phase.countInMeasure} · ${phase.beatInMeasure}`;
            els.livePhasePill.classList.add('is-countin');
            els.livePhasePill.classList.remove('is-singing');
          } else {
            els.livePhasePill.textContent = `Sekcja ${phase.activeLineLabel} · ${phase.beatInMeasure}/${score.beatsPerMeasure}`;
            els.livePhasePill.classList.remove('is-countin');
            els.livePhasePill.classList.add('is-singing');
          }
        },
        onStateChange: (isPlaying) => {
          updatePlayButtonUI(isPlaying);
        },
        onComplete: () => {
          updatePlayButtonUI(false);
          els.livePhasePill.textContent = 'Koniec!';
          els.livePhasePill.classList.remove('is-countin', 'is-singing');
          showRatingModal();
        }
      });

      state.activePlayer = player;
      els.btnScorePlay.disabled = false;
    } catch (err) {
      console.error(err);
      els.scoreCanvasHost.innerHTML = `<div class="score-loading score-loading--error">Nie udało się wczytać nut (${err.message || 'błąd'}).</div>`;
    }
  }

  function resetCurrentExercisePlayback() {
    if (state.activePlayer) {
      state.activePlayer.stop();
    }
    if (state.activeScoreRenderer) {
      state.activeScoreRenderer.resetVisuals();
    }
    updatePlayButtonUI(false);
    els.livePhasePill.textContent = 'Gotowe';
    els.livePhasePill.classList.remove('is-countin', 'is-singing');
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

    if (choice === 'retry') {
      state.retryCount += 1;
      global.ChoirAudio.playRetry();
      updateRetryBadge();
      resetCurrentExercisePlayback();
      return;
    }

    state.lastRating = choice;
    if (choice === 'super') {
      global.ChoirAudio.playStepDone('super');
    } else if (choice === 'ok') {
      global.ChoirAudio.playStepDone('ok');
    } else {
      global.ChoirAudio.playTap();
    }

    finishExercise();
  }

  function finishExercise() {
    const voice = getVoice();
    const entry = getStationEntry();
    if (!voice || !entry) return;
    const { section, station } = entry;

    state.completedStations[station.id] = true;
    saveCompletedStations();
    updateVoiceBadges();

    const ratingLabels = {
      super: 'Super!',
      ok: 'Okej',
      next: 'Zrobione'
    };

    els.celebrationSubtitle.textContent = `${voice.name} · ${section.title} · ${station.title}`;
    els.statRating.textContent = ratingLabels[state.lastRating] || 'Zrobione';
    els.statAttempts.textContent = String(state.retryCount + 1);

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
    showView('voices');
  });

  els.btnCloseExercise.addEventListener('click', () => {
    global.ChoirAudio.playTap();
    hideRatingModal();
    teardownActivePlayer();
    if (state.voiceId) {
      openVoicePath(state.voiceId);
    } else {
      showView('voices');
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
})(window);
