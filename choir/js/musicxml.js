(function (global) {
  'use strict';

  const STEP_TO_DIATONIC = { C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6 };

  function getText(parent, selector) {
    const el = parent.querySelector(selector);
    return el ? (el.textContent || '').trim() : '';
  }

  function pitchToStaffSteps(step, octave) {
    // Reference: E4 (bottom line of treble clef) = 0; each step = 1 half-space
    const diatonic = octave * 7 + (STEP_TO_DIATONIC[step] || 0);
    const e4 = 4 * 7 + STEP_TO_DIATONIC.E;
    return diatonic - e4;
  }

  function parseMusicXML(xmlString) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(xmlString, 'application/xml');
    const parseError = doc.querySelector('parsererror');
    if (parseError) {
      throw new Error('Nie udało się odczytać pliku MusicXML.');
    }

    const part = doc.querySelector('part');
    if (!part) {
      throw new Error('Brak partii w pliku MusicXML.');
    }

    let divisions = 4;
    let beatsPerMeasure = 2;
    let beatType = 4;
    let keyFifths = 0;
    let tempo = 80;

    const rawMeasures = [];
    const measureEls = Array.from(part.querySelectorAll(':scope > measure'));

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
      }

      const soundEl = mEl.querySelector('direction > sound[tempo], sound[tempo]');
      if (soundEl && soundEl.getAttribute('tempo')) {
        const parsedTempo = parseFloat(soundEl.getAttribute('tempo'));
        if (!Number.isNaN(parsedTempo) && parsedTempo > 0) {
          tempo = parsedTempo;
        }
      }

      const rehearsalEl = mEl.querySelector('direction rehearsal');
      const rehearsal = rehearsalEl ? (rehearsalEl.textContent || '').trim() : null;

      const notes = [];
      let measureBeatCursor = 0;
      const noteEls = Array.from(mEl.querySelectorAll(':scope > note'));

      for (const nEl of noteEls) {
        if (nEl.querySelector(':scope > chord')) continue;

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
            staffStep: pitchToStaffSteps(step, octave)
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

        let lyric = null;
        const lyricEl = nEl.querySelector(':scope > lyric');
        if (lyricEl) {
          const text = getText(lyricEl, 'text');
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
          lyric
        });

        measureBeatCursor += durationBeats;
      }

      const hasSoundingNote = notes.some((n) => !n.isRest);
      rawMeasures.push({
        number: parseInt(mEl.getAttribute('number'), 10) || rawMeasures.length + 1,
        beatsPerMeasure,
        beatType,
        rehearsal,
        hasSoundingNote,
        notes
      });
    }

    // Trim trailing empty all-rest measures
    let lastActiveIdx = rawMeasures.length - 1;
    while (lastActiveIdx > 0 && !rawMeasures[lastActiveIdx].hasSoundingNote) {
      lastActiveIdx -= 1;
    }
    const measures = rawMeasures.slice(0, lastActiveIdx + 1);

    return {
      divisions,
      beatsPerMeasure,
      beatType,
      keyFifths,
      tempo,
      measures
    };
  }

  function buildLyricsModel(allMeasures) {
    // Collect all lyric-bearing notes in chronological order
    const rawTokens = [];
    allMeasures.forEach((m) => {
      if (m.isCountIn) return;
      m.notes.forEach((n) => {
        if (!n.isRest && n.lyric && n.lyric.text) {
          rawTokens.push({
            text: n.lyric.text,
            syllabic: n.lyric.syllabic,
            startBeat: n.startBeat,
            endBeat: n.endBeat,
            hasScoop: n.hasScoop
          });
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

    // Split into repeated passes whenever the opening phrase ("And" + "the") recurs
    const passes = [];
    let currentPass = [];
    for (let i = 0; i < mergedTokens.length; i++) {
      const tok = mergedTokens[i];
      const next = mergedTokens[i + 1];
      const isNewPass =
        currentPass.length >= 20 &&
        tok.text === 'And' &&
        next &&
        next.text === 'the';

      if (isNewPass) {
        passes.push(currentPass);
        currentPass = [];
      }
      currentPass.push(tok);
    }
    if (currentPass.length > 0) {
      passes.push(currentPass);
    }

    const templatePass = passes[0] || [];

    // Group template pass into readable words (preserving per-syllable timing across all passes!)
    const lines = [];
    let currentLine = [];
    let currentWord = null;

    templatePass.forEach((tok, idx) => {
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
        hasScoop: Boolean(tok.hasScoop),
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

      // Break cleanly into poetic lines after clause-ending punctuation (keeping "Yes!" inline)
      const isLineEndPunct =
        (/[.,!]$/.test(tok.text) && tok.text !== 'Yes!') &&
        idx < templatePass.length - 1;

      if (isLineEndPunct) {
        lines.push(currentLine);
        currentLine = [];
        currentWord = null;
      }
    });

    if (currentLine.length > 0) {
      lines.push(currentLine);
    }

    const passRanges = passes.map((p, idx) => ({
      index: idx,
      startBeat: p[0] ? p[0].startBeat : 0,
      endBeat: p[p.length - 1] ? p[p.length - 1].endBeat : 0
    }));

    return {
      passCount: passes.length,
      passRanges,
      lines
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

    parsed.measures.forEach((m, idx) => {
      let rehearsal = m.rehearsal;
      if (parsed.measures.length === 25) {
        if (idx === 17 && !rehearsal) rehearsal = 'E';
        else if (idx === 9 && !rehearsal) rehearsal = 'D';
      }
      allMeasures.push(Object.assign({ isCountIn: false }, m, { rehearsal }));
    });

    // Assign global beat timeline across every measure and note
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

    const lyricsModel = buildLyricsModel(allMeasures);

    return {
      divisions: parsed.divisions,
      beatsPerMeasure: parsed.beatsPerMeasure,
      beatType: parsed.beatType,
      keyFifths: parsed.keyFifths,
      tempo: parsed.tempo,
      countInMeasures: emptyCount,
      totalBeats: globalBeat,
      measures: allMeasures,
      lines,
      lyricsModel
    };
  }

  async function loadScore(url, countInMeasures) {
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`Błąd ładowania nut (${res.status})`);
    }
    const xmlText = await res.text();
    const parsed = parseMusicXML(xmlText);
    return buildSingleLineScore(parsed, countInMeasures);
  }

  global.ChoirMusicXML = {
    parseMusicXML,
    buildSingleLineScore,
    loadScore
  };
})(window);
