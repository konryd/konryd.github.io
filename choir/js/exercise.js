/* Dedicated Exercise + Celebration controller for /fast/exercise.html
 * - Loads only the active voice's pre-compiled JSON + compiled score JSON (zero XML parsing)
 * - Keeps "Następne ćwiczenie" / slideshow auto-advance in-place via history.pushState
 *   so iOS Safari's unlocked AudioContext stays hot across consecutive exercises
 * - Pre-warms DSP buffers on idle so the first Play tap has zero main-thread hitch
 */
(function (global) {
  'use strict';

  const S = global.FastShell;
  if (!S) return;

  const TURTLE_SVG = `
    <svg viewBox="0 0 28 20" fill="none" aria-hidden="true">
      <ellipse cx="13" cy="11.5" rx="7.5" ry="5.5" fill="#14B8A6" stroke="#0F766E" stroke-width="1.8"/>
      <path d="M9.5 8.5L13 6.5L16.5 8.5L15.5 13H10.5L9.5 8.5Z" fill="#5EEAD4" opacity="0.65"/>
      <circle cx="23" cy="10.5" r="3" fill="#2DD4BF" stroke="#0F766E" stroke-width="1.6"/>
      <circle cx="24" cy="9.8" r="0.8" fill="#0F172A"/>
      <path d="M5.5 12.5L3 13.5" stroke="#0F766E" stroke-width="1.8" stroke-linecap="round"/>
      <rect x="7.5" y="15.5" width="3" height="3" rx="1.2" fill="#2DD4BF" stroke="#0F766E" stroke-width="1.4"/>
      <rect x="15.5" y="15.5" width="3" height="3" rx="1.2" fill="#2DD4BF" stroke="#0F766E" stroke-width="1.4"/>
    </svg>`;

  const METRONOME_SVG = `
    <svg viewBox="0 0 24 22" fill="none" aria-hidden="true">
      <path d="M7 19L10 3H14L17 19H7Z" fill="#E2E8F0" stroke="#475569" stroke-width="1.8" stroke-linejoin="round"/>
      <line x1="12" y1="16" x2="17.5" y2="5.5" stroke="#0D9488" stroke-width="2" stroke-linecap="round"/>
      <circle cx="15.6" cy="9" r="2.1" fill="#14B8A6"/>
      <line x1="5.5" y1="19" x2="18.5" y2="19" stroke="#475569" stroke-width="2" stroke-linecap="round"/>
    </svg>`;

  const RABBIT_SVG = `
    <svg viewBox="0 0 28 22" fill="none" aria-hidden="true">
      <ellipse cx="16.5" cy="4.5" rx="2" ry="4.5" transform="rotate(-14 16.5 4.5)" fill="#FFECEA" stroke="#D63E34" stroke-width="1.6"/>
      <ellipse cx="20.5" cy="5.2" rx="1.9" ry="4.3" transform="rotate(10 20.5 5.2)" fill="#FFECEA" stroke="#D63E34" stroke-width="1.6"/>
      <ellipse cx="12" cy="14" rx="6.8" ry="4.8" fill="#FFFFFF" stroke="#D63E34" stroke-width="1.7"/>
      <circle cx="4.6" cy="13.5" r="2.2" fill="#FFECEA" stroke="#D63E34" stroke-width="1.5"/>
      <circle cx="19.5" cy="11.2" r="4" fill="#FFFFFF" stroke="#D63E34" stroke-width="1.7"/>
      <circle cx="21" cy="10.4" r="0.9" fill="#0F172A"/>
      <path d="M9 18.5H15.5" stroke="#D63E34" stroke-width="1.8" stroke-linecap="round"/>
    </svg>`;

  const LYRIC_SCOOP_SVG = `
    <svg class="lyrics-scoop-svg" viewBox="0 0 18 8" fill="none" aria-hidden="true">
      <path d="M1.5 6.8C6.5 6.8 11.5 4.8 16.2 1.4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
    </svg>`;

  const STAR_SVG = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.4l2.93 5.94 6.56.95-4.75 4.63 1.12 6.53L12 17.36l-5.86 3.09 1.12-6.53-4.75-4.63 6.56-.95L12 2.4z"/></svg>`;

  const STEP_ICON_SVG = `
    <svg viewBox="0 0 24 22" fill="none" aria-hidden="true">
      <path d="M9 16.5V5.5L17.5 3.5V12" stroke="#0F86C4" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="6.5" cy="16.5" r="2.7" fill="#1CB0F6" stroke="#0F86C4" stroke-width="1.6"/>
      <path d="M14.5 16.5H20.5M18 14L20.5 16.5L18 19" stroke="#0F86C4" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`;

  const DEFAULT_TEMPO_OPTIONS = [30, 40, 50, 60];

  const state = {
    currentView: 'exercise',
    voiceId: null,
    voiceData: null,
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
    activeScoreRenderer: null,
    activeLyricsController: null,
    activePlayer: null,
    updateFullSongCueUI: null
  };

  const els = {
    app: document.getElementById('app'),
    views: {
      exercise: document.getElementById('view-exercise'),
      celebration: document.getElementById('view-celebration')
    },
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

    exerciseBody: document.querySelector('#view-exercise .exercise-body'),
    scorePanel: document.getElementById('score-panel'),
    scoreChunkBadge: document.getElementById('score-chunk-badge'),
    scoreChunkBadgeText: document.getElementById('score-chunk-badge-text'),
    focusCountin: document.getElementById('focus-countin'),
    focusCountinLabel: document.getElementById('focus-countin-label'),
    focusPickupCue: document.getElementById('focus-pickup-cue'),
    focusCountinBeats: document.getElementById('focus-countin-beats'),
    focusCountinDots: document.querySelectorAll('[data-countin-beat]'),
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

    ratingModal: document.getElementById('rating-modal'),
    btnCloseRatingModal: document.getElementById('btn-close-rating-modal'),
    ratingButtons: document.querySelectorAll('.rating-btn, .rating-retry-inline'),

    confettiCanvas: document.getElementById('confetti-canvas'),
    celebrationSubtitle: document.getElementById('celebration-subtitle'),
    statRating: document.getElementById('stat-rating'),
    statRatingStars: document.getElementById('stat-rating-stars'),
    statStreak: document.getElementById('stat-streak'),
    btnCelebrationBack: document.getElementById('btn-celebration-back'),
    btnCelebrationNext: document.getElementById('btn-celebration-next'),
    btnCelebrationNextLabel: document.getElementById('btn-celebration-next-label'),
    iconCelebrationNext: document.getElementById('icon-celebration-next'),
    btnCelebrationReplay: document.getElementById('btn-celebration-replay'),
    btnReplayFanfare: document.getElementById('btn-replay-fanfare')
  };

  function isDialogOpen(dlg) {
    if (!dlg) return false;
    return dlg.tagName === 'DIALOG' ? Boolean(dlg.open) : !dlg.hidden;
  }

  function getVoice() {
    return state.voiceData;
  }

  function getStationEntry() {
    const voice = getVoice();
    if (!voice || !state.stationId) return null;
    for (const section of voice.sections || []) {
      const st = (section.stations || []).find((s) => s.id === state.stationId);
      if (st) return { section, station: st };
    }
    return null;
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
    if (els.views.exercise) {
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
    state.currentView = viewName;
    Object.keys(els.views).forEach((key) => {
      els.views[key].classList.toggle('view--active', key === viewName);
    });
  }

  function navigateBackToPath(focusStationId) {
    teardownActivePlayer();
    hideIntroModal();
    hideRatingModal();
    if (state.voiceId) {
      global.location.href = S.buildPathUrl(state.voiceId, focusStationId || state.stationId);
    } else {
      global.location.href = S.buildHomeUrl();
    }
  }

  // ==================== FULL-TEXT KARAOKE LYRICS ====================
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
        restCueRefs.push({ el: cueEl, startBeat: sp.startBeat, endBeat: sp.endBeat, entryBeat: sp.entryBeat });
        scrollItems.push({ el: cueEl, startBeat: sp.startBeat, endBeat: sp.endBeat, isRestCue: true });
        nextRestSpanIdx++;
      }
    }

    lyricsModel.lines.forEach((words, lineIdx) => {
      const firstTiming = words[0] && words[0].syllables[0] && words[0].syllables[0].timings[0];
      if (firstTiming) maybeInsertRestCueBeforeBeat(firstTiming.startBeat);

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

        const normalizedWord = word.syllables.map((s) => s.text).join('').replace(/[^a-zA-Z]/g, '').toLowerCase();
        const isSylSplitEmphasis = word.syllables.length >= 2 && emphasizeWords.has(normalizedWord);
        if (isSylSplitEmphasis) wordEl.classList.add('lyrics-word--syl-split');

        word.syllables.forEach((syl, sIdx) => {
          if (syl.hasScoop && syl.text.length > 1) {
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
            syllableRefs.push({ timings: syl.timings, firstEl, restEl, scoopEl: scoopWrap, splitRatio: 1 / syl.text.length });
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
            syllableRefs.push({ timings: syl.timings, el: sylEl, chunkEl: chunk, scoopEl: null });
          } else {
            const sylEl = document.createElement('span');
            sylEl.className = 'lyrics-syl';
            if (syl.accentText) sylEl.classList.add('lyrics-syl--accent');
            else if (syl.softText) sylEl.classList.add('lyrics-syl--soft');
            sylEl.textContent = syl.displayHyphen ? `${syl.text}-` : syl.text;
            wordEl.appendChild(sylEl);
            syllableRefs.push({ timings: syl.timings, el: sylEl, scoopEl: null });
          }
        });

        lineEl.appendChild(wordEl);
        if (wIdx < words.length - 1) lineEl.appendChild(document.createTextNode(' '));
      });

      els.lyricsBody.appendChild(lineEl);
      if (firstTiming) scrollItems.push({ el: lineEl, startBeat: firstTiming.startBeat, isRestCue: false, lineIdx });
    });

    const lineEls = Array.from(els.lyricsBody.querySelectorAll('.lyrics-line'));
    const lineBeatRanges = [];
    let sylCursor = 0;
    lyricsModel.lines.forEach((words, lineIdx) => {
      let count = 0;
      words.forEach((w) => { count += w.syllables.length; });
      const refsInLine = syllableRefs.slice(sylCursor, sylCursor + count);
      sylCursor += count;
      lineBeatRanges.push({ el: lineEls[lineIdx], refs: refsInLine });
    });
    let lastScrolledKey = null;

    function getActivePassIndex(beat) {
      const ranges = lyricsModel.passRanges || [];
      if (!ranges.length) return 0;
      for (let i = ranges.length - 1; i >= 0; i--) {
        if (beat >= ranges[i].startBeat) return i;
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
          if (ref.scoopEl) ref.scoopEl.classList.toggle('is-passed', isPassed);
        } else if (ref.el) {
          ref.el.style.setProperty('--fill', `${(progress * 100).toFixed(1)}%`);
          ref.el.classList.toggle('is-passed', isPassed);
          if (ref.chunkEl) ref.chunkEl.classList.toggle('is-passed', isPassed);
        }
      }

      for (const rc of restCueRefs) {
        const inSpan = beat >= rc.startBeat && beat < rc.entryBeat;
        const inRamp = beat >= rc.entryBeat - 4 && beat < rc.entryBeat;
        rc.el.classList.toggle('is-active', inSpan && !inRamp);
        rc.el.classList.toggle('is-ramping', inRamp);
      }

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
            const targetTop = Math.max(0, lineOffsetInPanel - els.lyricsPanel.clientHeight * 0.32);
            els.lyricsPanel.scrollTo({ top: targetTop, behavior: 'smooth' });
          }
        }
      }
    }

    function reset() { updateProgress(-1); }
    reset();
    return { updateProgress, reset };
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
    if (bpm >= 70) return { iconMarkup: RABBIT_SVG, speedMode: 'fast' };
    if (bpm <= 40) return { iconMarkup: TURTLE_SVG, speedMode: 'slow' };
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
      updateSeekerUI(state.activePlayer.getCurrentBeat(), state.activePlayer.getTotalBeats(), bpm);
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
      els.focusPickupCue.querySelectorAll('.focus-pickup-word').forEach((el, idx) => {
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
      els.focusCountinDots.forEach((dot) => dot.classList.remove('is-active', 'is-passed'));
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
        if (els.lyricsTapCueText) els.lyricsTapCueText.textContent = 'Dotknij dowolnego miejsca, aby zagrać nutę';
        els.lyricsReplayHint.textContent = '';
        els.lyricsReplayHint.hidden = true;
      } else if (state.focusStepIndex >= total - 1) {
        if (els.lyricsTapCueText) els.lyricsTapCueText.textContent = 'Dotknij ponownie od początku';
        els.lyricsReplayHint.textContent = `Koniec frazy — powtórz lub przejdź do ${nextTarget}`;
        els.lyricsReplayHint.hidden = false;
      } else {
        if (els.lyricsTapCueText) els.lyricsTapCueText.textContent = `Dotknij ekranu · nuta ${state.focusStepIndex + 1} / ${total}`;
        els.lyricsReplayHint.textContent = '';
        els.lyricsReplayHint.hidden = true;
      }
      return;
    }
    if (els.lyricsTapCue) els.lyricsTapCue.hidden = true;
    els.lyricsReplayHint.hidden = false;
    const plays = state.focusPlayCounts[state.focusSubpartIndex] || 0;
    const isLast = state.focusSubpartIndex >= state.focusSubparts.length - 1;
    if (plays === 0) els.lyricsReplayHint.textContent = 'Możesz odtwarzać dowolną liczbę razy';
    else if (isLast) els.lyricsReplayHint.textContent = `Odtworzono ${plays}× — powtórz lub zakończ`;
    else els.lyricsReplayHint.textContent = `Odtworzono ${plays}× — powtórz lub przejdź dalej`;
  }

  function spawnTapRipple(clientX, clientY, variant) {
    if (!els.lyricsPanel) return;
    const rect = els.lyricsPanel.getBoundingClientRect();
    const x = typeof clientX === 'number' && clientX >= rect.left && clientX <= rect.right
      ? clientX - rect.left : rect.width / 2;
    const baseY = typeof clientY === 'number' && clientY >= rect.top && clientY <= rect.bottom
      ? clientY - rect.top : rect.height / 2;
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
    const isPlayingDiv = Boolean(state.stepPlayingDivIdx >= 0 && state.activePlayer && state.activePlayer.isPlaying());
    if (els.btnStepNextLabel) {
      if (!total) {
        els.btnStepNextLabel.textContent = 'Następna nuta';
      } else if (state.focusStepIndex >= total - 1) {
        const firstTxt = state.focusNotes[0] && state.focusNotes[0].lyric && state.focusNotes[0].lyric.text
          ? state.focusNotes[0].lyric.text.trim() : '';
        els.btnStepNextLabel.textContent = firstTxt ? `Od początku · „${firstTxt}”` : 'Od początku';
      } else {
        const nextNote = state.focusNotes[state.focusStepIndex + 1];
        const nextTxt = nextNote && nextNote.lyric && nextNote.lyric.text ? nextNote.lyric.text.trim() : '';
        els.btnStepNextLabel.textContent = nextTxt ? `Następna nuta · „${nextTxt}”` : 'Następna nuta';
      }
    }
    if (els.btnStepPrevDiv) els.btnStepPrevDiv.disabled = state.focusStepIndex < 0 && !isPlayingDiv;
    if (els.btnStepRepeat) els.btnStepRepeat.disabled = state.focusStepIndex < 0;
    if (els.btnStepPlayDiv) els.btnStepPlayDiv.classList.toggle('is-playing', isPlayingDiv);
    if (els.btnStepPlayDivLabel) els.btnStepPlayDivLabel.textContent = isPlayingDiv ? 'Stop' : 'Graj 40 BPM';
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
    if (state.activePlayer && state.activePlayer.isPlaying()) state.activePlayer.pause();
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
      global.ChoirRhythmPlayer.playSingleNote(note.pitch, Math.max(0.44, (note.durationBeats || 0.25) * 0.9), 1.0);
    }
    if (state.activeScoreRenderer) state.activeScoreRenderer.updateProgress(note.startBeat + 0.001, true, true);
    if (state.activeLyricsController) state.activeLyricsController.updateProgress(note.endBeat - 0.001);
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
      if (state.activeScoreRenderer) state.activeScoreRenderer.updateProgress(visualBeat, true, true);
      if (state.activeLyricsController) state.activeLyricsController.updateProgress(visualBeat);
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
    if (isBoosted) state.stepRepeatStreak = 0;
    if (global.ChoirRhythmPlayer && global.ChoirRhythmPlayer.playSingleNote) {
      global.ChoirRhythmPlayer.playSingleNote(note.pitch, durSec, gainScale, toneStyle);
    }
    if (els.btnStepRepeat) {
      els.btnStepRepeat.classList.remove('is-boosted');
      if (isBoosted) {
        void els.btnStepRepeat.offsetWidth;
        els.btnStepRepeat.classList.add('is-boosted');
        global.setTimeout(() => { if (els.btnStepRepeat) els.btnStepRepeat.classList.remove('is-boosted'); }, 650);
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
      targetDivIdx = (curDiv && state.focusStepIndex >= curDiv.lastNoteIdx)
        ? Math.min(state.stepDivisions.length - 1, curDivIdx + 1)
        : curDivIdx;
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
    const nextIdx = stepDelta < 0
      ? (state.focusStepIndex <= 0 ? 0 : state.focusStepIndex - 1)
      : (state.focusStepIndex + 1) % state.focusNotes.length;
    state.focusStepIndex = nextIdx;
    const note = state.focusNotes[nextIdx];
    if (tapCoords) spawnTapRipple(tapCoords.x, tapCoords.y);
    else spawnTapRipple();
    if (global.ChoirRhythmPlayer && global.ChoirRhythmPlayer.playSingleNote) {
      global.ChoirRhythmPlayer.playSingleNote(note.pitch, Math.max(0.38, (note.durationBeats || 0.25) * 0.9), 1.0);
    }
    if (state.activeScoreRenderer) state.activeScoreRenderer.updateProgress(note.startBeat + 0.001, true, true);
    if (state.activeLyricsController) state.activeLyricsController.updateProgress(note.endBeat - 0.001);
    if (!state.isStepScore && nextIdx === state.focusNotes.length - 1) {
      state.focusPlayCounts[state.focusSubpartIndex] = (state.focusPlayCounts[state.focusSubpartIndex] || 0) + 1;
    }
    updateFocusCountInUI(-1);
    if (els.btnStepBack) els.btnStepBack.disabled = state.focusStepIndex <= 0;
    if (state.isStepScore) updateStepScoreControlsUI();
    else updateFocusReplayHint();
  }

  function renderFocusSubpartsUI() {
    if (!els.focusSubparts) return;
    els.focusSubparts.innerHTML = '';
    const count = Math.max(1, state.focusSubparts.length);
    els.focusSubparts.style.gridTemplateColumns = `repeat(${count}, minmax(0, 1fr))`;
    state.focusSubparts.forEach((sp, idx) => {
      const isStep = sp.mode === 'step';
      const meta = isStep ? { iconMarkup: STEP_ICON_SVG, speedMode: 'step' } : getSpeedMeta(sp.bpm);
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
      btn.innerHTML = `<span class="focus-subpart-pill__icon" aria-hidden="true">${meta.iconMarkup}</span><span class="focus-subpart-pill__bpm">${labelText}</span>`;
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
      els.btnFocusNextLabel.textContent = `Następny (${nextSubpart.bpm ? `${nextSubpart.bpm} BPM` : (nextSubpart.label || 'Dalej')})`;
    }
  }

  function selectFocusSubpart(nextIndex, autoPlay) {
    if (!state.hasSubparts || !state.focusSubparts.length) return;
    const clamped = Math.max(0, Math.min(state.focusSubparts.length - 1, nextIndex));
    state.focusSubpartIndex = clamped;
    state.focusStepIndex = -1;
    const sp = state.focusSubparts[clamped];
    if (sp && sp.bpm) state.currentTempo = sp.bpm;
    resetCurrentExercisePlayback();
    if (state.activePlayer && sp && sp.bpm) {
      state.activePlayer.setTempo(state.currentTempo);
      if (!state.isFocusDrill) updateSeekerUI(0, state.activePlayer.getTotalBeats(), state.currentTempo);
    }
    renderFocusSubpartsUI();
    updatePlayButtonUI(false);
    if (state.isFocusDrill) updateFocusCountInUI(-1);
    updateFocusReplayHint();
    if (autoPlay && !isCurrentFocusStepMode() && state.activePlayer) state.activePlayer.play();
  }

  function formatChunkLyricText(notes, emphasizeSet) {
    const words = [];
    let currentSyls = [];
    function flushWord() {
      if (!currentSyls.length) return;
      const rawJoined = currentSyls.join('');
      const norm = rawJoined.toLowerCase().replace(/[^a-z0-9ąćęłńóśźż]/gi, '');
      words.push(emphasizeSet && emphasizeSet.has(norm) && currentSyls.length > 1 ? currentSyls.join('-') : rawJoined);
      currentSyls = [];
    }
    notes.forEach((n) => {
      if (n.isRest || !n.lyric || !n.lyric.text) return;
      const text = n.lyric.text.trim();
      if (!text) return;
      const sylType = n.lyric.syllabic || 'single';
      if (sylType === 'single') { flushWord(); words.push(text); }
      else if (sylType === 'begin') { flushWord(); currentSyls.push(text); }
      else if (sylType === 'middle') { currentSyls.push(text); }
      else if (sylType === 'end') { currentSyls.push(text); flushWord(); }
      else { flushWord(); words.push(text); }
    });
    flushWord();
    return words.join(' ');
  }

  function buildFourSixteenthChunks(score, emphasizeSyllableWords) {
    const chunks = [];
    const emphasizeSet = Array.isArray(emphasizeSyllableWords) && emphasizeSyllableWords.length
      ? new Set(emphasizeSyllableWords.map((w) => String(w).toLowerCase())) : null;
    score.measures.forEach((measure) => {
      if (measure.isCountIn) return;
      const beatsCount = Math.max(1, Math.round(measure.durationBeats || score.beatsPerMeasure || 2));
      const beatBuckets = Array.from({ length: beatsCount }, () => []);
      measure.notes.forEach((n) => {
        if (n.isRest) return;
        const bIdx = Math.min(beatsCount - 1, Math.max(0, Math.floor(n.offsetBeats + 0.0001)));
        beatBuckets[bIdx].push(n);
      });
      const isSixteenthBeat = (notes) => notes.length === 4 && notes.every((n) => Math.abs((n.durationBeats || 0) - 0.25) < 0.02);
      if (beatBuckets.some(isSixteenthBeat)) {
        beatBuckets.forEach((notes, bIdx) => {
          if (!notes.length) return;
          const startBeat = measure.startBeat + bIdx;
          const endBeat = Math.min(measure.endBeat, startBeat + 1);
          chunks.push({ startBeat, endBeat, isFourSixteenths: isSixteenthBeat(notes), label: formatChunkLyricText(notes, emphasizeSet) });
        });
      } else {
        const sounding = measure.notes.filter((n) => !n.isRest);
        if (sounding.length) {
          chunks.push({ startBeat: measure.startBeat, endBeat: measure.endBeat, isFourSixteenths: false, label: formatChunkLyricText(sounding, emphasizeSet) });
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
    if (els.chunkPauseCounter) els.chunkPauseCounter.textContent = `${idx + 1} / ${total}`;
    if (els.chunkPauseText) els.chunkPauseText.textContent = chunk.label ? `„${chunk.label}”` : `Część ${idx + 1}`;
    if (els.chunkPauseState) {
      els.chunkPauseState.textContent = waiting
        ? (isLast ? 'Koniec pasażu' : 'Pauza · Dalej')
        : (chunk.isFourSixteenths ? 'Pauza po 4 nutach' : 'Pauza po frazie');
    }
    if (els.chunkPauseBanner) {
      els.chunkPauseBanner.classList.remove('is-waiting');
      if (waiting) { void els.chunkPauseBanner.offsetWidth; els.chunkPauseBanner.classList.add('is-waiting'); }
    }
    if (els.scorePanel) els.scorePanel.classList.toggle('is-chunk-waiting', waiting);
    if (els.scoreChunkBadge) {
      els.scoreChunkBadge.hidden = !waiting;
      if (waiting && els.scoreChunkBadgeText) {
        els.scoreChunkBadgeText.textContent = isLast ? `Koniec · ${idx + 1} / ${total}` : `Pauza · ${idx + 1} / ${total}`;
      }
    }
    if (els.lyricsPanel) {
      els.lyricsPanel.classList.toggle('lyrics-panel--chunk-waiting', waiting);
      if (waiting) {
        els.lyricsPanel.setAttribute('role', 'button');
        els.lyricsPanel.setAttribute('aria-label', isLast
          ? 'Koniec pasażu — dotknij, aby zakończyć i ocenić'
          : `Dotknij, aby przejść dalej: ${nextChunk && nextChunk.label ? nextChunk.label : 'kolejna część'}`);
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
          : (nextChunk && nextChunk.label ? `Dotknij tekstu → „${nextChunk.label}”` : 'Dotknij tekstu, aby przejść dalej');
      }
    }
    if (els.focusNavControls) els.focusNavControls.classList.toggle('is-chunk-waiting', waiting);
    if (els.btnFocusNextLabel) els.btnFocusNextLabel.textContent = isLast ? 'Zakończ i oceń' : 'Dalej';
  }

  function playChunkByIndex(index, includeCountIn) {
    if (!state.isChunkPause || !state.pauseChunks.length || !state.activePlayer) return;
    const clamped = Math.max(0, Math.min(state.pauseChunks.length - 1, index));
    state.pauseChunkIndex = clamped;
    state.pauseChunkWaiting = false;
    const chunk = state.pauseChunks[clamped];
    updateChunkPauseUI();
    if (state.activePlayer.isPlaying()) state.activePlayer.pause();
    state.activePlayer.setStopBeat(chunk.endBeat);
    state.activePlayer.seekToBeat((includeCountIn && clamped === 0) ? 0 : chunk.startBeat);
    state.activePlayer.play();
  }

  const decodedAudioBufferCache = new Map();
  function fetchAndDecodeAudioBuffer(url) {
    if (decodedAudioBufferCache.has(url)) return decodedAudioBufferCache.get(url);
    const promise = (async () => {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Błąd ładowania nagrania (${res.status})`);
      const arrayBuf = await res.arrayBuffer();
      const ctx = global.ChoirAudio.getContext();
      if (!ctx) throw new Error('Brak obsługi Web Audio API');
      return ctx.decodeAudioData(arrayBuf);
    })();
    promise.catch(() => decodedAudioBufferCache.delete(url));
    decodedAudioBufferCache.set(url, promise);
    return promise;
  }

  function resolveStationTrackConfigs(station, tempo) {
    if (station.audioTracksByTempo && station.audioTracksByTempo[tempo]) return station.audioTracksByTempo[tempo];
    if (Array.isArray(station.audioTracks) && station.audioTracks.length) return station.audioTracks;
    if (station.audioUrl) return [{ url: station.audioUrl, gain: 0.95, startBeatOffset: 0, bufferOffsetBeats: 0 }];
    return [];
  }

  function loadDecodedTracks(trackConfigs, fallbackTempo) {
    return Promise.all(
      trackConfigs.map(async (tc) => ({
        buffer: await fetchAndDecodeAudioBuffer(tc.url),
        gain: tc.gain,
        startBeatOffset: tc.startBeatOffset || 0,
        bufferOffsetBeats: tc.bufferOffsetBeats || 0,
        fadeInBeats: tc.fadeInBeats || 0,
        baseTempo: tc.baseTempo || fallbackTempo || 40
      }))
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
    if (state.activePlayer) state.activePlayer.setTempo(state.currentTempo);
  }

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
    if (els.scorePanel) els.scorePanel.classList.toggle('score-panel--tap-surface', isFocusTapStep);
    if (els.focusNavControls) els.focusNavControls.classList.toggle('is-step-mode', isFocusTapStep);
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
      els.btnIntroPlayLabel.textContent = (isCurrentFocusStepMode() || state.isVariantCompare) ? 'Zacznij' : 'Odtwórz';
    }
    S.openDialog(els.introModal);
  }

  function hideIntroModal() {
    S.closeDialog(els.introModal);
  }

  function showRatingModal() {
    S.openDialog(els.ratingModal);
  }

  function hideRatingModal() {
    S.closeDialog(els.ratingModal);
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
    if (isBombastic) { void els.slideshowPanel.offsetWidth; els.slideshowPanel.classList.add('is-bombastic'); }
    if (els.slideshowHalo) {
      els.slideshowHalo.style.background = `radial-gradient(circle, ${slide.haloColor || 'rgba(20, 184, 166, 0.18)'} 0%, rgba(255, 255, 255, 0) 72%)`;
    }
    if (els.slideshowMascot) {
      const src = (S.MASCOT_ASSETS && slide.mascot && S.MASCOT_ASSETS[slide.mascot]) || S.MASCOT_ASSETS.conduct;
      els.slideshowMascot.src = src;
      els.slideshowMascot.alt = slide.mascotAlt || 'Maskotka chóru';
      els.slideshowMascot.className = 'slideshow-mascot';
      void els.slideshowMascot.offsetWidth;
      els.slideshowMascot.classList.add(`slideshow-mascot--${isBombastic ? 'bombastic' : (slide.anim || 'bounce')}`);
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
    if (els.btnSlidePrev) els.btnSlidePrev.disabled = idx <= 0;
    if (els.btnSlideNextLabel) els.btnSlideNextLabel.textContent = isLast ? 'Zaczynamy!' : 'Dalej';
    if (isBombastic && els.slideshowConfetti && global.ChoirConfetti) global.ChoirConfetti.start(els.slideshowConfetti);
    if (shouldChime && global.ChoirAudio && global.ChoirAudio.playSlideChime) global.ChoirAudio.playSlideChime(idx, isBombastic);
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
        const completed = S.loadCompletedStations();
        completed[station.id] = { stars: S.getStationStars(station.id, completed), completedAt: new Date().toISOString() };
        S.saveCompletedStations(completed);
        S.recordPracticeForToday();

        const nextEntry = getNextStationEntry(voice, station.id);
        if (nextEntry) {
          global.ChoirAudio.playTap();
          transitionToStationInPlace(nextEntry.section.id, nextEntry.station.id);
          return;
        }
        navigateBackToPath(station.id);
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
      const score = global.ChoirMusicXML.buildFocusPhraseScore(Object.assign({}, variant.focusScore, { countInMeasures, tempo }));
      const countInBeats = score.countInMeasures * score.beatsPerMeasure;

      const card = document.createElement('div');
      card.className = 'variant-card';
      card.dataset.variantId = variant.id;
      const pickupMarkup = pickupNotes.map((pn, idx) => (pn.text ? `<span class="focus-pickup-word" data-pickup-idx="${idx}">${pn.text}</span>` : '')).join('');
      card.innerHTML = `
        <div class="variant-card__header">
          <div class="variant-card__meta">
            <span class="variant-card__badge">${variant.badge || ''}</span>
            <span class="variant-card__title">${variant.title || ''}</span>
          </div>
          <button type="button" class="variant-play-btn" aria-label="Odtwórz ${variant.badge || ''}">
            <svg class="variant-play-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>
            <svg class="variant-stop-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" hidden><rect x="6" y="6" width="12" height="12" rx="2"/></svg>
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
        if (isPlaying) { playIcon.setAttribute('hidden', ''); stopIcon.removeAttribute('hidden'); }
        else { playIcon.removeAttribute('hidden'); stopIcon.setAttribute('hidden', ''); }
        playLabel.textContent = isPlaying ? 'Stop' : 'Odtwórz';
        playBtn.classList.toggle('is-playing', isPlaying);
        card.classList.toggle('is-playing', isPlaying);
      }

      function updateVariantCountIn(beat) {
        pickupWordEls.forEach((el) => {
          const pn = pickupNotes[parseInt(el.dataset.pickupIdx, 10)];
          if (!pn || beat < 0) { el.classList.remove('is-active', 'is-passed'); return; }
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
          dotEls.forEach((dot) => { dot.classList.remove('is-active'); dot.classList.add('is-passed'); });
        }
      }

      const player = global.ChoirRhythmPlayer.createPlayer({
        score, tempo, baseTempo: tempo, audioTracks: [], pickupNotes,
        playPitchedNotes: true, playRhythmHits: false,
        onProgress: (beat, _phase, isSeek) => {
          renderer.updateProgress(beat, true, Boolean(isSeek));
          updateVariantCountIn(beat);
        },
        onStateChange: (isPlaying) => setButtonPlaying(isPlaying),
        onComplete: () => setButtonPlaying(false)
      });

      const controller = {
        id: variant.id, player, renderer,
        reset: () => { player.stop(); renderer.resetVisuals(); updateVariantCountIn(-1); setButtonPlaying(false); }
      };

      playBtn.addEventListener('click', () => {
        global.ChoirAudio.unlock();
        if (player.isPlaying()) { controller.reset(); return; }
        state.variantControllers.forEach((other) => { if (other !== controller) other.reset(); });
        controller.reset();
        player.play();
      });

      state.variantControllers.push(controller);
      els.variantComparePanel.appendChild(card);
    });
  }

  function transitionToStationInPlace(sectionId, stationId, skipPushState) {
    const nextUrl = S.buildExerciseUrl(state.voiceId, stationId);
    if (!skipPushState && global.history && typeof global.history.pushState === 'function') {
      global.history.pushState({ voiceId: state.voiceId, stationId }, '', nextUrl);
    }
    startExercise(sectionId, stationId);
  }

  async function startExercise(sectionId, stationId) {
    const voice = getVoice();
    if (!voice) return;

    state.sectionId = sectionId;
    state.stationId = stationId;
    state.retryCount = 0;

    const entry = getStationEntry();
    if (!entry) {
      navigateBackToPath(null);
      return;
    }
    const { section, station } = entry;

    S.markStationOpened(station.id);
    const backHref = S.buildPathUrl(state.voiceId, station.id);
    if (els.btnCloseExercise) els.btnCloseExercise.href = backHref;
    if (els.btnCelebrationBack) els.btnCelebrationBack.href = backHref;
    document.title = `${station.title} — ${voice.name} — Próba Chóru`;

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
    state.focusSubparts = state.hasSubparts && Array.isArray(station.subparts) ? station.subparts : [];
    state.focusSubpartIndex = 0;
    state.focusPlayCounts = state.focusSubparts.map(() => 0);
    state.focusNotes = [];
    state.focusStepIndex = -1;
    state.stepDivisions = [];
    state.stepPlayingDivIdx = -1;
    state.stepRepeatStreak = 0;
    state.stepRepeatEndMs = 0;
    state.focusPickupNotes = state.isFocusDrill && station.pickupCue && Array.isArray(station.pickupCue.notes)
      ? station.pickupCue.notes : [];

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
    if (playerControlsWrap) playerControlsWrap.hidden = state.isSlideshow;
    els.playerControlsPrimary.hidden = state.isVariantCompare || state.isStepScore || state.isSlideshow;
    els.focusCountin.hidden = !(state.isFocusDrill || state.isStepScore);
    els.scoreSeekerBar.hidden = state.isFocusDrill || state.isVariantCompare || state.isStepScore || state.isSlideshow;
    els.lyricsPanelHeader.hidden = state.hasSubparts || state.isVariantCompare || state.isStepScore || state.isSlideshow;
    els.lyricsFocusFooter.hidden = !(state.hasSubparts || Boolean(station.referenceText));
    els.btnScoreRestart.hidden = state.hasSubparts || state.isVariantCompare || state.isStepScore || state.isSlideshow;
    els.playerControlsPrimary.classList.toggle('player-controls__primary--single', state.hasSubparts);
    if (els.chunkPauseBanner) { els.chunkPauseBanner.hidden = !state.isChunkPause; els.chunkPauseBanner.classList.remove('is-waiting'); }
    if (els.scorePanel) els.scorePanel.classList.remove('is-chunk-waiting');
    if (els.scoreChunkBadge) els.scoreChunkBadge.hidden = true;
    if (els.lyricsPanel) {
      els.lyricsPanel.classList.remove('lyrics-panel--chunk-waiting');
      els.lyricsPanel.removeAttribute('role');
      els.lyricsPanel.removeAttribute('aria-label');
    }
    if (els.lyricsChunkCue) { els.lyricsChunkCue.hidden = true; els.lyricsChunkCue.classList.remove('lyrics-chunk-cue--step'); }
    if (els.stepScoreControls) els.stepScoreControls.hidden = !state.isStepScore;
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
    if (els.views.exercise) {
      els.views.exercise.classList.toggle('is-full-song', isFullSong);
      els.views.exercise.classList.remove('is-waiting-rest', 'is-entry-ramp', 'is-entry-now');
      els.views.exercise.style.setProperty('--entry-ramp', '0');
    }
    if (els.entryCueBanner) {
      els.entryCueBanner.hidden = !isFullSong;
      els.entryCueBanner.classList.remove('is-waiting', 'is-ramping', 'is-entry-now', 'is-singing');
    }

    els.exerciseSectionLabel.textContent = station.code ? `${station.code} · ${section.title}` : section.title;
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
      if (state.isFocusDrill) updateFocusCountInUI(-1);
    } else {
      state.tempoOptions = Array.isArray(station.tempoOptions) && station.tempoOptions.length
        ? station.tempoOptions : DEFAULT_TEMPO_OPTIONS;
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
              Object.assign({}, station.focusScore, { countInMeasures: station.countInMeasures || 2, tempo: state.currentTempo })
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
            const firstNoteIdx = musicNotes.findIndex((n) => n.startBeat >= ch.startBeat - 0.001 && n.startBeat < ch.endBeat - 0.001);
            if (firstNoteIdx < 0) return;
            let lastNoteIdx = firstNoteIdx;
            for (let i = firstNoteIdx; i < musicNotes.length; i++) {
              if (musicNotes[i].startBeat < ch.endBeat - 0.001) lastNoteIdx = i;
              else break;
            }
            const divIdx = divisions.length;
            for (let i = firstNoteIdx; i <= lastNoteIdx; i++) musicNotes[i].divisionIdx = divIdx;
            divisions.push({ index: divIdx, startBeat: ch.startBeat, endBeat: ch.endBeat, firstNoteIdx, lastNoteIdx, label: ch.label || '' });
          });
        }
        state.focusNotes = musicNotes;
        state.stepDivisions = divisions;
        updateFocusCountInUI(-1);
        if (state.isStepScore) updateStepScoreControlsUI();
        else updateFocusReplayHint();
      }

      const renderer = global.ChoirScoreRenderer.renderScore(
        els.scoreCanvasHost,
        score,
        state.isFocusDrill
          ? { fitWidth: true, hideCountInBars: true, pxPerBeat: (station.focusScore && station.focusScore.pxPerBeat) || 120 }
          : (station.fullSongMode || station.measureCues || station.highlightEntries
              ? { measureCues: station.measureCues || null, highlightEntries: Boolean(station.highlightEntries) }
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
        let activeRest = null;
        let recentEntry = null;
        for (let i = 0; i < fullSongRestSpans.length; i++) {
          const sp = fullSongRestSpans[i];
          if (beat >= sp.startBeat && beat < sp.entryBeat) { activeRest = sp; break; }
          if (beat >= sp.entryBeat && beat < sp.entryBeat + 3.2) recentEntry = sp;
        }
        if (activeRest) {
          const beatsLeft = Math.max(0, activeRest.entryBeat - beat);
          const rampWindow = 4;
          if (beatsLeft <= rampWindow) {
            const ramp = Math.min(1, Math.max(0, 1 - (beatsLeft / rampWindow)));
            viewEl.classList.remove('is-waiting-rest', 'is-entry-now');
            viewEl.classList.add('is-entry-ramp');
            viewEl.style.setProperty('--entry-ramp', Math.pow(ramp, 1.15).toFixed(3));
            banner.className = 'entry-cue-banner is-ramping';
            els.entryCueText.textContent = `Uwaga! Zaraz wchodzi ${entryVoiceName} (${activeCueLabel})`;
            els.entryCueCountdown.textContent = `Za ${Math.max(1, Math.ceil(beatsLeft))}…`;
            els.entryCueFill.style.width = `${(ramp * 100).toFixed(1)}%`;
          } else {
            viewEl.classList.add('is-waiting-rest');
            viewEl.classList.remove('is-entry-ramp', 'is-entry-now');
            viewEl.style.setProperty('--entry-ramp', '0');
            banner.className = 'entry-cue-banner is-waiting';
            els.entryCueText.textContent = `Pauza · ${activeCueLabel}`;
            els.entryCueCountdown.textContent = `Wejście za ${Math.ceil(beatsLeft / beatsPerBar)} t.`;
            const spanTotal = Math.max(1, activeRest.entryBeat - activeRest.startBeat);
            els.entryCueFill.style.width = `${Math.min(100, Math.max(0, ((beat - activeRest.startBeat) / spanTotal) * 100)).toFixed(1)}%`;
          }
        } else if (recentEntry) {
          const fade = Math.max(0, 1 - (beat - recentEntry.entryBeat) / 3.2);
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
      if (station.fullSongMode) updateFullSongCueUI(-1);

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
        pickupNotes: state.isFocusDrill ? state.focusPickupNotes : (Array.isArray(score.fadeInPickupNotes) ? score.fadeInPickupNotes : []),
        playPitchedNotes: usePitchedNotes,
        playRhythmHits: useRhythmHits,
        eighthChirps: Boolean(station.eighthChirps),
        stopAtBeat: (state.isChunkPause && state.pauseChunks.length) ? state.pauseChunks[0].endBeat : null,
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
          if (station.fullSongMode) updateFullSongCueUI(beat);
          if (state.isFocusDrill) {
            updateFocusCountInUI(beat);
          } else if (state.isStepScore) {
            if (state.stepPlayingDivIdx >= 0) {
              let liveIdx = -1;
              for (let i = 0; i < state.focusNotes.length; i++) {
                if (beat >= state.focusNotes[i].startBeat - 0.001) liveIdx = i;
                else break;
              }
              if (liveIdx >= 0) { state.focusStepIndex = liveIdx; updateFocusCountInUI(-1); }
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
            if (!state.isFocusDrill) updateSeekerUI(score.totalBeats, score.totalBeats, state.currentTempo);
            state.focusPlayCounts[state.focusSubpartIndex] = (state.focusPlayCounts[state.focusSubpartIndex] || 0) + 1;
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
      if (!state.isFocusDrill) updateSeekerUI(0, score.totalBeats, state.currentTempo);

      // Warm heavy impulse/bell DSP buffers during browser idle time
      if (global.ChoirAudio && typeof global.ChoirAudio.warmDspOnIdle === 'function') {
        global.ChoirAudio.warmDspOnIdle();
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
      if (state.activePlayer) state.activePlayer.setStopBeat(state.pauseChunks[0].endBeat);
      updateChunkPauseUI();
    }
    if (state.activePlayer) {
      state.activePlayer.stop();
      if (!state.isFocusDrill) updateSeekerUI(0, state.activePlayer.getTotalBeats(), state.currentTempo);
    }
    if (state.activeScoreRenderer) state.activeScoreRenderer.resetVisuals();
    if (state.activeLyricsController) state.activeLyricsController.reset();
    if (state.updateFullSongCueUI) state.updateFullSongCueUI(-1);
    if (state.isFocusDrill || state.isStepScore) {
      if (state.isStepScore) {
        state.focusStepIndex = -1;
        state.stepPlayingDivIdx = -1;
        state.stepRepeatStreak = 0;
        state.stepRepeatEndMs = 0;
      }
      updateFocusCountInUI(-1);
      if (state.isStepScore) updateStepScoreControlsUI();
    }
    updatePlayButtonUI(false);
  }

  function handleRatingChoice(choice) {
    global.ChoirAudio.unlock();
    hideRatingModal();
    if (choice === 'retry') {
      state.retryCount += 1;
      global.ChoirAudio.playRetry();
      updateRetryBadge();
      if (state.isVariantCompare) state.variantControllers.forEach((vc) => vc.reset());
      else if (state.hasSubparts) selectFocusSubpart(0, false);
      else resetCurrentExercisePlayback();
      return;
    }
    if (choice === '3') { state.lastStars = 3; global.ChoirAudio.playStepDone('super'); }
    else if (choice === '2') { state.lastStars = 2; global.ChoirAudio.playStepDone('ok'); }
    else if (choice === '1') { state.lastStars = 1; global.ChoirAudio.playStepDone('ok'); }
    else { state.lastStars = 0; global.ChoirAudio.playTap(); }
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
      const sameBranchNext = current.section.stations.find(
        (st) => st.branch === branch && st.branchNumber === (current.station.branchNumber || 0) + 1
      );
      if (sameBranchNext) return { section: current.section, station: sameBranchNext };
      const secIdx = voice.sections.findIndex((s) => s.id === current.section.id);
      const nextSection = secIdx >= 0 ? voice.sections[secIdx + 1] : null;
      if (nextSection && Array.isArray(nextSection.stations) && nextSection.stations.length) {
        const branchLetter = branch.replace(/^\d+/, '');
        const matchingBranchStation = branchLetter
          ? nextSection.stations.find((st) => st.branch && st.branch.endsWith(branchLetter) && st.branchNumber === 1)
          : null;
        return { section: nextSection, station: matchingBranchStation || nextSection.stations[0] };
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

    const completed = S.loadCompletedStations();
    const prevStars = S.getStationStars(station.id, completed);
    const savedStars = state.lastStars > 0 ? state.lastStars : prevStars;
    completed[station.id] = { stars: savedStars, completedAt: new Date().toISOString() };
    S.saveCompletedStations(completed);

    const streakInfo = S.recordPracticeForToday();
    const ratingLabels = { 3: 'Już jest dobrze', 2: 'Za parę dni', 1: 'Wkrótce', 0: 'Ukończono' };
    const codePrefix = station.code ? `${station.code} · ` : '';
    els.celebrationSubtitle.textContent = `${voice.name} · ${codePrefix}${station.title}`;
    els.statRating.textContent = ratingLabels[state.lastStars] || 'Ukończono';
    els.statRatingStars.innerHTML = state.lastStars > 0 ? STAR_SVG.repeat(state.lastStars) : '';
    els.statRatingStars.hidden = state.lastStars <= 0;
    els.statStreak.textContent = S.formatStreakDays(streakInfo.count);

    const nextEntry = getNextStationEntry(voice, station.id);
    if (els.btnCelebrationNextLabel) {
      els.btnCelebrationNextLabel.textContent = nextEntry ? 'Następne ćwiczenie' : 'Wróć do ścieżki';
    }
    if (els.iconCelebrationNext) {
      if (nextEntry) els.iconCelebrationNext.removeAttribute('hidden');
      else els.iconCelebrationNext.setAttribute('hidden', '');
    }

    showView('celebration');
    global.ChoirAudio.playFanfare();
    global.ChoirConfetti.start(els.confettiCanvas);
  }

  // ==================== EVENT LISTENERS ====================
  function bindEvents() {
    els.btnCloseExercise.addEventListener('click', () => {
      teardownActivePlayer();
      hideIntroModal();
      hideRatingModal();
    });

    els.btnBpmDown.addEventListener('click', () => { global.ChoirAudio.unlock(); global.ChoirAudio.playTap(); stepTempo(-1); });
    els.btnBpmUp.addEventListener('click', () => { global.ChoirAudio.unlock(); global.ChoirAudio.playTap(); stepTempo(1); });

    els.scoreSeeker.addEventListener('input', () => {
      if (!state.activePlayer) return;
      global.ChoirAudio.unlock();
      const targetBeat = (parseFloat(els.scoreSeeker.value) / 1000) * state.activePlayer.getTotalBeats();
      if (state.isChunkPause && state.pauseChunks.length) {
        let matchedIdx = state.pauseChunks.length - 1;
        for (let i = 0; i < state.pauseChunks.length; i++) {
          if (targetBeat < state.pauseChunks[i].endBeat - 0.001) { matchedIdx = i; break; }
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
      if (isCurrentFocusStepMode() || state.isVariantCompare) return;
      if (state.activePlayer) state.activePlayer.play();
    });

    if (els.exerciseBody) {
      els.exerciseBody.addEventListener('click', (e) => {
        if (state.currentView !== 'exercise' || !isCurrentFocusStepMode() || state.isStepScore) return;
        if (isDialogOpen(els.introModal) || isDialogOpen(els.ratingModal)) return;
        if (e.target.closest('button, input, a, .focus-subparts, .player-controls')) return;
        global.ChoirAudio.unlock();
        stepFocusNote({ x: e.clientX, y: e.clientY });
      });
    }

    if (els.btnStepNext) els.btnStepNext.addEventListener('click', () => { global.ChoirAudio.unlock(); stepScoreNextNote(); });
    if (els.btnStepPrevDiv) els.btnStepPrevDiv.addEventListener('click', () => { global.ChoirAudio.unlock(); global.ChoirAudio.playTap(); stepScorePrevDivision(); });
    if (els.btnStepRepeat) els.btnStepRepeat.addEventListener('click', () => { global.ChoirAudio.unlock(); stepScoreRepeatCurrentNote(); });
    if (els.btnStepPlayDiv) els.btnStepPlayDiv.addEventListener('click', () => { global.ChoirAudio.unlock(); stepScoreTogglePlayDivision(); });

    if (els.lyricsPanel) {
      els.lyricsPanel.addEventListener('click', (e) => {
        if (state.currentView !== 'exercise' || !state.isChunkPause || !state.pauseChunks.length) return;
        if (isDialogOpen(els.introModal) || isDialogOpen(els.ratingModal)) return;
        if (!state.activePlayer || state.activePlayer.isPlaying()) return;
        global.ChoirAudio.unlock();
        spawnTapRipple(e.clientX, e.clientY, 'teal');
        if (state.pauseChunkWaiting) {
          if (state.pauseChunkIndex < state.pauseChunks.length - 1) playChunkByIndex(state.pauseChunkIndex + 1, false);
          else showRatingModal();
        } else {
          const chunk = state.pauseChunks[state.pauseChunkIndex];
          if (chunk) state.activePlayer.setStopBeat(chunk.endBeat);
          state.activePlayer.play();
        }
      });
    }

    if (els.btnSlidePrev) els.btnSlidePrev.addEventListener('click', () => advanceSlide(-1));
    if (els.btnSlideNext) els.btnSlideNext.addEventListener('click', () => advanceSlide(1));
    if (els.slideshowCard) els.slideshowCard.addEventListener('click', () => advanceSlide(1));

    document.addEventListener('keydown', (e) => {
      if (state.currentView !== 'exercise') return;
      if (isDialogOpen(els.introModal) || isDialogOpen(els.ratingModal)) return;
      if (state.isSlideshow) {
        if (e.code === 'Space' || e.code === 'ArrowRight' || e.code === 'Enter') { e.preventDefault(); advanceSlide(1); }
        else if (e.code === 'ArrowLeft') { e.preventDefault(); advanceSlide(-1); }
        return;
      }
      if (state.isStepScore) {
        if (e.code === 'Space' || e.code === 'ArrowRight') { e.preventDefault(); global.ChoirAudio.unlock(); stepScoreNextNote(); }
        else if (e.code === 'ArrowLeft') { e.preventDefault(); global.ChoirAudio.unlock(); stepScorePrevDivision(); }
        else if (e.code === 'KeyR') { e.preventDefault(); global.ChoirAudio.unlock(); stepScoreRepeatCurrentNote(); }
        return;
      }
      if (isCurrentFocusStepMode()) {
        if (e.code === 'Space' || e.code === 'ArrowRight') { e.preventDefault(); global.ChoirAudio.unlock(); stepFocusNote(); }
        else if (e.code === 'ArrowLeft') { e.preventDefault(); global.ChoirAudio.unlock(); stepFocusNote(null, -1); }
        return;
      }
      if (state.isChunkPause && state.pauseChunks.length && state.activePlayer) {
        if (e.code === 'Space' || e.code === 'ArrowRight') {
          e.preventDefault();
          global.ChoirAudio.unlock();
          if (state.activePlayer.isPlaying()) return;
          spawnTapRipple(undefined, undefined, 'teal');
          if (state.pauseChunkWaiting) {
            if (state.pauseChunkIndex < state.pauseChunks.length - 1) playChunkByIndex(state.pauseChunkIndex + 1, false);
            else showRatingModal();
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
      if (isCurrentFocusStepMode()) { stepFocusNote(); return; }
      if (!state.activePlayer) return;
      if (state.isChunkPause && state.pauseChunks.length) {
        if (state.activePlayer.isPlaying()) state.activePlayer.pause();
        else if (state.pauseChunkWaiting) {
          playChunkByIndex(state.pauseChunkIndex < state.pauseChunks.length - 1 ? state.pauseChunkIndex + 1 : state.pauseChunkIndex, false);
        } else {
          const chunk = state.pauseChunks[state.pauseChunkIndex];
          if (chunk) state.activePlayer.setStopBeat(chunk.endBeat);
          state.activePlayer.play();
        }
        return;
      }
      state.activePlayer.toggle();
    });

    els.btnScoreRestart.addEventListener('click', () => { global.ChoirAudio.unlock(); global.ChoirAudio.playTap(); resetCurrentExercisePlayback(); });
    if (els.btnStepBack) {
      els.btnStepBack.addEventListener('click', () => {
        global.ChoirAudio.unlock();
        if (!isCurrentFocusStepMode() || state.focusStepIndex <= 0) return;
        stepFocusNote(null, -1);
      });
    }

    els.btnFocusRedo.addEventListener('click', () => {
      global.ChoirAudio.unlock();
      if (state.isChunkPause && state.pauseChunks.length) { playChunkByIndex(state.pauseChunkIndex, false); return; }
      if (isCurrentFocusStepMode()) { state.focusStepIndex = -1; resetCurrentExercisePlayback(); stepFocusNote(); return; }
      if (!state.activePlayer) return;
      resetCurrentExercisePlayback();
      state.activePlayer.play();
    });

    els.btnFocusNext.addEventListener('click', () => {
      global.ChoirAudio.unlock();
      global.ChoirAudio.playTap();
      if (state.isChunkPause && state.pauseChunks.length) {
        if (state.pauseChunkIndex < state.pauseChunks.length - 1) playChunkByIndex(state.pauseChunkIndex + 1, false);
        else { if (state.activePlayer && state.activePlayer.isPlaying()) state.activePlayer.pause(); showRatingModal(); }
        return;
      }
      if (state.isStepScore) { showRatingModal(); return; }
      if (!state.hasSubparts) return;
      if (state.focusSubpartIndex < state.focusSubparts.length - 1) selectFocusSubpart(state.focusSubpartIndex + 1, false);
      else { if (state.activePlayer && state.activePlayer.isPlaying()) state.activePlayer.pause(); showRatingModal(); }
    });

    els.btnFinishExercise.addEventListener('click', () => {
      global.ChoirAudio.unlock();
      global.ChoirAudio.playTap();
      if (state.activePlayer && state.activePlayer.isPlaying()) state.activePlayer.pause();
      state.variantControllers.forEach((vc) => vc.reset());
      showRatingModal();
    });

    els.btnCloseRatingModal.addEventListener('click', () => { global.ChoirAudio.playTap(); hideRatingModal(); });
    S.bindDialogBackdropClose(els.ratingModal);
    S.bindDialogBackdropClose(els.introModal);

    els.ratingButtons.forEach((btn) => {
      btn.addEventListener('click', () => handleRatingChoice(btn.dataset.rating));
    });

    els.btnCelebrationBack.addEventListener('click', () => { global.ChoirConfetti.stop(); });

    if (els.btnCelebrationNext) {
      els.btnCelebrationNext.addEventListener('click', () => {
        global.ChoirAudio.unlock();
        global.ChoirAudio.playTap();
        const nextEntry = getNextStationEntry(getVoice(), state.stationId);
        if (nextEntry) {
          transitionToStationInPlace(nextEntry.section.id, nextEntry.station.id);
        } else {
          navigateBackToPath(state.stationId);
        }
      });
    }

    els.btnCelebrationReplay.addEventListener('click', () => {
      global.ChoirAudio.unlock();
      global.ChoirAudio.playTap();
      if (state.sectionId && state.stationId) startExercise(state.sectionId, state.stationId);
    });

    els.btnReplayFanfare.addEventListener('click', () => {
      global.ChoirAudio.unlock();
      global.ChoirAudio.playFanfare();
      global.ChoirConfetti.start(els.confettiCanvas);
    });

    global.addEventListener('popstate', () => {
      const p = new URLSearchParams(global.location.search);
      const stId = p.get('station');
      if (stId && state.voiceData) {
        const found = global.ChoirData.getAllStations(state.voiceData).find((x) => x.station.id === stId);
        if (found) {
          startExercise(found.section.id, found.station.id);
          return;
        }
      }
      navigateBackToPath(null);
    });

    global.addEventListener('pagehide', () => {
      teardownActivePlayer();
      global.ChoirConfetti.stop();
    });
  }

  async function init() {
    const celebrationMascot = document.querySelector('.celebration-mascot');
    const introMascot = document.querySelector('.intro-modal__mascot');
    if (celebrationMascot && S.MASCOT_ASSETS.celebrate) celebrationMascot.src = S.MASCOT_ASSETS.celebrate;
    if (introMascot && S.MASCOT_ASSETS.sing) introMascot.src = S.MASCOT_ASSETS.sing;

    bindEvents();

    const params = new URLSearchParams(global.location.search);
    const rawVoice = (params.get('voice') || 'alt').toLowerCase();
    const voiceId = rawVoice === 'sop' ? 'sopran' : rawVoice;
    const stationId = params.get('station') || '';

    try {
      const voice = await S.loadVoiceData(voiceId);
      state.voiceId = voiceId;
      state.voiceData = voice;
      els.app.classList.remove('theme-alt', 'theme-sopran', 'theme-kontralt', 'theme-bas', 'theme-solo');
      if (voice.themeClass) els.app.classList.add(voice.themeClass);

      const all = global.ChoirData.getAllStations(voice);
      const target = (stationId && all.find((x) => x.station.id === stationId)) || all[0];
      if (!target) {
        navigateBackToPath(null);
        return;
      }
      startExercise(target.section.id, target.station.id);
    } catch (_) {
      global.location.replace(S.buildHomeUrl());
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
