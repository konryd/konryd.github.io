/* Lean Voice Path page controller — fetches only the selected voice's JSON */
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

  const STAR_SVG = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.4l2.93 5.94 6.56.95-4.75 4.63 1.12 6.53L12 17.36l-5.86 3.09 1.12-6.53-4.75-4.63 6.56-.95L12 2.4z"/></svg>`;

  const FOCUS_SVG = `
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" stroke="currentColor" stroke-width="2.2"/>
      <circle cx="12" cy="12" r="4.6" stroke="currentColor" stroke-width="2.1"/>
      <circle cx="12" cy="12" r="1.9" fill="currentColor"/>
    </svg>`;

  const SPARKLE_SVG = `
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2.2l2.2 6.6 6.6 2.2-6.6 2.2-2.2 6.6-2.2-6.6-6.6-2.2 6.6-2.2L12 2.2z"/>
    </svg>`;

  const appEl = document.getElementById('app');
  const pathVoiceTitle = document.getElementById('path-voice-title');
  const pathHeaderStat = document.querySelector('.path-header__stat');
  const pathCompletedCount = document.getElementById('path-completed-count');
  const pathScroll = document.getElementById('path-scroll');
  const pathSections = document.getElementById('path-sections');
  const btnBackVoices = document.getElementById('btn-back-voices');

  let activeVoice = null;
  let activeVoiceId = 'alt';
  let activeBystanders = [];

  function pickRandomBystanders(count) {
    const pool = S.BYSTANDER_POOL.slice();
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

  function createBystanderElement(bystander, side) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `path-bystander path-bystander--${side}`;
    btn.style.setProperty('--nudge-y', `${bystander.nudgeY || 0}px`);
    btn.style.setProperty('--tilt', `${bystander.tilt || 0}deg`);
    btn.setAttribute('aria-label', bystander.alt);
    btn.innerHTML = `<img src="${bystander.image}" alt="${bystander.alt}" class="path-bystander__img" loading="lazy" decoding="async">`;
    btn.addEventListener('click', () => {
      S.playMascotChime();
      btn.classList.remove('is-wiggling');
      void btn.offsetWidth;
      btn.classList.add('is-wiggling');
    });
    return btn;
  }

  function renderComingSoonVoice(voice) {
    pathSections.innerHTML = '';
    const mascot = activeBystanders[0] || S.BYSTANDER_POOL[0];
    const card = document.createElement('div');
    card.className = 'coming-soon-card';
    card.innerHTML = `
      <div class="coming-soon-card__mascot-wrap">
        <img src="${mascot.image}" alt="${mascot.alt}" class="coming-soon-card__mascot">
      </div>
      <span class="coming-soon-card__eyebrow">GŁOS: ${voice.name.toUpperCase()}</span>
      <h2 class="coming-soon-card__title">${voice.placeholderTitle || 'Wkrótce...'}</h2>
      <p class="coming-soon-card__text">${voice.placeholderMessage || 'Ta sekcja pojawi się wkrótce.'}</p>
      <a href="${S.buildHomeUrl()}" class="btn-duo btn-duo--secondary" id="btn-coming-soon-back">
        Wróć do wyboru głosu
      </a>
    `;
    pathSections.appendChild(card);
  }

  function renderSections(voice, focusStationId) {
    const completedMap = S.loadCompletedStations();
    const openedMap = S.loadOpenedStations();
    const visibleSections = S.getVisibleSections(voice, openedMap, completedMap);
    const visibleStations = [];
    visibleSections.forEach((sec) => {
      (sec.stations || []).forEach((st) => visibleStations.push({ section: sec, station: st }));
    });

    const doneCount = visibleStations.filter((item) => Boolean(completedMap[item.station.id])).length;
    pathCompletedCount.textContent = `${doneCount}/${visibleStations.length}`;

    const hasHiddenSections = voice.sections.some((s) => !S.isSectionUnlocked(voice, s, openedMap, completedMap));
    let lastVisibleRegularSecId = null;
    visibleSections.forEach((s) => {
      if (!s.unnumbered) lastVisibleRegularSecId = s.id;
    });

    const firstUncompleted = visibleStations.find((item) => !completedMap[item.station.id]);
    const currentStationId = firstUncompleted
      ? firstUncompleted.station.id
      : (visibleStations[0] && visibleStations[0].station.id);

    let totalSlots = 0;
    visibleSections.forEach((sec) => {
      totalSlots += sec.stations.length + (sec.hasMoreComing ? 1 : 0);
    });
    if (hasHiddenSections) totalSlots += 1;
    activeBystanders = pickRandomBystanders(Math.max(2, totalSlots));

    const stageWidth = Math.min((pathScroll.clientWidth - 32) || (global.innerWidth - 32), 440);
    const amplitude = Math.max(54, Math.min(84, stageWidth * 0.19));

    pathSections.innerHTML = '';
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

        const isDone = Boolean(completedMap[station.id]);
        const earnedStars = S.getStationStars(station.id, completedMap);
        const isCurrent = station.id === currentStationId;

        const nodeWrap = document.createElement('div');
        nodeWrap.className = 'lesson-node-wrap';
        if (isBranchNode) nodeWrap.dataset.branchAnchor = 'true';
        else nodeWrap.dataset.trailAnchor = 'true';

        if (isCurrent) {
          const bubble = document.createElement('span');
          bubble.className = 'lesson-start-bubble';
          bubble.textContent = isDone ? 'POWTÓRZ' : 'START';
          nodeWrap.appendChild(bubble);
        }

        const link = document.createElement('a');
        link.href = S.buildExerciseUrl(activeVoiceId, station.id);
        link.className = 'lesson-node-btn';
        if (isDone) link.classList.add('lesson-node-btn--done');
        if (isCurrent) link.classList.add('lesson-node-btn--current');
        link.setAttribute('aria-label', `${station.code ? station.code + ': ' : ''}${station.title}`);

        link.innerHTML = isDone
          ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>`
          : `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6z"/></svg>`;

        nodeWrap.appendChild(link);

        if (station.badge === 'turtle') {
          const b = document.createElement('span');
          b.className = 'station-turtle-badge';
          b.title = 'Wolne tempo';
          b.setAttribute('aria-label', 'Wolne tempo');
          b.innerHTML = TURTLE_SVG;
          nodeWrap.appendChild(b);
        } else if (station.badge === 'rabbit') {
          const b = document.createElement('span');
          b.className = 'station-rabbit-badge';
          b.title = 'Szybsze tempo';
          b.setAttribute('aria-label', 'Szybsze tempo');
          b.innerHTML = RABBIT_SVG;
          nodeWrap.appendChild(b);
        } else if (station.badge === 'metronome') {
          const b = document.createElement('span');
          b.className = 'station-metronome-badge';
          b.title = 'Dwa tempa (50 / 80 BPM)';
          b.setAttribute('aria-label', 'Dwa tempa');
          b.innerHTML = METRONOME_SVG;
          nodeWrap.appendChild(b);
        } else if (station.badge === 'focus') {
          const b = document.createElement('span');
          b.className = 'station-focus-badge';
          b.title = 'Ćwiczenie szczegółowe';
          b.setAttribute('aria-label', 'Ćwiczenie szczegółowe');
          b.innerHTML = FOCUS_SVG;
          nodeWrap.appendChild(b);
        } else if (station.badge === 'sparkle') {
          const b = document.createElement('span');
          b.className = 'station-sparkle-badge';
          b.title = 'Wprowadzenie motywacyjne';
          b.setAttribute('aria-label', 'Wprowadzenie motywacyjne');
          b.innerHTML = SPARKLE_SVG;
          nodeWrap.appendChild(b);
        }

        stationWrap.appendChild(nodeWrap);

        const caption = document.createElement('div');
        caption.className = 'lesson-node-caption';
        const codeMarkup = station.code ? `<span class="lesson-node-caption__code">${station.code}</span>` : '';
        const starsMarkup = earnedStars > 0
          ? `<span class="station-earned-stars" aria-label="${earnedStars} z 3 gwiazdek">${STAR_SVG.repeat(earnedStars)}</span>`
          : '';
        caption.innerHTML = `${codeMarkup}<span class="lesson-node-caption__title">${station.title}</span>${starsMarkup}`;
        stationWrap.appendChild(caption);
        return stationWrap;
      }

      if (Array.isArray(section.branches) && section.branches.length >= 2) {
        stage.classList.add('path-stage--branched');
        nodesHost.classList.add('path-nodes--branched');

        const preBranchStations = section.stations.filter((st) => !st.branch);
        preBranchStations.forEach((station) => {
          const row = document.createElement('div');
          row.className = 'path-row path-row--prebranch';
          const stationWrap = buildStationCard(station, false);
          stationWrap.style.setProperty('--offset-x', '0px');
          row.appendChild(stationWrap);
          nodesHost.appendChild(row);
        });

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
          </svg>`;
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

          section.stations.filter((st) => st.branch === branch.id).forEach((station) => {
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

          const bystander = activeBystanders[bystanderCursor++];
          if (bystander) {
            row.appendChild(createBystanderElement(bystander, dir < 0 ? 'right' : 'left'));
          }
          nodesHost.appendChild(row);
        });
      }

      const showProgressivePlaceholder = hasHiddenSections && section.id === lastVisibleRegularSecId;
      if (section.hasMoreComing || showProgressivePlaceholder) {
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
        if (isBranched) nodeWrap.dataset.forkMerge = 'true';
        else nodeWrap.dataset.trailAnchor = 'true';
        nodeWrap.dataset.trailTail = 'true';
        nodeWrap.innerHTML = `<div class="upcoming-node" aria-hidden="true"><span class="upcoming-node__dots"><span></span><span></span><span></span></span></div>`;
        upcomingWrap.appendChild(nodeWrap);

        const caption = document.createElement('div');
        caption.className = 'lesson-node-caption lesson-node-caption--upcoming';
        caption.innerHTML = showProgressivePlaceholder
          ? `<span class="lesson-node-caption__title">Kolejne sekcje...</span><span class="lesson-node-caption__meta">Otwórz ćwiczenie powyżej, aby odkryć dalej</span>`
          : `<span class="lesson-node-caption__title">Więcej wkrótce...</span><span class="lesson-node-caption__meta">Kolejne ćwiczenia w drodze</span>`;
        upcomingWrap.appendChild(caption);

        const trailDots = document.createElement('div');
        trailDots.className = 'upcoming-trail-dots';
        trailDots.setAttribute('aria-hidden', 'true');
        trailDots.innerHTML = '<span></span><span></span><span></span>';
        upcomingWrap.appendChild(trailDots);

        row.appendChild(upcomingWrap);

        if (!isBranched) {
          const nextBystander = activeBystanders[bystanderCursor++];
          if (nextBystander) {
            row.appendChild(createBystanderElement(nextBystander, dir < 0 ? 'right' : 'left'));
          }
        }
        nodesHost.appendChild(row);
      }

      sectionEl.appendChild(stage);
      pathSections.appendChild(sectionEl);
    });

    if (focusStationId) {
      const targetEl = pathSections.querySelector(`[data-station-id="${CSS.escape(focusStationId)}"]`);
      if (targetEl) {
        const scrollRect = pathScroll.getBoundingClientRect();
        const targetRect = targetEl.getBoundingClientRect();
        const targetTopInScroll = (targetRect.top - scrollRect.top) + pathScroll.scrollTop;
        const desiredOffset = Math.max(140, pathScroll.clientHeight * 0.42);
        pathScroll.scrollTop = Math.max(0, targetTopInScroll - desiredOffset);
      }
    }

    requestAnimationFrame(() => requestAnimationFrame(drawAllSectionTrails));
  }

  function drawAllSectionTrails() {
    const stages = pathSections.querySelectorAll('.path-stage');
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
        const outerPaths = branchPaths.map((pd) => `<path d="${pd}" fill="none" stroke="#E2E8F0" stroke-width="14" stroke-linecap="round"/>`).join('');
        const innerPaths = branchPaths.map((pd) => `<path d="${pd}" fill="none" stroke="#CBD5E1" stroke-width="4" stroke-dasharray="10 12" stroke-linecap="round"/>`).join('');

        trailSvg.setAttribute('viewBox', `0 0 ${stageRect.width} ${stageRect.height}`);
        trailSvg.setAttribute('width', String(stageRect.width));
        trailSvg.setAttribute('height', String(stageRect.height));
        trailSvg.innerHTML = `${outerPaths}${innerPaths}${tailMarkup}`;
        return;
      }

      const anchors = Array.from(nodesHost.querySelectorAll('[data-trail-anchor="true"]'));
      if (anchors.length < 2) {
        trailSvg.innerHTML = '';
        return;
      }

      const points = anchors.map(centerPoint);
      const pathD = buildSmoothPath(points);
      const tailMarkup = buildTailMarkup(points[points.length - 1]);

      trailSvg.setAttribute('viewBox', `0 0 ${stageRect.width} ${stageRect.height}`);
      trailSvg.setAttribute('width', String(stageRect.width));
      trailSvg.setAttribute('height', String(stageRect.height));
      trailSvg.innerHTML = `
        <path d="${pathD}" fill="none" stroke="#E2E8F0" stroke-width="14" stroke-linecap="round"/>
        <path d="${pathD}" fill="none" stroke="#CBD5E1" stroke-width="4" stroke-dasharray="10 12" stroke-linecap="round"/>
        ${tailMarkup}
      `;
    });
  }

  async function loadAndRender() {
    const params = new URLSearchParams(global.location.search);
    const rawVoice = (params.get('voice') || 'alt').toLowerCase();
    activeVoiceId = rawVoice === 'sop' ? 'sopran' : rawVoice;
    const focusStationId = params.get('focus') || null;

    if (btnBackVoices) btnBackVoices.href = S.buildHomeUrl();

    try {
      activeVoice = await S.loadVoiceData(activeVoiceId);
    } catch (_) {
      global.location.replace(S.buildHomeUrl());
      return;
    }

    document.title = `${activeVoice.name} — Próba Chóru`;
    appEl.classList.remove('theme-alt', 'theme-sopran', 'theme-kontralt', 'theme-bas', 'theme-solo');
    if (activeVoice.themeClass) appEl.classList.add(activeVoice.themeClass);
    pathVoiceTitle.textContent = activeVoice.name;

    if (activeVoice.comingSoon) {
      if (pathHeaderStat) pathHeaderStat.hidden = true;
      activeBystanders = pickRandomBystanders(1);
      renderComingSoonVoice(activeVoice);
      return;
    }

    if (pathHeaderStat) pathHeaderStat.hidden = false;
    renderSections(activeVoice, focusStationId);
  }

  function init() {
    const streak = S.initStreakModal([document.getElementById('streak-pill-path')]);
    loadAndRender();

    let resizeTimer = null;
    global.addEventListener('resize', () => {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (activeVoice && !activeVoice.comingSoon) drawAllSectionTrails();
      }, 120);
    });

    // Re-draw trails when content-visibility sections enter viewport on scroll
    let scrollTimer = null;
    if (pathScroll) {
      pathScroll.addEventListener('scroll', () => {
        if (scrollTimer) return;
        scrollTimer = setTimeout(() => {
          scrollTimer = null;
          drawAllSectionTrails();
        }, 160);
      }, { passive: true });
    }

    // Refresh completed stars & unlocked sections when returning from exercise via Back/bfcache
    global.addEventListener('pageshow', (e) => {
      if (e.persisted && activeVoice) {
        streak.updatePills();
        if (!activeVoice.comingSoon) renderSections(activeVoice, null);
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
