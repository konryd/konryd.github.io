(function (global) {
  'use strict';

  const STEP_TO_DIATONIC = { C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6 };

  function getText(parent, selector) {
    const el = parent.querySelector(selector);
    return el ? (el.textContent || '').trim() : '';
  }

  function pitchToStaffSteps(step, octave, clefSign, clefOctaveChange) {
    const displayedOctave = octave - (clefOctaveChange || 0);
    const diatonic = displayedOctave * 7 + (STEP_TO_DIATONIC[step] || 0);
    // Treble (G2): bottom line = E4; Bass (F4): bottom line = G2
    const refLine = clefSign === 'F'
      ? (2 * 7 + STEP_TO_DIATONIC.G)
      : (4 * 7 + STEP_TO_DIATONIC.E);
    return diatonic - refLine;
  }

  function parseMusicXML(xmlString, options) {
    const opts = options || {};
    const parser = new DOMParser();
    const doc = parser.parseFromString(xmlString, 'application/xml');
    const parseError = doc.querySelector('parsererror');
    if (parseError) {
      throw new Error('Nie udało się odczytać pliku MusicXML.');
    }

    const part = opts.partId
      ? doc.querySelector(`part[id="${opts.partId}"]`)
      : doc.querySelector('part');
    if (!part) {
      throw new Error(`Brak partii${opts.partId ? ' ' + opts.partId : ''} w pliku MusicXML.`);
    }

    let divisions = 4;
    let beatsPerMeasure = 2;
    let beatType = 4;
    let keyFifths = 0;
    let clefSign = 'G';
    let clefOctaveChange = 0;
    let tempo = 80;

    // Also inspect P1 for global tempo if this part doesn't specify one
    const firstPartSound = doc.querySelector('part sound[tempo]');
    if (firstPartSound && firstPartSound.getAttribute('tempo')) {
      const t = parseFloat(firstPartSound.getAttribute('tempo'));
      if (!Number.isNaN(t) && t > 0) tempo = t;
    }

    const rawMeasures = [];
    const measureEls = Array.from(part.querySelectorAll(':scope > measure'));
    const p1Rehearsals = new Map();
    if (opts.copyRehearsalsFromP1) {
      const p1El = doc.querySelector('part[id="P1"]');
      if (p1El) {
        p1El.querySelectorAll(':scope > measure').forEach((pm) => {
          const rEl = pm.querySelector('direction rehearsal');
          const rTxt = rEl ? (rEl.textContent || '').trim() : '';
          if (rTxt) {
            const mNum = parseInt(pm.getAttribute('number'), 10);
            if (!Number.isNaN(mNum)) p1Rehearsals.set(mNum, rTxt);
          }
        });
      }
    }

    for (const mEl of measureEls) {
      const attrs = mEl.querySelector(':scope > attributes');
      if (attrs) {
        const divText = getText(attrs, 'divisions');
        if (divText) divisions = parseInt(divText, 10) || divisions;

        const fifthsText = getText(attrs, 'key > fifths');
        if (fifthsText !== '') keyFifths = parseInt(fifthsText, 10);

        const bText = getText(attrs, 'time > beats');
        const btText = getText(attrs, 'time > beat-type');
        if (bText) beatsPerMeasure = parseInt(bText, 10) || beatsPerMeasure;
        if (btText) beatType = parseInt(btText, 10) || beatType;

        const signText = getText(attrs, 'clef > sign');
        if (signText) clefSign = signText;

        const octChangeText = getText(attrs, 'clef > clef-octave-change');
        if (octChangeText !== '') clefOctaveChange = parseInt(octChangeText, 10) || 0;
      }

      const soundEl = mEl.querySelector('direction > sound[tempo], sound[tempo]');
      if (soundEl && soundEl.getAttribute('tempo')) {
        const parsedTempo = parseFloat(soundEl.getAttribute('tempo'));
        if (!Number.isNaN(parsedTempo) && parsedTempo > 0) {
          tempo = parsedTempo;
        }
      }

      const mNumParsed = parseInt(mEl.getAttribute('number'), 10) || rawMeasures.length + 1;
      const rehearsalEl = mEl.querySelector('direction rehearsal');
      const rehearsal = (rehearsalEl ? (rehearsalEl.textContent || '').trim() : null)
        || p1Rehearsals.get(mNumParsed)
        || null;

      const notes = [];
      let measureBeatCursor = 0;
      const noteEls = Array.from(mEl.querySelectorAll(':scope > note'));
      const chordPick = opts.chordPick || 'bottom';
      const STEP_TO_SEMITONE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

      for (const nEl of noteEls) {
        if (nEl.querySelector(':scope > chord')) {
          if (notes.length > 0 && !notes[notes.length - 1].isRest) {
            const step = getText(nEl, 'pitch > step') || 'G';
            const alterText = getText(nEl, 'pitch > alter');
            const alter = alterText === '' ? 0 : parseInt(alterText, 10);
            const octave = parseInt(getText(nEl, 'pitch > octave'), 10) || 4;
            const prev = notes[notes.length - 1];
            const prevMidi = prev.pitch
              ? (prev.pitch.octave + 1) * 12 + (STEP_TO_SEMITONE[prev.pitch.step] || 0) + (prev.pitch.alter || 0)
              : -1;
            const curMidi = (octave + 1) * 12 + (STEP_TO_SEMITONE[step] || 0) + alter;
            const shouldReplace = chordPick === 'top'
              ? curMidi > prevMidi
              : curMidi < prevMidi;
            if (shouldReplace) {
              prev.pitch = {
                step,
                alter,
                octave,
                staffStep: pitchToStaffSteps(step, octave, clefSign, clefOctaveChange)
              };
              prev.accidental = getText(nEl, 'accidental') || null;
              if (chordPick === 'top') {
                prev.stem = 'down';
              }
            }
          }
          continue;
        }

        const isRest = Boolean(nEl.querySelector(':scope > rest'));
        const durRaw = parseInt(getText(nEl, 'duration'), 10);
        const duration = Number.isNaN(durRaw) ? divisions * beatsPerMeasure : durRaw;
        const durationBeats = duration / divisions;

        const type = getText(nEl, 'type') || (isRest ? 'whole' : 'quarter');
        const dots = nEl.querySelectorAll(':scope > dot').length;

        let pitch = null;
        if (!isRest) {
          const step = getText(nEl, 'pitch > step') || 'G';
          const alterText = getText(nEl, 'pitch > alter');
          const octave = parseInt(getText(nEl, 'pitch > octave'), 10) || 4;
          pitch = {
            step,
            alter: alterText === '' ? 0 : parseInt(alterText, 10),
            octave,
            staffStep: pitchToStaffSteps(step, octave, clefSign, clefOctaveChange)
          };
        }

        const accidental = getText(nEl, 'accidental') || null;
        const stem = getText(nEl, 'stem') || 'up';

        const beams = {};
        nEl.querySelectorAll(':scope > beam').forEach((bEl) => {
          const num = bEl.getAttribute('number') || '1';
          beams[num] = (bEl.textContent || '').trim();
        });

        const ties = Array.from(nEl.querySelectorAll(':scope > tie')).map(
          (t) => t.getAttribute('type')
        );

        const slurs = Array.from(nEl.querySelectorAll('notations > slur')).map(
          (s) => s.getAttribute('type')
        );

        const hasStaccato = Boolean(nEl.querySelector('notations > articulations > staccato'));
        const hasScoop = Boolean(nEl.querySelector('notations > articulations > scoop'));
        const noteheadText = getText(nEl, 'notehead').toLowerCase();
        const isShout = !isRest && (noteheadText === 'x' || noteheadText === 'cross');

        let lyric = null;
        const lyricEl = nEl.querySelector(':scope > lyric');
        if (lyricEl) {
          let text = getText(lyricEl, 'text').replace(/`/g, '\u2019');
          if (text === 'bot,') text = 'bor,';
          else if (text === 'shou') text = 'you';
          else if (text === 'goi') text = 'go';
          else if (text === 'winds') text = 'wings';
          else if (text === 'Lika') text = 'Like';
          const syllabic = getText(lyricEl, 'syllabic') || 'single';
          if (text) {
            lyric = { text, syllabic };
          }
        }

        notes.push({
          isRest,
          pitch,
          duration,
          durationBeats,
          offsetBeats: measureBeatCursor,
          type,
          dots,
          accidental,
          stem,
          beams,
          ties,
          slurs,
          hasStaccato,
          hasScoop,
          isShout,
          lyric
        });

        measureBeatCursor += durationBeats;
      }

      const hasSoundingNote = notes.some((n) => !n.isRest);
      rawMeasures.push({
        number: parseInt(mEl.getAttribute('number'), 10) || rawMeasures.length + 1,
        beatsPerMeasure,
        beatType,
        keyFifths,
        rehearsal,
        hasSoundingNote,
        notes
      });
    }

    function makePaddingRests(startBeatOffset, spanBeats) {
      const rests = [];
      let cursor = startBeatOffset;
      let rem = spanBeats;
      const chunks = [
        { beats: 1.0, type: 'quarter' },
        { beats: 0.5, type: 'eighth' },
        { beats: 0.25, type: '16th' }
      ];
      while (rem > 0.001) {
        const picked = chunks.find((c) => c.beats <= rem + 0.001) || { beats: rem, type: '16th' };
        rests.push({
          isRest: true,
          pitch: null,
          duration: Math.round(picked.beats * divisions),
          durationBeats: picked.beats,
          offsetBeats: cursor,
          type: picked.type,
          dots: 0,
          accidental: null,
          stem: 'up',
          beams: {},
          ties: [],
          slurs: [],
          hasStaccato: false,
          hasScoop: false,
          lyric: null
        });
        cursor += picked.beats;
        rem -= picked.beats;
      }
      return rests;
    }

    let firstActiveIdx = 0;
    let lastActiveIdx = rawMeasures.length - 1;

    if (opts.measureRange) {
      const { startMeasure, endMeasure } = opts.measureRange;
      if (typeof startMeasure === 'number') {
        const idx = rawMeasures.findIndex((m) => m.number >= startMeasure);
        if (idx >= 0) firstActiveIdx = idx;
      }
      if (typeof endMeasure === 'number') {
        let idx = -1;
        for (let i = rawMeasures.length - 1; i >= 0; i--) {
          if (rawMeasures[i].number <= endMeasure) {
            idx = i;
            break;
          }
        }
        if (idx >= firstActiveIdx) lastActiveIdx = idx;
      }
    } else {
      // Trim trailing empty all-rest measures
      while (lastActiveIdx > 0 && !rawMeasures[lastActiveIdx].hasSoundingNote) {
        lastActiveIdx -= 1;
      }

      // Optionally trim leading all-rest measures (e.g. Soprano resting M1..M9 before Section D)
      if (opts.trimLeadingRests) {
        while (firstActiveIdx < lastActiveIdx && !rawMeasures[firstActiveIdx].hasSoundingNote) {
          firstActiveIdx += 1;
        }
      }
    }

    const measures = rawMeasures.slice(firstActiveIdx, lastActiveIdx + 1).map((m) =>
      Object.assign({}, m, {
        notes: m.notes.map((n) => Object.assign({}, n, {
          beams: Object.assign({}, n.beams),
          lyric: n.lyric ? Object.assign({}, n.lyric) : null
        }))
      })
    );

    if (opts.measureRange && measures.length > 0) {
      const { startBeatInFirst, endBeatInLast } = opts.measureRange;

      if (typeof startBeatInFirst === 'number' && startBeatInFirst > 0) {
        const firstM = measures[0];
        const kept = firstM.notes.filter((n) => n.offsetBeats >= startBeatInFirst - 0.001);
        firstM.notes = makePaddingRests(0, startBeatInFirst).concat(kept);
        firstM.rehearsal = null;
      }

      if (typeof endBeatInLast === 'number' && endBeatInLast > 0) {
        const lastM = measures[measures.length - 1];
        const kept = lastM.notes.filter((n) => n.offsetBeats < endBeatInLast - 0.001);
        const padSpan = Math.max(0, lastM.beatsPerMeasure - endBeatInLast);
        lastM.notes = kept.concat(makePaddingRests(endBeatInLast, padSpan));
      }
    }

    if (opts.syllableMode === 'daba') {
      // Pair sounding notes into da-ba within contiguous non-rest phrases so rests reset pairing cleanly
      const phrases = [];
      let currentPhrase = [];
      measures.forEach((m) => {
        m.notes.forEach((n) => {
          if (n.isRest) {
            if (currentPhrase.length) {
              phrases.push(currentPhrase);
              currentPhrase = [];
            }
            return;
          }
          if (n.ties && n.ties.includes('stop')) return;
          currentPhrase.push(n);
        });
      });
      if (currentPhrase.length) {
        phrases.push(currentPhrase);
      }

      phrases.forEach((phrase) => {
        phrase.forEach((n, idx) => {
          const isFirstOfPair = idx % 2 === 0;
          const hasPartner = idx + 1 < phrase.length;
          if (isFirstOfPair) {
            n.lyric = {
              text: 'da',
              syllabic: hasPartner ? 'begin' : 'single',
              displayHyphen: hasPartner
            };
          } else {
            n.lyric = {
              text: 'ba',
              syllabic: 'end',
              displayHyphen: false
            };
          }
        });
      });
    }

    // Optional emphasis on the first N (1 or 2) notes of every 4-sixteenth-note passage
    const accentCount = typeof opts.sixteenthAccentCount === 'number' ? opts.sixteenthAccentCount : 0;
    if (accentCount > 0) {
      measures.forEach((m) => {
        const notes = m.notes || [];
        let i = 0;
        while (i <= notes.length - 4) {
          const first = notes[i];
          const startsOnBeat = first && !first.isRest && Math.abs(first.offsetBeats - Math.round(first.offsetBeats)) < 0.02;
          const isFourSixteenths = startsOnBeat &&
            [0, 1, 2, 3].every((k) => {
              const nk = notes[i + k];
              return nk && !nk.isRest && Math.abs(nk.durationBeats - 0.25) < 0.02;
            });

          if (isFourSixteenths) {
            for (let k = 0; k < 4; k++) {
              const nk = notes[i + k];
              if (k < accentCount) {
                nk.gainScale = 1.48;
                nk.toneStyle = 'accent';
                nk.accentText = true;
                if (nk.lyric && nk.lyric.text && opts.syllableMode === 'daba') {
                  nk.lyric.text = nk.lyric.text.toUpperCase();
                }
              } else {
                nk.gainScale = 0.34;
                nk.toneStyle = 'soft';
                nk.softText = true;
              }
            }
            i += 4;
          } else {
            i += 1;
          }
        }
      });
    }

    const hasDocRehearsalA = Array.from(doc.querySelectorAll('direction rehearsal')).some(
      (el) => (el.textContent || '').trim() === 'A'
    );
    const activeKeyFifths = measures.length > 0 && typeof measures[0].keyFifths === 'number'
      ? measures[0].keyFifths
      : keyFifths;

    return {
      divisions,
      beatsPerMeasure,
      beatType,
      keyFifths: activeKeyFifths,
      clefSign,
      clefOctaveChange,
      tempo,
      trimmedLeadingMeasures: firstActiveIdx,
      suppressAutoRehearsal: Boolean(opts.measureRange || hasDocRehearsalA),
      disablePassCollapse: Boolean(opts.disablePassCollapse),
      syllableMode: opts.syllableMode || null,
      measures
    };
  }

  function buildLyricsModel(allMeasures, lyricsOpts) {
    const disablePassCollapse = Boolean(lyricsOpts && lyricsOpts.disablePassCollapse);
    const rawTokens = [];
    let currentSectionReh = null;
    allMeasures.forEach((m, mIdx) => {
      if (m.isCountIn) return;
      if (m.rehearsal) currentSectionReh = m.rehearsal;
      const nextM = allMeasures[mIdx + 1];
      m.notes.forEach((n) => {
        if (!n.isRest && n.lyric && n.lyric.text) {
          // If a late pickup note (e.g. M16 beat 1.5 "And the") leads directly into a new rehearsal section (M17 [C]),
          // attribute the pickup to that upcoming section so the lyrics header reads "Sekcja C" cleanly.
          const isPickupIntoNextSection = Boolean(
            nextM && !nextM.isCountIn && nextM.rehearsal && n.offsetBeats >= (m.beatsPerMeasure - 0.6)
          );
          rawTokens.push({
            text: n.lyric.text,
            syllabic: n.lyric.syllabic,
            displayHyphen: Boolean(n.lyric.displayHyphen),
            startBeat: n.startBeat,
            endBeat: n.endBeat,
            measureNumber: m.number,
            sectionRehearsal: isPickupIntoNextSection ? nextM.rehearsal : currentSectionReh,
            hasScoop: n.hasScoop,
            accentText: Boolean(n.accentText),
            softText: Boolean(n.softText)
          });
        } else if (!n.isRest && !n.lyric && rawTokens.length > 0) {
          // Melisma continuation note without its own lyric extends the previous syllable's endBeat
          rawTokens[rawTokens.length - 1].endBeat = n.endBeat;
        }
      });
    });

    // Merge standalone punctuation tokens (e.g. final slurred "!" on M25) into the previous syllable
    const mergedTokens = [];
    for (const tok of rawTokens) {
      if (/^[!?.,;:]+$/.test(tok.text) && mergedTokens.length > 0) {
        const prev = mergedTokens[mergedTokens.length - 1];
        prev.text += tok.text;
        prev.endBeat = tok.endBeat;
      } else {
        mergedTokens.push(Object.assign({}, tok));
      }
    }

    // Detect repeated verse passes by matching the opening 4-syllable signature of Pass 1
    // (skip for da-ba syllable drills where every pair repeats "da-ba"!)
    const isDaBaTokens =
      mergedTokens.length > 0 &&
      mergedTokens.every((t) => {
        const lw = t.text.toLowerCase();
        return lw === 'da' || lw === 'ba';
      });
    const sigLen = Math.min(4, mergedTokens.length);
    const openingSig = mergedTokens.slice(0, sigLen).map((t) => t.text.toLowerCase());

    const passes = [];
    if (disablePassCollapse) {
      if (mergedTokens.length > 0) {
        passes.push(mergedTokens);
      }
    } else {
      let currentPass = [];
      for (let i = 0; i < mergedTokens.length; i++) {
        let isNewPass = false;
        if (!isDaBaTokens && currentPass.length >= 16 && sigLen >= 3 && i + sigLen <= mergedTokens.length) {
          let matches = true;
          for (let k = 0; k < sigLen; k++) {
            if (mergedTokens[i + k].text.toLowerCase() !== openingSig[k]) {
              matches = false;
              break;
            }
          }
          isNewPass = matches;
        }

        if (isNewPass) {
          passes.push(currentPass);
          currentPass = [];
        }
        currentPass.push(mergedTokens[i]);
      }
      if (currentPass.length > 0) {
        passes.push(currentPass);
      }
    }

    const templatePass = passes[0] || [];

    const lines = [];
    const lineMeta = [];
    let currentLine = [];
    let currentWord = null;
    let currentLineSection = null;
    let seenSections = new Set();

    templatePass.forEach((tok, idx) => {
      const prevTok = idx > 0 ? templatePass[idx - 1] : null;
      const isRestJump = Boolean(
        disablePassCollapse && prevTok && (tok.startBeat - prevTok.endBeat) >= 4
      );
      const isNewSectionBoundary = Boolean(
        disablePassCollapse &&
        tok.sectionRehearsal &&
        prevTok &&
        tok.sectionRehearsal !== prevTok.sectionRehearsal &&
        tok.measureNumber !== prevTok.measureNumber &&
        currentLine.length > 0 &&
        tok.syllabic !== 'middle' &&
        tok.syllabic !== 'end'
      );

      if ((isRestJump || isNewSectionBoundary) && currentLine.length > 0) {
        lines.push(currentLine);
        lineMeta.push({ sectionRehearsal: currentLineSection });
        currentLine = [];
        currentWord = null;
        currentLineSection = null;
      }

      if (!currentLine.length && tok.sectionRehearsal && !seenSections.has(tok.sectionRehearsal)) {
        // Assign section header tag to the first line that belongs to this rehearsal section
        // (for pickup bars like M16 "And the" right before M17 [C], label when section C starts or on pickup)
        currentLineSection = tok.sectionRehearsal;
        seenSections.add(tok.sectionRehearsal);
      }

      const timings = passes.map((p) => {
        const match = p[idx];
        return match
          ? { startBeat: match.startBeat, endBeat: match.endBeat }
          : null;
      });

      const sylObj = {
        index: idx,
        text: tok.text,
        syllabic: tok.syllabic,
        displayHyphen: Boolean(tok.displayHyphen),
        hasScoop: Boolean(tok.hasScoop),
        accentText: Boolean(tok.accentText),
        softText: Boolean(tok.softText),
        timings
      };

      if (tok.syllabic === 'begin') {
        currentWord = { syllables: [sylObj], hasScoop: sylObj.hasScoop };
        currentLine.push(currentWord);
      } else if ((tok.syllabic === 'middle' || tok.syllabic === 'end') && currentWord) {
        currentWord.syllables.push(sylObj);
        if (sylObj.hasScoop) currentWord.hasScoop = true;
        if (tok.syllabic === 'end') {
          currentWord = null;
        }
      } else {
        currentWord = null;
        currentLine.push({ syllables: [sylObj], hasScoop: sylObj.hasScoop });
      }

      const isLineEndPunct =
        ((/[.!?;”"]$/.test(tok.text) && tok.text !== 'Yes!' && !/^[„"]/.test(tok.text)) ||
          (/,$/.test(tok.text) && currentLine.length >= 3)) &&
        idx < templatePass.length - 1;

      const isDaBaLineBreak =
        tok.syllabic === 'end' &&
        tok.text.toLowerCase() === 'ba' &&
        currentLine.length >= 4 &&
        idx < templatePass.length - 1;

      const nextTok = idx < templatePass.length - 1 ? templatePass[idx + 1] : null;
      const isLongUnpunctuatedBreak =
        Boolean(nextTok) &&
        tok.measureNumber !== nextTok.measureNumber &&
        currentLine.length >= 9 &&
        tok.syllabic !== 'begin' &&
        tok.syllabic !== 'middle';

      if (isLineEndPunct || isDaBaLineBreak || isLongUnpunctuatedBreak) {
        lines.push(currentLine);
        lineMeta.push({ sectionRehearsal: currentLineSection });
        currentLine = [];
        currentWord = null;
        currentLineSection = null;
      }
    });

    if (currentLine.length > 0) {
      lines.push(currentLine);
      lineMeta.push({ sectionRehearsal: currentLineSection });
    }

    const passRanges = passes.map((p, idx) => ({
      index: idx,
      startBeat: p[0] ? p[0].startBeat : 0,
      endBeat: p[p.length - 1] ? p[p.length - 1].endBeat : 0
    }));

    return {
      passCount: passes.length,
      passRanges,
      lines,
      lineMeta
    };
  }

  function buildSingleLineScore(parsed, countInMeasures) {
    const emptyCount = typeof countInMeasures === 'number' ? countInMeasures : 2;
    const allMeasures = [];

    for (let i = 0; i < emptyCount; i++) {
      allMeasures.push({
        number: -(emptyCount - i),
        isCountIn: true,
        countInIndex: i + 1,
        beatsPerMeasure: parsed.beatsPerMeasure,
        beatType: parsed.beatType,
        rehearsal: null,
        hasSoundingNote: false,
        notes: [
          {
            isRest: true,
            pitch: null,
            duration: parsed.divisions * parsed.beatsPerMeasure,
            durationBeats: parsed.beatsPerMeasure,
            offsetBeats: 0,
            type: 'whole',
            dots: 0,
            accidental: null,
            stem: 'up',
            beams: {},
            ties: [],
            slurs: [],
            hasStaccato: false,
            hasScoop: false,
            lyric: null
          }
        ]
      });
    }

    parsed.measures.forEach((m) => {
      let rehearsal = m.rehearsal;
      // Ensure C/D/E rehearsal badges show clearly on M2/M10/M18 even when omitted in Alto part
      if (!rehearsal && !parsed.suppressAutoRehearsal) {
        if (m.number === 2) rehearsal = 'C';
        else if (m.number === 10) rehearsal = 'D';
        else if (m.number === 18) rehearsal = 'E';
      }
      allMeasures.push(Object.assign({ isCountIn: false }, m, { rehearsal }));
    });

    let globalBeat = 0;
    let noteUid = 0;

    allMeasures.forEach((m, idx) => {
      m.globalIndex = idx;
      m.startBeat = globalBeat;
      m.endBeat = globalBeat + m.beatsPerMeasure;
      m.notes.forEach((n) => {
        n.uid = noteUid++;
        n.startBeat = m.startBeat + n.offsetBeats;
        n.endBeat = n.startBeat + n.durationBeats;
      });
      globalBeat = m.endBeat;
    });

    const lines = [
      {
        index: 0,
        label: null,
        measures: allMeasures,
        startBeat: 0,
        endBeat: globalBeat
      }
    ];

    const lyricsModel = buildLyricsModel(allMeasures, {
      disablePassCollapse: Boolean(parsed.disablePassCollapse)
    });

    // Compute contiguous long rest spans (>= 4 beats) before voice entrances
    const restSpans = [];
    let restStartBeat = null;
    let restStartMeasure = null;
    allMeasures.forEach((m) => {
      if (m.isCountIn) return;
      m.notes.forEach((n) => {
        if (n.isRest) {
          if (restStartBeat === null) {
            restStartBeat = n.startBeat;
            restStartMeasure = m.number;
          }
        } else {
          if (restStartBeat !== null) {
            const spanBeats = n.startBeat - restStartBeat;
            if (spanBeats >= 4 - 0.001) {
              restSpans.push({
                startBeat: restStartBeat,
                endBeat: n.startBeat,
                entryBeat: n.startBeat,
                startMeasure: restStartMeasure,
                entryMeasure: m.number
              });
            }
            restStartBeat = null;
            restStartMeasure = null;
          }
        }
      });
    });

    return {
      divisions: parsed.divisions,
      beatsPerMeasure: parsed.beatsPerMeasure,
      beatType: parsed.beatType,
      keyFifths: parsed.keyFifths,
      clefSign: parsed.clefSign || 'G',
      clefOctaveChange: parsed.clefOctaveChange || 0,
      tempo: parsed.tempo,
      countInMeasures: emptyCount,
      trimmedLeadingMeasures: parsed.trimmedLeadingMeasures || 0,
      totalBeats: globalBeat,
      measures: allMeasures,
      lines,
      lyricsModel,
      restSpans
    };
  }

  function buildFocusPhraseScore(config) {
    const cfg = config || {};
    const divisions = cfg.divisions || 4;
    const beatsPerMeasure = cfg.beatsPerMeasure || 2;
    const beatType = cfg.beatType || 4;
    const keyFifths = typeof cfg.keyFifths === 'number' ? cfg.keyFifths : -4;
    const tempo = cfg.tempo || 40;
    const countInMeasures = typeof cfg.countInMeasures === 'number' ? cfg.countInMeasures : 2;

    function buildNoteList(rawNotes) {
      let cursor = 0;
      return (rawNotes || []).map((item) => {
        const duration = item.duration || 1;
        const durationBeats = duration / divisions;
        const offsetBeats = cursor;
        cursor += durationBeats;

        if (item.isRest) {
          return {
            isRest: true,
            pitch: null,
            duration,
            durationBeats,
            offsetBeats,
            type: item.type || 'eighth',
            dots: 0,
            accidental: null,
            stem: 'up',
            beams: {},
            ties: [],
            slurs: [],
            hasStaccato: false,
            hasScoop: false,
            lyric: null
          };
        }

        const step = item.step || 'G';
        const alter = typeof item.alter === 'number' ? item.alter : 0;
        const octave = typeof item.octave === 'number' ? item.octave : 4;
        const lyric = item.lyric
          ? {
              text: item.lyric.text,
              syllabic: item.lyric.syllabic || 'single',
              displayHyphen: Boolean(item.lyric.displayHyphen)
            }
          : null;

        return {
          isRest: false,
          pitch: {
            step,
            alter,
            octave,
            staffStep: pitchToStaffSteps(step, octave)
          },
          duration,
          durationBeats,
          offsetBeats,
          type: item.type || '16th',
          dots: item.dots || 0,
          accidental: item.accidental || null,
          stem: item.stem || 'up',
          beams: item.beams || {},
          ties: item.ties || [],
          slurs: item.slurs || [],
          hasStaccato: Boolean(item.hasStaccato),
          hasScoop: Boolean(item.hasScoop),
          gainScale: typeof item.gainScale === 'number' ? item.gainScale : 1.0,
          accentText: Boolean(item.accentText),
          lyric
        };
      });
    }

    const measureDefs = Array.isArray(cfg.measures) && cfg.measures.length
      ? cfg.measures
      : [{ number: cfg.measureNumber || 1, notes: cfg.notes || [] }];

    const builtMeasures = measureDefs.map((mDef, idx) => {
      const notes = buildNoteList(mDef.notes);
      return {
        number: mDef.number || (idx + 1),
        beatsPerMeasure,
        beatType,
        rehearsal: null,
        hasSoundingNote: notes.some((n) => !n.isRest),
        notes
      };
    });

    const parsed = {
      divisions,
      beatsPerMeasure,
      beatType,
      keyFifths,
      tempo,
      trimmedLeadingMeasures: 0,
      suppressAutoRehearsal: true,
      measures: builtMeasures
    };

    return buildSingleLineScore(parsed, countInMeasures);
  }

  function extractCueNotesFromConfig(xmlText, cueCfg) {
    if (!cueCfg || typeof cueCfg !== 'object') return [];
    const cueParsed = parseMusicXML(xmlText, {
      partId: cueCfg.partId || null,
      chordPick: cueCfg.chordPick || null,
      measureRange: {
        startMeasure: cueCfg.startMeasure,
        endMeasure: cueCfg.endMeasure,
        startBeatInFirst: cueCfg.startBeatInFirst,
        endBeatInLast: cueCfg.endBeatInLast
      }
    });
    const cueScore = buildSingleLineScore(cueParsed, 0);
    const targetStartBeat = typeof cueCfg.targetStartBeat === 'number' ? cueCfg.targetStartBeat : 0;

    const rawNotes = [];
    cueScore.measures.forEach((m) => {
      m.notes.forEach((n) => {
        if (n.isRest || !n.pitch) return;
        if (n.ties && n.ties.includes('stop')) {
          if (rawNotes.length) {
            rawNotes[rawNotes.length - 1].durationBeats += n.durationBeats;
          }
          return;
        }
        const beat = targetStartBeat + n.startBeat;
        if (beat < 0) return;
        rawNotes.push({
          beat,
          durationBeats: n.durationBeats,
          step: n.pitch.step,
          alter: n.pitch.alter || 0,
          octave: n.pitch.octave,
          slurs: Array.isArray(n.slurs) ? n.slurs.slice() : [],
          isShout: Boolean(n.isShout),
          isAccent: Math.abs(n.offsetBeats) < 0.001
        });
      });
    });

    if (!rawNotes.length) return [];

    // Constant-gain background track (no fade-in ramp requested)
    let gainedNotes;
    if (typeof cueCfg.gain === 'number' && typeof cueCfg.minGain !== 'number') {
      const fixedGain = Number(cueCfg.gain.toFixed(3));
      gainedNotes = rawNotes.map((rn) => Object.assign({}, rn, { gainScale: fixedGain }));
    } else {
      const minGain = typeof cueCfg.minGain === 'number' ? cueCfg.minGain : 0.08;
      const maxGain = typeof cueCfg.maxGain === 'number' ? cueCfg.maxGain : 0.55;
      const steadyGain = typeof cueCfg.steadyGain === 'number' ? cueCfg.steadyGain : maxGain;
      const firstBeat = rawNotes[0].beat;
      const fadeEndBeat = typeof cueCfg.fadeInEndBeat === 'number'
        ? cueCfg.fadeInEndBeat
        : rawNotes[rawNotes.length - 1].beat;
      const span = Math.max(0.25, fadeEndBeat - firstBeat);

      gainedNotes = rawNotes.map((rn) => {
        if (typeof cueCfg.fadeInEndBeat === 'number' && rn.beat > fadeEndBeat + 0.001) {
          return Object.assign({}, rn, { gainScale: Number(steadyGain.toFixed(3)) });
        }
        const t = Math.min(1, Math.max(0, (rn.beat - firstBeat) / span));
        const curved = Math.pow(t, 1.3);
        return Object.assign({}, rn, {
          gainScale: Number((minGain + (maxGain - minGain) * curved).toFixed(3))
        });
      });
    }

    // Merge slurred pairs/chains in background voices for smooth legato playback
    const merged = [];
    for (let i = 0; i < gainedNotes.length; i++) {
      const cur = gainedNotes[i];
      if (Array.isArray(cur.slurs) && cur.slurs.includes('start')) {
        let stopIdx = -1;
        for (let j = i + 1; j < Math.min(gainedNotes.length, i + 7); j++) {
          if (Array.isArray(gainedNotes[j].slurs) && gainedNotes[j].slurs.includes('stop')) {
            stopIdx = j;
            break;
          }
          if (Array.isArray(gainedNotes[j].slurs) && gainedNotes[j].slurs.includes('start')) {
            break;
          }
        }
        if (stopIdx === i + 1) {
          const nxt = gainedNotes[stopIdx];
          merged.push(Object.assign({}, cur, {
            glissandoTo: {
              step: nxt.step,
              alter: nxt.alter,
              octave: nxt.octave,
              durationBeats: nxt.durationBeats,
              gainScale: nxt.gainScale
            }
          }));
          i = stopIdx;
          continue;
        } else if (stopIdx > i + 1) {
          const chain = [];
          for (let k = i; k <= stopIdx; k++) {
            const kn = gainedNotes[k];
            chain.push({
              step: kn.step,
              alter: kn.alter,
              octave: kn.octave,
              durationBeats: kn.durationBeats,
              gainScale: kn.gainScale
            });
          }
          merged.push(Object.assign({}, cur, { glissandoChain: chain }));
          i = stopIdx;
          continue;
        }
      }
      merged.push(cur);
    }
    return merged;
  }

  async function loadScore(url, countInMeasures, options) {
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`Błąd ładowania nut (${res.status})`);
    }
    const xmlText = await res.text();
    let parsed;
    if (options && Array.isArray(options.partSegments) && options.partSegments.length) {
      const segmentResults = options.partSegments.map((seg) =>
        parseMusicXML(xmlText, {
          partId: seg.partId || null,
          chordPick: seg.chordPick || options.chordPick || null,
          copyRehearsalsFromP1: Boolean(options.copyRehearsalsFromP1),
          disablePassCollapse: Boolean(options.disablePassCollapse),
          measureRange: {
            startMeasure: seg.startMeasure,
            endMeasure: seg.endMeasure,
            startBeatInFirst: seg.startBeatInFirst,
            endBeatInLast: seg.endBeatInLast
          },
          syllableMode: options.syllableMode || null,
          sixteenthAccentCount: options.sixteenthAccentCount || 0
        })
      );
      const first = segmentResults[0];
      const mergedMeasures = [];
      segmentResults.forEach((segRes, idx) => {
        const segCfg = options.partSegments[idx];
        segRes.measures.forEach((m, mIdx) => {
          const copy = Object.assign({}, m);
          if (mIdx === 0 && segCfg && segCfg.rehearsal) {
            copy.rehearsal = segCfg.rehearsal;
          }
          if (mIdx === segRes.measures.length - 1 && segCfg && segCfg.clearLastRehearsal) {
            copy.rehearsal = null;
          }
          if (segCfg && typeof segCfg.keyFifths === 'number') {
            copy.keyFifths = segCfg.keyFifths;
          }
          if (mIdx === 0 && segCfg && Array.isArray(segCfg.fillFirstMeasureLyrics) && copy.notes) {
            let lIdx = 0;
            copy.notes = copy.notes.map((n) => {
              if (!n.isRest && (!n.lyric || !n.lyric.text) && lIdx < segCfg.fillFirstMeasureLyrics.length) {
                const txt = segCfg.fillFirstMeasureLyrics[lIdx++];
                return Object.assign({}, n, {
                  lyric: { text: txt, syllabic: 'single', displayHyphen: false }
                });
              }
              return n;
            });
          }
          mergedMeasures.push(copy);
        });
      });
      const mergedKeyFifths = mergedMeasures.length && typeof mergedMeasures[0].keyFifths === 'number'
        ? mergedMeasures[0].keyFifths
        : first.keyFifths;
      parsed = Object.assign({}, first, {
        keyFifths: mergedKeyFifths,
        measures: mergedMeasures,
        suppressAutoRehearsal: true
      });
    } else {
      parsed = parseMusicXML(xmlText, options);
    }
    const score = buildSingleLineScore(parsed, countInMeasures);
    const cueConfigs = [];
    if (options && options.fadeInCue) {
      cueConfigs.push(options.fadeInCue);
    }
    if (options && Array.isArray(options.backgroundVoices)) {
      options.backgroundVoices.forEach((bv) => {
        if (bv) cueConfigs.push(bv);
      });
    }
    if (cueConfigs.length) {
      const combined = [];
      cueConfigs.forEach((cfg) => {
        combined.push(...extractCueNotesFromConfig(xmlText, cfg));
      });
      combined.sort((a, b) => a.beat - b.beat);
      score.fadeInPickupNotes = combined;
    }
    return score;
  }

  global.ChoirMusicXML = {
    parseMusicXML,
    buildSingleLineScore,
    buildFocusPhraseScore,
    loadScore
  };
})(window);
