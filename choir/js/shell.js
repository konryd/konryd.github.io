/* Shared lightweight shell for /fast MPA pages:
 * - localStorage progress, opened-section tracking & streak calendar (100% compatible with root /choir/)
 * - Seasonal mascots (Santa Dec 19-29, New Year Dec 30-Jan 3, Christmas companions)
 * - Voice JSON loader & legacy hash router
 * - Native <dialog> helper & lightweight tap/mascot chime (avoids loading full audio.js on Home/Path!)
 */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'konryd_choir_progress_v2';
  const OPENED_STORAGE_KEY = 'konryd_choir_opened_v1';
  const STREAK_STORAGE_KEY = 'konryd_choir_streak_v1';
  const WELCOME_DISMISSED_KEY = 'konryd_choir_welcome_dismissed_v1';

  // ---- Seasonal Mascots ----
  function isSantaSeason(now) {
    const d = now instanceof Date ? now : new Date();
    return d.getMonth() === 11 && d.getDate() >= 19 && d.getDate() <= 29;
  }

  function isNewYearSeason(now) {
    const d = now instanceof Date ? now : new Date();
    return (d.getMonth() === 11 && d.getDate() >= 30) || (d.getMonth() === 0 && d.getDate() <= 3);
  }

  function getSeasonalMascotDir(now) {
    try {
      const params = new URLSearchParams(global.location && global.location.search ? global.location.search : '');
      const forced = params.get('mascot');
      if (forced === 'santa') return './assets/mascots/santa';
      if (forced === 'newyear') return './assets/mascots/newyear';
      if (forced === 'default') return './assets/mascots';
    } catch (_) {}
    if (isSantaSeason(now)) return './assets/mascots/santa';
    if (isNewYearSeason(now)) return './assets/mascots/newyear';
    return './assets/mascots';
  }

  const MASCOT_DIR = getSeasonalMascotDir();
  const SANTA_THEME_ACTIVE = MASCOT_DIR === './assets/mascots/santa';

  function isSantaThemeActive() {
    return SANTA_THEME_ACTIVE;
  }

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
    { id: 'stretch', image: MASCOT_ASSETS.stretch, alt: 'Hantel rozciąga się przed śpiewaniem' },
    { id: 'tea', image: MASCOT_ASSETS.tea, alt: 'Hantel popija ciepłą herbatę na gardło' },
    { id: 'sing', image: MASCOT_ASSETS.sing, alt: 'Hantel śpiewa z nutkami' },
    { id: 'headphones', image: MASCOT_ASSETS.headphones, alt: 'Hantel słucha rytmu w słuchawkach' },
    { id: 'conduct', image: MASCOT_ASSETS.conduct, alt: 'Hantel dyryguje batutą' },
    { id: 'celebrate', image: MASCOT_ASSETS.celebrate, alt: 'Hantel świętuje w koronie' },
    { id: 'tuxedo', image: MASCOT_ASSETS.tuxedo, alt: 'Hantel w smokingu, cylindrze i monoklu' },
    { id: 'opera', image: MASCOT_ASSETS.opera, alt: 'Hantel w operowym hełmie z rogami i pelerynie' },
    { id: 'wizard', image: MASCOT_ASSETS.wizard, alt: 'Hantel czarodziej z magiczną różdżką' },
    { id: 'disco', image: MASCOT_ASSETS.disco, alt: 'Hantel w stylu disco z gwiezdnymi okularami' },
    { id: 'chef', image: MASCOT_ASSETS.chef, alt: 'Hantel kucharz w czapce szefa kuchni' },
    { id: 'pirate', image: MASCOT_ASSETS.pirate, alt: 'Hantel pirat śpiewa szanty' }
  ];

  if (SANTA_THEME_ACTIVE) {
    BYSTANDER_POOL.push(
      { id: 'santa-reindeer', image: './assets/mascots/santa/reindeer.svg', alt: 'Świąteczny renifer Rudolf śpiewa kolędę' },
      { id: 'santa-snowman', image: './assets/mascots/santa/snowman.svg', alt: 'Uśmiechnięty bałwanek w cylindrze dyryguje' },
      { id: 'santa-tree', image: './assets/mascots/santa/christmas-tree.svg', alt: 'Wesoła choinka z gwiazdą i bombkami' },
      { id: 'santa-gingerbread', image: './assets/mascots/santa/gingerbread.svg', alt: 'Pierniczek z nutkami śpiewa w chórze' }
    );
  }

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

  // Expose ChoirData-compatible subset so audio.js / rhythm-player.js / conductor.js work unchanged
  global.ChoirData = {
    MASCOT_ASSETS,
    BYSTANDER_POOL,
    isSantaSeason,
    isSantaThemeActive,
    isNewYearSeason,
    getAllStations
  };

  // ---- Lightweight UI sound fallback (for Home & Path where full audio.js isn't loaded) ----
  let miniCtx = null;
  function getMiniCtx() {
    if (global.ChoirAudio && typeof global.ChoirAudio.getContext === 'function') {
      return global.ChoirAudio.getContext();
    }
    const Ctx = global.AudioContext || global.webkitAudioContext;
    if (!Ctx) return null;
    if (!miniCtx) miniCtx = new Ctx();
    if (miniCtx.state === 'suspended') miniCtx.resume().catch(() => {});
    return miniCtx;
  }

  function miniTone(freq, delay, dur, gain) {
    const ctx = getMiniCtx();
    if (!ctx) return;
    const t = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain || 0.08, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function playUiTap() {
    if (global.ChoirAudio && typeof global.ChoirAudio.playTap === 'function') {
      global.ChoirAudio.playTap();
      return;
    }
    miniTone(520, 0, 0.07, 0.08);
  }

  function playMascotChime() {
    if (global.ChoirAudio && typeof global.ChoirAudio.playMascot === 'function') {
      global.ChoirAudio.playMascot();
      return;
    }
    miniTone(587.33, 0, 0.14, 0.09);
    miniTone(783.99, 0.06, 0.14, 0.09);
    miniTone(987.77, 0.12, 0.14, 0.09);
  }

  // ---- Progress & Opened Stations (100% compatible localStorage schema) ----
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

  function saveCompletedStations(map) {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
    } catch (_) {}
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

  function saveOpenedStations(map) {
    try {
      global.localStorage.setItem(OPENED_STORAGE_KEY, JSON.stringify(map));
    } catch (_) {}
  }

  function markStationOpened(stationId) {
    if (!stationId) return;
    const opened = loadOpenedStations();
    if (!opened[stationId]) {
      opened[stationId] = true;
      saveOpenedStations(opened);
    }
  }

  function getStationStars(stationId, completedMap) {
    const map = completedMap || loadCompletedStations();
    const entry = map[stationId];
    if (!entry) return 0;
    return typeof entry === 'object' && typeof entry.stars === 'number' ? entry.stars : 0;
  }

  function isStationCompleted(stationId, completedMap) {
    const map = completedMap || loadCompletedStations();
    return Boolean(map[stationId]);
  }

  function isStationOpened(stationId, openedMap, completedMap) {
    const o = openedMap || loadOpenedStations();
    const c = completedMap || loadCompletedStations();
    return Boolean(o[stationId] || c[stationId]);
  }

  function sectionStationIds(section) {
    if (Array.isArray(section.stationIds)) return section.stationIds;
    if (Array.isArray(section.stations)) return section.stations.map((s) => s.id);
    return [];
  }

  function isSectionUnlocked(voice, section, openedMap, completedMap, visited) {
    if (!section) return false;
    const reqs = section.unlockAfterSections;
    if (!Array.isArray(reqs) || reqs.length === 0) return true;
    const o = openedMap || loadOpenedStations();
    const c = completedMap || loadCompletedStations();
    if (sectionStationIds(section).some((id) => isStationOpened(id, o, c))) {
      return true;
    }
    if (!voice || !Array.isArray(voice.sections)) return false;
    const seen = visited || new Set();
    if (seen.has(section.id)) return false;
    seen.add(section.id);
    return reqs.some((reqId) => {
      const prevSec = voice.sections.find((s) => s.id === reqId);
      if (!prevSec || !isSectionUnlocked(voice, prevSec, o, c, seen)) return false;
      return sectionStationIds(prevSec).some((id) => isStationOpened(id, o, c));
    });
  }

  function getVisibleSections(voice, openedMap, completedMap) {
    if (!voice || !Array.isArray(voice.sections)) return [];
    const o = openedMap || loadOpenedStations();
    const c = completedMap || loadCompletedStations();
    return voice.sections.filter((sec) => isSectionUnlocked(voice, sec, o, c));
  }

  function getVisibleStationIds(voice, openedMap, completedMap) {
    const ids = [];
    getVisibleSections(voice, openedMap, completedMap).forEach((sec) => {
      sectionStationIds(sec).forEach((id) => ids.push(id));
    });
    return ids;
  }

  // ---- Streak & Auto-Freeze Calendar ----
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
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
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

  function loadStreak() {
    try {
      const raw = global.localStorage.getItem(STREAK_STORAGE_KEY);
      if (!raw) return { count: 0, lastDate: null, practicedDates: [], frozenDates: [] };
      const parsed = JSON.parse(raw);
      const practicedDates = Array.isArray(parsed && parsed.practicedDates)
        ? parsed.practicedDates
        : (Array.isArray(parsed && parsed.practiceDays) ? parsed.practiceDays : []);
      const frozenDates = Array.isArray(parsed && parsed.frozenDates)
        ? parsed.frozenDates
        : (Array.isArray(parsed && parsed.frozenDays) ? parsed.frozenDays : []);
      if (practicedDates.length === 0 && parsed && parsed.lastDate) {
        practicedDates.push(parsed.lastDate);
      }
      return {
        count: typeof (parsed && parsed.count) === 'number' ? parsed.count : 0,
        lastDate: (parsed && parsed.lastDate) || null,
        practicedDates: Array.from(new Set(practicedDates.filter(Boolean))).sort(),
        frozenDates: Array.from(new Set(frozenDates.filter(Boolean))).sort()
      };
    } catch (_) {
      return { count: 0, lastDate: null, practicedDates: [], frozenDates: [] };
    }
  }

  function saveStreak(streak) {
    try {
      global.localStorage.setItem(STREAK_STORAGE_KEY, JSON.stringify(streak));
    } catch (_) {}
  }

  function syncStreakAutoFreezes(streak, todayKey) {
    const practicedSet = new Set(streak.practicedDates || []);
    const frozenSet = new Set(streak.frozenDates || []);
    if (practicedSet.size === 0) return false;
    const usedWeeks = new Set();
    frozenSet.forEach((fk) => {
      if (practicedSet.has(fk)) frozenSet.delete(fk);
      else usedWeeks.add(getIsoWeekKey(fk));
    });
    const sorted = Array.from(practicedSet).sort();
    const earliest = sorted[0];
    const yesterday = shiftDateKey(todayKey, -1);
    let changed = false;
    let cursor = earliest;
    let guard = 0;
    while (cursor && cursor <= yesterday && guard < 4000) {
      guard++;
      if (!practicedSet.has(cursor) && !frozenSet.has(cursor)) {
        const prev = shiftDateKey(cursor, -1);
        const prevActive = practicedSet.has(prev) || frozenSet.has(prev);
        const wk = getIsoWeekKey(cursor);
        if (prevActive && !usedWeeks.has(wk)) {
          frozenSet.add(cursor);
          usedWeeks.add(wk);
          changed = true;
        }
      }
      cursor = shiftDateKey(cursor, 1);
    }
    if (changed) {
      streak.frozenDates = Array.from(frozenSet).sort();
      saveStreak(streak);
    }
    return changed;
  }

  function computeStreakInfo(todayKey) {
    const today = todayKey || getLocalDateKey();
    const streak = loadStreak();
    syncStreakAutoFreezes(streak, today);
    const practicedSet = new Set(streak.practicedDates || []);
    const frozenSet = new Set(streak.frozenDates || []);
    const activeToday = practicedSet.has(today);
    const yesterday = shiftDateKey(today, -1);
    let cursor = activeToday ? today : yesterday;
    let count = 0;
    let guard = 0;
    while (cursor && guard < 4000) {
      guard++;
      if (practicedSet.has(cursor)) count++;
      else if (!frozenSet.has(cursor)) break;
      cursor = shiftDateKey(cursor, -1);
    }

    const thisWeekKey = getIsoWeekKey(today);
    const frozenThisWeekDate = (streak.frozenDates || []).find((fk) => getIsoWeekKey(fk) === thisWeekKey) || null;
    return {
      count,
      activeToday,
      practicedToday: activeToday,
      protectedByFreeze: count > 0 && !activeToday && frozenSet.has(yesterday),
      freezeAvailableThisWeek: !frozenThisWeekDate,
      frozenThisWeekDate,
      practicedSet,
      frozenSet,
      todayKey: today
    };
  }

  function recordPracticeForToday() {
    const today = getLocalDateKey();
    const streak = loadStreak();
    syncStreakAutoFreezes(streak, today);
    const practicedSet = new Set(streak.practicedDates || []);
    practicedSet.add(today);
    streak.practicedDates = Array.from(practicedSet).sort();
    streak.frozenDates = (streak.frozenDates || []).filter((d) => d !== today);
    saveStreak(streak);
    const info = computeStreakInfo(today);
    streak.count = info.count;
    streak.lastDate = today;
    saveStreak(streak);
    return info;
  }

  // ---- Native <dialog> helpers ----
  function openDialog(dlg) {
    if (!dlg) return;
    if (typeof dlg.showModal === 'function') {
      if (!dlg.open) dlg.showModal();
    } else {
      dlg.hidden = false;
    }
  }

  function closeDialog(dlg) {
    if (!dlg) return;
    if (typeof dlg.close === 'function') {
      if (dlg.open) dlg.close();
    } else {
      dlg.hidden = true;
    }
  }

  function bindDialogBackdropClose(dlg, onClose) {
    if (!dlg) return;
    dlg.addEventListener('click', (e) => {
      if (e.target === dlg) {
        closeDialog(dlg);
        if (typeof onClose === 'function') onClose();
      }
    });
    if (typeof onClose === 'function') {
      dlg.addEventListener('cancel', () => onClose());
    }
  }

  // ---- Streak Calendar Modal wiring (shared by Home & Path) ----
  function initStreakModal(pillEls) {
    const dlg = document.getElementById('streak-modal');
    const titleEl = document.getElementById('streak-modal-title');
    const subEl = document.getElementById('streak-modal-subtitle');
    const flameBadge = document.getElementById('streak-modal-flame-badge');
    const freezePopover = document.getElementById('streak-freeze-popover');
    const freezePopoverText = document.getElementById('streak-freeze-popover-text');
    const btnCloseFreeze = document.getElementById('btn-close-freeze-popover');
    const btnClose = document.getElementById('btn-close-streak-modal');
    const btnPrev = document.getElementById('btn-streak-prev-month');
    const btnNext = document.getElementById('btn-streak-next-month');
    const monthLabel = document.getElementById('streak-calendar-month');
    const grid = document.getElementById('streak-calendar-grid');

    const now = new Date();
    let calYear = now.getFullYear();
    let calMonth = now.getMonth();

    function updatePills() {
      const info = computeStreakInfo();
      const label = `Seria: ${formatStreakDays(info.count)} — otwórz kalendarz`;
      (pillEls || []).forEach((el) => {
        if (!el) return;
        const countEl = el.querySelector('.streak-count');
        if (countEl) countEl.textContent = String(info.count);
        el.classList.toggle('streak-pill--active', info.activeToday);
        el.classList.toggle('streak-pill--frozen', !info.activeToday && info.protectedByFreeze);
        el.setAttribute('aria-label', label);
      });
      return info;
    }

    function showFreezePopover(dateKey) {
      if (!freezePopover || !freezePopoverText) return;
      freezePopoverText.textContent = dateKey
        ? `Automatyczne zamrożenie (${formatShortPolishDate(dateKey)}) — uratowało serię po opuszczonym dniu (1 na tydzień, bez limitu łącznie).`
        : 'Zamrożenie serii włącza się automatycznie po opuszczonym dniu (1 na tydzień, bez limitu łącznie).';
      freezePopover.hidden = false;
    }

    function renderCal() {
      if (!grid || !monthLabel) return;
      const info = computeStreakInfo();
      const todayKey = info.todayKey;
      const todayD = new Date();
      if (titleEl) titleEl.textContent = formatStreakDays(info.count);
      if (flameBadge) {
        flameBadge.classList.toggle('is-active', info.activeToday);
        flameBadge.classList.toggle('is-frozen', !info.activeToday && info.protectedByFreeze);
      }
      if (subEl) {
        if (info.activeToday) {
          subEl.textContent = 'Dzisiejsza próba zaliczona — tak trzymaj!';
        } else if (info.protectedByFreeze) {
          subEl.textContent = 'Wczorajszy dzień został automatycznie zamrożony. Poćwicz dzisiaj!';
        } else if (info.count > 0) {
          subEl.textContent = 'Zrób dzisiaj ćwiczenie, aby przedłużyć serię.';
        } else {
          subEl.textContent = 'Zrób dzisiaj ćwiczenie, aby rozpocząć serię.';
        }
      }
      if (freezePopover) freezePopover.hidden = true;

      monthLabel.textContent = `${POLISH_MONTHS[calMonth]} ${calYear}`;
      if (btnNext) {
        btnNext.disabled = calYear > todayD.getFullYear() || (calYear === todayD.getFullYear() && calMonth >= todayD.getMonth());
      }
      grid.innerHTML = '';
      const firstDay = new Date(calYear, calMonth, 1);
      const startOffset = (firstDay.getDay() + 6) % 7;
      const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
      for (let i = 0; i < startOffset; i++) {
        const blank = document.createElement('span');
        blank.className = 'streak-cal-day streak-cal-day--empty';
        blank.setAttribute('aria-hidden', 'true');
        grid.appendChild(blank);
      }
      for (let day = 1; day <= daysInMonth; day++) {
        const key = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const isToday = key === todayKey;
        const isFuture = key > todayKey;
        const isPracticed = info.practicedSet.has(key);
        const isFrozen = info.frozenSet.has(key);
        const cell = document.createElement(isFrozen ? 'button' : 'span');
        if (isFrozen) {
          cell.type = 'button';
          cell.setAttribute('aria-label', `${formatShortPolishDate(key)} — zamrożenie serii`);
          cell.addEventListener('click', () => { playUiTap(); showFreezePopover(key); });
        }
        cell.className = 'streak-cal-day';
        cell.textContent = String(day);
        if (isPracticed) {
          cell.classList.add('streak-cal-day--practiced');
          cell.title = `${formatShortPolishDate(key)} — ćwiczenie`;
        } else if (isFrozen) {
          cell.classList.add('streak-cal-day--frozen');
          cell.title = `${formatShortPolishDate(key)} — automatyczne zamrożenie serii`;
        } else if (isFuture) {
          cell.classList.add('streak-cal-day--future');
        }
        if (isToday) cell.classList.add('streak-cal-day--today');
        grid.appendChild(cell);
      }
    }

    function openModal() {
      if (!dlg) return;
      updatePills();
      const t = new Date();
      calYear = t.getFullYear();
      calMonth = t.getMonth();
      renderCal();
      openDialog(dlg);
    }

    (pillEls || []).forEach((el) => {
      if (el) el.addEventListener('click', () => { playUiTap(); openModal(); });
    });
    if (btnClose) btnClose.addEventListener('click', () => { playUiTap(); closeDialog(dlg); });
    if (btnCloseFreeze && freezePopover) {
      btnCloseFreeze.addEventListener('click', () => {
        playUiTap();
        freezePopover.hidden = true;
      });
    }
    if (btnPrev) {
      btnPrev.addEventListener('click', () => {
        playUiTap();
        calMonth--;
        if (calMonth < 0) { calMonth = 11; calYear--; }
        renderCal();
      });
    }
    if (btnNext) {
      btnNext.addEventListener('click', () => {
        playUiTap();
        calMonth++;
        if (calMonth > 11) { calMonth = 0; calYear++; }
        renderCal();
      });
    }
    bindDialogBackdropClose(dlg);
    updatePills();
    return { updatePills, openModal };
  }

  // ---- Per-voice JSON data loaders (cached in-memory) ----
  const voiceCache = new Map();
  let indexPromise = null;

  function loadVoicesIndex() {
    if (!indexPromise) {
      indexPromise = fetch('./data/voices-index.json').then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      });
    }
    return indexPromise;
  }

  function loadVoiceData(voiceId) {
    const clean = voiceId === 'sop' ? 'sopran' : voiceId;
    if (!voiceCache.has(clean)) {
      voiceCache.set(
        clean,
        fetch(`./data/voice-${encodeURIComponent(clean)}.json`).then((r) => {
          if (!r.ok) throw new Error(`Voice ${clean}: HTTP ${r.status}`);
          return r.json();
        })
      );
    }
    return voiceCache.get(clean);
  }

  // ---- Navigation URL helpers (preserve optional ?mascot= preview param) ----
  function mascotSuffix(prefix) {
    try {
      const m = new URLSearchParams(global.location.search).get('mascot');
      return m ? `${prefix}mascot=${encodeURIComponent(m)}` : '';
    } catch (_) {
      return '';
    }
  }

  function buildPathUrl(voiceId, focusStationId) {
    const p = new URLSearchParams();
    p.set('voice', voiceId === 'sop' ? 'sopran' : voiceId);
    if (focusStationId) p.set('focus', focusStationId);
    const m = new URLSearchParams(global.location.search).get('mascot');
    if (m) p.set('mascot', m);
    return `./path.html?${p.toString()}`;
  }

  function buildExerciseUrl(voiceId, stationId) {
    const p = new URLSearchParams();
    p.set('voice', voiceId === 'sop' ? 'sopran' : voiceId);
    p.set('station', stationId);
    const m = new URLSearchParams(global.location.search).get('mascot');
    if (m) p.set('mascot', m);
    return `./exercise.html?${p.toString()}`;
  }

  function buildConductorUrl(mode, focusVoice) {
    const p = new URLSearchParams();
    if (mode === 'rehearsal') p.set('mode', 'rehearsal');
    if (focusVoice) p.set('voice', focusVoice);
    const m = new URLSearchParams(global.location.search).get('mascot');
    if (m) p.set('mascot', m);
    const qs = p.toString();
    return qs ? `./conductor.html?${qs}` : './conductor.html';
  }

  function buildHomeUrl() {
    return `./index.html${mascotSuffix('?')}`;
  }

  global.FastShell = {
    WELCOME_DISMISSED_KEY,
    MASCOT_ASSETS,
    BYSTANDER_POOL,
    isSantaSeason,
    isSantaThemeActive,
    isNewYearSeason,
    playUiTap,
    playMascotChime,
    loadCompletedStations,
    saveCompletedStations,
    loadOpenedStations,
    markStationOpened,
    getStationStars,
    isStationCompleted,
    isStationOpened,
    isSectionUnlocked,
    getVisibleSections,
    getVisibleStationIds,
    computeStreakInfo,
    recordPracticeForToday,
    formatStreakDays,
    openDialog,
    closeDialog,
    bindDialogBackdropClose,
    initStreakModal,
    loadVoicesIndex,
    loadVoiceData,
    buildPathUrl,
    buildExerciseUrl,
    buildConductorUrl,
    buildHomeUrl
  };
})(window);
