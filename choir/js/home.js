/* Lean Home page controller (~4 KB) — zero score/audio/data bundle on first paint */
(function (global) {
  'use strict';

  const S = global.FastShell;
  if (!S) return;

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

  function applySeasonalHeroMascot() {
    const img = document.querySelector('.voice-mascot');
    if (img && S.MASCOT_ASSETS.conduct) {
      img.src = S.MASCOT_ASSETS.conduct;
    }
    // Preserve ?mascot= preview param on static links
    const mascotParam = new URLSearchParams(global.location.search).get('mascot');
    if (mascotParam) {
      document.querySelectorAll('a.voice-card[data-voice]').forEach((a) => {
        const v = a.dataset.voice;
        if (v === 'conductor') a.href = S.buildConductorUrl();
        else if (v && v !== 'rehearsal') a.href = S.buildPathUrl(v);
      });
      document.querySelectorAll('a.rehearsal-voice-btn[data-focus-voice]').forEach((a) => {
        a.href = S.buildConductorUrl('rehearsal', a.dataset.focusVoice);
      });
    }
  }

  function updateWelcomeButtonStyle(previewOverride) {
    const btn = document.getElementById('btn-welcome-toggle');
    if (!btn) return;
    let dismissed = false;
    try {
      dismissed = global.localStorage.getItem(S.WELCOME_DISMISSED_KEY) === '1';
    } catch (_) {}
    const completed = S.loadCompletedStations();
    const hasProgress = Object.keys(completed).length > 0;
    const streakInfo = S.computeStreakInfo();
    let isFeatured = !dismissed && !hasProgress && streakInfo.count === 0;
    if (previewOverride === 'day1') isFeatured = true;
    if (previewOverride === 'day2') isFeatured = false;
    btn.classList.toggle('welcome-toggle--featured', isFeatured);
    btn.classList.toggle('welcome-toggle--subtle', !isFeatured);
  }

  function wireWelcomeDetails() {
    const details = document.getElementById('welcome-box');
    if (!details) return;
    details.addEventListener('toggle', () => {
      if (details.open) {
        try {
          global.localStorage.setItem(S.WELCOME_DISMISSED_KEY, '1');
        } catch (_) {}
        updateWelcomeButtonStyle();
      }
    });
  }

  async function updateVoiceBadges() {
    let idx;
    try {
      idx = await S.loadVoicesIndex();
    } catch (_) {
      return;
    }
    const completed = S.loadCompletedStations();
    const opened = S.loadOpenedStations();
    const voices = (idx && idx.voices) || idx || {};

    ['alt', 'sopran', 'kontralt', 'bas', 'solo'].forEach((vid) => {
      const badge = document.getElementById(`progress-badge-${vid}`);
      const voice = voices[vid];
      if (!badge || !voice) return;
      if (voice.comingSoon) {
        badge.textContent = 'Wkrótce';
        return;
      }
      const visibleIds = S.getVisibleStationIds(voice, opened, completed);
      const done = visibleIds.filter((id) => Boolean(completed[id])).length;
      badge.textContent = `${done} / ${visibleIds.length}`;
    });
  }

  async function handleLegacyHash() {
    const raw = (global.location.hash || '').replace(/^#\/?/, '').trim().toLowerCase();
    if (!raw) return;

    if (raw === 'preview-day1' || raw === 'welcome-day1') {
      updateWelcomeButtonStyle('day1');
      return;
    }
    if (raw === 'preview-day2' || raw === 'welcome-day2') {
      updateWelcomeButtonStyle('day2');
      return;
    }
    if (raw === 'dyrygent' || raw === 'wszystkie' || raw === 'all' || raw === 'conductor') {
      global.location.replace(S.buildConductorUrl());
      return;
    }
    if (raw === 'proba' || raw === 'rehearsal') {
      const dlg = document.getElementById('rehearsal-voice-modal');
      S.openDialog(dlg);
      return;
    }
    if (VOICE_HASH_ALIASES[raw]) {
      global.location.replace(S.buildPathUrl(VOICE_HASH_ALIASES[raw]));
      return;
    }

    // Exercise deep link: #alt-1-3, #sop-2-2, #solo-5a-1, #alt-caly, #alt-s9-e2
    const m = raw.match(/^(alt|sop|sopran|kontralt|contralto|kontr|bas|basso|solo|solista|solisci|soloist)[-/](?:s)?(\d+)([a-z]?)[-.](?:e)?(\d+)$/);
    if (m) {
      const voiceId = VOICE_HASH_ALIASES[m[1]];
      const secNum = parseInt(m[2], 10);
      const branchLetter = m[3] || '';
      const exNum = parseInt(m[4], 10);
      try {
        const voice = await S.loadVoiceData(voiceId);
        const section = voice.sections.find((s) => s.number === secNum);
        const branchId = branchLetter ? `${secNum}${branchLetter}` : null;
        const station = section
          ? (branchId
              ? section.stations.find((st) => st.branch === branchId && st.branchNumber === exNum)
              : section.stations.find((st) => st.number === exNum))
          : null;
        if (station) {
          global.location.replace(S.buildExerciseUrl(voiceId, station.id));
          return;
        }
      } catch (_) {}
    }

    // Try matching by hashSlug or stationId prefix
    const idx = await S.loadVoicesIndex().catch(() => null);
    const voicesMap = (idx && idx.voices) || idx;
    if (!voicesMap) return;
    for (const vid of Object.keys(voicesMap)) {
      if (raw.startsWith(vid) || (vid === 'sopran' && raw.startsWith('sop'))) {
        try {
          const voice = await S.loadVoiceData(vid);
          const slug = vid === 'sopran' ? 'sop' : vid;
          for (const sec of voice.sections || []) {
            for (const st of sec.stations || []) {
              const hs = (st.hashSlug || '').toLowerCase();
              if (st.id.toLowerCase() === raw || (hs && (raw === `${slug}-${hs}` || raw === `${vid}-${hs}`))) {
                global.location.replace(S.buildExerciseUrl(vid, st.id));
                return;
              }
            }
          }
        } catch (_) {}
      }
    }
  }

  function wireRehearsalModal() {
    const btnOpen = document.getElementById('btn-open-rehearsal');
    const dlg = document.getElementById('rehearsal-voice-modal');
    const btnClose = document.getElementById('btn-close-rehearsal-modal');
    if (!dlg) return;
    if (btnOpen) {
      btnOpen.addEventListener('click', () => {
        S.playUiTap();
        S.openDialog(dlg);
      });
    }
    if (btnClose) {
      btnClose.addEventListener('click', () => {
        S.playUiTap();
        S.closeDialog(dlg);
      });
    }
    S.bindDialogBackdropClose(dlg);
  }

  function init() {
    applySeasonalHeroMascot();
    wireWelcomeDetails();
    updateWelcomeButtonStyle();
    wireRehearsalModal();
    const streak = S.initStreakModal([document.getElementById('streak-pill-home')]);
    updateVoiceBadges();
    handleLegacyHash();

    // Refresh progress & streak when returning via bfcache
    global.addEventListener('pageshow', (e) => {
      if (e.persisted) {
        streak.updatePills();
        updateVoiceBadges();
        updateWelcomeButtonStyle();
      }
    });
    global.addEventListener('hashchange', handleLegacyHash);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
