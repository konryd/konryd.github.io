(function (global) {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const SCORE_URL = './data/scores/all.json';
  const STEP_TO_DIATONIC = { C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6 };
  const STEP_TO_SEMITONE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

  const PHONE_BREAKPOINT_PX = 680;
  const COUNT_IN_MEASURES = 2; // 4 beats count-in before M1
  const TEMPO_OPTIONS = [40, 50, 60, 70, 80, 90, 100];

  function isPhoneLayout() {
    return global.innerWidth < PHONE_BREAKPOINT_PX;
  }

  function getMeasuresPerPage() {
    return isPhoneLayout() ? 2 : 4;
  }

  function buildConductorPages(measures, perPage) {
    const pages = [];
    for (let i = 0; i < measures.length; i += perPage) {
      const slice = measures.slice(i, i + perPage);
      pages.push({
        index: pages.length,
        measures: slice,
        startBeat: slice[0].startBeat,
        endBeat: slice[slice.length - 1].endBeat,
        firstSeq: slice[0].seqNumber,
        lastSeq: slice[slice.length - 1].seqNumber
      });
    }
    return pages;
  }

  const SECTIONS_META = [
    { id: 'A', label: 'A', seqMeasure: 1, title: 'Solo 1' },
    { id: 'B', label: 'B', seqMeasure: 9, title: 'Solo 1 + 2' },
    { id: 'C', label: 'C', seqMeasure: 17, title: 'Alt' },
    { id: 'D', label: 'D', seqMeasure: 25, title: 'Alt + Sopran' },
    { id: 'E', label: 'E', seqMeasure: 33, title: '+ Kontralt' },
    { id: 'F', label: 'F', seqMeasure: 41, title: 'Soliści' },
    { id: 'G', label: 'G', seqMeasure: 49, title: 'Pasaż' },
    { id: 'H', label: 'H', seqMeasure: 57, title: 'H (divisi)' },
    { id: 'I', label: 'I', seqMeasure: 73, title: 'Flip your wings' },
    { id: 'J', label: 'J', seqMeasure: 81, title: 'You can do it' },
    { id: 'K', label: 'K', seqMeasure: 89, title: 'Like a bird' },
    { id: 'L', label: 'L', seqMeasure: 97, title: 'Du we du' },
    { id: 'L2', label: 'L2', seqMeasure: 105, title: 'Powtórka L' },
    { id: 'M', label: 'M', seqMeasure: 113, title: 'M (a-moll)' },
    { id: 'N', label: 'N', seqMeasure: 121, title: 'N (To feel)' },
    { id: 'O', label: 'O', seqMeasure: 129, title: 'O (+ Kontralt)' },
    { id: 'P', label: 'P', seqMeasure: 137, title: 'P (To feel…)' },
    { id: 'Q', label: 'Q', seqMeasure: 145, title: 'Q (Spread…)' },
    { id: 'R', label: 'R', seqMeasure: 151, title: 'R (Finał!)' }
  ];

  // Stave definitions (top to bottom)
  const STAVE_DEFS = [
    { id: 'solo', label: 'Soliści', shortLabel: 'Sol.', color: '#EA580C', bgTint: '#FFF7ED', clefOctaveChange: 0 },
    { id: 'sop', label: 'Sopran', shortLabel: 'Sop.', color: '#0284C7', bgTint: '#F0F9FF', clefOctaveChange: 0 },
    { id: 'alt', label: 'Alt', shortLabel: 'Alt', color: '#E11D48', bgTint: '#FFF1F2', clefOctaveChange: 0 },
    { id: 'kontralt', label: 'Kontralt', shortLabel: 'Kon.', color: '#7E22CE', bgTint: '#FAF5FF', clefOctaveChange: -1 }
  ];

  // Mixer channels (5 faders: Soloists combined, Sopran 1, Sopran 2, Alt, Kontralt)
  const MIXER_CHANNELS = [
    { id: 'solo', label: 'Soliści', color: '#EA580C', defaultVol: 0.85 },
    { id: 'sop1', label: 'Sopran 1', color: '#0284C7', defaultVol: 0.85 },
    { id: 'sop2', label: 'Sopran 2', color: '#38BDF8', defaultVol: 0.85 },
    { id: 'alt', label: 'Alt', color: '#E11D48', defaultVol: 0.85 },
    { id: 'kontralt', label: 'Kontralt', color: '#7E22CE', defaultVol: 0.85 }
  ];

  function svgEl(tag, attrs, textContent) {
    const el = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      Object.keys(attrs).forEach((k) => el.setAttribute(k, String(attrs[k])));
    }
    if (textContent !== undefined && textContent !== null) {
      el.textContent = textContent;
    }
    return el;
  }

  function getText(parent, selector) {
    const el = parent.querySelector(selector);
    return el ? (el.textContent || '').trim() : '';
  }

  function pitchToMidi(step, alter, octave) {
    return (octave + 1) * 12 + (STEP_TO_SEMITONE[step] || 0) + (alter || 0);
  }

  function midiToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  function pitchToStaffStep(step, octave, clefOctaveChange) {
    const displayedOct = octave - (clefOctaveChange || 0);
    const diatonic = displayedOct * 7 + (STEP_TO_DIATONIC[step] || 0);
    return diatonic - (4 * 7 + STEP_TO_DIATONIC.E); // E4 = 0
  }

  function normalizeLyric(text) {
    if (!text) return '';
    let t = text.replace(/`/g, '\u2019');
    if (t === 'bot,') return 'bor,';
    if (t === 'shou') return 'you';
    if (t === 'goi') return 'go';
    if (t === 'winds') return 'wings';
    if (t === 'Lika') return 'Like';
    return t;
  }

  // ==================== PARSE FULL CONDUCTOR SCORE (PRE-COMPILED JSON) ====================
  function parsePartMeasures(scoreJson, partId, clefOctaveChange) {
    const partMeasures = scoreJson && scoreJson.parts && scoreJson.parts[partId];
    if (!Array.isArray(partMeasures)) return new Map();

    const map = new Map();
    let divisions = 4;
    let beatsPerMeasure = 2;
    let beatType = 4;
    let keyFifths = -1;

    partMeasures.forEach((mObj) => {
      const mNum = mObj.n;
      if (typeof mNum !== 'number' || Number.isNaN(mNum)) return;

      const attrs = mObj.a;
      if (attrs) {
        if (attrs.div) divisions = attrs.div;
        if (typeof attrs.kf === 'number') keyFifths = attrs.kf;
        if (attrs.b) beatsPerMeasure = attrs.b;
        if (attrs.bt) beatType = attrs.bt;
      }

      const rehearsal = mObj.r || null;

      // Group chord notes together with their anchor note
      const events = [];
      let beatCursor = 0;

      (mObj.notes || []).forEach((nObj) => {
        const isChord = Boolean(nObj.c);
        const isRest = Boolean(nObj.r);
        const duration = typeof nObj.d === 'number' ? nObj.d : divisions * beatsPerMeasure;
        const durationBeats = duration / divisions;
        const type = nObj.ty || (isRest ? 'whole' : 'quarter');
        const dots = nObj.dt || 0;
        const accidental = nObj.ac || null;
        const isShout = !isRest && Boolean(nObj.sh);
        const ties = Array.isArray(nObj.ti) ? nObj.ti.slice() : [];
        const slurs = Array.isArray(nObj.sl) ? nObj.sl.slice() : [];
        const beams = nObj.bm ? Object.assign({}, nObj.bm) : {};

        let pitch = null;
        if (!isRest && Array.isArray(nObj.p)) {
          const step = nObj.p[0] || 'G';
          const alter = nObj.p[1] || 0;
          const octave = nObj.p[2] || 4;
          pitch = {
            step,
            alter,
            octave,
            midi: pitchToMidi(step, alter, octave),
            staffStep: pitchToStaffStep(step, octave, clefOctaveChange)
          };
        }

        let lyric = null;
        if (Array.isArray(nObj.ly) && nObj.ly[0]) {
          const txt = normalizeLyric(nObj.ly[0]);
          const syllabic = nObj.ly[1] || 'single';
          if (txt) lyric = { text: txt, syllabic };
        }

        if (isChord && events.length > 0 && pitch) {
          const prev = events[events.length - 1];
          prev.pitches.push(Object.assign({}, pitch, { accidental }));
          prev.pitches.sort((a, b) => a.midi - b.midi);
          return;
        }

        events.push({
          isRest,
          isShout,
          pitches: pitch ? [Object.assign({}, pitch, { accidental })] : [],
          durationBeats,
          offsetBeats: beatCursor,
          type,
          dots,
          ties,
          slurs,
          beams,
          lyric
        });
        beatCursor += durationBeats;
      });

      const hasSounding = events.some((ev) => !ev.isRest && ev.pitches.length > 0);
      map.set(mNum, {
        origNumber: mNum,
        beatsPerMeasure,
        beatType,
        keyFifths,
        rehearsal,
        hasSounding,
        events
      });
    });

    return map;
  }

  function cloneMeasureEvents(events, startBeat) {
    return events.map((ev) => ({
      isRest: ev.isRest,
      isShout: Boolean(ev.isShout),
      pitches: ev.pitches.map((p) => Object.assign({}, p)),
      durationBeats: ev.durationBeats,
      offsetBeats: ev.offsetBeats,
      startBeat: startBeat + ev.offsetBeats,
      endBeat: startBeat + ev.offsetBeats + ev.durationBeats,
      type: ev.type,
      dots: ev.dots,
      ties: ev.ties.slice(),
      slurs: ev.slurs.slice(),
      beams: Object.assign({}, ev.beams),
      lyric: ev.lyric ? Object.assign({}, ev.lyric) : null
    }));
  }

  function computeRestSpans(measures, getHasSounding, getEvents) {
    const spans = [];
    let restStart = null;
    let restStartSeq = null;
    measures.forEach((m) => {
      const evs = getEvents(m);
      if (!getHasSounding(m)) {
        if (restStart === null) {
          restStart = m.startBeat;
          restStartSeq = m.seqNumber;
        }
        return;
      }
      evs.forEach((ev) => {
        if (ev.isRest) {
          if (restStart === null) {
            restStart = ev.startBeat;
            restStartSeq = m.seqNumber;
          }
        } else {
          if (restStart !== null) {
            const len = ev.startBeat - restStart;
            if (len >= 4 - 0.001) {
              spans.push({
                startBeat: restStart,
                entryBeat: ev.startBeat,
                startSeq: restStartSeq,
                entrySeq: m.seqNumber
              });
            }
            restStart = null;
            restStartSeq = null;
          }
        }
      });
    });
    return spans;
  }

  async function loadConductorScore() {
    const res = await fetch(SCORE_URL);
    if (!res.ok) throw new Error(`Nie udało się załadować partytury (${res.status})`);
    const scoreJson = await res.json();
    if (!scoreJson || !scoreJson.parts) {
      throw new Error('Błąd odczytu skompilowanej partytury.');
    }

    const p1 = parsePartMeasures(scoreJson, 'P1', 0);
    const p2 = parsePartMeasures(scoreJson, 'P2', 0);
    const p3 = parsePartMeasures(scoreJson, 'P3', 0);
    const p4 = parsePartMeasures(scoreJson, 'P4', 0);
    const p5 = parsePartMeasures(scoreJson, 'P5', -1); // Kontralt rendered in G 8vb clef

    // Build chronological sequence:
    // M1..M104 (A..L 1st volta) + M97..M103 + M105 (L repeat + 2nd volta) + M106..M152 (M..R finale) (159 measures)
    const seqOrigNumbers = [];
    for (let m = 1; m <= 104; m++) seqOrigNumbers.push({ orig: m, isRepeat: false });
    for (let m = 97; m <= 103; m++) seqOrigNumbers.push({ orig: m, isRepeat: true });
    seqOrigNumbers.push({ orig: 105, isRepeat: true });
    for (let m = 106; m <= 152; m++) seqOrigNumbers.push({ orig: m, isRepeat: false });

    function trimEventsAfterOffset(events, measureStartBeat, maxOffset, totalBeats) {
      const kept = events.filter((ev) => ev.offsetBeats < maxOffset - 0.001);
      const padStart = maxOffset;
      const padDur = Math.max(0, totalBeats - padStart);
      if (padDur > 0.001) {
        kept.push({
          isRest: true,
          offsetBeats: padStart,
          startBeat: measureStartBeat + padStart,
          durationBeats: padDur,
          type: padDur >= 1.0 ? 'quarter' : 'eighth',
          dots: 0,
          pitches: [],
          stem: 'up',
          beams: {},
          ties: [],
          slurs: [],
          lyric: null
        });
      }
      return kept;
    }

    const countInBeats = COUNT_IN_MEASURES * 2;
    let beatCursor = countInBeats;
    const measures = [];

    seqOrigNumbers.forEach((item, idx) => {
      const seqNumber = idx + 1;
      const m1 = p1.get(item.orig);
      const m2 = p2.get(item.orig);
      const m3 = p3.get(item.orig);
      const m4 = p4.get(item.orig);
      const m5 = p5.get(item.orig);
      const beats = (m1 && m1.beatsPerMeasure) || 2;
      const keyFifths = (m1 && typeof m1.keyFifths === 'number') ? m1.keyFifths : -1;
      let rehearsal = m1 ? m1.rehearsal : null;
      if (item.isRepeat && item.orig === 97) rehearsal = 'L2';
      if (item.clearRehearsal) rehearsal = null;

      const startBeat = beatCursor;
      const endBeat = beatCursor + beats;
      beatCursor = endBeat;

      let s1Events = m1 ? cloneMeasureEvents(m1.events, startBeat) : [];
      let s2Events = m2 ? cloneMeasureEvents(m2.events, startBeat) : [];
      let sopEvents = m3 ? cloneMeasureEvents(m3.events, startBeat) : [];
      let altEvents = m4 ? cloneMeasureEvents(m4.events, startBeat) : [];
      let konEvents = m5 ? cloneMeasureEvents(m5.events, startBeat) : [];

      if (typeof item.endBeatLimit === 'number') {
        s1Events = trimEventsAfterOffset(s1Events, startBeat, item.endBeatLimit, beats);
        s2Events = trimEventsAfterOffset(s2Events, startBeat, item.endBeatLimit, beats);
        sopEvents = trimEventsAfterOffset(sopEvents, startBeat, item.endBeatLimit, beats);
        altEvents = trimEventsAfterOffset(altEvents, startBeat, item.endBeatLimit, beats);
        konEvents = trimEventsAfterOffset(konEvents, startBeat, item.endBeatLimit, beats);
      }

      // Combined soloists visual stave:
      // - If P2 has sounding notes (e.g. M8..M16, M41..M44), P2 is primary (with its lyrics under the stave)
      //   and P1 (e.g. M9..M16 "Go, go, go!") is shown as secondary ghost voice with optional parenthesized cue.
      // - Otherwise P1 is primary (M1..M7, M45..M48).
      const p1Active = Boolean(m1 && m1.hasSounding);
      const p2Active = Boolean(m2 && m2.hasSounding);
      let soloPrimary = s1Events;
      let soloSecondary = [];
      let soloHasSounding = p1Active || p2Active;
      let soloSecondaryCue = null;

      if (p2Active && p1Active) {
        // M8: P1 sings beat 0..1.5, P2 enters beat 1.5 ("And the") -> show P1 primary + P2 pickup
        if (item.orig === 8) {
          soloPrimary = s1Events;
          soloSecondary = s2Events.filter((e) => !e.isRest);
        } else {
          // M9..M16: P2 is busy melody, P1 sings ("Go, go, go! Tell them...")
          soloPrimary = s2Events;
          soloSecondary = s1Events.filter((e) => !e.isRest);
          if (item.orig === 9) soloSecondaryCue = '(Solo 1: Go, go, go!)';
          else if (item.orig === 13) soloSecondaryCue = '(Tell them ev’rything…)';
        }
      } else if (p2Active) {
        soloPrimary = s2Events;
      } else {
        soloPrimary = s1Events;
      }

      measures.push({
        seqNumber,
        origNumber: item.orig,
        isRepeat: item.isRepeat,
        beatsPerMeasure: beats,
        keyFifths,
        rehearsal,
        startBeat,
        endBeat,
        staves: {
          solo: {
            hasSounding: soloHasSounding,
            primary: soloPrimary,
            secondary: soloSecondary,
            secondaryCue: soloSecondaryCue,
            audioP1: s1Events,
            audioP2: s2Events
          },
          sop: {
            hasSounding: Boolean(m3 && m3.hasSounding),
            primary: sopEvents
          },
          alt: {
            hasSounding: Boolean(m4 && m4.hasSounding),
            primary: altEvents
          },
          kontralt: {
            hasSounding: Boolean(m5 && m5.hasSounding),
            primary: konEvents
          }
        }
      });
    });

    // Compute per-stave rest spans (>= 4 beats before an entrance)
    const restSpansByStave = {
      solo: computeRestSpans(measures, (m) => m.staves.solo.hasSounding, (m) => {
        // Combine P1 and P2 rest checks by checking if either sounds
        if (!m.staves.solo.hasSounding) return [{ isRest: true, startBeat: m.startBeat }];
        return m.staves.solo.primary;
      }),
      sop: computeRestSpans(measures, (m) => m.staves.sop.hasSounding, (m) => m.staves.sop.primary),
      alt: computeRestSpans(measures, (m) => m.staves.alt.hasSounding, (m) => m.staves.alt.primary),
      kontralt: computeRestSpans(measures, (m) => m.staves.kontralt.hasSounding, (m) => m.staves.kontralt.primary)
    };

    // Build audio note schedule across the 5 mixer channels with smooth legato across slurs
    const rawStreams = {
      solo1: [],
      solo2: [],
      sop1: [],
      sop2: [],
      alt: [],
      kontralt: []
    };

    function pushRawOrExtendTie(stream, ev, midi, gainMul) {
      if (ev.ties.includes('stop')) {
        if (stream.length) {
          stream[stream.length - 1].durationBeats += ev.durationBeats;
        }
        return;
      }
      stream.push({
        startBeat: ev.startBeat,
        durationBeats: ev.durationBeats,
        midi,
        gainMul,
        isShout: Boolean(ev.isShout),
        slurs: ev.slurs || []
      });
    }

    measures.forEach((m) => {
      m.staves.solo.audioP1.forEach((ev) => {
        if (ev.isRest || !ev.pitches.length) return;
        pushRawOrExtendTie(rawStreams.solo1, ev, ev.pitches[0].midi, 1.0);
      });
      m.staves.solo.audioP2.forEach((ev) => {
        if (ev.isRest || !ev.pitches.length) return;
        pushRawOrExtendTie(rawStreams.solo2, ev, ev.pitches[0].midi, 1.0);
      });

      // Soprano -> split cleanly between 'sop1' (top) and 'sop2' (bottom)
      m.staves.sop.primary.forEach((ev) => {
        if (ev.isRest || !ev.pitches.length) return;
        if (ev.pitches.length >= 2) {
          const lowP = ev.pitches[0];
          const highP = ev.pitches[ev.pitches.length - 1];
          pushRawOrExtendTie(rawStreams.sop2, ev, lowP.midi, 1.0);
          pushRawOrExtendTie(rawStreams.sop1, ev, highP.midi, 1.0);
        } else {
          const p = ev.pitches[0];
          pushRawOrExtendTie(rawStreams.sop1, ev, p.midi, 0.52);
          pushRawOrExtendTie(rawStreams.sop2, ev, p.midi, 0.52);
        }
      });

      m.staves.alt.primary.forEach((ev) => {
        if (ev.isRest || !ev.pitches.length) return;
        pushRawOrExtendTie(rawStreams.alt, ev, ev.pitches[0].midi, 1.0);
      });

      m.staves.kontralt.primary.forEach((ev) => {
        if (ev.isRest || !ev.pitches.length) return;
        pushRawOrExtendTie(rawStreams.kontralt, ev, ev.pitches[0].midi, 1.0);
      });
    });

    const audioNotes = [];
    function pushLegatoStream(channel, list) {
      for (let i = 0; i < list.length; i++) {
        const cur = list[i];
        if (cur.slurs.includes('start')) {
          let stopIdx = -1;
          for (let j = i + 1; j < Math.min(list.length, i + 7); j++) {
            if (list[j].slurs.includes('stop')) {
              stopIdx = j;
              break;
            }
            if (list[j].slurs.includes('start')) break;
          }
          if (stopIdx > i) {
            const steps = [];
            let totalDur = 0;
            for (let k = i; k <= stopIdx; k++) {
              steps.push({ midi: list[k].midi, durationBeats: list[k].durationBeats });
              totalDur += list[k].durationBeats;
            }
            audioNotes.push({
              channel,
              startBeat: cur.startBeat,
              durationBeats: totalDur,
              midi: cur.midi,
              gainMul: cur.gainMul,
              slurSteps: steps
            });
            i = stopIdx;
            continue;
          }
        }
        audioNotes.push({
          channel,
          startBeat: cur.startBeat,
          durationBeats: cur.durationBeats,
          midi: cur.midi,
          gainMul: cur.gainMul,
          isShout: Boolean(cur.isShout),
          slurSteps: null
        });
      }
    }

    pushLegatoStream('solo', rawStreams.solo1);
    pushLegatoStream('solo', rawStreams.solo2);
    pushLegatoStream('sop1', rawStreams.sop1);
    pushLegatoStream('sop2', rawStreams.sop2);
    pushLegatoStream('alt', rawStreams.alt);
    pushLegatoStream('kontralt', rawStreams.kontralt);

    audioNotes.sort((a, b) => a.startBeat - b.startBeat);

    // Slice into half-pages (4 bars on tablet, 2 bars on phone)
    const pages = buildConductorPages(measures, getMeasuresPerPage());

    return {
      measures,
      pages,
      countInBeats,
      totalBeats: beatCursor,
      restSpansByStave,
      audioNotes
    };
  }

  // ==================== 4-STAVE HALF-PAGE SVG RENDERER ====================
  function drawKeySigCompact(group, startX, staffTopY, stepPx, fifths) {
    const flatSteps = [4, 7, 3, 6, 2, 5, 1];
    const sharpSteps = [8, 5, 9, 6, 3, 7, 4];
    const count = Math.min(Math.abs(fifths || 0), 7);
    const isFlat = fifths < 0;
    const steps = isFlat ? flatSteps : sharpSteps;
    const sym = isFlat ? '♭' : '♯';
    const bottomY = staffTopY + 8 * stepPx;
    for (let i = 0; i < count; i++) {
      const y = bottomY - steps[i] * stepPx + (isFlat ? 4 : 4.5);
      group.appendChild(svgEl('text', {
        x: startX + i * 7.2,
        y,
        'font-size': 15,
        'font-weight': '700',
        fill: '#334155'
      }, sym));
    }
    return count * 7.2;
  }

  function drawConductorTrebleClef(group, x, staffTopY, stepPx, clefOctaveChange) {
    // Authentic calligraphic vector G-clef anchored mathematically to the 5 staff lines:
    // Design coords (1 space = 11.5u): y=16 (F5 top), y=50.5 (G4 spiral center), y=62 (E4 bottom).
    // Top apex at y=1.5 reaches ~1.26 spaces ABOVE the 5 lines; tail hook reaches ~1.15 spaces below.
    const scale = (2 * stepPx) / 11.5;
    const tx = x;
    const ty = staffTopY - 16 * scale;
    const g = svgEl('g', {
      transform: `translate(${tx.toFixed(2)} ${ty.toFixed(2)}) scale(${scale.toFixed(4)})`,
      class: 'conductor-clef'
    });

    // Main G-clef sweep + spiral + central spine + bottom tail hook
    g.appendChild(svgEl('path', {
      d: 'M 13.4 54.4 C 9.4 53.0 8.8 46.2 13.8 44.0 C 19.6 41.6 24.4 46.8 23.8 53.6 C 23.2 60.4 17.6 63.4 11.4 61.8 C 3.8 59.8 2.2 50.8 5.8 43.0 C 9.6 34.8 18.8 27.6 19.8 16.2 C 20.6 7.4 18.4 1.6 15.8 1.6 C 12.8 1.6 10.8 8.0 12.0 17.4 C 13.4 29.0 15.6 48.0 17.0 66.8 C 17.6 73.0 13.4 75.8 9.6 74.0 C 7.5 73.0 6.9 70.6 8.3 68.8',
      fill: 'none',
      stroke: '#334155',
      'stroke-width': 2.55,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round'
    }));

    // Subtle calligraphic weight accent on upper-right teardrop & lower-right belly
    g.appendChild(svgEl('path', {
      d: 'M 16.0 1.8 C 19.2 2.2 21.2 8.2 20.1 16.8 C 19.1 24.4 14.0 30.8 10.0 36.2 C 14.8 29.4 18.4 23.2 18.9 16.2 C 19.5 8.8 17.8 3.2 15.6 2.0 Z',
      fill: '#334155'
    }));
    g.appendChild(svgEl('path', {
      d: 'M 14.2 43.2 C 20.4 41.4 25.4 46.6 24.6 54.0 C 24.0 59.4 20.0 62.6 14.8 62.6 C 19.2 61.6 22.4 58.6 22.8 53.6 C 23.4 47.6 19.4 43.4 14.2 43.2 Z',
      fill: '#334155'
    }));

    // Crisp terminal dot inside the bottom curl
    g.appendChild(svgEl('circle', {
      cx: 9.5,
      cy: 70.0,
      r: 2.75,
      fill: '#334155'
    }));

    group.appendChild(g);

    if (clefOctaveChange === -1) {
      group.appendChild(svgEl('text', {
        x: x + 13 * scale,
        y: staffTopY + 8 * stepPx + 20,
        'font-size': 10.5,
        'font-weight': '900',
        'font-style': 'italic',
        'text-anchor': 'middle',
        fill: '#334155'
      }, '8'));
    }
  }

  function drawConductorRest(group, x, staffTopY, stepPx, ev) {
    const midY = staffTopY + 4 * stepPx;
    if (ev.type === 'whole' || ev.durationBeats >= 1.99) {
      group.appendChild(svgEl('rect', {
        x: x - 5.5,
        y: staffTopY + 2 * stepPx,
        width: 11,
        height: 4,
        rx: 1,
        fill: '#94A3B8'
      }));
    } else if (ev.type === 'quarter' || ev.durationBeats >= 0.99) {
      group.appendChild(svgEl('path', {
        d: `M ${x - 2} ${midY - 9} L ${x + 3} ${midY - 3} L ${x - 2.5} ${midY + 2} L ${x + 2.5} ${midY + 8}`,
        fill: 'none',
        stroke: '#64748B',
        'stroke-width': 2,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round'
      }));
    } else {
      group.appendChild(svgEl('circle', { cx: x - 1.5, cy: midY - 2, r: 2.1, fill: '#64748B' }));
      group.appendChild(svgEl('path', {
        d: `M ${x - 1.5} ${midY - 2} Q ${x + 3.5} ${midY - 2}, ${x + 3.5} ${midY - 5} L ${x - 1} ${midY + 8}`,
        fill: 'none',
        stroke: '#64748B',
        'stroke-width': 1.6,
        'stroke-linecap': 'round'
      }));
    }
  }

  function renderConductorPage(container, score, page, onMeasureClick) {
    container.innerHTML = '';

    const isPhone = page.measures.length <= 2;
    const SVG_W = isPhone ? 540 : 1096;
    const STAVE_STEP = 4.6; // Crisp compact staff height = 36.8px
    const STAVE_HEIGHT = 8 * STAVE_STEP;
    const ROW_PITCH = 90; // Generous space per stave for clef, ledger lines & lyrics
    const TOP_PAD = 24;
    const SVG_H = TOP_PAD + STAVE_DEFS.length * ROW_PITCH + 8;

    const LABEL_W = isPhone ? 46 : 76;
    const HEADER_X = LABEL_W + (isPhone ? 2 : 4);
    const CLEF_W = isPhone ? 29 : 34;
    const firstKey = page.measures[0].keyFifths;
    const KEY_W = Math.abs(firstKey) * 7.2 + (isPhone ? 6 : 8);
    const TIME_W = page.index === 0 ? (isPhone ? 18 : 22) : (isPhone ? 4 : 6);
    const CONTENT_START_X = HEADER_X + CLEF_W + KEY_W + TIME_W;
    const RIGHT_PAD = isPhone ? 10 : 18;
    const CONTENT_W = SVG_W - CONTENT_START_X - RIGHT_PAD;

    // Measure layouts across the 4 bars
    const barW = CONTENT_W / page.measures.length;
    const measureLayouts = page.measures.map((m, idx) => {
      const startX = CONTENT_START_X + idx * barW;
      const endX = startX + barW;
      const prevKey = idx === 0 ? firstKey : page.measures[idx - 1].keyFifths;
      const hasKeyChange = idx > 0 && m.keyFifths !== prevKey;
      const keyPad = hasKeyChange ? Math.abs(m.keyFifths) * 7.2 + 12 : 0;
      const noteOriginX = startX + 16 + keyPad;
      const noteSpanPx = barW - 22 - keyPad;
      return { measure: m, idx, startX, endX, width: barW, hasKeyChange, keyPad, noteOriginX, noteSpanPx };
    });

    const beatToX = (beat) => {
      if (beat <= page.startBeat) return measureLayouts[0].noteOriginX;
      if (beat >= page.endBeat) return measureLayouts[measureLayouts.length - 1].endX;
      for (let i = 0; i < measureLayouts.length; i++) {
        const ml = measureLayouts[i];
        if (beat >= ml.measure.startBeat - 0.001 && beat <= ml.measure.endBeat + 0.001) {
          const frac = Math.min(1, Math.max(0, (beat - ml.measure.startBeat) / ml.measure.beatsPerMeasure));
          return ml.noteOriginX + frac * ml.noteSpanPx;
        }
      }
      return CONTENT_START_X;
    };

    const svg = svgEl('svg', {
      class: 'conductor-page-svg',
      viewBox: `0 0 ${SVG_W} ${SVG_H}`,
      preserveAspectRatio: 'xMidYMid meet'
    });

    const defs = svgEl('defs');
    svg.appendChild(defs);

    // Subtle clickable measure columns behind everything
    measureLayouts.forEach((ml) => {
      const hit = svgEl('rect', {
        x: ml.startX,
        y: TOP_PAD - 16,
        width: ml.width,
        height: STAVE_DEFS.length * ROW_PITCH + 16,
        fill: 'transparent',
        class: 'conductor-measure-hit',
        'data-seq': ml.measure.seqNumber
      });
      hit.addEventListener('click', () => {
        if (typeof onMeasureClick === 'function') {
          onMeasureClick(ml.measure);
        }
      });
      svg.appendChild(hit);
    });

    // Rehearsal circles & measure numbers along the very top
    measureLayouts.forEach((ml) => {
      if (ml.measure.rehearsal) {
        svg.appendChild(svgEl('circle', {
          cx: ml.startX + 10,
          cy: 12,
          r: 10,
          fill: '#FFECEA',
          stroke: '#F46055',
          'stroke-width': 1.8
        }));
        svg.appendChild(svgEl('text', {
          x: ml.startX + 10,
          y: 16,
          'text-anchor': 'middle',
          'font-size': ml.measure.rehearsal.length > 1 ? 10 : 12,
          'font-weight': '900',
          fill: '#D63E34'
        }, ml.measure.rehearsal));
      } else {
        svg.appendChild(svgEl('text', {
          x: ml.startX + 6,
          y: 15,
          'font-size': 10,
          'font-weight': '700',
          fill: '#94A3B8'
        }, String(ml.measure.origNumber)));
      }
    });

    // Left vertical choral system bracket connecting all 4 staves
    const firstStaveTop = TOP_PAD + 14;
    const lastStaveBot = TOP_PAD + (STAVE_DEFS.length - 1) * ROW_PITCH + 14 + STAVE_HEIGHT;
    svg.appendChild(svgEl('line', {
      x1: HEADER_X,
      y1: firstStaveTop,
      x2: HEADER_X,
      y2: lastStaveBot,
      stroke: '#334155',
      'stroke-width': 2.4
    }));

    const staveRowRefs = {};

    STAVE_DEFS.forEach((staveDef, sIdx) => {
      const rowTopY = TOP_PAD + sIdx * ROW_PITCH;
      const staffTopY = rowTopY + 14;
      const staffBotY = staffTopY + STAVE_HEIGHT;
      const lyricY = staffBotY + 24;

      const staveGroup = svgEl('g', {
        class: `conductor-stave conductor-stave--${staveDef.id}`,
        'data-stave': staveDef.id
      });

      // Dynamic per-stave background highlight rect (for live entry ramp on THIS stave only!)
      const rampBgRect = svgEl('rect', {
        x: 2,
        y: rowTopY + 1,
        width: SVG_W - 4,
        height: ROW_PITCH - 4,
        rx: 10,
        fill: staveDef.color,
        opacity: '0',
        class: 'conductor-stave__ramp-bg'
      });
      staveGroup.appendChild(rampBgRect);

      // Left voice label badge + live entry status pill
      const pillPadX = isPhone ? 4 : 6;
      const pillW = LABEL_W - pillPadX * 2;
      const labelPill = svgEl('rect', {
        x: pillPadX,
        y: staffTopY + 3,
        width: pillW,
        height: 28,
        rx: isPhone ? 8 : 9,
        fill: staveDef.bgTint,
        stroke: staveDef.color,
        'stroke-width': 1.5,
        class: 'conductor-stave__pill'
      });
      staveGroup.appendChild(labelPill);

      const labelText = svgEl('text', {
        x: pillPadX + pillW / 2,
        y: staffTopY + 21,
        'text-anchor': 'middle',
        'font-size': isPhone ? 11.5 : 12.5,
        'font-weight': '900',
        fill: staveDef.color,
        class: 'conductor-stave__label'
      }, isPhone ? staveDef.shortLabel : staveDef.label);
      staveGroup.appendChild(labelText);

      const cueSubText = svgEl('text', {
        x: pillPadX + pillW / 2,
        y: staffTopY + 44,
        'text-anchor': 'middle',
        'font-size': isPhone ? 7.8 : 9.5,
        'font-weight': '900',
        fill: staveDef.color,
        opacity: '0',
        class: 'conductor-stave__cue'
      }, '');
      staveGroup.appendChild(cueSubText);

      staveRowRefs[staveDef.id] = {
        group: staveGroup,
        rampBgRect,
        labelPill,
        labelText,
        cueSubText,
        def: staveDef
      };

      // Static rising gradient wash on this stave for any entrance landing inside this page
      const spans = score.restSpansByStave[staveDef.id] || [];
      spans.forEach((sp, spIdx) => {
        const rampStart = Math.max(sp.startBeat, sp.entryBeat - 4);
        if (sp.entryBeat <= page.startBeat || rampStart >= page.endBeat) return;
        const visStart = Math.max(page.startBeat, rampStart);
        const visEnd = Math.min(page.endBeat, sp.entryBeat);
        const x1 = beatToX(visStart);
        const x2 = beatToX(visEnd);
        if (x2 > x1 + 2) {
          const gradId = `c-ramp-${page.index}-${staveDef.id}-${spIdx}`;
          const grad = svgEl('linearGradient', { id: gradId, x1: '0%', y1: '0%', x2: '100%', y2: '0%' });
          grad.appendChild(svgEl('stop', { offset: '0%', 'stop-color': staveDef.color, 'stop-opacity': '0.02' }));
          grad.appendChild(svgEl('stop', { offset: '100%', 'stop-color': staveDef.color, 'stop-opacity': '0.32' }));
          defs.appendChild(grad);
          staveGroup.appendChild(svgEl('rect', {
            x: x1,
            y: staffTopY - 7,
            width: x2 - x1,
            height: STAVE_HEIGHT + 14,
            rx: 5,
            fill: `url(#${gradId})`
          }));
        }
        if (sp.entryBeat >= page.startBeat && sp.entryBeat <= page.endBeat) {
          const ex = beatToX(sp.entryBeat);
          staveGroup.appendChild(svgEl('line', {
            x1: ex,
            y1: staffTopY - 9,
            x2: ex,
            y2: staffBotY + 9,
            stroke: staveDef.color,
            'stroke-width': 2.8,
            'stroke-linecap': 'round'
          }));
          // Small crisp entry tag right above this stave only
          const tagW = 54;
          staveGroup.appendChild(svgEl('rect', {
            x: Math.min(SVG_W - RIGHT_PAD - tagW, Math.max(CONTENT_START_X, ex - 6)),
            y: rowTopY + 1,
            width: tagW,
            height: 14,
            rx: 7,
            fill: staveDef.color
          }));
          staveGroup.appendChild(svgEl('text', {
            x: Math.min(SVG_W - RIGHT_PAD - tagW, Math.max(CONTENT_START_X, ex - 6)) + tagW / 2,
            y: rowTopY + 11,
            'text-anchor': 'middle',
            'font-size': 8.5,
            'font-weight': '900',
            fill: '#FFFFFF'
          }, 'WEJŚCIE!'));
        }
      });

      // 5 staff lines
      for (let i = 0; i < 5; i++) {
        const y = staffTopY + i * 2 * STAVE_STEP;
        staveGroup.appendChild(svgEl('line', {
          x1: HEADER_X,
          y1: y,
          x2: SVG_W - RIGHT_PAD,
          y2: y,
          stroke: '#94A3B8',
          'stroke-width': 1
        }));
      }

      // Engraved vector treble clef (with 8vb for Kontralt), spanning cleanly above F5 & below E4
      drawConductorTrebleClef(staveGroup, HEADER_X + 2, staffTopY, STAVE_STEP, staveDef.clefOctaveChange);

      drawKeySigCompact(staveGroup, HEADER_X + CLEF_W, staffTopY, STAVE_STEP, firstKey);

      if (page.index === 0) {
        const tx = HEADER_X + CLEF_W + KEY_W + 7;
        staveGroup.appendChild(svgEl('text', {
          x: tx, y: staffTopY + 16, 'font-size': 18, 'font-weight': '900', 'text-anchor': 'middle', fill: '#1F2937'
        }, '2'));
        staveGroup.appendChild(svgEl('text', {
          x: tx, y: staffTopY + 34, 'font-size': 18, 'font-weight': '900', 'text-anchor': 'middle', fill: '#1F2937'
        }, '4'));
      }

      // Render measures for this stave (track slurs & ties across barlines & page breaks)
      let slurStartPn = null;
      let slurTailPn = null;
      let tieStartPn = null;
      measureLayouts.forEach((ml) => {
        const { measure, startX, endX, hasKeyChange, noteOriginX, noteSpanPx } = ml;
        const staveData = measure.staves[staveDef.id];

        // Barline at end of measure
        staveGroup.appendChild(svgEl('line', {
          x1: endX,
          y1: staffTopY,
          x2: endX,
          y2: staffBotY,
          stroke: '#94A3B8',
          'stroke-width': 1.2
        }));

        if (hasKeyChange) {
          staveGroup.appendChild(svgEl('line', {
            x1: startX - 3,
            y1: staffTopY,
            x2: startX - 3,
            y2: staffBotY,
            stroke: '#475569',
            'stroke-width': 1.2
          }));
          drawKeySigCompact(staveGroup, startX + 3, staffTopY, STAVE_STEP, measure.keyFifths);
        }

        // Secondary solo cue text in parentheses above stave (M9 / M13)
        if (staveDef.id === 'solo' && staveData.secondaryCue) {
          staveGroup.appendChild(svgEl('text', {
            x: noteOriginX,
            y: rowTopY + 5,
            'font-size': 8.6,
            'font-weight': '700',
            'font-style': 'italic',
            fill: '#64748B'
          }, staveData.secondaryCue));
        }

        // Secondary ghost notes (Solo 1 under Solo 2 in Section B)
        if (staveDef.id === 'solo' && Array.isArray(staveData.secondary) && staveData.secondary.length) {
          staveData.secondary.forEach((ev) => {
            const frac = ev.offsetBeats / measure.beatsPerMeasure;
            const x = noteOriginX + frac * noteSpanPx;
            ev.pitches.forEach((p) => {
              const y = staffBotY - p.staffStep * STAVE_STEP;
              const isHalf = ev.type === 'half' || ev.durationBeats >= 1.99;
              staveGroup.appendChild(svgEl('ellipse', {
                cx: x, cy: y, rx: 4.1, ry: 3.1,
                transform: `rotate(-18 ${x} ${y})`,
                fill: isHalf ? '#FFFFFF' : '#94A3B8',
                stroke: '#64748B',
                'stroke-width': 1.4,
                opacity: '0.82'
              }));
              staveGroup.appendChild(svgEl('line', {
                x1: x - 3.6, y1: y + 1, x2: x - 3.6, y2: y + 18,
                stroke: '#94A3B8', 'stroke-width': 1.2
              }));
            });
          });
        }

        // Primary notes & rests
        if (!staveData.hasSounding) {
          drawConductorRest(staveGroup, startX + ml.width * 0.5, staffTopY, STAVE_STEP, { type: 'whole', durationBeats: 2 });
          return;
        }

        const positioned = staveData.primary.map((ev) => {
          const frac = ev.offsetBeats / measure.beatsPerMeasure;
          const x = noteOriginX + frac * noteSpanPx;
          return { ev, x };
        });

        // Draw beams for 8ths & 16ths cleanly per beat group
        const beam1Groups = [];
        let curB1 = null;
        positioned.forEach((pn) => {
          if (pn.ev.isRest || !pn.ev.pitches.length) {
            curB1 = null;
            return;
          }
          const b1 = pn.ev.beams && pn.ev.beams['1'];
          if (b1 === 'begin') {
            curB1 = [pn];
            beam1Groups.push(curB1);
          } else if (b1 === 'continue' && curB1) {
            curB1.push(pn);
          } else if (b1 === 'end' && curB1) {
            curB1.push(pn);
            curB1 = null;
          } else {
            curB1 = null;
          }
        });

        // Compute stem direction & tip for each positioned note
        positioned.forEach((pn) => {
          if (pn.ev.isRest || !pn.ev.pitches.length) return;
          const topP = pn.ev.pitches[pn.ev.pitches.length - 1];
          const botP = pn.ev.pitches[0];
          const midStep = (topP.staffStep + botP.staffStep) / 2;
          pn.stemDown = midStep >= 4.5;
          pn.topY = staffBotY - topP.staffStep * STAVE_STEP;
          pn.botY = staffBotY - botP.staffStep * STAVE_STEP;
          pn.stemX = pn.stemDown ? pn.x - 4.1 : pn.x + 4.1;
          pn.stemTipY = pn.stemDown ? pn.botY + 21 : pn.topY - 21;
        });

        // Harmonize stem direction within each beam group
        beam1Groups.forEach((grp) => {
          const avgStep = grp.reduce((acc, p) => acc + p.ev.pitches[p.ev.pitches.length - 1].staffStep, 0) / grp.length;
          const down = avgStep >= 4.5;
          grp.forEach((p) => {
            p.stemDown = down;
            p.stemX = down ? p.x - 4.1 : p.x + 4.1;
            p.stemTipY = down ? p.botY + 20 : p.topY - 20;
            p.isBeamed = true;
          });
          const beamY = down
            ? Math.max(...grp.map((p) => p.stemTipY))
            : Math.min(...grp.map((p) => p.stemTipY));
          grp.forEach((p) => { p.beamY = beamY; });

          // Primary beam bar
          const first = grp[0];
          const last = grp[grp.length - 1];
          staveGroup.appendChild(svgEl('line', {
            x1: first.stemX,
            y1: beamY,
            x2: last.stemX,
            y2: beamY,
            stroke: '#1E293B',
            'stroke-width': 3.4,
            'stroke-linecap': 'butt'
          }));

          // Secondary 16th beam segments
          let b2Start = null;
          const b2Offset = down ? -5 : 5;
          grp.forEach((p, gIdx) => {
            const b2 = p.ev.beams && p.ev.beams['2'];
            if (b2 === 'begin') b2Start = p;
            else if (b2 === 'end' && b2Start) {
              staveGroup.appendChild(svgEl('line', {
                x1: b2Start.stemX, y1: beamY + b2Offset,
                x2: p.stemX, y2: beamY + b2Offset,
                stroke: '#1E293B', 'stroke-width': 2.8
              }));
              b2Start = null;
            } else if (p.ev.type === '16th' && !b2 && gIdx < grp.length - 1) {
              staveGroup.appendChild(svgEl('line', {
                x1: p.stemX, y1: beamY + b2Offset,
                x2: p.stemX + 7, y2: beamY + b2Offset,
                stroke: '#1E293B', 'stroke-width': 2.8
              }));
            }
          });
        });

        positioned.forEach((pn) => {
          const { ev, x } = pn;
          if (ev.isRest) {
            drawConductorRest(staveGroup, x + 2, staffTopY, STAVE_STEP, ev);
            return;
          }

          // Stem
          const isWhole = ev.type === 'whole';
          const isHalf = ev.type === 'half';
          if (!isWhole) {
            const stemY1 = pn.stemDown ? pn.topY : pn.botY;
            const stemY2 = pn.isBeamed ? pn.beamY : pn.stemTipY;
            staveGroup.appendChild(svgEl('line', {
              x1: pn.stemX,
              y1: stemY1,
              x2: pn.stemX,
              y2: stemY2,
              stroke: '#1E293B',
              'stroke-width': 1.4
            }));
            // Single flag for unbeamed 8th/16th
            if (!pn.isBeamed && (ev.type === 'eighth' || ev.type === '16th')) {
              const dir = pn.stemDown ? -1 : 1;
              staveGroup.appendChild(svgEl('path', {
                d: `M ${pn.stemX} ${stemY2} Q ${pn.stemX + 7} ${stemY2 + dir * 5}, ${pn.stemX + 5} ${stemY2 + dir * 12}`,
                fill: 'none',
                stroke: '#1E293B',
                'stroke-width': 1.8,
                'stroke-linecap': 'round'
              }));
            }
          }

          // Noteheads (single or chordal divisi)
          ev.pitches.forEach((p, pIdx) => {
            const y = staffBotY - p.staffStep * STAVE_STEP;
            // Ledger lines (lower and upper)
            if (p.staffStep <= -2) {
              for (let st = -2; st >= p.staffStep; st -= 2) {
                const ly = staffBotY - st * STAVE_STEP;
                staveGroup.appendChild(svgEl('line', {
                  x1: x - 7, y1: ly, x2: x + 7, y2: ly,
                  stroke: '#334155', 'stroke-width': 1.1
                }));
              }
            } else if (p.staffStep >= 10) {
              for (let st = 10; st <= p.staffStep; st += 2) {
                const ly = staffBotY - st * STAVE_STEP;
                staveGroup.appendChild(svgEl('line', {
                  x1: x - 7, y1: ly, x2: x + 7, y2: ly,
                  stroke: '#334155', 'stroke-width': 1.1
                }));
              }
            }

            // Accidental
            if (p.accidental) {
              const accSym = p.accidental === 'sharp' ? '♯' : (p.accidental === 'flat' ? '♭' : (p.accidental === 'natural' ? '♮' : ''));
              if (accSym) {
                staveGroup.appendChild(svgEl('text', {
                  x: x - 10,
                  y: y + 4.2,
                  'font-size': 13,
                  'font-weight': '800',
                  fill: '#1E293B'
                }, accSym));
              }
            }

            // Highlight upper divisi note subtly in Soprano with accent blue; render percussive shouts as bold X-noteheads
            const isUpperDivisi = staveDef.id === 'sop' && ev.pitches.length >= 2 && pIdx === ev.pitches.length - 1;
            if (ev.isShout) {
              staveGroup.appendChild(svgEl('path', {
                d: `M ${(x - 4.4).toFixed(1)} ${(y - 3.8).toFixed(1)} L ${(x + 4.4).toFixed(1)} ${(y + 3.8).toFixed(1)} M ${(x - 4.4).toFixed(1)} ${(y + 3.8).toFixed(1)} L ${(x + 4.4).toFixed(1)} ${(y - 3.8).toFixed(1)}`,
                fill: 'none',
                stroke: '#BE123C',
                'stroke-width': 2.1,
                'stroke-linecap': 'round',
                class: 'conductor-shout-head'
              }));
            } else {
              staveGroup.appendChild(svgEl('ellipse', {
                cx: x,
                cy: y,
                rx: 4.5,
                ry: 3.3,
                transform: `rotate(-18 ${x} ${y})`,
                fill: (isHalf || isWhole) ? '#FFFFFF' : (isUpperDivisi ? '#0284C7' : '#1E293B'),
                stroke: isUpperDivisi ? '#0369A1' : '#1E293B',
                'stroke-width': (isHalf || isWhole) ? 1.8 : 0.8
              }));
            }

            if (ev.dots > 0) {
              staveGroup.appendChild(svgEl('circle', {
                cx: x + 7.5,
                cy: (Math.abs(p.staffStep) % 2 === 0) ? y - 2 : y,
                r: 1.5,
                fill: '#1E293B'
              }));
            }
          });

          // Curved slur arc connecting slurred notes (within bar, across barlines, or across page breaks)
          if (Array.isArray(ev.slurs) && ev.slurs.includes('start')) {
            slurStartPn = pn;
            slurTailPn = pn;
          } else if (Array.isArray(ev.slurs) && ev.slurs.includes('stop')) {
            const sx1 = slurStartPn ? slurStartPn.x : Math.max(startX + 4, x - 20);
            const sy1 = slurStartPn ? slurStartPn.botY + 6.5 : pn.botY + 8.0;
            const sx2 = x;
            const sy2 = pn.botY + 6.5;
            const cx = (sx1 + sx2) / 2;
            const cy = Math.max(sy1, sy2) + 8.5;
            staveGroup.appendChild(svgEl('path', {
              d: `M ${sx1.toFixed(1)} ${sy1.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${sx2.toFixed(1)} ${sy2.toFixed(1)}`,
              fill: 'none',
              stroke: '#334155',
              'stroke-width': 1.5,
              'stroke-linecap': 'round',
              class: 'conductor-slur'
            }));
            slurStartPn = null;
            slurTailPn = null;
          } else if (slurStartPn) {
            slurTailPn = pn;
          }

          // Tie bow across same-pitch tied notes (e.g. finale "Life!" M151 -> M152)
          if (Array.isArray(ev.ties) && ev.ties.includes('start')) {
            tieStartPn = pn;
          } else if (Array.isArray(ev.ties) && ev.ties.includes('stop')) {
            const tx1 = tieStartPn ? tieStartPn.x + 4 : Math.max(startX + 4, x - 20);
            const ty1 = tieStartPn ? tieStartPn.botY + 6.5 : pn.botY + 8.0;
            const tx2 = x - 4;
            const ty2 = pn.botY + 6.5;
            const tcx = (tx1 + tx2) / 2;
            const tcy = Math.max(ty1, ty2) + 8.5;
            staveGroup.appendChild(svgEl('path', {
              d: `M ${tx1.toFixed(1)} ${ty1.toFixed(1)} Q ${tcx.toFixed(1)} ${tcy.toFixed(1)} ${tx2.toFixed(1)} ${ty2.toFixed(1)}`,
              fill: 'none',
              stroke: '#334155',
              'stroke-width': 1.5,
              'stroke-linecap': 'round',
              class: 'conductor-slur'
            }));
            tieStartPn = null;
          }

          // Lyric directly below notes (never separate text panel!)
          if (ev.lyric && ev.lyric.text) {
            const disp = (ev.lyric.syllabic === 'begin' || ev.lyric.syllabic === 'middle')
              ? `${ev.lyric.text}-`
              : ev.lyric.text;
            const lowestNoteY = Math.max(staffBotY, ...ev.pitches.map((p) => staffBotY - p.staffStep * STAVE_STEP));
            const lyY = Math.max(lyricY, lowestNoteY + 13);
            const lyFontSize = ev.type === '16th' ? 9.1 : 10.2;
            staveGroup.appendChild(svgEl('text', {
              x,
              y: lyY,
              'text-anchor': 'middle',
              'font-size': lyFontSize,
              'font-weight': '700',
              fill: '#334155'
            }, disp));
          }
        });
      });

      // If a slur starts near the end of this page and resolves on the next page (e.g. M129 -> M130),
      // draw a graceful outgoing slur bow to the barline edge.
      if (slurStartPn && measureLayouts.length) {
        const lastEndX = measureLayouts[measureLayouts.length - 1].endX;
        const sx1 = slurStartPn.x;
        const sy1 = slurStartPn.botY + 6.5;
        const sx2 = Math.max(slurTailPn ? slurTailPn.x + 8 : sx1 + 18, lastEndX - 1);
        const sy2 = (slurTailPn ? slurTailPn.botY : slurStartPn.botY) + 6.5;
        const cx = (sx1 + sx2) / 2;
        const cy = Math.max(sy1, sy2) + 9.0;
        staveGroup.appendChild(svgEl('path', {
          d: `M ${sx1.toFixed(1)} ${sy1.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${sx2.toFixed(1)} ${sy2.toFixed(1)}`,
          fill: 'none',
          stroke: '#334155',
          'stroke-width': 1.5,
          'stroke-linecap': 'round',
          class: 'conductor-slur'
        }));
      }

      svg.appendChild(staveGroup);
    });

    // Playhead spanning all 4 staves
    const playhead = svgEl('line', {
      x1: CONTENT_START_X,
      y1: firstStaveTop - 10,
      x2: CONTENT_START_X,
      y2: lastStaveBot + 16,
      stroke: '#F46055',
      'stroke-width': 3,
      'stroke-linecap': 'round',
      class: 'conductor-playhead',
      visibility: 'hidden'
    });
    svg.appendChild(playhead);

    container.appendChild(svg);

    return {
      pageIndex: page.index,
      beatToX,
      playhead,
      staveRowRefs,
      setPlayhead(beat) {
        if (beat === null || beat < page.startBeat - 0.05 || beat > page.endBeat + 0.05) {
          playhead.setAttribute('visibility', 'hidden');
          return;
        }
        const x = beatToX(beat);
        playhead.setAttribute('x1', x.toFixed(1));
        playhead.setAttribute('x2', x.toFixed(1));
        playhead.setAttribute('visibility', 'visible');
      },
      updateStaveCues(beat) {
        STAVE_DEFS.forEach((sd) => {
          const ref = staveRowRefs[sd.id];
          if (!ref) return;
          const spans = score.restSpansByStave[sd.id] || [];
          let ramp = 0;
          let entryNow = false;
          let cueLabel = '';

          if (beat !== null && beat >= 0) {
            for (let i = 0; i < spans.length; i++) {
              const sp = spans[i];
              if (beat >= sp.entryBeat - 4 && beat < sp.entryBeat) {
                const left = sp.entryBeat - beat;
                ramp = Math.min(1, Math.max(0, 1 - left / 4));
                cueLabel = `za ${Math.max(1, Math.ceil(left))}…`;
                break;
              }
              if (beat >= sp.entryBeat && beat < sp.entryBeat + 2.5) {
                entryNow = true;
                ramp = Math.max(0, 1 - (beat - sp.entryBeat) / 2.5);
                cueLabel = 'WEJŚCIE!';
                break;
              }
            }
          }

          if (entryNow) {
            ref.rampBgRect.setAttribute('opacity', (0.12 + ramp * 0.16).toFixed(3));
            ref.labelPill.setAttribute('fill', sd.color);
            ref.labelText.setAttribute('fill', '#FFFFFF');
            ref.cueSubText.textContent = cueLabel;
            ref.cueSubText.setAttribute('opacity', '1');
          } else if (ramp > 0.01) {
            ref.rampBgRect.setAttribute('opacity', (ramp * 0.22).toFixed(3));
            ref.labelPill.setAttribute('fill', sd.bgTint);
            ref.labelText.setAttribute('fill', sd.color);
            ref.cueSubText.textContent = cueLabel;
            ref.cueSubText.setAttribute('opacity', '1');
          } else {
            ref.rampBgRect.setAttribute('opacity', '0');
            ref.labelPill.setAttribute('fill', sd.bgTint);
            ref.labelText.setAttribute('fill', sd.color);
            ref.cueSubText.setAttribute('opacity', '0');
          }
        });
      }
    };
  }

  // ==================== CONTROLLER & LIVE MULTI-CHANNEL AUDIO ====================
  const state = {
    score: null,
    loadingPromise: null,
    isOpen: false,
    mode: 'conductor', // 'conductor' | 'follower'
    leaderSessionOn: false,
    focusVoice: null,
    onRequestVoiceChange: null,
    isPhoneMode: isPhoneLayout(),
    isPlaying: false,
    tempo: 70,
    currentBeat: 0,
    metronomeOn: true,
    mixerOpen: false,
    channels: {}, // { id: { vol, muted, solo, gainNode } }
    audioCtx: null,
    masterGain: null,
    playbackGain: null,
    activeOscs: [],
    anchorAudioTime: 0,
    anchorBeat: 0,
    nextNoteIdx: 0,
    lastClickBeat: -1,
    schedulerTimer: null,
    rafId: null,
    syncHintTimer: null,
    slots: {
      top: { pageIndex: -1, pendingPageIndex: -1, renderer: null, fadeTimer: null },
      bottom: { pageIndex: -1, pendingPageIndex: -1, renderer: null, fadeTimer: null }
    },
    activeSlot: 'top',
    els: null
  };

  MIXER_CHANNELS.forEach((ch) => {
    state.channels[ch.id] = { vol: ch.defaultVol, muted: false, solo: false, gainNode: null };
  });

  function ensureElements() {
    if (state.els) return state.els;
    state.els = {
      view: document.getElementById('view-conductor'),
      btnClose: document.getElementById('btn-close-conductor'),
      btnPlay: document.getElementById('btn-conductor-play'),
      playIcon: document.getElementById('conductor-play-icon'),
      stopIcon: document.getElementById('conductor-stop-icon'),
      playLabel: document.getElementById('conductor-play-label'),
      btnRestart: document.getElementById('btn-conductor-restart'),
      btnBpmDown: document.getElementById('btn-conductor-bpm-down'),
      btnBpmUp: document.getElementById('btn-conductor-bpm-up'),
      bpmText: document.getElementById('conductor-bpm-text'),
      btnMetronome: document.getElementById('btn-conductor-metronome'),
      btnSession: document.getElementById('btn-conductor-session'),
      sessionLabel: document.getElementById('conductor-session-label'),
      btnMixerToggle: document.getElementById('btn-conductor-mixer'),
      mixerPanel: document.getElementById('conductor-mixer-panel'),
      mixerSliders: document.getElementById('conductor-mixer-sliders'),
      btLatencyRow: document.getElementById('conductor-bt-latency-row'),
      btLatencyRange: document.getElementById('conductor-bt-latency-range'),
      btLatencyVal: document.getElementById('conductor-bt-latency-val'),
      syncBar: document.getElementById('conductor-sync-bar'),
      syncDot: document.getElementById('conductor-sync-dot'),
      syncText: document.getElementById('conductor-sync-text'),
      syncHint: document.getElementById('conductor-sync-hint'),
      btnFocusVoice: document.getElementById('btn-conductor-focus-voice'),
      btnMicRetry: document.getElementById('btn-conductor-mic-retry'),
      ulogModal: document.getElementById('ultrasonic-log-modal'),
      ulogBadge: document.getElementById('ulog-device-badge'),
      ulogText: document.getElementById('ultrasonic-log-text'),
      btnCloseUlog: document.getElementById('btn-close-ulog-modal'),
      btnUlogCopy: document.getElementById('btn-ulog-copy'),
      btnUlogClear: document.getElementById('btn-ulog-clear'),
      scrubber: document.getElementById('conductor-scrubber'),
      scrubberChapters: document.getElementById('conductor-scrubber-chapters'),
      scrubberThumb: document.getElementById('conductor-scrubber-thumb'),
      scrubberTooltip: document.getElementById('conductor-scrubber-tooltip'),
      tooltipMain: document.getElementById('conductor-tooltip-main'),
      tooltipPrecision: document.getElementById('conductor-tooltip-precision'),
      timeCurrent: document.getElementById('conductor-time-current'),
      timeTotal: document.getElementById('conductor-time-total'),
      measureReadout: document.getElementById('conductor-measure-readout'),
      slotTop: document.getElementById('conductor-slot-top'),
      slotBottom: document.getElementById('conductor-slot-bottom'),
      slotTopHost: document.getElementById('conductor-slot-top-host'),
      slotBottomHost: document.getElementById('conductor-slot-bottom-host'),
      slotTopBadge: document.getElementById('conductor-slot-top-badge'),
      slotBottomBadge: document.getElementById('conductor-slot-bottom-badge')
    };
    bindEvents();
    renderScrubberChapters();
    renderMixerSliders();
    return state.els;
  }

  function ensureAudioGraph() {
    const AudioCtx = global.AudioContext || global.webkitAudioContext;
    if (!state.audioCtx) {
      state.audioCtx = new AudioCtx();
      state.masterGain = state.audioCtx.createGain();
      state.masterGain.gain.value = 0.88;
      state.masterGain.connect(state.audioCtx.destination);

      // Dedicated playback bus for deterministic 30 ms click-free micro-fade on STOP
      state.playbackGain = state.audioCtx.createGain();
      state.playbackGain.gain.value = 1.0;
      state.playbackGain.connect(state.masterGain);

      // Gentle small rehearsal-room ambience so piano voices & crowd shouts live in the same room
      if (global.ChoirAudio && typeof global.ChoirAudio.attachSmallRoomReverb === 'function') {
        global.ChoirAudio.attachSmallRoomReverb(state.audioCtx, state.playbackGain, state.masterGain, 0.18);
      }

      MIXER_CHANNELS.forEach((ch) => {
        const g = state.audioCtx.createGain();
        g.connect(state.playbackGain);
        state.channels[ch.id].gainNode = g;
      });
      syncAllChannelGains();
    }
    if (state.audioCtx.state === 'suspended') {
      state.audioCtx.resume();
    }
    return state.audioCtx;
  }

  function getChannelEffectiveVol(chId) {
    const anySolo = MIXER_CHANNELS.some((ch) => state.channels[ch.id].solo);
    const c = state.channels[chId];
    if (!c) return 0;
    return (c.muted || (anySolo && !c.solo)) ? 0 : c.vol;
  }

  function syncAllChannelGains() {
    MIXER_CHANNELS.forEach((ch) => {
      const c = state.channels[ch.id];
      const effective = getChannelEffectiveVol(ch.id);
      if (c.gainNode && state.audioCtx) {
        c.gainNode.gain.setTargetAtTime(effective, state.audioCtx.currentTime, 0.025);
      }
    });
  }

  function trackOscillator(osc, stopAt) {
    const entry = { osc, stopAt };
    state.activeOscs.push(entry);
    osc.onended = () => {
      const idx = state.activeOscs.indexOf(entry);
      if (idx >= 0) state.activeOscs.splice(idx, 1);
    };
  }

  const SHOUT_CHANNEL_OFFSET = {
    sop1: { variant: 0, delaySec: 0.0 },
    alt: { variant: 1, delaySec: 0.004 },
    sop2: { variant: 2, delaySec: 0.007 },
    kontralt: { variant: 1, delaySec: 0.010 }
  };

  function scheduleChoirShoutBuzzer(ctx, destNode, startTime, durSec, effectiveGainMul, channelId, beatNum) {
    if (!global.ChoirAudio || typeof global.ChoirAudio.scheduleCrowdShout !== 'function') return;
    const cfg = SHOUT_CHANNEL_OFFSET[channelId] || { variant: 0, delaySec: 0 };
    const variantIdx = (cfg.variant + Math.round((beatNum || 0) * 0.5)) % 3;
    const peak = 0.44 * (effectiveGainMul || 1.0);
    const res = global.ChoirAudio.scheduleCrowdShout(
      ctx,
      destNode,
      startTime + cfg.delaySec,
      durSec,
      peak,
      variantIdx
    );
    if (res && res.source) {
      trackOscillator(res.source, res.stopAt);
    }
  }

  function scheduleChoirNote(ctx, note, startTime, durSec, secPerBeat) {
    const ch = state.channels[note.channel];
    if (!ch || !ch.gainNode) return;
    if (note.isShout) {
      let effectiveGainMul = note.gainMul || 1.0;
      if ((note.channel === 'sop1' || note.channel === 'sop2') && effectiveGainMul < 0.7) {
        const otherSop = note.channel === 'sop1' ? 'sop2' : 'sop1';
        if (getChannelEffectiveVol(otherSop) <= 0.01) effectiveGainMul = 0.94;
      }
      scheduleChoirShoutBuzzer(ctx, ch.gainNode, startTime, durSec, effectiveGainMul, note.channel, note.startBeat);
      return;
    }
    const freq = midiToFreq(note.midi);

    // Compensate unison Soprano gain if only one of Sopran 1 / Sopran 2 is dialed up
    let effectiveGainMul = note.gainMul || 1.0;
    if ((note.channel === 'sop1' || note.channel === 'sop2') && effectiveGainMul < 0.7) {
      const otherSop = note.channel === 'sop1' ? 'sop2' : 'sop1';
      if (getChannelEffectiveVol(otherSop) <= 0.01) {
        effectiveGainMul = 0.94;
      }
    }

    if (global.ChoirAudio && typeof global.ChoirAudio.schedulePianoNote === 'function') {
      const voiceColor = note.channel === 'kontralt'
        ? 'kontralt'
        : (note.channel === 'alt' ? 'alt' : (note.channel === 'solo' ? 'solo' : 'sop'));
      const pianoOpts = {
        destNode: ch.gainNode,
        gainScale: effectiveGainMul,
        peakBase: 0.175,
        voiceColor
      };

      // Smooth continuous legato glide across slurred note chains (2-note or 4-note)
      if (Array.isArray(note.slurSteps) && note.slurSteps.length >= 2 && secPerBeat > 0) {
        let lastNoteOffset = 0;
        for (let k = 0; k < note.slurSteps.length - 1; k++) {
          lastNoteOffset += Math.max(0.06, note.slurSteps[k].durationBeats * secPerBeat);
        }
        pianoOpts.decayStartOffsetSec = lastNoteOffset;
        pianoOpts.applyPitchCurve = (f1, f2) => {
          let cursor = startTime;
          const isTwoNoteSlur = note.slurSteps.length === 2;
          for (let k = 0; k < note.slurSteps.length - 1; k++) {
            const curStep = note.slurSteps[k];
            const nextStep = note.slurSteps[k + 1];
            const stepDur = Math.max(0.06, curStep.durationBeats * secPerBeat);
            const glideDur = isTwoNoteSlur
              ? Math.min(0.095, Math.max(0.032, stepDur * 0.22))
              : Math.min(0.055, Math.max(0.024, stepDur * 0.18));
            const glideStart = Math.max(cursor + 0.015, cursor + stepDur - glideDur * 0.55);
            const curF = midiToFreq(curStep.midi);
            const nextF = midiToFreq(nextStep.midi);
            f1.setValueAtTime(curF, glideStart);
            f1.exponentialRampToValueAtTime(nextF, glideStart + glideDur);
            f2.setValueAtTime(curF, glideStart);
            f2.exponentialRampToValueAtTime(nextF, glideStart + glideDur);
            cursor += stepDur;
          }
        };
      }

      const res = global.ChoirAudio.schedulePianoNote(ctx, startTime, freq, durSec, pianoOpts);
      if (res && Array.isArray(res.sources)) {
        res.sources.forEach((s) => trackOscillator(s.node, s.stopAt));
      }
      return;
    }

    // Minimal fallback if ChoirAudio unavailable
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, startTime);
    const actualDur = Math.max(0.06, durSec * 0.94);
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(0.135 * effectiveGainMul, startTime + 0.015);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + actualDur);
    osc.connect(env);
    env.connect(ch.gainNode);
    const stopAt = startTime + actualDur + 0.02;
    osc.start(startTime);
    osc.stop(stopAt);
    trackOscillator(osc, stopAt);
  }

  function scheduleClick(ctx, time, isDownbeat) {
    if (!state.playbackGain) return;
    if (
      global.ChoirData &&
      typeof global.ChoirData.isSantaThemeActive === 'function' &&
      global.ChoirData.isSantaThemeActive() &&
      global.ChoirAudio &&
      typeof global.ChoirAudio.scheduleSleighBellClick === 'function'
    ) {
      const res = global.ChoirAudio.scheduleSleighBellClick(ctx, state.playbackGain, time, isDownbeat, 1.0, false);
      if (res && res.source) {
        trackOscillator(res.source, res.stopAt);
      }
      return;
    }
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isDownbeat ? 1120 : 820, time);
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(isDownbeat ? 0.11 : 0.065, time + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);
    osc.connect(env);
    env.connect(state.playbackGain);
    const stopAt = time + 0.05;
    osc.start(time);
    osc.stop(stopAt);
    trackOscillator(osc, stopAt);
  }

  function getBeatNow() {
    if (!state.isPlaying || !state.audioCtx) return state.currentBeat;
    const elapsed = Math.max(0, state.audioCtx.currentTime - state.anchorAudioTime);
    return state.anchorBeat + elapsed * (state.tempo / 60);
  }

  function setPlayUI(playing) {
    const els = state.els;
    if (!els) return;
    if (playing) {
      els.playIcon.setAttribute('hidden', '');
      els.stopIcon.removeAttribute('hidden');
      els.playLabel.textContent = 'Pauza';
      els.btnPlay.classList.add('is-playing');
    } else {
      els.playIcon.removeAttribute('hidden');
      els.stopIcon.setAttribute('hidden', '');
      els.playLabel.textContent = 'Start';
      els.btnPlay.classList.remove('is-playing');
    }
  }

  function executeGracefulAudioFadeOut() {
    if (!state.audioCtx || !state.playbackGain) return;
    const tStop = state.audioCtx.currentTime;
    const fadeDuration = 0.030; // 30 ms click-free linear attenuation (Section 4.4)
    state.playbackGain.gain.cancelScheduledValues(tStop);
    state.playbackGain.gain.setValueAtTime(state.playbackGain.gain.value, tStop);
    state.playbackGain.gain.linearRampToValueAtTime(0.0001, tStop + fadeDuration);

    const stopTime = tStop + fadeDuration + 0.002;
    const oscs = state.activeOscs.splice(0, state.activeOscs.length);
    oscs.forEach((item) => {
      try { item.osc.stop(stopTime); } catch (_) {}
    });
  }

  function stopPlayback(keepPosition, opts) {
    const wasPlaying = state.isPlaying;
    if (state.isPlaying) {
      state.currentBeat = keepPosition ? getBeatNow() : 0;
    } else if (!keepPosition) {
      state.currentBeat = 0;
    }
    state.isPlaying = false;
    if (global.ChoirAudio && typeof global.ChoirAudio.releaseWakeLock === 'function') {
      global.ChoirAudio.releaseWakeLock('conductor');
    }
    if (state.schedulerTimer) {
      clearInterval(state.schedulerTimer);
      state.schedulerTimer = null;
    }
    if (state.rafId) {
      cancelAnimationFrame(state.rafId);
      state.rafId = null;
    }

    if (wasPlaying || state.activeOscs.length) {
      executeGracefulAudioFadeOut();
      if (global.ChoirUltrasonicSync && (state.leaderSessionOn || state.mode === 'follower')) {
        global.ChoirUltrasonicSync.logEvent('PLAYBACK_STOP', {
          beat: Math.round(state.currentBeat * 10) / 10,
          keepPos: Boolean(keepPosition)
        }, state.audioCtx);
      }
    }

    // Leader broadcast: emit redundant 3-burst downward chirp STOP cue (19.0 -> 17.5 kHz)
    if (
      wasPlaying &&
      state.mode === 'conductor' &&
      state.leaderSessionOn &&
      !(opts && opts.skipBroadcast) &&
      global.ChoirUltrasonicSync &&
      state.audioCtx
    ) {
      global.ChoirUltrasonicSync.emitStopCue(state.audioCtx);
      flashSyncStatus('Wysłano STOP (20.2→19.1 kHz)');
    }

    if (state.mode === 'follower' && !(opts && opts.preserveRxState) && global.ChoirUltrasonicSync) {
      global.ChoirUltrasonicSync.notifyPlaybackStopped();
    }

    setPlayUI(false);
    if (!keepPosition) {
      loadPageIntoSlot('top', 0, false);
      loadPageIntoSlot('bottom', 1, false);
      setActiveSlot('top');
      updateVisualsForBeat(-1);
    }
  }

  function formatBeatOffsetLabel(beatOffset) {
    if (!state.score || beatOffset < state.score.countInBeats) {
      return 'odliczanie';
    }
    const info = describeBeat(beatOffset);
    return `${info.chapter.label} · ${info.measureText}`;
  }

  function startPlaybackFromBeat(beat, opts) {
    if (!state.score) return;
    const ctx = ensureAudioGraph();
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const secPerBeat = 60 / state.tempo;
    state.currentBeat = Math.max(0, Math.min(state.score.totalBeats, beat));

    let anchorTime = ctx.currentTime + 0.06;
    if (opts && typeof opts.targetAudioTime === 'number') {
      anchorTime = Math.max(ctx.currentTime + 0.02, opts.targetAudioTime);
    } else if (
      state.mode === 'conductor' &&
      state.leaderSessionOn &&
      !(opts && opts.skipBroadcast) &&
      global.ChoirUltrasonicSync
    ) {
      // Leader broadcast: snap to exact measure downbeat (2-beat units, 0..255 -> up to 510 beats),
      // emit 420 ms 19.1->20.2 kHz Tukey chirp + FSK measureOffset & tempo, lock Leader to chirpEnd + DELTA_MARGIN!
      const measureOffset = Math.max(0, Math.min(Math.floor((state.score.totalBeats - 1) / 2), Math.round(state.currentBeat / 2)));
      state.currentBeat = measureOffset * 2;
      const tempoIdx = Math.max(0, TEMPO_OPTIONS.indexOf(state.tempo));
      const tx = global.ChoirUltrasonicSync.emitPlayCue(ctx, { beatOffset: measureOffset, tempoIdx });
      if (tx && typeof tx.playAtAudioTime === 'number') {
        anchorTime = tx.playAtAudioTime;
      }
      flashSyncStatus(`Nadawanie START (${formatBeatOffsetLabel(state.currentBeat)}, ${state.tempo} BPM)…`);
    }

    state.anchorBeat = state.currentBeat;

    // Restore playbackGain cleanly to unity immediately before scheduling
    if (state.playbackGain) {
      const now = ctx.currentTime;
      state.playbackGain.gain.cancelScheduledValues(now);
      state.playbackGain.gain.setValueAtTime(1.0, now);
    }

    state.anchorAudioTime = anchorTime;
    state.isPlaying = true;
    if (global.ChoirAudio && typeof global.ChoirAudio.acquireWakeLock === 'function') {
      global.ChoirAudio.acquireWakeLock('conductor');
    }
    state.lastClickBeat = Math.floor(state.currentBeat) - 1;

    if (global.ChoirUltrasonicSync && (state.leaderSessionOn || state.mode === 'follower')) {
      global.ChoirUltrasonicSync.logEvent('PLAYBACK_START', {
        beat: Math.round(state.currentBeat * 10) / 10,
        tempo: state.tempo,
        anchor: anchorTime,
        ctxState: ctx.state,
        leadMs: Math.round((anchorTime - ctx.currentTime) * 1000)
      }, ctx);
    }

    // Advance nextNoteIdx to first note at or after currentBeat
    const notes = state.score.audioNotes;
    let idx = 0;
    while (idx < notes.length && notes[idx].startBeat < state.currentBeat - 0.001) {
      idx++;
    }
    state.nextNoteIdx = idx;

    setPlayUI(true);

    const scheduleAhead = () => {
      if (!state.isPlaying || !state.score) return;
      const now = ctx.currentTime;
      const horizonSec = 0.28;
      // Look ahead from now (or anchorTime if still armed in the near future)
      const refTime = Math.max(now, state.anchorAudioTime - 0.12);
      const curBeat = state.anchorBeat + Math.max(0, refTime - state.anchorAudioTime) * (state.tempo / 60);
      const horizonBeat = curBeat + horizonSec / secPerBeat;

      // Schedule metronome clicks
      if (state.metronomeOn || curBeat < state.score.countInBeats) {
        const startClick = Math.max(0, state.lastClickBeat + 1);
        const endClick = Math.min(Math.floor(state.score.totalBeats) - 1, Math.floor(horizonBeat));
        for (let b = startClick; b <= endClick; b++) {
          const isCountIn = b < state.score.countInBeats;
          if (!state.metronomeOn && !isCountIn) continue;
          const t = state.anchorAudioTime + (b - state.anchorBeat) * secPerBeat;
          if (t >= now - 0.02) {
            scheduleClick(ctx, Math.max(now, t), (b % 2) === 0);
          }
          state.lastClickBeat = b;
        }
      }

      // Schedule notes across all 5 channels
      const allNotes = state.score.audioNotes;
      while (state.nextNoteIdx < allNotes.length && allNotes[state.nextNoteIdx].startBeat <= horizonBeat) {
        const n = allNotes[state.nextNoteIdx++];
        const t = state.anchorAudioTime + (n.startBeat - state.anchorBeat) * secPerBeat;
        if (t >= now - 0.04) {
          scheduleChoirNote(ctx, n, Math.max(now, t), n.durationBeats * secPerBeat, secPerBeat);
        }
      }
    };

    scheduleAhead();
    state.schedulerTimer = setInterval(scheduleAhead, 60);

    const tick = () => {
      if (!state.isPlaying || !state.score) return;
      const b = getBeatNow();
      if (b >= state.score.totalBeats) {
        stopPlayback(false, { skipBroadcast: true });
        return;
      }
      state.currentBeat = b;
      updateVisualsForBeat(b);
      state.rafId = requestAnimationFrame(tick);
    };
    state.rafId = requestAnimationFrame(tick);
  }

  // ==================== HALF-PAGE ALTERNATING SCORE ENGINE ====================
  function formatPageBadge(page) {
    if (!page) return '';
    const first = page.measures[0];
    const last = page.measures[page.measures.length - 1];
    const reh = first.rehearsal ? `Sekcja ${first.rehearsal} · ` : '';
    return `${reh}t. ${first.origNumber}–${last.origNumber}`;
  }

  function loadPageIntoSlot(slotName, pageIndex, withFade) {
    if (!state.score || pageIndex < 0 || pageIndex >= state.score.pages.length) return;
    const slot = state.slots[slotName];
    if (slot.pageIndex === pageIndex && slot.renderer && slot.pendingPageIndex === -1) return;
    if (withFade && slot.pendingPageIndex === pageIndex) return;

    const els = state.els;
    const slotEl = slotName === 'top' ? els.slotTop : els.slotBottom;
    const hostEl = slotName === 'top' ? els.slotTopHost : els.slotBottomHost;
    const badgeEl = slotName === 'top' ? els.slotTopBadge : els.slotBottomBadge;
    const page = state.score.pages[pageIndex];

    if (slot.fadeTimer) {
      clearTimeout(slot.fadeTimer);
      slot.fadeTimer = null;
    }

    const doSwap = () => {
      slot.pageIndex = pageIndex;
      slot.pendingPageIndex = -1;
      badgeEl.textContent = formatPageBadge(page);
      slot.renderer = renderConductorPage(hostEl, state.score, page, (measure) => {
        jumpToBeat(measure.startBeat);
      });
      requestAnimationFrame(() => {
        slotEl.classList.remove('is-fading');
      });
    };

    if (withFade) {
      slot.pendingPageIndex = pageIndex;
      slotEl.classList.add('is-fading');
      slot.fadeTimer = setTimeout(() => {
        slot.fadeTimer = null;
        doSwap();
      }, 110);
    } else {
      slot.pendingPageIndex = -1;
      slotEl.classList.remove('is-fading');
      doSwap();
    }
  }

  function setActiveSlot(slotName) {
    state.activeSlot = slotName;
    if (!state.els) return;
    state.els.slotTop.classList.toggle('is-active-slot', slotName === 'top');
    state.els.slotBottom.classList.toggle('is-active-slot', slotName === 'bottom');
  }

  function findPageForBeat(beat) {
    if (!state.score) return 0;
    const pages = state.score.pages;
    if (beat < pages[0].startBeat) return 0;
    for (let i = 0; i < pages.length; i++) {
      if (beat >= pages[i].startBeat - 0.001 && beat < pages[i].endBeat - 0.001) {
        return i;
      }
    }
    return pages.length - 1;
  }

  function syncSlotsForJump(pageIndex) {
    if (!state.score) return;
    const isEven = (pageIndex % 2) === 0;
    if (isEven) {
      loadPageIntoSlot('top', pageIndex, false);
      if (pageIndex + 1 < state.score.pages.length) {
        loadPageIntoSlot('bottom', pageIndex + 1, false);
      }
      setActiveSlot('top');
    } else {
      loadPageIntoSlot('bottom', pageIndex, false);
      if (pageIndex + 1 < state.score.pages.length) {
        loadPageIntoSlot('top', pageIndex + 1, false);
      } else if (pageIndex - 1 >= 0) {
        loadPageIntoSlot('top', pageIndex - 1, false);
      }
      setActiveSlot('bottom');
    }
  }

  function updateVisualsForBeat(beat) {
    if (!state.score || !state.els) return;
    const pages = state.score.pages;

    // Count-in display
    if (beat < 0) {
      state.els.measureReadout.textContent = 'Gotowy · t. 1';
      updateScrubberUI(0, 'A');
      if (state.slots.top.renderer) {
        state.slots.top.renderer.setPlayhead(null);
        state.slots.top.renderer.updateStaveCues(-1);
      }
      if (state.slots.bottom.renderer) {
        state.slots.bottom.renderer.setPlayhead(null);
        state.slots.bottom.renderer.updateStaveCues(-1);
      }
      return;
    }

    if (beat < state.score.countInBeats) {
      state.els.measureReadout.textContent = `Odliczanie ${Math.floor(beat) + 1} / ${state.score.countInBeats}`;
      updateScrubberUI(beat, 'A');
      if (state.slots.top.renderer) {
        state.slots.top.renderer.setPlayhead(null);
        state.slots.top.renderer.updateStaveCues(beat);
      }
      if (state.slots.bottom.renderer) {
        state.slots.bottom.renderer.setPlayhead(null);
        state.slots.bottom.renderer.updateStaveCues(beat);
      }
      return;
    }

    const pageIdx = findPageForBeat(beat);
    const activePage = pages[pageIdx];
    const desiredSlot = (pageIdx % 2) === 0 ? 'top' : 'bottom';
    const otherSlot = desiredSlot === 'top' ? 'bottom' : 'top';

    // Ensure active slot holds current page
    if (state.slots[desiredSlot].pageIndex !== pageIdx) {
      loadPageIntoSlot(desiredSlot, pageIdx, false);
    }
    setActiveSlot(desiredSlot);

    // Half-page lookahead turn: start smooth fade-out/fade-in of the INACTIVE slot
    // halfway through the 1st bar (+1 beat) so the next half-page is fully settled
    // right as the 1st bar completes!
    const nextPageIdx = pageIdx + 1;
    if (
      nextPageIdx < pages.length &&
      beat >= activePage.startBeat + 1.0 &&
      state.slots[otherSlot].pageIndex !== nextPageIdx &&
      state.slots[otherSlot].pendingPageIndex !== nextPageIdx
    ) {
      loadPageIntoSlot(otherSlot, nextPageIdx, true);
    }

    // Update playheads and per-stave entry ramps on both visible slots
    ['top', 'bottom'].forEach((sn) => {
      const r = state.slots[sn].renderer;
      if (!r) return;
      r.setPlayhead(sn === desiredSlot ? beat : null);
      r.updateStaveCues(beat);
    });

    // Update measure readout & active section button
    const seqIdx = Math.min(
      state.score.measures.length - 1,
      Math.max(0, Math.floor((beat - state.score.countInBeats) / 2))
    );
    const curM = state.score.measures[seqIdx];
    let activeSec = 'A';
    for (let i = SECTIONS_META.length - 1; i >= 0; i--) {
      if (curM.seqNumber >= SECTIONS_META[i].seqMeasure) {
        activeSec = SECTIONS_META[i].id;
        break;
      }
    }
    updateScrubberUI(beat, activeSec);
    state.els.measureReadout.textContent = `Sekcja ${activeSec} · t. ${curM.origNumber}`;
  }

  function formatTimeSec(sec) {
    const s = Math.max(0, Math.floor(sec));
    const mins = Math.floor(s / 60);
    const rem = s % 60;
    return `${mins}:${rem < 10 ? '0' : ''}${rem}`;
  }

  function getChapterRanges() {
    const totalMeasures = 112;
    const countIn = COUNT_IN_MEASURES * 2;
    const totalBeats = state.score ? state.score.totalBeats : (countIn + totalMeasures * 2);
    return SECTIONS_META.map((sec, idx) => {
      const nextSec = SECTIONS_META[idx + 1];
      const startBeat = idx === 0 ? 0 : countIn + (sec.seqMeasure - 1) * 2;
      const snapBeat = countIn + (sec.seqMeasure - 1) * 2;
      const endBeat = nextSec ? (countIn + (nextSec.seqMeasure - 1) * 2) : totalBeats;
      return {
        id: sec.id,
        label: sec.label,
        title: sec.title,
        seqMeasure: sec.seqMeasure,
        startBeat,
        snapBeat,
        endBeat,
        spanBeats: Math.max(1, endBeat - startBeat)
      };
    });
  }

  function describeBeat(beat) {
    const chapters = getChapterRanges();
    const totalBeats = state.score ? state.score.totalBeats : 228;
    const clamped = Math.max(0, Math.min(totalBeats, beat));
    let ch = chapters[0];
    for (let i = chapters.length - 1; i >= 0; i--) {
      if (clamped >= chapters[i].startBeat - 0.001) {
        ch = chapters[i];
        break;
      }
    }
    const countIn = state.score ? state.score.countInBeats : 4;
    if (clamped < countIn) {
      return { chapter: ch, measureText: 'Odliczanie', secLabel: `Sekcja A (${ch.title})` };
    }
    const seqIdx = state.score
      ? Math.min(state.score.measures.length - 1, Math.max(0, Math.floor((clamped - countIn) / 2)))
      : 0;
    const origNum = state.score ? state.score.measures[seqIdx].origNumber : 1;
    return { chapter: ch, measureText: `t. ${origNum}`, secLabel: `Sekcja ${ch.label} · ${ch.title}` };
  }

  let scrubberChapterRefs = [];

  function renderScrubberChapters() {
    const host = state.els && state.els.scrubberChapters;
    if (!host) return;
    host.innerHTML = '';
    scrubberChapterRefs = [];

    const chapters = getChapterRanges();
    chapters.forEach((ch) => {
      const seg = document.createElement('div');
      seg.className = 'conductor-chapter';
      seg.style.flexGrow = String(ch.spanBeats);
      seg.dataset.sec = ch.id;

      const label = document.createElement('span');
      label.className = 'conductor-chapter__label';
      label.textContent = ch.label;

      const bar = document.createElement('div');
      bar.className = 'conductor-chapter__bar';

      const fill = document.createElement('div');
      fill.className = 'conductor-chapter__fill';

      bar.appendChild(fill);
      seg.appendChild(label);
      seg.appendChild(bar);
      host.appendChild(seg);

      scrubberChapterRefs.push({ ch, seg, fill });
    });
  }

  function updateScrubberUI(beat, activeSecId) {
    if (!state.els || !state.els.scrubber) return;
    const totalBeats = state.score ? state.score.totalBeats : 228;
    const clamped = Math.max(0, Math.min(totalBeats, beat || 0));
    const pct = totalBeats > 0 ? (clamped / totalBeats) * 100 : 0;

    state.els.scrubberThumb.style.left = `${pct.toFixed(2)}%`;
    state.els.scrubber.setAttribute('aria-valuenow', String(Math.round(pct)));

    const secPerBeat = 60 / state.tempo;
    state.els.timeCurrent.textContent = formatTimeSec(clamped * secPerBeat);
    state.els.timeTotal.textContent = formatTimeSec(totalBeats * secPerBeat);

    scrubberChapterRefs.forEach(({ ch, seg, fill }) => {
      const isAct = ch.id === activeSecId;
      seg.classList.toggle('is-active', isAct);
      let chPct = 0;
      if (clamped >= ch.endBeat) chPct = 100;
      else if (clamped > ch.startBeat) chPct = ((clamped - ch.startBeat) / ch.spanBeats) * 100;
      fill.style.width = `${Math.max(0, Math.min(100, chPct)).toFixed(1)}%`;
    });
  }

  function jumpToBeat(targetBeat) {
    if (!state.score) return;
    const wasPlaying = state.isPlaying;
    if (wasPlaying) {
      stopPlayback(true, { skipBroadcast: true });
    }
    state.currentBeat = Math.max(0, Math.min(state.score.totalBeats - 0.1, targetBeat));
    const pIdx = findPageForBeat(state.currentBeat);
    syncSlotsForJump(pIdx);
    updateVisualsForBeat(state.currentBeat);
    if (wasPlaying) {
      startPlaybackFromBeat(state.currentBeat);
    }
  }

  function jumpToSection(sectionId) {
    if (!state.score) return;
    const sec = SECTIONS_META.find((s) => s.id === sectionId);
    if (!sec) return;
    const m = state.score.measures[sec.seqMeasure - 1];
    if (!m) return;
    if (sectionId === 'A' && !state.isPlaying) {
      jumpToBeat(0);
    } else {
      jumpToBeat(m.startBeat);
    }
  }

  function setupScrubberInteraction() {
    const scrub = state.els && state.els.scrubber;
    if (!scrub) return;

    let dragging = false;
    let pointerId = null;
    let wasPlaying = false;
    let trackRect = null;
    let trackCenterY = 0;
    let rawBeat = 0;
    let displayBeat = 0;
    let lastClientX = 0;
    let lastMoveTime = 0;
    let downClientX = 0;
    let downClientY = 0;
    let movedMax = 0;
    let lastSnappedId = null;

    function playSnapTick() {
      if (!state.audioCtx || state.audioCtx.state !== 'running') return;
      try {
        scheduleClick(state.audioCtx, state.audioCtx.currentTime, true);
      } catch (_) {}
    }

    function applyScrubVisual(beat, snappedCh, precisionLabel, isFine, clientX) {
      if (!state.score) return;
      const totalBeats = state.score.totalBeats;
      const clamped = Math.max(0, Math.min(totalBeats - 0.1, beat));
      state.currentBeat = clamped;

      const pIdx = findPageForBeat(clamped);
      syncSlotsForJump(pIdx);
      updateVisualsForBeat(clamped);

      scrub.classList.toggle('is-snapped', Boolean(snappedCh));
      scrub.classList.toggle('is-fine', Boolean(isFine));

      const info = describeBeat(clamped);
      const pct = Math.max(0, Math.min(100, (clamped / totalBeats) * 100));
      state.els.scrubberTooltip.hidden = false;
      state.els.scrubberTooltip.style.left = `${Math.max(12, Math.min(88, pct)).toFixed(1)}%`;
      state.els.tooltipMain.textContent = snappedCh
        ? `Sekcja ${snappedCh.label} · ${snappedCh.title}`
        : `${info.secLabel} · ${info.measureText}`;
      state.els.tooltipPrecision.textContent = precisionLabel;

      scrubberChapterRefs.forEach(({ ch, seg }) => {
        seg.classList.toggle('is-hovered', ch.id === info.chapter.id);
      });
    }

    function findChapterSnap(beatVal, thresholdBeats) {
      const chapters = getChapterRanges();
      let best = null;
      let bestDist = thresholdBeats;
      for (let i = 0; i < chapters.length; i++) {
        const target = i === 0 ? 0 : chapters[i].snapBeat;
        const d = Math.abs(beatVal - target);
        if (d <= bestDist) {
          bestDist = d;
          best = Object.assign({}, chapters[i], { targetBeat: target });
        }
      }
      return best;
    }

    scrub.addEventListener('pointerdown', (e) => {
      if (!state.score) return;
      e.preventDefault();
      dragging = true;
      pointerId = e.pointerId;
      if (scrub.setPointerCapture) {
        try { scrub.setPointerCapture(pointerId); } catch (_) {}
      }
      wasPlaying = state.isPlaying;
      if (wasPlaying) {
        // Avoid colliding TX_STOP on pointerdown before finishScrub emits TX_PLAY at the new beat
        stopPlayback(true, { skipBroadcast: true });
      }

      trackRect = scrub.getBoundingClientRect();
      trackCenterY = trackRect.top + trackRect.height * 0.6;
      downClientX = e.clientX;
      downClientY = e.clientY;
      lastClientX = e.clientX;
      lastMoveTime = performance.now();
      movedMax = 0;
      lastSnappedId = null;

      const frac = Math.max(0, Math.min(1, (e.clientX - trackRect.left) / Math.max(1, trackRect.width)));
      rawBeat = frac * state.score.totalBeats;

      // Magnetic snap to chapter start on tap/down (within ±3.2 beats)
      const snapped = findChapterSnap(rawBeat, 3.2);
      if (snapped) {
        displayBeat = snapped.targetBeat;
        rawBeat = snapped.targetBeat;
        lastSnappedId = snapped.id;
      } else {
        displayBeat = rawBeat;
      }

      scrub.classList.add('is-scrubbing');
      applyScrubVisual(
        displayBeat,
        snapped,
        snapped ? `Przyciągnięto do rozdziału ${snapped.label}` : 'Normalna (1×) · odsuń palec w dół dla precyzji',
        false,
        e.clientX
      );
    });

    scrub.addEventListener('pointermove', (e) => {
      if (!dragging || !state.score || !trackRect) return;
      e.preventDefault();

      const now = performance.now();
      const dt = Math.max(0.008, (now - lastMoveTime) / 1000);
      const dx = e.clientX - lastClientX;
      const distY = Math.abs(e.clientY - trackCenterY);
      movedMax = Math.max(movedMax, Math.hypot(e.clientX - downClientX, e.clientY - downClientY));

      // Vertical fine-scrubbing multiplier (iOS-style: pull finger further away -> finer control)
      let vertScale = 1.0;
      let precisionLabel = 'Normalna (1×) · odsuń palec dla precyzji';
      let isFine = false;

      if (distY >= 145) {
        vertScale = 0.10;
        precisionLabel = 'Precyzyjna co nutę (1/10×)';
        isFine = true;
      } else if (distY >= 88) {
        vertScale = 0.25;
        precisionLabel = 'Bardzo dokładna (¼×)';
        isFine = true;
      } else if (distY >= 38) {
        vertScale = 0.50;
        precisionLabel = 'Dokładna (½×)';
        isFine = true;
      }

      // Velocity-based precision: slowing movement gently dampens scrubbing & releases snap
      const speedPxPerSec = Math.abs(dx) / dt;
      const isSlowMove = speedPxPerSec > 0 && speedPxPerSec < 48;
      let moveScale = vertScale;
      if (isSlowMove) {
        moveScale = vertScale * 0.45;
        if (!isFine) {
          precisionLabel = 'Wolny ruch · precyzyjny seek';
          isFine = true;
        }
      }

      const beatsPerPx = state.score.totalBeats / Math.max(1, trackRect.width);
      rawBeat = Math.max(0, Math.min(state.score.totalBeats - 0.1, rawBeat + dx * beatsPerPx * moveScale));

      // YouTube-style magnetic chapter snap when near the bar at normal scrubbing speed
      let snapped = null;
      if (!isFine) {
        snapped = findChapterSnap(rawBeat, 2.5);
        if (snapped) {
          displayBeat = snapped.targetBeat;
          precisionLabel = `Rozdział ${snapped.label} · zwolnij lub odsuń palec dla precyzji`;
          if (lastSnappedId !== snapped.id) {
            lastSnappedId = snapped.id;
            playSnapTick();
          }
        } else {
          displayBeat = rawBeat;
          lastSnappedId = null;
        }
      } else {
        displayBeat = rawBeat;
        lastSnappedId = null;
      }

      applyScrubVisual(displayBeat, snapped, precisionLabel, isFine, e.clientX);
      lastClientX = e.clientX;
      lastMoveTime = now;
    });

    function finishScrub(e) {
      if (!dragging) return;
      dragging = false;
      if (pointerId !== null && scrub.releasePointerCapture) {
        try { scrub.releasePointerCapture(pointerId); } catch (_) {}
      }
      pointerId = null;

      // Quick tap inside a chapter segment: if user tapped near the start/label, snap to that chapter
      if (movedMax < 8 && state.score && trackRect && e) {
        const info = describeBeat(displayBeat);
        const chapterStart = info.chapter.id === 'A' ? 0 : info.chapter.snapBeat;
        const tappedTopHalf = (e.clientY - trackRect.top) < 20;
        if (tappedTopHalf) {
          displayBeat = chapterStart;
        }
      }

      scrub.classList.remove('is-scrubbing', 'is-snapped', 'is-fine');
      state.els.scrubberTooltip.hidden = true;
      scrubberChapterRefs.forEach(({ seg }) => seg.classList.remove('is-hovered'));

      state.currentBeat = Math.max(0, Math.min(state.score.totalBeats - 0.1, displayBeat));
      const pIdx = findPageForBeat(state.currentBeat);
      syncSlotsForJump(pIdx);
      updateVisualsForBeat(state.currentBeat);

      if (wasPlaying) {
        startPlaybackFromBeat(state.currentBeat);
      }
    }

    scrub.addEventListener('pointerup', finishScrub);
    scrub.addEventListener('pointercancel', finishScrub);

    // Keyboard accessibility (arrows nudge 1 bar, Shift+arrows jump chapter)
    scrub.addEventListener('keydown', (e) => {
      if (!state.score) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        const dir = e.key === 'ArrowRight' ? 1 : -1;
        if (e.shiftKey) {
          const chapters = getChapterRanges();
          const cur = describeBeat(state.currentBeat).chapter;
          const idx = chapters.findIndex((c) => c.id === cur.id);
          const next = chapters[Math.max(0, Math.min(chapters.length - 1, idx + dir))];
          if (next) jumpToSection(next.id);
        } else {
          jumpToBeat(state.currentBeat + dir * 2);
        }
      }
    });
  }

  function renderMixerSliders() {
    const host = state.els.mixerSliders;
    if (!host) return;
    host.innerHTML = '';

    MIXER_CHANNELS.forEach((ch) => {
      const chState = state.channels[ch.id];
      const card = document.createElement('div');
      card.className = 'conductor-fader';
      card.style.setProperty('--ch-color', ch.color);
      card.dataset.channel = ch.id;

      card.innerHTML = `
        <div class="conductor-fader__head">
          <span class="conductor-fader__dot" aria-hidden="true"></span>
          <span class="conductor-fader__name">${ch.label}</span>
          <span class="conductor-fader__pct">${Math.round(chState.vol * 100)}%</span>
        </div>
        <input type="range" class="conductor-fader__range" min="0" max="100" step="5" value="${Math.round(chState.vol * 100)}" aria-label="Głośność: ${ch.label}">
        <div class="conductor-fader__actions">
          <button type="button" class="conductor-fader__btn conductor-fader__btn--mute" aria-pressed="false" title="Wycisz ${ch.label}">M</button>
          <button type="button" class="conductor-fader__btn conductor-fader__btn--solo" aria-pressed="false" title="Solo ${ch.label}">S</button>
        </div>
      `;

      const range = card.querySelector('.conductor-fader__range');
      const pct = card.querySelector('.conductor-fader__pct');
      const btnMute = card.querySelector('.conductor-fader__btn--mute');
      const btnSolo = card.querySelector('.conductor-fader__btn--solo');

      range.addEventListener('input', () => {
        const val = parseInt(range.value, 10) / 100;
        chState.vol = val;
        if (val > 0 && chState.muted) {
          chState.muted = false;
        }
        pct.textContent = `${Math.round(val * 100)}%`;
        updateMixerButtonsUI();
        syncAllChannelGains();
      });

      btnMute.addEventListener('click', () => {
        chState.muted = !chState.muted;
        if (chState.muted) chState.solo = false;
        updateMixerButtonsUI();
        syncAllChannelGains();
      });

      btnSolo.addEventListener('click', () => {
        chState.solo = !chState.solo;
        if (chState.solo) chState.muted = false;
        updateMixerButtonsUI();
        syncAllChannelGains();
      });

      host.appendChild(card);
    });
  }

  function updateMixerButtonsUI() {
    if (!state.els || !state.els.mixerSliders) return;
    const anySolo = MIXER_CHANNELS.some((ch) => state.channels[ch.id].solo);
    state.els.mixerSliders.querySelectorAll('.conductor-fader').forEach((card) => {
      const id = card.dataset.channel;
      const ch = state.channels[id];
      const muted = ch.muted || (anySolo && !ch.solo);
      card.classList.toggle('is-muted', muted);
      card.classList.toggle('is-solo', ch.solo);
      const bm = card.querySelector('.conductor-fader__btn--mute');
      const bs = card.querySelector('.conductor-fader__btn--solo');
      if (bm) {
        bm.classList.toggle('is-active', ch.muted);
        bm.setAttribute('aria-pressed', String(ch.muted));
      }
      if (bs) {
        bs.classList.toggle('is-active', ch.solo);
        bs.setAttribute('aria-pressed', String(ch.solo));
      }
    });
  }

  function updateTempoUI() {
    if (!state.els) return;
    state.els.bpmText.textContent = `${state.tempo} BPM`;
    state.els.btnBpmDown.disabled = state.tempo <= TEMPO_OPTIONS[0];
    state.els.btnBpmUp.disabled = state.tempo >= TEMPO_OPTIONS[TEMPO_OPTIONS.length - 1];
    if (state.score) {
      const info = describeBeat(state.currentBeat);
      updateScrubberUI(state.currentBeat, info.chapter.id);
    }
  }

  function stepTempo(delta) {
    const idx = TEMPO_OPTIONS.indexOf(state.tempo);
    const nextIdx = Math.max(0, Math.min(TEMPO_OPTIONS.length - 1, (idx < 0 ? 3 : idx) + delta));
    const nextTempo = TEMPO_OPTIONS[nextIdx];
    if (nextTempo === state.tempo) return;
    const wasPlaying = state.isPlaying;
    const curBeat = wasPlaying ? getBeatNow() : state.currentBeat;
    state.tempo = nextTempo;
    updateTempoUI();
    if (wasPlaying) {
      stopPlayback(true, { skipBroadcast: true });
      startPlaybackFromBeat(curBeat);
    }
  }

  function getChannelLabel(chId) {
    const found = MIXER_CHANNELS.find((c) => c.id === chId);
    return found ? found.label : 'Alt';
  }

  function applyMixerPreset(focusVoiceId) {
    MIXER_CHANNELS.forEach((ch) => {
      const c = state.channels[ch.id];
      c.muted = false;
      c.solo = false;
      if (focusVoiceId) {
        c.vol = ch.id === focusVoiceId ? 1.0 : 0.0;
      } else {
        c.vol = ch.defaultVol;
      }
    });
    if (state.els && state.els.mixerSliders) {
      renderMixerSliders();
      updateMixerButtonsUI();
    }
    syncAllChannelGains();
  }

  function flashSyncStatus(message) {
    if (!state.els || !state.els.syncText || !state.leaderSessionOn) return;
    if (state.syncHintTimer) clearTimeout(state.syncHintTimer);
    state.els.syncText.textContent = message;
    state.syncHintTimer = setTimeout(() => {
      state.syncHintTimer = null;
      updateSyncBarUI();
    }, 1800);
  }

  function updateSyncBarUI(rxStateOverride, detail) {
    const els = state.els;
    if (!els || !els.syncBar) return;

    const isFollower = state.mode === 'follower';
    const showLeader = !isFollower && state.leaderSessionOn;

    if (els.btnSession) {
      els.btnSession.hidden = isFollower;
      els.btnSession.classList.toggle('is-active', showLeader);
      els.btnSession.setAttribute('aria-pressed', String(showLeader));
      if (els.sessionLabel) {
        els.sessionLabel.textContent = showLeader ? 'Sesja ON' : 'Sesja';
      }
    }

    if (els.btLatencyRow) {
      els.btLatencyRow.hidden = !isFollower;
      if (isFollower && global.ChoirUltrasonicSync && els.btLatencyRange && els.btLatencyVal) {
        const ms = global.ChoirUltrasonicSync.getLatencyOffsetMs();
        els.btLatencyRange.value = String(ms);
        els.btLatencyVal.textContent = `${ms} ms`;
      }
    }

    if (!isFollower && !showLeader) {
      els.syncBar.hidden = true;
      els.syncBar.classList.remove('is-leader', 'is-armed', 'is-error');
      return;
    }

    els.syncBar.hidden = false;
    els.syncBar.classList.remove('is-leader', 'is-armed', 'is-error');

    if (showLeader) {
      els.syncBar.classList.add('is-leader');
      els.syncText.textContent = 'Sesja wielourządzeniowa (Prowadzący · 19.1–20.2 kHz)';
      els.syncHint.textContent = 'Użyj wbudowanego głośnika lub kabla — bez Bluetooth';
      els.btnFocusVoice.hidden = true;
      els.btnMicRetry.hidden = true;
      return;
    }

    // Follower ("Próba") mode
    const rxSt = rxStateOverride || (global.ChoirUltrasonicSync ? global.ChoirUltrasonicSync.getState().rxState : 'IDLE');
    els.btnFocusVoice.hidden = false;
    els.btnFocusVoice.textContent = `Głos: ${getChannelLabel(state.focusVoice)} · zmień`;
    els.btnMicRetry.hidden = rxSt !== 'ERROR';

    if (rxSt === 'STARTING') {
      els.syncText.textContent = 'Uruchamianie mikrofonu (19.1–20.2 kHz)…';
      els.syncHint.textContent = '';
    } else if (rxSt === 'LISTENING') {
      els.syncText.textContent = 'Nasłuchuję sygnału (19.1–20.2 kHz)…';
      els.syncHint.textContent = 'Używaj słuchawek · mikrofon nasłuchuje pokoju';
    } else if (rxSt === 'ARMED') {
      els.syncBar.classList.add('is-armed');
      els.syncText.textContent = 'Wykryto START — synchronizuję…';
      els.syncHint.textContent = detail && detail.snrDb ? `SNR ${detail.snrDb} dB` : '';
    } else if (rxSt === 'PLAYING') {
      const offsetTxt = detail && typeof detail.beatOffset === 'number'
        ? ` · ${formatBeatOffsetLabel(detail.beatOffset)} (${state.tempo} BPM)`
        : '';
      els.syncText.textContent = `Zsynchronizowano${offsetTxt}`;
      els.syncHint.textContent = 'Nasłuch STOP aktywny w tle';
    } else if (rxSt === 'ERROR') {
      els.syncBar.classList.add('is-error');
      els.syncText.textContent = (detail && detail.error) || (global.ChoirUltrasonicSync && global.ChoirUltrasonicSync.getState().errorMessage) || 'Brak dostępu do mikrofonu';
      els.syncHint.textContent = '';
    } else {
      els.syncText.textContent = 'Tryb próby — gotowy';
      els.syncHint.textContent = '';
    }
  }

  function startFollowerListening() {
    if (!global.ChoirUltrasonicSync || !state.isOpen || state.mode !== 'follower') return;
    const ctx = ensureAudioGraph();
    global.ChoirUltrasonicSync.startListening(ctx, {
      onStateChange: (rxSt, detail) => {
        if (!state.isOpen || state.mode !== 'follower') return;
        updateSyncBarUI(rxSt, detail);
      },
      onPlayCue: ({ targetPlayTime, beatOffset, tempoIdx }) => {
        if (!state.isOpen || state.mode !== 'follower' || !state.score) return;
        if (typeof tempoIdx === 'number' && TEMPO_OPTIONS[tempoIdx]) {
          state.tempo = TEMPO_OPTIONS[tempoIdx];
          updateTempoUI();
        }
        let targetBeat = state.currentBeat;
        const decodedBeat = typeof beatOffset === 'number' ? beatOffset * 2 : null;
        if (typeof decodedBeat === 'number' && decodedBeat >= 0 && decodedBeat < state.score.totalBeats) {
          targetBeat = decodedBeat;
        }
        if (state.isPlaying) {
          stopPlayback(true, { skipBroadcast: true, preserveRxState: true });
        }
        state.currentBeat = targetBeat;
        const pIdx = findPageForBeat(targetBeat);
        syncSlotsForJump(pIdx);
        updateVisualsForBeat(targetBeat);
        updateSyncBarUI('PLAYING', { beatOffset: typeof decodedBeat === 'number' ? decodedBeat : targetBeat });
        startPlaybackFromBeat(targetBeat, { targetAudioTime: targetPlayTime, skipBroadcast: true });
      },
      onStopCue: () => {
        if (!state.isOpen || state.mode !== 'follower') return;
        stopPlayback(true, { skipBroadcast: true });
      }
    });
  }

  function syncRoleToLogger() {
    if (!global.ChoirUltrasonicSync) return;
    let roleLabel = 'LEADER(Sesja:OFF)';
    if (state.mode === 'follower') {
      roleLabel = `FOLLOWER(${getChannelLabel(state.focusVoice)})`;
    } else if (state.leaderSessionOn) {
      roleLabel = 'LEADER(Sesja:ON)';
    }
    global.ChoirUltrasonicSync.setRole(roleLabel, state.audioCtx);
  }

  let ulogUnsub = null;
  let ulogCopyTimer = null;

  function isUlogOpen(el) {
    if (!el) return false;
    return el.tagName === 'DIALOG' ? Boolean(el.open) : !el.hidden;
  }

  function refreshUltrasonicLogModal() {
    const els = state.els;
    if (!els || !els.ulogModal || !isUlogOpen(els.ulogModal) || !global.ChoirUltrasonicSync) return;
    const id = global.ChoirUltrasonicSync.getDeviceId();
    const role = global.ChoirUltrasonicSync.getRole();
    if (els.ulogBadge) {
      els.ulogBadge.textContent = `ID: ${id} · Rola: ${role}`;
    }
    if (els.ulogText) {
      const wasAtBottom = (els.ulogText.scrollHeight - els.ulogText.scrollTop - els.ulogText.clientHeight) < 36;
      els.ulogText.value = global.ChoirUltrasonicSync.getFormattedLog(state.audioCtx);
      if (wasAtBottom) {
        els.ulogText.scrollTop = els.ulogText.scrollHeight;
      }
    }
  }

  function openUltrasonicLogModal() {
    const els = state.els;
    if (!els || !els.ulogModal) return;
    syncRoleToLogger();
    if (global.FastShell) global.FastShell.openDialog(els.ulogModal);
    else els.ulogModal.hidden = false;
    refreshUltrasonicLogModal();
    if (els.ulogText) {
      els.ulogText.scrollTop = els.ulogText.scrollHeight;
    }
    if (ulogUnsub) {
      ulogUnsub();
      ulogUnsub = null;
    }
    if (global.ChoirUltrasonicSync) {
      ulogUnsub = global.ChoirUltrasonicSync.onLogChange(() => {
        refreshUltrasonicLogModal();
      });
    }
  }

  function closeUltrasonicLogModal() {
    const els = state.els;
    if (els && els.ulogModal) {
      if (global.FastShell) global.FastShell.closeDialog(els.ulogModal);
      else els.ulogModal.hidden = true;
    }
    if (ulogUnsub) {
      ulogUnsub();
      ulogUnsub = null;
    }
  }

  function setFollowerFocusVoice(voiceId) {
    state.focusVoice = voiceId || 'alt';
    applyMixerPreset(state.focusVoice);
    syncRoleToLogger();
    updateSyncBarUI();
  }

  function bindEvents() {
    const els = state.els;
    let metronomeTapCount = 0;
    let metronomeLastTapMs = 0;

    els.btnPlay.addEventListener('click', () => {
      if (global.ChoirAudio) global.ChoirAudio.unlock();
      if (state.isPlaying) {
        stopPlayback(true);
      } else {
        startPlaybackFromBeat(state.currentBeat);
      }
    });

    els.btnRestart.addEventListener('click', () => {
      if (global.ChoirAudio) global.ChoirAudio.playTap();
      const wasPlaying = state.isPlaying;
      stopPlayback(false, { skipBroadcast: wasPlaying });
      if (wasPlaying) {
        startPlaybackFromBeat(0);
      }
    });

    els.btnBpmDown.addEventListener('click', () => {
      if (global.ChoirAudio) global.ChoirAudio.playTap();
      stepTempo(-1);
    });

    els.btnBpmUp.addEventListener('click', () => {
      if (global.ChoirAudio) global.ChoirAudio.playTap();
      stepTempo(1);
    });

    els.btnMetronome.addEventListener('click', () => {
      state.metronomeOn = !state.metronomeOn;
      els.btnMetronome.classList.toggle('is-active', state.metronomeOn);
      els.btnMetronome.setAttribute('aria-pressed', String(state.metronomeOn));

      // Secret 10x rapid taps on Metronom opens the ultrasonic sync debug log
      const nowMs = Date.now();
      if (nowMs - metronomeLastTapMs > 2500) {
        metronomeTapCount = 1;
      } else {
        metronomeTapCount++;
      }
      metronomeLastTapMs = nowMs;
      if (metronomeTapCount >= 10) {
        metronomeTapCount = 0;
        openUltrasonicLogModal();
      }
    });

    if (els.btnCloseUlog) {
      els.btnCloseUlog.addEventListener('click', () => {
        closeUltrasonicLogModal();
      });
    }

    if (els.ulogModal) {
      els.ulogModal.addEventListener('click', (e) => {
        if (e.target === els.ulogModal) {
          closeUltrasonicLogModal();
        }
      });
    }

    if (els.btnUlogCopy) {
      els.btnUlogCopy.addEventListener('click', async () => {
        if (!global.ChoirUltrasonicSync) return;
        const text = global.ChoirUltrasonicSync.getFormattedLog(state.audioCtx);
        let copied = false;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          try {
            await navigator.clipboard.writeText(text);
            copied = true;
          } catch (_) {}
        }
        if (!copied && els.ulogText) {
          els.ulogText.value = text;
          els.ulogText.focus();
          els.ulogText.select();
          try {
            copied = document.execCommand('copy');
          } catch (_) {}
        }
        if (ulogCopyTimer) clearTimeout(ulogCopyTimer);
        els.btnUlogCopy.textContent = copied ? 'Skopiowano!' : 'Zaznaczono tekst';
        ulogCopyTimer = setTimeout(() => {
          els.btnUlogCopy.textContent = 'Kopiuj logi';
        }, 1600);
      });
    }

    if (els.btnUlogClear) {
      els.btnUlogClear.addEventListener('click', () => {
        if (global.ChoirUltrasonicSync) {
          global.ChoirUltrasonicSync.clearLog();
        }
        refreshUltrasonicLogModal();
      });
    }

    if (els.btnSession) {
      els.btnSession.addEventListener('click', () => {
        if (global.ChoirAudio) global.ChoirAudio.unlock();
        if (global.ChoirAudio) global.ChoirAudio.playTap();
        ensureAudioGraph();
        state.leaderSessionOn = !state.leaderSessionOn;
        syncRoleToLogger();
        updateSyncBarUI();
      });
    }

    if (els.btnFocusVoice) {
      els.btnFocusVoice.addEventListener('click', () => {
        if (global.ChoirAudio) global.ChoirAudio.playTap();
        if (typeof state.onRequestVoiceChange === 'function') {
          state.onRequestVoiceChange();
        }
      });
    }

    if (els.btnMicRetry) {
      els.btnMicRetry.addEventListener('click', () => {
        if (global.ChoirAudio) global.ChoirAudio.unlock();
        if (global.ChoirAudio) global.ChoirAudio.playTap();
        startFollowerListening();
      });
    }

    if (els.btLatencyRange) {
      els.btLatencyRange.addEventListener('input', () => {
        const ms = parseInt(els.btLatencyRange.value, 10) || 0;
        if (global.ChoirUltrasonicSync) {
          global.ChoirUltrasonicSync.setLatencyOffsetMs(ms);
        }
        if (els.btLatencyVal) {
          els.btLatencyVal.textContent = `${ms} ms`;
        }
      });
    }

    els.btnMixerToggle.addEventListener('click', () => {
      state.mixerOpen = !state.mixerOpen;
      els.mixerPanel.hidden = !state.mixerOpen;
      els.btnMixerToggle.classList.toggle('is-active', state.mixerOpen);
      els.btnMixerToggle.setAttribute('aria-expanded', String(state.mixerOpen));
    });

    setupScrubberInteraction();

    // Automatically re-slice half-pages (2 bars <-> 4 bars) when crossing phone/tablet breakpoint
    let resizeTimer = null;
    global.addEventListener('resize', () => {
      if (!state.isOpen || !state.score) return;
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        resizeTimer = null;
        repaginateIfNeeded(false);
      }, 120);
    });
  }

  function repaginateIfNeeded(force) {
    if (!state.score) return false;
    const nowPhone = isPhoneLayout();
    const targetPerPage = nowPhone ? 2 : 4;
    const curPerPage = state.score.pages.length ? state.score.pages[0].measures.length : 0;
    if (!force && state.isPhoneMode === nowPhone && curPerPage === targetPerPage) {
      return false;
    }
    state.isPhoneMode = nowPhone;
    state.score.pages = buildConductorPages(state.score.measures, targetPerPage);
    ['top', 'bottom'].forEach((sn) => {
      if (state.slots[sn].fadeTimer) {
        clearTimeout(state.slots[sn].fadeTimer);
        state.slots[sn].fadeTimer = null;
      }
      state.slots[sn].pageIndex = -1;
      state.slots[sn].pendingPageIndex = -1;
      state.slots[sn].renderer = null;
      if (state.els) {
        const el = sn === 'top' ? state.els.slotTop : state.els.slotBottom;
        if (el) el.classList.remove('is-fading');
      }
    });
    if (state.isOpen) {
      const beat = state.isPlaying ? getBeatNow() : state.currentBeat;
      const pageIdx = findPageForBeat(beat);
      syncSlotsForJump(pageIdx);
      updateVisualsForBeat(state.isPlaying || beat > 0 ? beat : -1);
    }
    return true;
  }

  async function open(opts) {
    const els = ensureElements();
    state.isOpen = true;
    state.mode = (opts && opts.mode === 'follower') ? 'follower' : 'conductor';
    state.focusVoice = state.mode === 'follower' ? (opts && opts.focusVoice ? opts.focusVoice : 'alt') : null;
    state.onRequestVoiceChange = opts && typeof opts.onRequestVoiceChange === 'function' ? opts.onRequestVoiceChange : null;
    if (state.mode === 'follower') {
      state.leaderSessionOn = false;
    }
    state.metronomeOn = state.mode !== 'follower';
    state.isPhoneMode = isPhoneLayout();

    // Apply default mixer preset: all voices 85% for Conductor; chosen voice 100% & others 0% for Follower
    applyMixerPreset(state.mode === 'follower' ? state.focusVoice : null);
    syncRoleToLogger();
    updateTempoUI();
    updateSyncBarUI();
    els.btnMetronome.classList.toggle('is-active', state.metronomeOn);
    els.btnMetronome.setAttribute('aria-pressed', String(state.metronomeOn));
    els.mixerPanel.hidden = !state.mixerOpen;
    els.btnMixerToggle.classList.toggle('is-active', state.mixerOpen);

    if (state.mode === 'follower') {
      startFollowerListening();
    } else if (global.ChoirUltrasonicSync) {
      global.ChoirUltrasonicSync.stopListening();
    }

    if (!state.score) {
      els.slotTopHost.innerHTML = '<div class="score-loading">Ładowanie pełnej partytury…</div>';
      els.slotBottomHost.innerHTML = '';
      if (!state.loadingPromise) {
        state.loadingPromise = loadConductorScore();
      }
      try {
        state.score = await state.loadingPromise;
      } catch (err) {
        els.slotTopHost.innerHTML = `<div class="score-loading">${err.message || 'Błąd ładowania partytury'}</div>`;
        state.loadingPromise = null;
        return;
      }
    }

    const wantPerPage = getMeasuresPerPage();
    if (state.score.pages.length && state.score.pages[0].measures.length !== wantPerPage) {
      state.score.pages = buildConductorPages(state.score.measures, wantPerPage);
      state.slots.top.pageIndex = -1;
      state.slots.bottom.pageIndex = -1;
    }

    state.currentBeat = 0;
    renderScrubberChapters();
    loadPageIntoSlot('top', 0, false);
    loadPageIntoSlot('bottom', 1, false);
    setActiveSlot('top');
    updateVisualsForBeat(-1);
    if (global.ChoirAudio && typeof global.ChoirAudio.warmDspOnIdle === 'function') {
      global.ChoirAudio.warmDspOnIdle(state.audioCtx);
    }
  }

  function close() {
    state.isOpen = false;
    state.leaderSessionOn = false;
    closeUltrasonicLogModal();
    if (state.syncHintTimer) {
      clearTimeout(state.syncHintTimer);
      state.syncHintTimer = null;
    }
    stopPlayback(false, { skipBroadcast: true });
    if (global.ChoirUltrasonicSync) {
      global.ChoirUltrasonicSync.stopListening();
    }
    updateSyncBarUI();
  }

  global.ChoirConductor = {
    open,
    close,
    jumpToSection,
    jumpToBeat,
    setFollowerFocusVoice,
    getState: () => ({
      isOpen: state.isOpen,
      mode: state.mode,
      leaderSessionOn: state.leaderSessionOn,
      focusVoice: state.focusVoice,
      isPhoneMode: state.isPhoneMode,
      measuresPerPage: state.score && state.score.pages.length ? state.score.pages[0].measures.length : 0,
      isPlaying: state.isPlaying,
      tempo: state.tempo,
      currentBeat: state.currentBeat,
      activeSlot: state.activeSlot,
      topPage: state.slots.top.pageIndex,
      bottomPage: state.slots.bottom.pageIndex,
      totalPages: state.score ? state.score.pages.length : 0
    })
  };

  // Standalone MPA boot on conductor.html
  if (document.body && document.body.dataset.page === 'conductor') {
    const bootStandalone = () => {
      const params = new URLSearchParams(global.location.search);
      const isRehearsal = params.get('mode') === 'rehearsal';
      const voiceParam = params.get('voice') || '';
      const voiceModal = document.getElementById('rehearsal-voice-modal');
      const btnCloseVoiceModal = document.getElementById('btn-close-rehearsal-voice-modal');

      function openVoicePicker() {
        if (!voiceModal) return;
        if (global.FastShell) global.FastShell.openDialog(voiceModal);
        else voiceModal.hidden = false;
      }

      function closeVoicePicker() {
        if (!voiceModal) return;
        if (global.FastShell) global.FastShell.closeDialog(voiceModal);
        else voiceModal.hidden = true;
      }

      if (voiceModal) {
        if (global.FastShell) global.FastShell.bindDialogBackdropClose(voiceModal);
        if (btnCloseVoiceModal) {
          btnCloseVoiceModal.addEventListener('click', () => {
            if (global.FastShell) global.FastShell.playUiTap();
            closeVoicePicker();
          });
        }
        voiceModal.querySelectorAll('.rehearsal-voice-btn').forEach((btn) => {
          btn.addEventListener('click', () => {
            const v = btn.dataset.rehearsalVoice || 'alt';
            if (global.ChoirAudio) global.ChoirAudio.unlock();
            if (global.FastShell) global.FastShell.playUiTap();
            closeVoicePicker();
            const nextUrl = global.FastShell
              ? global.FastShell.buildConductorUrl('rehearsal', v)
              : `./conductor.html?mode=rehearsal&voice=${encodeURIComponent(v)}`;
            if (global.history && typeof global.history.replaceState === 'function') {
              global.history.replaceState(null, '', nextUrl);
            }
            if (state.isOpen && state.mode === 'follower') {
              setFollowerFocusVoice(v);
            } else {
              open({ mode: 'follower', focusVoice: v, onRequestVoiceChange: openVoicePicker });
            }
          });
        });
      }

      const btnClose = document.getElementById('btn-close-conductor');
      if (btnClose) {
        btnClose.addEventListener('click', (e) => {
          close();
          if (btnClose.tagName !== 'A') {
            e.preventDefault();
            global.location.href = global.FastShell ? global.FastShell.buildHomeUrl() : './index.html';
          }
        });
      }

      global.addEventListener('pagehide', () => {
        close();
      });

      if (isRehearsal && !voiceParam) {
        open({ mode: 'follower', focusVoice: 'alt', onRequestVoiceChange: openVoicePicker });
        openVoicePicker();
      } else if (isRehearsal) {
        open({ mode: 'follower', focusVoice: voiceParam, onRequestVoiceChange: openVoicePicker });
      } else {
        open({ mode: 'conductor' });
      }
    };

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', bootStandalone);
    } else {
      bootStandalone();
    }
  }
})(window);
