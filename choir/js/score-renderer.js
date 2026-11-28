(function (global) {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';

  const STAFF_STEP_PX = 6.5; // Half-space (1 space = 13px, 5 lines = 52px tall)
  const LINE_HEIGHT_PX = 186;
  const STAFF_TOP_IN_LINE = 50; // Top staff line F5 y within line
  const STAFF_BOTTOM_IN_LINE = STAFF_TOP_IN_LINE + 8 * STAFF_STEP_PX; // E4 y = 102
  const LYRIC_Y_OFFSET = 150; // Lyrics sit cleanly below the staff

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
    // E4 = 0 -> bottom line, F5 = 8 -> top line
    return lineTopY + STAFF_BOTTOM_IN_LINE - staffStep * STAFF_STEP_PX;
  }

  function computeMeasureWidth(measure) {
    if (measure.isCountIn) return 138;
    const has16th = measure.notes.some((n) => !n.isRest && n.durationBeats <= 0.26);
    if (has16th) {
      // Ensure every 16th-note slot has ~45px so larger lyrics never collide
      return Math.max(388, Math.round(measure.beatsPerMeasure * 4 * 45) + 28);
    }
    const noteCount = measure.notes.length;
    if (noteCount <= 2) return 156;
    return 240;
  }

  function drawTrebleClef(group, x, lineTopY) {
    const clef = svgEl('text', {
      x,
      y: lineTopY + STAFF_BOTTOM_IN_LINE + 5,
      'font-size': 66,
      'font-family': 'Georgia, "Apple Symbols", "Times New Roman", serif',
      fill: '#334155',
      'class': 'score-clef'
    }, '\uD834\uDD1E');
    group.appendChild(clef);
  }

  function drawKeySignature(group, startX, lineTopY, fifths) {
    // Flat positions on treble clef (staffSteps from E4): Bb4=4, Eb5=7, Ab4=3, Db5=6, Gb4=2
    const flatSteps = [4, 7, 3, 6, 2, 5, 1];
    const sharpSteps = [8, 5, 9, 6, 3, 7, 4];
    const count = Math.min(Math.abs(fifths), 7);
    const isFlat = fifths < 0;
    const steps = isFlat ? flatSteps : sharpSteps;
    const symbol = isFlat ? '♭' : '♯';

    for (let i = 0; i < count; i++) {
      const y = staffStepToY(lineTopY, steps[i]) + (isFlat ? 6 : 7);
      const t = svgEl('text', {
        x: startX + i * 10,
        y,
        'font-size': 22,
        'font-weight': '700',
        fill: '#334155'
      }, symbol);
      group.appendChild(t);
    }
    return count * 10;
  }

  function drawTimeSignature(group, x, lineTopY, beats, beatType) {
    const topY = lineTopY + STAFF_TOP_IN_LINE + 22;
    const botY = lineTopY + STAFF_TOP_IN_LINE + 48;
    group.appendChild(svgEl('text', {
      x,
      y: topY,
      'font-size': 26,
      'font-weight': '900',
      'text-anchor': 'middle',
      fill: '#1F2937'
    }, String(beats)));
    group.appendChild(svgEl('text', {
      x,
      y: botY,
      'font-size': 26,
      'font-weight': '900',
      'text-anchor': 'middle',
      fill: '#1F2937'
    }, String(beatType)));
  }

  function drawRest(group, x, lineTopY, note, isCountIn) {
    const midY = lineTopY + STAFF_TOP_IN_LINE + 22;

    if (isCountIn || note.type === 'whole') {
      // Whole-measure rest bar hanging from 4th staff line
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
        'stroke-width': 2.6,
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
      r: 3.2,
      fill: '#334155'
    }));
    group.appendChild(svgEl('path', {
      d: `M ${x - 1} ${midY - 2} Q ${x + 4} ${midY - 1} ${x + 5} ${midY - 6} L ${x - 2} ${midY + 12}`,
      fill: 'none',
      stroke: '#334155',
      'stroke-width': 2.2,
      'stroke-linecap': 'round'
    }));
  }

  function renderScore(container, score) {
    container.innerHTML = '';

    const HEADER_LEFT_PAD = 18;
    const CLEF_W = 42;
    const KEY_W = Math.abs(score.keyFifths) * 10 + 12;
    const TIME_W = 30;
    const RIGHT_PAD = 48;

    // Precompute line layouts and unify SVG width across all 3 lines
    const lineLayouts = score.lines.map((line, lineIdx) => {
      const headerWidth = HEADER_LEFT_PAD + CLEF_W + KEY_W + (lineIdx === 0 ? TIME_W : 6);
      let xCursor = headerWidth;

      const measureLayouts = line.measures.map((m) => {
        const w = computeMeasureWidth(m);
        const startX = xCursor;
        const endX = xCursor + w;
        xCursor = endX;
        return {
          measure: m,
          startX,
          endX,
          width: w,
          innerStartX: startX + 16,
          innerEndX: endX - 10
        };
      });

      return {
        line,
        lineIdx,
        topY: lineIdx * LINE_HEIGHT_PX + 10,
        headerWidth,
        totalWidth: xCursor + RIGHT_PAD,
        measureLayouts
      };
    });

    const svgWidth = Math.max(...lineLayouts.map((l) => l.totalWidth));
    const svgHeight = score.lines.length * LINE_HEIGHT_PX + 22;

    const svg = svgEl('svg', {
      class: 'score-svg',
      width: svgWidth,
      height: svgHeight,
      viewBox: `0 0 ${svgWidth} ${svgHeight}`
    });

    const lyricRefs = [];
    const noteRefs = [];
    const lineGeometry = [];

    lineLayouts.forEach((layout) => {
      const { line, lineIdx, topY, measureLayouts } = layout;
      const lineGroup = svgEl('g', { class: 'score-line', 'data-line': lineIdx });
      const staffEndX = measureLayouts[measureLayouts.length - 1].endX;

      // Optional section label pill only if line has an explicit label
      if (line.label) {
        const tagBg = svgEl('rect', {
          x: 10,
          y: topY + 6,
          width: 24,
          height: 20,
          rx: 7,
          fill: '#FFECEA',
          stroke: '#FDBAB4',
          'stroke-width': 1.5
        });
        const tagText = svgEl('text', {
          x: 22,
          y: topY + 20,
          'text-anchor': 'middle',
          'font-size': 12,
          'font-weight': '900',
          fill: '#D63E34'
        }, line.label);
        lineGroup.appendChild(tagBg);
        lineGroup.appendChild(tagText);
      }

      // 5 staff lines
      for (let s = 0; s < 5; s++) {
        const y = topY + STAFF_TOP_IN_LINE + s * (STAFF_STEP_PX * 2);
        lineGroup.appendChild(svgEl('line', {
          x1: HEADER_LEFT_PAD,
          y1: y,
          x2: staffEndX,
          y2: y,
          stroke: '#94A3B8',
          'stroke-width': 1.25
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

      // Clef, key signature, and time signature (on line 1)
      drawTrebleClef(lineGroup, HEADER_LEFT_PAD + 4, topY);
      const keyUsedW = drawKeySignature(lineGroup, HEADER_LEFT_PAD + CLEF_W, topY, score.keyFifths);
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

      // Draw each measure
      measureLayouts.forEach((ml, mIdxInLine) => {
        const { measure, startX, endX, innerStartX, innerEndX } = ml;
        const innerSpan = Math.max(40, innerEndX - innerStartX);

        // Count-in bar subtle tinted background + beat numbers
        if (measure.isCountIn) {
          lineGroup.appendChild(svgEl('rect', {
            x: startX + 1,
            y: topY + STAFF_TOP_IN_LINE - 6,
            width: endX - startX - 2,
            height: STAFF_BOTTOM_IN_LINE - STAFF_TOP_IN_LINE + 12,
            rx: 6,
            fill: '#F1F5F9',
            opacity: 0.72
          }));

          if (measure.countInIndex === 1) {
            lineGroup.appendChild(svgEl('text', {
              x: startX + 6,
              y: topY + 21,
              'font-size': 11,
              'font-weight': '800',
              fill: '#64748B'
            }, 'Odliczanie'));
          }

          for (let b = 0; b < measure.beatsPerMeasure; b++) {
            const bx = innerStartX + (b / measure.beatsPerMeasure) * innerSpan + 10;
            lineGroup.appendChild(svgEl('text', {
              x: bx,
              y: topY + LYRIC_Y_OFFSET,
              'text-anchor': 'middle',
              'font-size': 13,
              'font-weight': '800',
              fill: '#94A3B8',
              'class': 'score-countin-num',
              'data-start-beat': (measure.startBeat + b).toFixed(3)
            }, String(b + 1)));
          }
        }

        // Rehearsal mark (C, D, E)
        if (measure.rehearsal) {
          lineGroup.appendChild(svgEl('circle', {
            cx: startX + 8,
            cy: topY + 22,
            r: 13,
            fill: '#FFECEA',
            stroke: '#F46055',
            'stroke-width': 2
          }));
          lineGroup.appendChild(svgEl('text', {
            x: startX + 8,
            y: topY + 27,
            'text-anchor': 'middle',
            'font-size': 14,
            'font-weight': '900',
            fill: '#D63E34'
          }, measure.rehearsal));
        }

        // Measure-start anchor & per-note beat anchors for smooth playhead mapping
        beatAnchors.push({ beat: measure.startBeat, x: innerStartX });

        // Compute note positions proportionally to beat offset inside measure
        const positionedNotes = measure.notes.map((n) => {
          const frac = n.offsetBeats / measure.beatsPerMeasure;
          const x = innerStartX + frac * innerSpan;
          const y = n.pitch ? staffStepToY(topY, n.pitch.staffStep) : topY + STAFF_TOP_IN_LINE + 22;
          return { note: n, x, y };
        });

        positionedNotes.forEach((pn) => {
          beatAnchors.push({ beat: pn.note.startBeat, x: pn.x });
        });
        beatAnchors.push({ beat: measure.endBeat, x: endX });

        // Track beam groups within the measure
        const beam1Groups = [];
        let activeBeam1 = null;
        const beam2Groups = [];
        let activeBeam2 = null;

        positionedNotes.forEach((pn) => {
          const { note, x, y } = pn;
          if (note.isRest) {
            drawRest(lineGroup, x + (measure.isCountIn ? innerSpan * 0.35 : 4), topY, note, measure.isCountIn);
            return;
          }

          // Stem direction & tip (in this piece all stems are up, nicely above staff)
          const stemHeight = 36;
          const stemX = x + 5.6;
          const stemTopY = y - stemHeight;
          pn.stemX = stemX;
          pn.stemTopY = stemTopY;

          // Collect beam groups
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

        // Level beams cleanly to highest notehead in each beam group
        beam1Groups.forEach((grp) => {
          const minTopY = Math.min(...grp.map((p) => p.stemTopY));
          const beamY = Math.min(minTopY, topY + STAFF_TOP_IN_LINE + 4);
          grp.forEach((p) => {
            p.beamY = beamY;
          });
        });

        // Draw notes, stems, accidentals, flags, slurs, and lyrics
        let slurStartNote = null;
        positionedNotes.forEach((pn) => {
          const { note, x, y } = pn;
          if (note.isRest) return;

          // Ledger line if note is below E4 (D4 is just below E4, C4 needs ledger)
          if (note.pitch && note.pitch.staffStep <= -2) {
            lineGroup.appendChild(svgEl('line', {
              x1: x - 9,
              y1: staffStepToY(topY, -2),
              x2: x + 9,
              y2: staffStepToY(topY, -2),
              stroke: '#334155',
              'stroke-width': 1.4
            }));
          }

          // Accidental (natural / flat / sharp)
          if (note.accidental) {
            const sym = note.accidental === 'natural' ? '♮' : (note.accidental === 'flat' ? '♭' : '♯');
            lineGroup.appendChild(svgEl('text', {
              x: x - 12,
              y: y + 5,
              'font-size': 16,
              'font-weight': '700',
              fill: '#334155'
            }, sym));
          }

          // Notehead (tilted ellipse)
          const head = svgEl('ellipse', {
            cx: x,
            cy: y,
            rx: 6.4,
            ry: 4.8,
            transform: `rotate(-20 ${x} ${y})`,
            fill: '#1F2937',
            class: 'score-notehead',
            'data-uid': note.uid
          });
          lineGroup.appendChild(head);
          noteRefs.push({
            uid: note.uid,
            startBeat: note.startBeat,
            endBeat: note.endBeat,
            el: head
          });

          // Stem
          const finalStemTopY = pn.beamY !== undefined ? pn.beamY : pn.stemTopY;
          lineGroup.appendChild(svgEl('line', {
            x1: pn.stemX,
            y1: y - 1,
            x2: pn.stemX,
            y2: finalStemTopY,
            stroke: '#1F2937',
            'stroke-width': 1.7
          }));

          // Unbeamed eighth/16th flag
          if (!note.beams['1'] && (note.type === 'eighth' || note.type === '16th')) {
            const fx = pn.stemX;
            const fy = finalStemTopY;
            lineGroup.appendChild(svgEl('path', {
              d: `M ${fx} ${fy} C ${fx + 9} ${fy + 4}, ${fx + 10} ${fy + 13}, ${fx + 3} ${fy + 18}`,
              fill: 'none',
              stroke: '#1F2937',
              'stroke-width': 2.2,
              'stroke-linecap': 'round'
            }));
          }

          // Staccato dot
          if (note.hasStaccato) {
            lineGroup.appendChild(svgEl('circle', {
              cx: x,
              cy: y + 9,
              r: 2,
              fill: '#1F2937'
            }));
          }

          // Slur tracking
          if (note.slurs.includes('start')) {
            slurStartNote = pn;
          } else if (note.slurs.includes('stop') && slurStartNote) {
            const sx1 = slurStartNote.x;
            const sy1 = slurStartNote.y + 9;
            const sx2 = x;
            const sy2 = y + 9;
            const cx = (sx1 + sx2) / 2;
            const cy = Math.max(sy1, sy2) + 10;
            lineGroup.appendChild(svgEl('path', {
              d: `M ${sx1} ${sy1} Q ${cx} ${cy} ${sx2} ${sy2}`,
              fill: 'none',
              stroke: '#334155',
              'stroke-width': 1.8,
              'stroke-linecap': 'round'
            }));
            slurStartNote = null;
          }

          // Lyric syllable below the note
          if (note.lyric && note.lyric.text) {
            let displayText = note.lyric.text;
            if (note.lyric.syllabic === 'begin' || note.lyric.syllabic === 'middle') {
              displayText += '-';
            }

            const lyricEl = svgEl('text', {
              x,
              y: topY + LYRIC_Y_OFFSET,
              'text-anchor': 'middle',
              'font-size': 16,
              'font-weight': '700',
              class: 'score-lyric',
              'data-uid': note.uid
            }, displayText);
            lineGroup.appendChild(lyricEl);

            lyricRefs.push({
              uid: note.uid,
              startBeat: note.startBeat,
              endBeat: note.endBeat,
              el: lyricEl
            });
          }
        });

        // Draw primary beams (8th / 16th)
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
            'stroke-width': 4.4,
            'stroke-linecap': 'butt'
          }));
        });

        // Draw secondary beams (16th)
        beam2Groups.forEach((grp) => {
          if (grp.length < 2) return;
          const first = grp[0];
          const last = grp[grp.length - 1];
          const y2 = (first.beamY !== undefined ? first.beamY : first.stemTopY) + 6.5;
          lineGroup.appendChild(svgEl('line', {
            x1: first.stemX - 0.8,
            y1: y2,
            x2: last.stemX + 0.8,
            y2: y2,
            stroke: '#1F2937',
            'stroke-width': 3.8,
            'stroke-linecap': 'butt'
          }));
        });

        // End barline of measure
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

      // Deduplicate & sort beat anchors for smooth piecewise linear interpolation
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
        bottomY: topY + LYRIC_Y_OFFSET + 14,
        anchors: uniqueAnchors
      });

      svg.appendChild(lineGroup);
    });

    // Vertical scrolling playhead line (moves across active line)
    const playheadGroup = svgEl('g', {
      class: 'score-playhead',
      visibility: 'hidden'
    });
    const playheadGlow = svgEl('line', {
      x1: 0,
      y1: 0,
      x2: 0,
      y2: 112,
      stroke: 'rgba(244, 96, 85, 0.25)',
      'stroke-width': 9,
      'stroke-linecap': 'round'
    });
    const playheadLine = svgEl('line', {
      x1: 0,
      y1: 0,
      x2: 0,
      y2: 112,
      stroke: '#F46055',
      'stroke-width': 3,
      'stroke-linecap': 'round'
    });
    const playheadCap = svgEl('polygon', {
      points: '-6,-2 6,-2 0,7',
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

    function updateProgress(currentBeat, isVisible) {
      if (!isVisible) {
        playheadGroup.setAttribute('visibility', 'hidden');
      } else {
        // Locate active line
        let activeLine = lineGeometry[lineGeometry.length - 1];
        for (const lg of lineGeometry) {
          if (currentBeat < lg.endBeat) {
            activeLine = lg;
            break;
          }
        }

        const x = interpolateX(activeLine.anchors, currentBeat);
        const yTop = activeLine.topY + 24;
        const height = activeLine.bottomY - yTop;

        playheadGlow.setAttribute('y2', String(height));
        playheadLine.setAttribute('y2', String(height));
        playheadGroup.setAttribute('transform', `translate(${x.toFixed(1)}, ${yTop.toFixed(1)})`);
        playheadGroup.setAttribute('visibility', 'visible');

        // Auto-scroll horizontally to keep playhead smoothly visible
        const scrollParent = container.parentElement;
        if (scrollParent && scrollParent.scrollWidth > scrollParent.clientWidth) {
          const targetScrollLeft = Math.max(0, x - scrollParent.clientWidth * 0.36);
          const diff = Math.abs(scrollParent.scrollLeft - targetScrollLeft);
          if (diff > 180) {
            // Line wrap jump: scroll cleanly to start of next line
            scrollParent.scrollTo({ left: targetScrollLeft, behavior: 'smooth' });
          } else {
            scrollParent.scrollLeft += (targetScrollLeft - scrollParent.scrollLeft) * 0.18;
          }
        }
      }

      // Highlight passed and active lyrics + noteheads
      for (const ref of lyricRefs) {
        if (currentBeat >= ref.endBeat) {
          ref.el.classList.add('is-passed');
          ref.el.classList.remove('is-active');
        } else if (currentBeat >= ref.startBeat) {
          ref.el.classList.add('is-passed', 'is-active');
        } else {
          ref.el.classList.remove('is-passed', 'is-active');
        }
      }

      for (const ref of noteRefs) {
        if (currentBeat >= ref.endBeat) {
          ref.el.classList.add('is-passed');
          ref.el.classList.remove('is-active');
        } else if (currentBeat >= ref.startBeat) {
          ref.el.classList.add('is-passed', 'is-active');
        } else {
          ref.el.classList.remove('is-passed', 'is-active');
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
