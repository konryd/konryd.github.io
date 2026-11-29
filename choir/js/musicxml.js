(function (global) {
  'use strict';

  const STEP_TO_DIATONIC = { C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6 };

  function getText(parent, selector) {
    const el = parent.querySelector(selector);
    return el ? (el.textContent || '').trim() : '';
  }

  function pitchToStaffSteps(step, octave, clefSign) {
    const diatonic = octave * 7 + (STEP_TO_DIATONIC[step] || 0);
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
    let tempo = 80;

    // Also inspect P1 for global tempo if this part doesn't specify one
    const firstPartSound = doc.querySelector('part sound[tempo]');
    if (firstPartSound && firstPartSound.getAttribute('tempo')) {
      const t = parseFloat(firstPartSound.getAttribute('tempo'));
      if (!Number.isNaN(t) && t > 0) tempo = t;
    }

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

        const signText = getText(attrs, 'clef > sign');
        if (signText) clefSign = signText;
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
            staffStep: pitchToStaffSteps(step, octave, clefSign)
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
          const text = getText(lyricEl, 'text').replace(/`/g, '\u2019');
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

    // Optionally trim leading all-rest measures (e.g. Soprano P1 resting M1..M9 before Section D)
    let firstActiveIdx = 0;
    if (opts.trimLeadingRests) {
      while (firstActiveIdx < lastActiveIdx && !rawMeasures[firstActiveIdx].hasSoundingNote) {
        firstActiveIdx += 1;
      }
    }

    const measures = rawMeasures.slice(firstActiveIdx, lastActiveIdx + 1);

    return {
      divisions,
      beatsPerMeasure,
      beatType,
      keyFifths,
      clefSign,
      tempo,
      trimmedLeadingMeasures: firstActiveIdx,
      measures
    };
  }

  function buildLyricsModel(allMeasures) {
    const rawTokens = [];
    allMeasures.forEach((m) => {
      if (m.isCountIn) return;
      m.notes.forEach((n) => {
        if (!n.isRest && n.lyric && n.lyric.text) {
          rawTokens.push({
            text: n.lyric.text,
            syllabic: n.lyric.syllabic,
            displayHyphen: Boolean(n.lyric.displayHyphen),
            startBeat: n.startBeat,
            endBeat: n.endBeat,
            hasScoop: n.hasScoop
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
    // (works for Alto "And the rhy thm" AND Soprano "To feel the rhy"!)
    const sigLen = Math.min(4, mergedTokens.length);
    const openingSig = mergedTokens.slice(0, sigLen).map((t) => t.text.toLowerCase());

    const passes = [];
    let currentPass = [];
    for (let i = 0; i < mergedTokens.length; i++) {
      let isNewPass = false;
      if (currentPass.length >= 16 && sigLen >= 3 && i + sigLen <= mergedTokens.length) {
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

    const templatePass = passes[0] || [];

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
        displayHyphen: Boolean(tok.displayHyphen),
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

      const isLineEndPunct =
        ((/[.!]$/.test(tok.text) && tok.text !== 'Yes!') ||
          (/,$/.test(tok.text) && currentLine.length >= 3)) &&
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

    const lyricsModel = buildLyricsModel(allMeasures);

    return {
      divisions: parsed.divisions,
      beatsPerMeasure: parsed.beatsPerMeasure,
      beatType: parsed.beatType,
      keyFifths: parsed.keyFifths,
      clefSign: parsed.clefSign || 'G',
      tempo: parsed.tempo,
      countInMeasures: emptyCount,
      trimmedLeadingMeasures: parsed.trimmedLeadingMeasures || 0,
      totalBeats: globalBeat,
      measures: allMeasures,
      lines,
      lyricsModel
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

  async function loadScore(url, countInMeasures, options) {
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`Błąd ładowania nut (${res.status})`);
    }
    const xmlText = await res.text();
    const parsed = parseMusicXML(xmlText, options);
    return buildSingleLineScore(parsed, countInMeasures);
  }

  global.ChoirMusicXML = {
    parseMusicXML,
    buildSingleLineScore,
    buildFocusPhraseScore,
    loadScore
  };
})(window);
