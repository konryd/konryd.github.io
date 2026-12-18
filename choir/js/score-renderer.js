(function (global) {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';

  const STAFF_STEP_PX = 5.5; // Compact crisp staff for top strip of phone screen
  const LINE_HEIGHT_PX = 136;
  const STAFF_TOP_IN_LINE = 34; // Top staff line F5 y
  const STAFF_BOTTOM_IN_LINE = STAFF_TOP_IN_LINE + 8 * STAFF_STEP_PX; // E4 y = 78
  const LYRIC_Y_OFFSET = 114; // Lyrics sit neatly below the staff
  const PX_PER_BEAT = 152; // Uniform constant visual speed across count-in AND music!

  function svgEl(tag, attrs, textContent) {
    const el = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      Object.keys(attrs).forEach((k) => {
        el.setAttribute(k, String(attrs[k]));
      });
    }
    if (textContent !== undefined && textContent !== null) {
      el.textContent = textContent;
    }
    return el;
  }

  function staffStepToY(lineTopY, staffStep) {
    return lineTopY + STAFF_BOTTOM_IN_LINE - staffStep * STAFF_STEP_PX;
  }

  function computeMeasureWidth(measure) {
    // Strictly proportional to beatsPerMeasure so empty count-in bars and dense bars
    // move at the EXACT same smooth visual speed with zero jarring jump!
    return Math.round(measure.beatsPerMeasure * PX_PER_BEAT);
  }

  function drawTrebleClef(group, x, lineTopY, clefOctaveChange) {
    const clef = svgEl('text', {
      x,
      y: lineTopY + STAFF_BOTTOM_IN_LINE + 4,
      'font-size': 56,
      'font-family': 'Georgia, "Apple Symbols", "Times New Roman", serif',
      fill: '#334155',
      'class': 'score-clef'
    }, '\uD834\uDD1E');
    group.appendChild(clef);
    if (clefOctaveChange === -1) {
      group.appendChild(svgEl('text', {
        x: x + 15,
        y: lineTopY + STAFF_BOTTOM_IN_LINE + 19,
        'font-size': 12,
        'font-weight': '800',
        'font-style': 'italic',
        'text-anchor': 'middle',
        fill: '#334155',
        'class': 'score-clef-octave'
      }, '8'));
    }
  }

  function drawBassClef(group, x, lineTopY) {
    const fLineY = lineTopY + STAFF_TOP_IN_LINE + STAFF_STEP_PX * 2; // 4th staff line (F3)
    const g = svgEl('g', { class: 'score-clef score-clef--bass' });
    // Main curl starting on the F3 line, arcing up to top line and sweeping down cleanly
    g.appendChild(svgEl('circle', {
      cx: x + 6.5,
      cy: fLineY,
      r: 3.6,
      fill: '#334155'
    }));
    g.appendChild(svgEl('path', {
      d: `M ${x + 5} ${fLineY - 1} C ${x + 4} ${fLineY - 12}, ${x + 21} ${fLineY - 13}, ${x + 21} ${fLineY - 1} C ${x + 21} ${fLineY + 12}, ${x + 12} ${fLineY + 21}, ${x + 3} ${fLineY + 26}`,
      fill: 'none',
      stroke: '#334155',
      'stroke-width': 3.2,
      'stroke-linecap': 'round'
    }));
    // Two F-clef dots straddling the 4th line (F3)
    g.appendChild(svgEl('circle', {
      cx: x + 26.5,
      cy: fLineY - 5.2,
      r: 2.1,
      fill: '#334155'
    }));
    g.appendChild(svgEl('circle', {
      cx: x + 26.5,
      cy: fLineY + 5.2,
      r: 2.1,
      fill: '#334155'
    }));
    group.appendChild(g);
  }

  function drawKeySignature(group, startX, lineTopY, fifths, clefSign) {
    const isBass = clefSign === 'F';
    const flatSteps = isBass ? [2, 5, 1, 4, 0, 3, -1] : [4, 7, 3, 6, 2, 5, 1];
    const sharpSteps = isBass ? [6, 3, 7, 4, 1, 5, 2] : [8, 5, 9, 6, 3, 7, 4];
    const count = Math.min(Math.abs(fifths), 7);
    const isFlat = fifths < 0;
    const steps = isFlat ? flatSteps : sharpSteps;
    const symbol = isFlat ? '♭' : '♯';

    for (let i = 0; i < count; i++) {
      const y = staffStepToY(lineTopY, steps[i]) + (isFlat ? 5 : 6);
      const t = svgEl('text', {
        x: startX + i * 9,
        y,
        'font-size': 19,
        'font-weight': '700',
        fill: '#334155'
      }, symbol);
      group.appendChild(t);
    }
    return count * 9;
  }

  function drawTimeSignature(group, x, lineTopY, beats, beatType) {
    const topY = lineTopY + STAFF_TOP_IN_LINE + 19;
    const botY = lineTopY + STAFF_TOP_IN_LINE + 41;
    group.appendChild(svgEl('text', {
      x,
      y: topY,
      'font-size': 22,
      'font-weight': '900',
      'text-anchor': 'middle',
      fill: '#1F2937'
    }, String(beats)));
    group.appendChild(svgEl('text', {
      x,
      y: botY,
      'font-size': 22,
      'font-weight': '900',
      'text-anchor': 'middle',
      fill: '#1F2937'
    }, String(beatType)));
  }

  function drawRest(group, x, lineTopY, note, isCountIn) {
    const midY = lineTopY + STAFF_TOP_IN_LINE + 22;

    if (isCountIn || note.type === 'whole') {
      const rectY = lineTopY + STAFF_TOP_IN_LINE + 11;
      group.appendChild(svgEl('rect', {
        x: x - 8,
        y: rectY,
        width: 16,
        height: 6,
        rx: 1.5,
        fill: isCountIn ? '#94A3B8' : '#334155'
      }));
      return;
    }

    if (note.type === 'quarter') {
      const path = svgEl('path', {
        d: `M ${x - 2} ${midY - 12} L ${x + 4} ${midY - 4} L ${x - 3} ${midY + 3} C ${x + 4} ${midY + 7}, ${x + 3} ${midY + 13}, ${x - 3} ${midY + 14}`,
        fill: 'none',
        stroke: '#334155',
        'stroke-width': 2.5,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round'
      });
      group.appendChild(path);
      return;
    }

    // Eighth rest
    group.appendChild(svgEl('circle', {
      cx: x - 2,
      cy: midY - 4,
      r: 3.1,
      fill: '#334155'
    }));
    group.appendChild(svgEl('path', {
      d: `M ${x - 1} ${midY - 2} Q ${x + 4} ${midY - 1} ${x + 5} ${midY - 6} L ${x - 2} ${midY + 12}`,
      fill: 'none',
      stroke: '#334155',
      'stroke-width': 2.1,
      'stroke-linecap': 'round'
    }));
  }

  function renderScore(container, score, renderOptions) {
    const opts = renderOptions || {};
    const fitWidth = Boolean(opts.fitWidth);
    const hideCountInBars = Boolean(opts.hideCountInBars);
    const pxPerBeat = opts.pxPerBeat || PX_PER_BEAT;
    const measureCueMap = new Map();
    if (Array.isArray(opts.measureCues)) {
      opts.measureCues.forEach((c) => {
        if (c && typeof c.measure === 'number') {
          measureCueMap.set(c.measure, c);
        }
      });
    }
    const highlightEntries = Boolean(opts.highlightEntries);
    container.innerHTML = '';

    let minStaffStep = 0;
    score.lines.forEach((line) => {
      line.measures.forEach((m) => {
        if (m.isCountIn) return;
        m.notes.forEach((n) => {
          if (!n.isRest && n.pitch && typeof n.pitch.staffStep === 'number' && n.pitch.staffStep < minStaffStep) {
            minStaffStep = n.pitch.staffStep;
          }
        });
      });
    });
    const extraBottomPx = minStaffStep < -3 ? Math.round((-3 - minStaffStep) * STAFF_STEP_PX) + 4 : 0;
    const lyricYOffset = LYRIC_Y_OFFSET + extraBottomPx;
    const lineHeightPx = LINE_HEIGHT_PX + extraBottomPx;

    const HEADER_LEFT_PAD = 14;
    const CLEF_W = 36;
    const KEY_W = Math.abs(score.keyFifths) * 9 + 10;
    const TIME_W = 26;
    const RIGHT_PAD = fitWidth ? 16 : 42;

    const lineLayouts = score.lines.map((line, lineIdx) => {
      const visibleMeasures = hideCountInBars
        ? line.measures.filter((m) => !m.isCountIn)
        : line.measures;
      const headerWidth = HEADER_LEFT_PAD + CLEF_W + KEY_W + (lineIdx === 0 ? TIME_W : 6);
      let xCursor = headerWidth;
      let runningKeyFifths = score.keyFifths;

      const measureLayouts = visibleMeasures.map((m) => {
        const hasKeyChange =
          !m.isCountIn &&
          typeof m.keyFifths === 'number' &&
          m.keyFifths !== runningKeyFifths;
        if (hasKeyChange) {
          runningKeyFifths = m.keyFifths;
        }
        const keyChangePad = hasKeyChange ? Math.abs(m.keyFifths) * 9 + 14 : 0;
        const w = Math.round(m.beatsPerMeasure * pxPerBeat) + keyChangePad;
        const startX = xCursor;
        const endX = xCursor + w;
        xCursor = endX;
        return {
          measure: m,
          startX,
          endX,
          width: w,
          hasKeyChange,
          keyChangePad,
          innerStartX: startX + 12 + keyChangePad,
          innerEndX: endX - 6
        };
      });

      return {
        line,
        lineIdx,
        topY: lineIdx * lineHeightPx + 4,
        headerWidth,
        totalWidth: xCursor + RIGHT_PAD,
        measureLayouts
      };
    });

    const svgWidth = Math.max(...lineLayouts.map((l) => l.totalWidth));
    const svgHeight = score.lines.length * lineHeightPx + 10;

    const svgAttrs = {
      class: fitWidth ? 'score-svg score-svg--fit' : 'score-svg',
      viewBox: `0 0 ${svgWidth} ${svgHeight}`
    };
    if (!fitWidth) {
      svgAttrs.width = svgWidth;
      svgAttrs.height = svgHeight;
    }
    const svg = svgEl('svg', svgAttrs);

    const lyricRefs = [];
    const noteRefs = [];
    const scoopRefs = [];
    const lineGeometry = [];

    lineLayouts.forEach((layout) => {
      const { line, lineIdx, topY, measureLayouts } = layout;
      const lineGroup = svgEl('g', { class: 'score-line', 'data-line': lineIdx });
      const staffEndX = measureLayouts[measureLayouts.length - 1].endX;

      // 5 staff lines
      for (let s = 0; s < 5; s++) {
        const y = topY + STAFF_TOP_IN_LINE + s * (STAFF_STEP_PX * 2);
        lineGroup.appendChild(svgEl('line', {
          x1: HEADER_LEFT_PAD,
          y1: y,
          x2: staffEndX,
          y2: y,
          stroke: '#94A3B8',
          'stroke-width': 1.2
        }));
      }

      // Opening left barline
      lineGroup.appendChild(svgEl('line', {
        x1: HEADER_LEFT_PAD,
        y1: topY + STAFF_TOP_IN_LINE,
        x2: HEADER_LEFT_PAD,
        y2: topY + STAFF_BOTTOM_IN_LINE,
        stroke: '#334155',
        'stroke-width': 2
      }));

      // Clef, key signature, time signature
      if (score.clefSign === 'F') {
        drawBassClef(lineGroup, HEADER_LEFT_PAD + 3, topY);
      } else {
        drawTrebleClef(lineGroup, HEADER_LEFT_PAD + 4, topY, score.clefOctaveChange || 0);
      }
      const keyUsedW = drawKeySignature(
        lineGroup,
        HEADER_LEFT_PAD + CLEF_W,
        topY,
        score.keyFifths,
        score.clefSign
      );
      if (lineIdx === 0) {
        drawTimeSignature(
          lineGroup,
          HEADER_LEFT_PAD + CLEF_W + keyUsedW + 14,
          topY,
          score.beatsPerMeasure,
          score.beatType
        );
      }

      const beatAnchors = [];

      // Rising coral gradient wash behind the staff for the 2 bars leading into each voice entrance
      if (highlightEntries && Array.isArray(score.restSpans) && score.restSpans.length) {
        const defs = svgEl('defs');
        score.restSpans.forEach((sp, spIdx) => {
          const grad = svgEl('linearGradient', {
            id: `entry-ramp-grad-${layout.lineIdx}-${spIdx}`,
            x1: '0%',
            y1: '0%',
            x2: '100%',
            y2: '0%'
          });
          grad.appendChild(svgEl('stop', { offset: '0%', 'stop-color': '#F46055', 'stop-opacity': '0' }));
          grad.appendChild(svgEl('stop', { offset: '60%', 'stop-color': '#F46055', 'stop-opacity': '0.16' }));
          grad.appendChild(svgEl('stop', { offset: '100%', 'stop-color': '#F46055', 'stop-opacity': '0.34' }));
          defs.appendChild(grad);
        });
        lineGroup.appendChild(defs);

        const beatToApproxX = (targetBeat) => {
          for (let i = 0; i < measureLayouts.length; i++) {
            const ml = measureLayouts[i];
            if (targetBeat >= ml.measure.startBeat - 0.001 && targetBeat <= ml.measure.endBeat + 0.001) {
              const originX = ml.startX + 21 + (ml.keyChangePad || 0);
              const spanPx = ml.width - 21 - (ml.keyChangePad || 0);
              const frac = Math.min(1, Math.max(0, (targetBeat - ml.measure.startBeat) / ml.measure.beatsPerMeasure));
              return originX + frac * spanPx;
            }
          }
          return null;
        };

        score.restSpans.forEach((sp, spIdx) => {
          const rampStart = Math.max(sp.startBeat, sp.entryBeat - 4);
          const x1 = beatToApproxX(rampStart);
          const x2 = beatToApproxX(sp.entryBeat);
          if (x1 !== null && x2 !== null && x2 > x1 + 4) {
            lineGroup.appendChild(svgEl('rect', {
              x: x1,
              y: topY + STAFF_TOP_IN_LINE - 8,
              width: x2 - x1,
              height: STAFF_BOTTOM_IN_LINE - STAFF_TOP_IN_LINE + 16,
              rx: 6,
              fill: `url(#entry-ramp-grad-${layout.lineIdx}-${spIdx})`
            }));
            lineGroup.appendChild(svgEl('line', {
              x1: x2,
              y1: topY + STAFF_TOP_IN_LINE - 10,
              x2: x2,
              y2: topY + STAFF_BOTTOM_IN_LINE + 10,
              stroke: '#F46055',
              'stroke-width': 3,
              'stroke-linecap': 'round',
              opacity: 0.9
            }));
          }
        });
      }

      let slurStartNote = null;
      let tieStartNote = null;

      measureLayouts.forEach((ml, mIdxInLine) => {
        const { measure, startX, endX, width, hasKeyChange, keyChangePad } = ml;

        // Subtle count-in background and evenly spaced beat ticks (1, 2)
        if (measure.isCountIn) {
          lineGroup.appendChild(svgEl('rect', {
            x: startX + 1,
            y: topY + STAFF_TOP_IN_LINE - 5,
            width: width - 2,
            height: STAFF_BOTTOM_IN_LINE - STAFF_TOP_IN_LINE + 10,
            rx: 5,
            fill: '#F1F5F9',
            opacity: 0.72
          }));

          for (let b = 0; b < measure.beatsPerMeasure; b++) {
            const bx = startX + 14 + (b / measure.beatsPerMeasure) * (width - 14);
            // Subtle beat tick line inside the count-in measure
            lineGroup.appendChild(svgEl('line', {
              x1: bx,
              y1: topY + STAFF_BOTTOM_IN_LINE + 6,
              x2: bx,
              y2: topY + STAFF_BOTTOM_IN_LINE + 13,
              stroke: '#CBD5E1',
              'stroke-width': 2,
              'stroke-linecap': 'round'
            }));
            lineGroup.appendChild(svgEl('text', {
              x: bx,
              y: topY + lyricYOffset,
              'text-anchor': 'middle',
              'font-size': 13,
              'font-weight': '800',
              fill: '#94A3B8',
              'class': 'score-countin-num',
              'data-start-beat': (measure.startBeat + b).toFixed(3)
            }, String(b + 1)));
          }
        }

        // Mid-score key signature change (double barline + new flats/sharps)
        if (hasKeyChange) {
          lineGroup.appendChild(svgEl('line', {
            x1: startX - 3.5,
            y1: topY + STAFF_TOP_IN_LINE,
            x2: startX - 3.5,
            y2: topY + STAFF_BOTTOM_IN_LINE,
            stroke: '#475569',
            'stroke-width': 1.4
          }));
          drawKeySignature(
            lineGroup,
            startX + 4,
            topY,
            measure.keyFifths,
            score.clefSign
          );
        }

        // Rehearsal mark (A, B, C, ...)
        if (measure.rehearsal) {
          lineGroup.appendChild(svgEl('circle', {
            cx: startX + 6,
            cy: topY + 15,
            r: 10.5,
            fill: '#FFECEA',
            stroke: '#F46055',
            'stroke-width': 1.8
          }));
          lineGroup.appendChild(svgEl('text', {
            x: startX + 6,
            y: topY + 19,
            'text-anchor': 'middle',
            'font-size': 12,
            'font-weight': '900',
            fill: '#D63E34'
          }, measure.rehearsal));
        }

        // Optional voice entrance cue pill right above the staff
        const cue = !measure.isCountIn ? measureCueMap.get(measure.number) : null;
        if (cue && cue.label) {
          const isEntry = cue.tone === 'entry';
          const pillX = startX + (measure.rehearsal ? 22 : 6);
          const pillY = topY + 5;
          const approxW = Math.max(52, cue.label.length * 6.8 + 16);
          lineGroup.appendChild(svgEl('rect', {
            x: pillX,
            y: pillY,
            width: approxW,
            height: 18,
            rx: 9,
            fill: isEntry ? '#F46055' : '#EEF2FF',
            stroke: isEntry ? '#D63E34' : '#C7D2FE',
            'stroke-width': 1.2,
            class: isEntry ? 'score-cue-pill score-cue-pill--entry' : 'score-cue-pill'
          }));
          lineGroup.appendChild(svgEl('text', {
            x: pillX + approxW / 2,
            y: pillY + 12.6,
            'text-anchor': 'middle',
            'font-size': 10.5,
            'font-weight': '800',
            fill: isEntry ? '#FFFFFF' : '#3730A3',
            class: 'score-cue-pill__text'
          }, cue.label));
        }

        // Linear uniform beat-to-x mapping across the entire measure (no sudden speed-ups!)
        const measureNoteOriginX = startX + 21 + (keyChangePad || 0);
        const measureBeatSpanPx = width - 21 - (keyChangePad || 0);
        beatAnchors.push({ beat: measure.startBeat, x: measureNoteOriginX });

        const positionedNotes = measure.notes.map((n) => {
          const frac = n.offsetBeats / measure.beatsPerMeasure;
          const x = measureNoteOriginX + frac * measureBeatSpanPx;
          const y = n.pitch ? staffStepToY(topY, n.pitch.staffStep) : topY + STAFF_TOP_IN_LINE + 22;
          return { note: n, x, y };
        });

        positionedNotes.forEach((pn) => {
          beatAnchors.push({ beat: pn.note.startBeat, x: pn.x });
        });
        beatAnchors.push({ beat: measure.endBeat, x: endX });

        // Collect beam groups
        const beam1Groups = [];
        let activeBeam1 = null;
        const beam2Groups = [];
        let activeBeam2 = null;

        positionedNotes.forEach((pn) => {
          const { note, x, y } = pn;
          if (note.isRest) {
            const restX = measure.isCountIn ? startX + width * 0.5 : x + 4;
            drawRest(lineGroup, restX, topY, note, measure.isCountIn);
            return;
          }

          const isUnbeamedStemDown =
            !note.beams['1'] &&
            note.pitch &&
            (note.stem === 'down' || (score.clefSign === 'F' && note.pitch.staffStep >= 5));
          const stemHeight = 29;
          const stemX = isUnbeamedStemDown ? x - 4.7 : x + 4.7;
          const stemTopY = isUnbeamedStemDown ? y + stemHeight : y - stemHeight;
          pn.stemX = stemX;
          pn.stemTopY = stemTopY;
          pn.stemDown = isUnbeamedStemDown;

          const b1 = note.beams['1'];
          if (b1 === 'begin') {
            activeBeam1 = [pn];
            beam1Groups.push(activeBeam1);
          } else if (b1 === 'continue' && activeBeam1) {
            activeBeam1.push(pn);
          } else if (b1 === 'end' && activeBeam1) {
            activeBeam1.push(pn);
            activeBeam1 = null;
          }

          const b2 = note.beams['2'];
          if (b2 === 'begin') {
            activeBeam2 = [pn];
            beam2Groups.push(activeBeam2);
          } else if (b2 === 'continue' && activeBeam2) {
            activeBeam2.push(pn);
          } else if (b2 === 'end' && activeBeam2) {
            activeBeam2.push(pn);
            activeBeam2 = null;
          }
        });

        beam1Groups.forEach((grp) => {
          const minTopY = Math.min(...grp.map((p) => p.stemTopY));
          const beamY = Math.min(minTopY, topY + STAFF_TOP_IN_LINE + 3);
          grp.forEach((p) => {
            p.beamY = beamY;
          });
        });

        positionedNotes.forEach((pn) => {
          const { note, x, y } = pn;
          if (note.isRest) return;

          if (note.pitch && note.pitch.staffStep <= -2) {
            for (let step = -2; step >= note.pitch.staffStep; step -= 2) {
              lineGroup.appendChild(svgEl('line', {
                x1: x - 8,
                y1: staffStepToY(topY, step),
                x2: x + 8,
                y2: staffStepToY(topY, step),
                stroke: '#334155',
                'stroke-width': 1.3
              }));
            }
          } else if (note.pitch && note.pitch.staffStep >= 10) {
            for (let step = 10; step <= note.pitch.staffStep; step += 2) {
              lineGroup.appendChild(svgEl('line', {
                x1: x - 8,
                y1: staffStepToY(topY, step),
                x2: x + 8,
                y2: staffStepToY(topY, step),
                stroke: '#334155',
                'stroke-width': 1.3
              }));
            }
          }

          if (note.accidental === 'natural') {
            // Crisp vector natural sign (~22px tall, ~2 staff spaces) centered on notehead pitch
            const ax = x - 12.5;
            const natGroup = svgEl('g', {
              class: 'score-accidental',
              'data-uid': note.uid
            });
            natGroup.appendChild(svgEl('line', {
              x1: (ax - 2.6).toFixed(1),
              y1: (y - 11).toFixed(1),
              x2: (ax - 2.6).toFixed(1),
              y2: (y + 4.6).toFixed(1),
              stroke: '#1F2937',
              'stroke-width': 1.5,
              'stroke-linecap': 'round'
            }));
            natGroup.appendChild(svgEl('line', {
              x1: (ax + 2.6).toFixed(1),
              y1: (y - 4.6).toFixed(1),
              x2: (ax + 2.6).toFixed(1),
              y2: (y + 11).toFixed(1),
              stroke: '#1F2937',
              'stroke-width': 1.5,
              'stroke-linecap': 'round'
            }));
            natGroup.appendChild(svgEl('line', {
              x1: (ax - 2.6).toFixed(1),
              y1: (y - 2.4).toFixed(1),
              x2: (ax + 2.6).toFixed(1),
              y2: (y - 4.4).toFixed(1),
              stroke: '#1F2937',
              'stroke-width': 2.5,
              'stroke-linecap': 'butt'
            }));
            natGroup.appendChild(svgEl('line', {
              x1: (ax - 2.6).toFixed(1),
              y1: (y + 4.4).toFixed(1),
              x2: (ax + 2.6).toFixed(1),
              y2: (y + 2.4).toFixed(1),
              stroke: '#1F2937',
              'stroke-width': 2.5,
              'stroke-linecap': 'butt'
            }));
            lineGroup.appendChild(natGroup);
          } else if (note.accidental) {
            const sym = note.accidental === 'flat' ? '♭' : '♯';
            lineGroup.appendChild(svgEl('text', {
              x: x - 13.5,
              y: y + 6.5,
              'font-size': 21,
              'font-weight': '700',
              fill: '#1F2937'
            }, sym));
          }

          // Scoop symbol sliding onto the note from below (e.g. on all 3 "Yes!" notes)
          if (note.hasScoop) {
            const scoopPath = svgEl('path', {
              d: `M ${(x - 19).toFixed(1)} ${(y + 13).toFixed(1)} C ${(x - 12).toFixed(1)} ${(y + 13).toFixed(1)}, ${(x - 7).toFixed(1)} ${(y + 9).toFixed(1)}, ${(x - 5.5).toFixed(1)} ${(y + 2).toFixed(1)}`,
              fill: 'none',
              stroke: '#1F2937',
              'stroke-width': 2.4,
              'stroke-linecap': 'round',
              class: 'score-scoop',
              'data-uid': note.uid
            });
            lineGroup.appendChild(scoopPath);
            scoopRefs.push({
              uid: note.uid,
              startBeat: note.startBeat,
              el: scoopPath
            });
          }

          // Notehead (hollow for half/whole notes, filled for quarters/eighths/16ths)
          const isHollow = note.type === 'half' || note.type === 'whole';
          const isAccentNote = note.toneStyle === 'accent';
          const isSoftNote = note.toneStyle === 'soft';
          let head;
          if (note.isShout) {
            // Bold percussive X-notehead for unpitched shout ("Yeah!")
            head = svgEl('path', {
              d: `M ${(x - 5.2).toFixed(1)} ${(y - 4.6).toFixed(1)} L ${(x + 5.2).toFixed(1)} ${(y + 4.6).toFixed(1)} M ${(x - 5.2).toFixed(1)} ${(y + 4.6).toFixed(1)} L ${(x + 5.2).toFixed(1)} ${(y - 4.6).toFixed(1)}`,
              fill: 'none',
              stroke: '#BE123C',
              'stroke-width': 2.4,
              'stroke-linecap': 'round',
              class: 'score-notehead score-notehead--shout',
              'data-uid': note.uid
            });
          } else {
            const headAttrs = {
              cx: x,
              cy: y,
              rx: isAccentNote ? 6.0 : (isSoftNote ? 4.8 : 5.3),
              ry: isAccentNote ? 4.5 : (isSoftNote ? 3.6 : 4.0),
              transform: `rotate(-20 ${x} ${y})`,
              fill: isHollow ? '#FFFFFF' : '#1F2937',
              class: isHollow ? 'score-notehead score-notehead--hollow' : 'score-notehead',
              'data-uid': note.uid
            };
            if (isSoftNote) {
              headAttrs.opacity = '0.42';
            }
            if (isHollow) {
              headAttrs.stroke = '#1F2937';
              headAttrs['stroke-width'] = 1.9;
            }
            head = svgEl('ellipse', headAttrs);
          }
          lineGroup.appendChild(head);
          noteRefs.push({
            uid: note.uid,
            startBeat: note.startBeat,
            endBeat: note.endBeat,
            el: head
          });

          // Crisp musical accent mark (>) opposite the stem for emphasized notes & percussive shouts
          if (isAccentNote || note.isShout) {
            const staffTopY = topY + STAFF_TOP_IN_LINE;
            const staffBottomY = topY + STAFF_BOTTOM_IN_LINE;
            const accY = pn.stemDown
              ? Math.min(y - 11, staffTopY - 8)
              : Math.max(y + 11, staffBottomY + 9);
            const accPath = svgEl('path', {
              d: `M ${(x - 5.2).toFixed(1)} ${(accY - 3.2).toFixed(1)} L ${(x + 5.2).toFixed(1)} ${accY.toFixed(1)} L ${(x - 5.2).toFixed(1)} ${(accY + 3.2).toFixed(1)}`,
              fill: 'none',
              stroke: note.isShout ? '#BE123C' : '#1F2937',
              'stroke-width': 2.0,
              'stroke-linecap': 'round',
              'stroke-linejoin': 'round',
              class: 'score-scoop',
              'data-uid': note.uid
            });
            lineGroup.appendChild(accPath);
            scoopRefs.push({
              uid: note.uid,
              startBeat: note.startBeat,
              el: accPath
            });
          }

          // Augmentation dot(s)
          if (note.dots > 0) {
            const onLine = note.pitch && (Math.abs(note.pitch.staffStep) % 2 === 0);
            const dotY = onLine ? y - 2.8 : y;
            for (let d = 0; d < note.dots; d++) {
              lineGroup.appendChild(svgEl('circle', {
                cx: x + 9.5 + d * 5,
                cy: dotY,
                r: 2.0,
                fill: '#1F2937'
              }));
            }
          }

          // Stem (omitted for whole notes)
          if (note.type !== 'whole') {
            const finalStemEndY = pn.beamY !== undefined ? pn.beamY : pn.stemTopY;
            const stemAttrs = {
              x1: pn.stemX,
              y1: pn.stemDown ? y + 1 : y - 1,
              x2: pn.stemX,
              y2: finalStemEndY,
              stroke: '#1F2937',
              'stroke-width': isAccentNote ? 1.95 : 1.65
            };
            if (isSoftNote) {
              stemAttrs.opacity = '0.42';
            }
            lineGroup.appendChild(svgEl('line', stemAttrs));

            // Unbeamed eighth/16th flag
            if (!note.beams['1'] && (note.type === 'eighth' || note.type === '16th')) {
              const fx = pn.stemX;
              const fy = finalStemEndY;
              const flagD = pn.stemDown
                ? `M ${fx} ${fy} C ${fx + 8} ${fy - 4}, ${fx + 9} ${fy - 12}, ${fx + 3} ${fy - 17}`
                : `M ${fx} ${fy} C ${fx + 8} ${fy + 4}, ${fx + 9} ${fy + 12}, ${fx + 3} ${fy + 17}`;
              lineGroup.appendChild(svgEl('path', {
                d: flagD,
                fill: 'none',
                stroke: '#1F2937',
                'stroke-width': 2.1,
                'stroke-linecap': 'round'
              }));
            }
          }

          if (note.hasStaccato) {
            lineGroup.appendChild(svgEl('circle', {
              cx: x,
              cy: y + 8.5,
              r: 1.9,
              fill: '#1F2937'
            }));
          }

          if (note.slurs.includes('start')) {
            slurStartNote = pn;
          } else if (note.slurs.includes('stop')) {
            const sx1 = slurStartNote ? slurStartNote.x : Math.max(startX + 4, x - 24);
            const sy1 = slurStartNote ? slurStartNote.y + 8.5 : y + 10;
            const sx2 = x;
            const sy2 = y + 8.5;
            const cx = (sx1 + sx2) / 2;
            const cy = Math.max(sy1, sy2) + 9.5;
            lineGroup.appendChild(svgEl('path', {
              d: `M ${sx1} ${sy1} Q ${cx} ${cy} ${sx2} ${sy2}`,
              fill: 'none',
              stroke: '#334155',
              'stroke-width': 1.7,
              'stroke-linecap': 'round'
            }));
            slurStartNote = null;
          }

          if (Array.isArray(note.ties) && note.ties.includes('start')) {
            tieStartNote = pn;
          } else if (Array.isArray(note.ties) && note.ties.includes('stop') && tieStartNote) {
            const tx1 = tieStartNote.x + 4;
            const ty1 = tieStartNote.y + 8.5;
            const tx2 = x - 4;
            const ty2 = y + 8.5;
            const tcx = (tx1 + tx2) / 2;
            const tcy = Math.max(ty1, ty2) + 9.5;
            lineGroup.appendChild(svgEl('path', {
              d: `M ${tx1} ${ty1} Q ${tcx} ${tcy} ${tx2} ${ty2}`,
              fill: 'none',
              stroke: '#334155',
              'stroke-width': 1.7,
              'stroke-linecap': 'round'
            }));
            tieStartNote = null;
          }

          // Lyric syllable below the note
          if (note.lyric && note.lyric.text) {
            let displayText = note.lyric.text;
            if (note.lyric.syllabic === 'begin' || note.lyric.syllabic === 'middle') {
              displayText += '-';
            }

            const baseFontSize = (fitWidth && measureLayouts.length > 1) ? 11.2 : 12.5;
            const lyricFontSize = note.accentText
              ? baseFontSize + 1.5
              : (note.softText ? baseFontSize - 1.2 : baseFontSize);
            const lyricAttrs = {
              x,
              y: topY + lyricYOffset,
              'text-anchor': 'middle',
              'font-size': lyricFontSize,
              'font-weight': note.accentText ? '900' : (note.softText ? '600' : '700'),
              class: note.accentText ? 'score-lyric score-lyric--accent' : 'score-lyric',
              'data-uid': note.uid
            };
            if (note.softText) {
              lyricAttrs.opacity = '0.52';
            }
            const lyricEl = svgEl('text', lyricAttrs, displayText);
            lineGroup.appendChild(lyricEl);

            lyricRefs.push({
              uid: note.uid,
              startBeat: note.startBeat,
              endBeat: note.endBeat,
              el: lyricEl
            });

            // Place a matching scoop symbol directly underneath ONLY the "Y" of "Yes!"
            if (note.hasScoop) {
              const lyScoopY = topY + lyricYOffset + 9;
              const lyricScoop = svgEl('path', {
                d: `M ${(x - 13.5).toFixed(1)} ${(lyScoopY + 1).toFixed(1)} C ${(x - 10.5).toFixed(1)} ${(lyScoopY + 1).toFixed(1)}, ${(x - 7).toFixed(1)} ${(lyScoopY - 1).toFixed(1)}, ${(x - 4.5).toFixed(1)} ${(lyScoopY - 4.5).toFixed(1)}`,
                fill: 'none',
                stroke: '#1F2937',
                'stroke-width': 2.1,
                'stroke-linecap': 'round',
                class: 'score-scoop',
                'data-uid': note.uid
              });
              lineGroup.appendChild(lyricScoop);
              scoopRefs.push({
                uid: note.uid,
                startBeat: note.startBeat,
                el: lyricScoop
              });
            }
          }
        });

        beam1Groups.forEach((grp) => {
          if (grp.length < 2) return;
          const first = grp[0];
          const last = grp[grp.length - 1];
          lineGroup.appendChild(svgEl('line', {
            x1: first.stemX - 0.8,
            y1: first.beamY,
            x2: last.stemX + 0.8,
            y2: last.beamY,
            stroke: '#1F2937',
            'stroke-width': 4.2,
            'stroke-linecap': 'butt'
          }));
        });

        beam2Groups.forEach((grp) => {
          if (grp.length < 2) return;
          const first = grp[0];
          const last = grp[grp.length - 1];
          const y2 = (first.beamY !== undefined ? first.beamY : first.stemTopY) + 6.2;
          lineGroup.appendChild(svgEl('line', {
            x1: first.stemX - 0.8,
            y1: y2,
            x2: last.stemX + 0.8,
            y2: y2,
            stroke: '#1F2937',
            'stroke-width': 3.6,
            'stroke-linecap': 'butt'
          }));
        });

        // End barline
        const isFinalMeasure =
          lineIdx === lineLayouts.length - 1 && mIdxInLine === measureLayouts.length - 1;

        if (isFinalMeasure) {
          lineGroup.appendChild(svgEl('line', {
            x1: endX - 6,
            y1: topY + STAFF_TOP_IN_LINE,
            x2: endX - 6,
            y2: topY + STAFF_BOTTOM_IN_LINE,
            stroke: '#1F2937',
            'stroke-width': 1.5
          }));
          lineGroup.appendChild(svgEl('line', {
            x1: endX,
            y1: topY + STAFF_TOP_IN_LINE,
            x2: endX,
            y2: topY + STAFF_BOTTOM_IN_LINE,
            stroke: '#1F2937',
            'stroke-width': 4.5
          }));
        } else {
          lineGroup.appendChild(svgEl('line', {
            x1: endX,
            y1: topY + STAFF_TOP_IN_LINE,
            x2: endX,
            y2: topY + STAFF_BOTTOM_IN_LINE,
            stroke: measure.isCountIn ? '#94A3B8' : '#475569',
            'stroke-width': 1.5,
            'stroke-dasharray': measure.isCountIn ? '4 3' : ''
          }));
        }
      });

      beatAnchors.sort((a, b) => a.beat - b.beat);
      const uniqueAnchors = [];
      for (const pt of beatAnchors) {
        const prev = uniqueAnchors[uniqueAnchors.length - 1];
        if (prev && Math.abs(prev.beat - pt.beat) < 0.0001) {
          prev.x = pt.x;
        } else {
          uniqueAnchors.push({ beat: pt.beat, x: pt.x });
        }
      }

      lineGeometry.push({
        lineIdx,
        startBeat: line.startBeat,
        endBeat: line.endBeat,
        topY,
        bottomY: topY + lyricYOffset + 14,
        anchors: uniqueAnchors
      });

      svg.appendChild(lineGroup);
    });

    // Vertical scrolling playhead line
    const playheadGroup = svgEl('g', {
      class: 'score-playhead',
      visibility: 'hidden'
    });
    const playheadGlow = svgEl('line', {
      x1: 0,
      y1: 0,
      x2: 0,
      y2: 108,
      stroke: 'rgba(244, 96, 85, 0.24)',
      'stroke-width': 8,
      'stroke-linecap': 'round'
    });
    const playheadLine = svgEl('line', {
      x1: 0,
      y1: 0,
      x2: 0,
      y2: 108,
      stroke: '#F46055',
      'stroke-width': 3,
      'stroke-linecap': 'round'
    });
    const playheadCap = svgEl('polygon', {
      points: '-5.5,-2 5.5,-2 0,6.5',
      fill: '#F46055'
    });
    playheadGroup.appendChild(playheadGlow);
    playheadGroup.appendChild(playheadLine);
    playheadGroup.appendChild(playheadCap);
    svg.appendChild(playheadGroup);

    container.appendChild(svg);

    const countInEls = Array.from(svg.querySelectorAll('.score-countin-num')).map((el) => ({
      startBeat: parseFloat(el.getAttribute('data-start-beat')),
      el
    }));

    function interpolateX(anchors, beat) {
      if (!anchors.length) return 0;
      if (beat <= anchors[0].beat) return anchors[0].x;
      const last = anchors[anchors.length - 1];
      if (beat >= last.beat) return last.x;

      for (let i = 0; i < anchors.length - 1; i++) {
        const a = anchors[i];
        const b = anchors[i + 1];
        if (beat >= a.beat && beat <= b.beat) {
          const span = b.beat - a.beat || 1;
          const t = (beat - a.beat) / span;
          return a.x + (b.x - a.x) * t;
        }
      }
      return last.x;
    }

    function updateProgress(currentBeat, isVisible, instantScroll) {
      if (!isVisible || (hideCountInBars && currentBeat < lineGeometry[0].anchors[0].beat)) {
        playheadGroup.setAttribute('visibility', 'hidden');
      } else {
        const activeLine = lineGeometry[0];
        const x = interpolateX(activeLine.anchors, currentBeat);
        const yTop = activeLine.topY + 18;
        const height = activeLine.bottomY - yTop;

        playheadGlow.setAttribute('y2', String(height));
        playheadLine.setAttribute('y2', String(height));
        playheadGroup.setAttribute('transform', `translate(${x.toFixed(1)}, ${yTop.toFixed(1)})`);
        playheadGroup.setAttribute('visibility', 'visible');

        if (!fitWidth) {
          const scrollParent = container.parentElement;
          if (scrollParent && scrollParent.scrollWidth > scrollParent.clientWidth) {
            const targetScrollLeft = Math.max(0, x - scrollParent.clientWidth * 0.34);
            if (instantScroll) {
              scrollParent.scrollLeft = targetScrollLeft;
            } else {
              scrollParent.scrollLeft += (targetScrollLeft - scrollParent.scrollLeft) * 0.22;
            }
          }
        }
      }

      for (const ref of lyricRefs) {
        if (currentBeat >= ref.startBeat) {
          ref.el.classList.add('is-passed');
        } else {
          ref.el.classList.remove('is-passed');
        }
      }

      for (const ref of noteRefs) {
        if (currentBeat >= ref.startBeat) {
          ref.el.classList.add('is-passed');
        } else {
          ref.el.classList.remove('is-passed');
        }
      }

      for (const ref of scoopRefs) {
        if (currentBeat >= ref.startBeat) {
          ref.el.classList.add('is-passed');
        } else {
          ref.el.classList.remove('is-passed');
        }
      }

      for (const cRef of countInEls) {
        if (currentBeat >= cRef.startBeat) {
          cRef.el.classList.add('is-passed');
        } else {
          cRef.el.classList.remove('is-passed');
        }
      }
    }

    function resetVisuals() {
      updateProgress(-1, false);
      const scrollParent = container.parentElement;
      if (scrollParent) {
        scrollParent.scrollLeft = 0;
      }
    }

    return {
      svgWidth,
      svgHeight,
      updateProgress,
      resetVisuals
    };
  }

  global.ChoirScoreRenderer = {
    renderScore
  };
})(window);
