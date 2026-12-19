(function (global) {
  'use strict';

  let cachedNoiseBuffer = null;

  function getNoiseBuffer(ctx) {
    if (cachedNoiseBuffer && cachedNoiseBuffer.sampleRate === ctx.sampleRate) {
      return cachedNoiseBuffer;
    }
    const len = Math.max(1, Math.floor(ctx.sampleRate * 0.04));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    cachedNoiseBuffer = buf;
    return buf;
  }

  // Mild, warm wood/rim pulse for steady metronome beats (jingle sleigh bells during Santa season!)
  function scheduleMetronomeTick(ctx, time, isDownbeat, gainScale) {
    const scale = typeof gainScale === 'number' ? gainScale : 1;

    if (
      global.ChoirData &&
      typeof global.ChoirData.isSantaThemeActive === 'function' &&
      global.ChoirData.isSantaThemeActive() &&
      global.ChoirAudio &&
      typeof global.ChoirAudio.scheduleSleighBellClick === 'function'
    ) {
      global.ChoirAudio.scheduleSleighBellClick(ctx, ctx.destination, time, isDownbeat, scale, false);
      return;
    }

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isDownbeat ? 560 : 430, time);
    osc.frequency.exponentialRampToValueAtTime(isDownbeat ? 330 : 265, time + 0.026);

    const peak = (isDownbeat ? 0.09 : 0.06) * scale;
    const decay = isDownbeat ? 0.046 : 0.036;
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(peak, time + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + decay);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(time);
    osc.stop(time + decay + 0.008);

    // Subtle soft brush/rim transient
    const noise = ctx.createBufferSource();
    noise.buffer = getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(isDownbeat ? 1150 : 920, time);
    filter.Q.setValueAtTime(1.6, time);

    const nGain = ctx.createGain();
    const nPeak = (isDownbeat ? 0.024 : 0.015) * scale;
    nGain.gain.setValueAtTime(0.0001, time);
    nGain.gain.linearRampToValueAtTime(nPeak, time + 0.002);
    nGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.016);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(time);
    noise.stop(time + 0.022);
  }

  // Teeny-tiny gentle chirp on off-beat eighths for slow-tempo subdivision (silver sleigh twinkle during Santa season)
  function scheduleEighthChirp(ctx, time, gainScale) {
    const scale = typeof gainScale === 'number' ? gainScale : 1;
    if (
      global.ChoirData &&
      typeof global.ChoirData.isSantaThemeActive === 'function' &&
      global.ChoirData.isSantaThemeActive() &&
      global.ChoirAudio &&
      typeof global.ChoirAudio.scheduleSleighBellClick === 'function'
    ) {
      global.ChoirAudio.scheduleSleighBellClick(ctx, ctx.destination, time, false, scale, true);
      return;
    }
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1180, time);
    osc.frequency.exponentialRampToValueAtTime(1520, time + 0.018);

    const peak = 0.026 * scale;
    const decay = 0.024;
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(peak, time + 0.0025);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + decay);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(time);
    osc.stop(time + decay + 0.006);
  }

  // Soft, warm hand-drum (muted conga/tom) tap for rhythmic reading exercises
  function scheduleRhythmHit(ctx, time, isAccent, gainScale) {
    const scale = typeof gainScale === 'number' ? gainScale : 1.0;

    // 1. Resonant drumhead body (smooth pitch-dropping sine, zero harsh harmonics)
    const bodyOsc = ctx.createOscillator();
    const bodyGain = ctx.createGain();

    bodyOsc.type = 'sine';
    bodyOsc.frequency.setValueAtTime(isAccent ? 245 : 210, time);
    bodyOsc.frequency.exponentialRampToValueAtTime(isAccent ? 132 : 118, time + 0.052);

    const bodyPeak = (isAccent ? 0.27 : 0.20) * scale;
    const bodyDecay = isAccent ? 0.105 : 0.082;
    bodyGain.gain.setValueAtTime(0.0001, time);
    bodyGain.gain.linearRampToValueAtTime(bodyPeak, time + 0.004);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, time + bodyDecay);

    bodyOsc.connect(bodyGain);
    bodyGain.connect(ctx.destination);
    bodyOsc.start(time);
    bodyOsc.stop(time + bodyDecay + 0.01);

    // 2. Gentle palm-on-skin attack (filtered noise instead of harsh square wave)
    const skinNoise = ctx.createBufferSource();
    skinNoise.buffer = getNoiseBuffer(ctx);

    const skinFilter = ctx.createBiquadFilter();
    skinFilter.type = 'bandpass';
    skinFilter.frequency.setValueAtTime(isAccent ? 860 : 740, time);
    skinFilter.Q.setValueAtTime(1.1, time);

    const skinGain = ctx.createGain();
    const skinPeak = (isAccent ? 0.065 : 0.042) * scale;
    skinGain.gain.setValueAtTime(0.0001, time);
    skinGain.gain.linearRampToValueAtTime(skinPeak, time + 0.0025);
    skinGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.022);

    skinNoise.connect(skinFilter);
    skinFilter.connect(skinGain);
    skinGain.connect(ctx.destination);
    skinNoise.start(time);
    skinNoise.stop(time + 0.028);
  }

  const STEP_SEMITONES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

  function pitchToFreq(pitch) {
    if (!pitch) return 440;
    const semi = (STEP_SEMITONES[pitch.step] || 0) + (pitch.alter || 0);
    const midi = (pitch.octave + 1) * 12 + semi;
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  function buildEaseCurve(startVal, endVal, steps, isLog, biasPower) {
    const arr = new Float32Array(steps);
    const p = biasPower || 1.0;
    for (let i = 0; i < steps; i++) {
      const u = i / (steps - 1);
      const s = 0.5 - 0.5 * Math.cos(Math.PI * u);
      const e = p === 1.0 ? s : Math.pow(s, p);
      arr[i] = isLog
        ? startVal * Math.pow(endVal / startVal, e)
        : startVal + (endVal - startVal) * e;
    }
    return arr;
  }

  // Saitou/Sundberg underdamped 2nd-order vocal portamento trajectory in log-frequency space
  // with subtle preparation dip (~-12c), brisk S-curve rise across the beat, and natural overshoot (~+24c).
  function buildVocalPortamentoCurve(startFreq, endFreq, steps) {
    const arr = new Float32Array(steps);
    const wn = 9.2;
    const zeta = 0.55;
    const sqrtTerm = Math.sqrt(1 - zeta * zeta);
    const wd = wn * sqrtTerm;
    const alpha = zeta / sqrtTerm;
    const ratio = endFreq / startFreq;

    for (let i = 0; i < steps; i++) {
      const u = i / (steps - 1);
      const prep = -0.06 * Math.exp(-Math.pow((u - 0.16) / 0.08, 2));
      const tau = Math.max(0, (u - 0.18) / 0.82);
      const step2 = tau <= 0
        ? 0
        : 1 - Math.exp(-zeta * wn * tau) * (Math.cos(wd * tau) + alpha * Math.sin(wd * tau));

      let val = prep + step2;
      if (u > 0.88) {
        const blend = (u - 0.88) / 0.12;
        val = val * (1 - blend) + 1.0 * blend;
      }
      if (i === 0) val = 0;
      if (i === steps - 1) val = 1;
      arr[i] = startFreq * Math.pow(ratio, val);
    }
    return arr;
  }

  function schedulePitchedNote(ctx, time, freq, durationSec, gainScale, glissandoSpec, toneStyle) {
    const scale = typeof gainScale === 'number' ? gainScale : 1.0;

    if (global.ChoirAudio && typeof global.ChoirAudio.schedulePianoNote === 'function') {
      const opts = {
        gainScale: scale,
        peakBase: 0.40,
        toneStyle: toneStyle || 'normal'
      };

      if (glissandoSpec && Array.isArray(glissandoSpec.chain) && glissandoSpec.chain.length >= 2) {
        // Smooth continuous legato across 3+ slurred notes (e.g. M96 4-note "Fly" descending run)
        const chain = glissandoSpec.chain;
        const totalDur = chain.reduce((sum, st) => sum + Math.max(0.08, st.durationSec || 0.25), 0);
        const lastNoteOffset = chain.slice(0, -1).reduce((sum, st) => sum + Math.max(0.08, st.durationSec || 0.25), 0);
        opts.totalDurationSec = Math.max(0.18, totalDur * 0.96);
        opts.decayStartOffsetSec = lastNoteOffset;
        opts.applyPitchCurve = (f1, f2) => {
          f1.setValueAtTime(chain[0].freq, time);
          f2.setValueAtTime(chain[0].freq, time);
          let cursor = time;
          for (let k = 0; k < chain.length - 1; k++) {
            const curStep = chain[k];
            const nextStep = chain[k + 1];
            const stepDur = Math.max(0.08, curStep.durationSec || 0.25);
            const glideDur = Math.min(0.058, Math.max(0.024, stepDur * 0.20));
            const glideStart = Math.max(cursor + 0.02, cursor + stepDur - glideDur * 0.55);
            const curve = buildEaseCurve(curStep.freq, nextStep.freq, 32, true, 1.0);
            f1.setValueCurveAtTime(curve, glideStart, glideDur);
            f2.setValueCurveAtTime(curve, glideStart, glideDur);
            cursor += stepDur;
          }
        };
      } else if (glissandoSpec && glissandoSpec.freq > 0) {
        const firstDur = Math.max(0.16, durationSec);
        const secondDur = Math.max(0.18, glissandoSpec.durationSec || firstDur);
        const targetScale = typeof glissandoSpec.gainScale === 'number' ? glissandoSpec.gainScale : scale;

        const curveDur = Math.min(0.105, Math.max(0.036, firstDur * 0.24));
        const preLead = curveDur * 0.55;
        const glideStart = Math.max(time + 0.04, time + firstDur - preLead);
        const glideEnd = glideStart + curveDur;
        const endTime = Math.max(glideEnd + 0.14, time + firstDur + secondDur * 0.95);
        const releaseStart = Math.max(glideEnd + 0.02, endTime - 0.11);
        const portamentoCurve = buildEaseCurve(freq, glissandoSpec.freq, 48, true, 1.0);

        opts.applyPitchCurve = (f1, f2) => {
          f1.setValueAtTime(freq, time);
          f1.setValueCurveAtTime(portamentoCurve, glideStart, curveDur);
          f2.setValueAtTime(freq, time);
          f2.setValueCurveAtTime(portamentoCurve, glideStart, curveDur);
        };

        opts.customEnv = (gainParam, filterParam, peak, brightStart, warmTail) => {
          // Hold steady tone on the first slurred note; apply decay ONLY on the last note of the slur
          const holdBright = Math.max(warmTail, brightStart * 0.78);
          const targetBright = Math.min(6800, Math.max(holdBright, glissandoSpec.freq * (targetScale > 1.2 ? 9.5 : 7.5)));
          const targetTail = Math.max(420, Math.min(2800, glissandoSpec.freq * 2.6));
          filterParam.setValueAtTime(brightStart, time);
          filterParam.exponentialRampToValueAtTime(holdBright, Math.max(time + 0.04, glideStart));
          filterParam.exponentialRampToValueAtTime(targetBright, glideEnd);
          filterParam.exponentialRampToValueAtTime(targetTail, Math.max(glideEnd + 0.06, releaseStart));

          const firstPeak = Math.min(0.88, Math.max(0.001, peak));
          const firstHold = Math.max(0.001, firstPeak * 0.94);
          const targetPeak = Math.min(0.95, Math.max(0.001, 0.44 * targetScale));
          const tailDur = Math.max(0.04, releaseStart - glideEnd);
          const promptEnd = Math.min(releaseStart, glideEnd + Math.max(0.03, Math.min(0.26, tailDur * 0.48)));
          const promptLevel = Math.max(0.0005, targetPeak * 0.68);
          const sustainDecay = Math.exp(-Math.max(0, tailDur - 0.22) * 0.68);
          const targetHold = Math.max(0.0005, promptLevel * Math.max(0.28, sustainDecay));

          const glideGainCurve = buildEaseCurve(firstHold, targetPeak, 32, false, 1.0);

          gainParam.setValueAtTime(0.0001, time);
          gainParam.linearRampToValueAtTime(firstPeak, time + 0.008);
          gainParam.linearRampToValueAtTime(firstHold, Math.max(time + 0.02, glideStart));
          gainParam.setValueCurveAtTime(glideGainCurve, glideStart, curveDur);
          gainParam.setValueAtTime(targetPeak, glideEnd + 0.001);
          gainParam.exponentialRampToValueAtTime(promptLevel, Math.max(glideEnd + 0.01, promptEnd));
          if (releaseStart > promptEnd + 0.008) {
            gainParam.exponentialRampToValueAtTime(targetHold, releaseStart);
          }
          gainParam.exponentialRampToValueAtTime(0.0001, endTime);
          return endTime + 0.03;
        };
      }

      const res = global.ChoirAudio.schedulePianoNote(ctx, time, freq, durationSec, opts);
      return res.stopNow;
    }

    // Fallback if ChoirAudio unavailable
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);
    const dur = Math.max(0.08, durationSec || 0.3);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(0.28 * scale, time + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(time);
    osc.stop(time + dur + 0.02);
    return function stopNow() {
      try { osc.stop(ctx.currentTime + 0.01); } catch (_) {}
    };
  }

  let stopActiveSingleNote = null;

  function playSingleNote(pitch, durationSec, gainScale, toneStyle) {
    const ctx = global.ChoirAudio && global.ChoirAudio.getContext();
    if (!ctx || !pitch) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    if (typeof stopActiveSingleNote === 'function') {
      stopActiveSingleNote();
      stopActiveSingleNote = null;
    }
    const freq = pitchToFreq(pitch);
    stopActiveSingleNote = schedulePitchedNote(
      ctx,
      ctx.currentTime + 0.01,
      freq,
      durationSec || 0.42,
      gainScale,
      null,
      toneStyle
    );
  }

  let shoutTakeCounter = 0;

  /**
   * Enthusiastic unpitched crowd "YEAH!" chant for <notehead>x</notehead> shout notes.
   */
  function scheduleShoutBuzzer(ctx, time, durationSec, gainScale) {
    const scale = typeof gainScale === 'number' ? gainScale : 1.0;
    const take = shoutTakeCounter++;
    const stagger = scale < 0.6 ? 0.007 : 0;
    if (global.ChoirAudio && typeof global.ChoirAudio.scheduleCrowdShout === 'function') {
      global.ChoirAudio.scheduleCrowdShout(
        ctx,
        ctx.destination,
        time + stagger,
        durationSec,
        Math.min(0.95, 0.72 * scale),
        take
      );
    }
  }

  let nextPlayerWakeId = 1;

  function createPlayer(options) {
    const score = options.score;
    const wakeTag = `rhythm-player-${nextPlayerWakeId++}`;
    let tempo = options.tempo || score.tempo || 40;
    let baseTempo = options.baseTempo || tempo;

    // Support one or multiple synchronized audio tracks with independent GainNode volumes
    let audioTracks = Array.isArray(options.audioTracks)
      ? options.audioTracks.filter((t) => t && t.buffer)
      : (options.audioBuffer
          ? [{ buffer: options.audioBuffer, gain: 0.95, startBeatOffset: 0, bufferOffsetBeats: 0 }]
          : []);

    let hasAudio = audioTracks.length > 0;
    const playPitchedNotes = Boolean(options.playPitchedNotes);
    const playRhythmHits = options.playRhythmHits !== undefined
      ? options.playRhythmHits
      : (!hasAudio && !playPitchedNotes);
    const eighthChirps = Boolean(options.eighthChirps);
    const onProgress = options.onProgress || function () {};
    const onStateChange = options.onStateChange || function () {};
    const onComplete = options.onComplete || function () {};
    const onStopBeat = typeof options.onStopBeat === 'function' ? options.onStopBeat : null;
    let stopAtBeat = typeof options.stopAtBeat === 'number' && !Number.isNaN(options.stopAtBeat)
      ? options.stopAtBeat
      : null;

    let beatsPerSec = tempo / 60;
    let baseBeatsPerSec = baseTempo / 60;
    const totalBeats = score.totalBeats;
    const countInBeats = score.countInMeasures * score.beatsPerMeasure;

    const metronomeBeats = [];
    for (let b = 0; b < totalBeats; b += 1) {
      metronomeBeats.push({
        beat: b,
        isDownbeat: (b % score.beatsPerMeasure) === 0,
        isCountIn: b < countInBeats,
        isSubdivision: false
      });
      if (eighthChirps && b + 0.5 < totalBeats) {
        metronomeBeats.push({
          beat: b + 0.5,
          isDownbeat: false,
          isCountIn: b < countInBeats,
          isSubdivision: true
        });
      }
    }

    const noteEvents = [];
    if ((playPitchedNotes || playRhythmHits) && Array.isArray(options.pickupNotes)) {
      options.pickupNotes.forEach((pn) => {
        noteEvents.push({
          beat: pn.beat,
          durationBeats: pn.durationBeats || 0.5,
          freq: pitchToFreq(pn),
          gainScale: typeof pn.gainScale === 'number' ? pn.gainScale : 0.35,
          isShout: Boolean(pn.isShout),
          isAccent: Boolean(pn.isAccent),
          glissandoTo: pn.glissandoTo
            ? {
                freq: pitchToFreq(pn.glissandoTo),
                durationBeats: pn.glissandoTo.durationBeats || 0.5,
                gainScale: typeof pn.glissandoTo.gainScale === 'number' ? pn.glissandoTo.gainScale : 0.35
              }
            : null,
          glissandoChain: Array.isArray(pn.glissandoChain)
            ? pn.glissandoChain.map((st) => ({
                freq: pitchToFreq(st),
                durationBeats: st.durationBeats || 0.5,
                gainScale: typeof st.gainScale === 'number' ? st.gainScale : 0.35
              }))
            : null
        });
      });
    }
    if (playRhythmHits || playPitchedNotes) {
      const musicNotes = [];
      score.measures.forEach((m) => {
        if (m.isCountIn) return;
        m.notes.forEach((n) => {
          if (n.isRest) return;
          if (n.ties && n.ties.includes('stop')) {
            if (musicNotes.length) {
              const prev = musicNotes[musicNotes.length - 1];
              prev._mergedDurationBeats = (prev._mergedDurationBeats || prev.durationBeats) + n.durationBeats;
            }
            return;
          }
          musicNotes.push(n);
        });
      });

      for (let i = 0; i < musicNotes.length; i++) {
        const n = musicNotes[i];
        const isOnBeat = Math.abs(n.offsetBeats - Math.round(n.offsetBeats)) < 0.001;
        const ev = {
          beat: n.startBeat,
          durationBeats: n._mergedDurationBeats || n.durationBeats,
          freq: pitchToFreq(n.pitch),
          gainScale: typeof n.gainScale === 'number' ? n.gainScale : 1.0,
          toneStyle: n.toneStyle || null,
          isShout: Boolean(n.isShout),
          isAccent: isOnBeat && n.offsetBeats === 0,
          glissandoTo: null,
          glissandoChain: null
        };

        if (playPitchedNotes && Array.isArray(n.slurs) && n.slurs.includes('start')) {
          // Find matching slur stop within a reasonable phrase window (up to 6 notes)
          let stopIdx = -1;
          for (let j = i + 1; j < Math.min(musicNotes.length, i + 7); j++) {
            const cand = musicNotes[j];
            if (Array.isArray(cand.slurs) && cand.slurs.includes('stop')) {
              stopIdx = j;
              break;
            }
            if (Array.isArray(cand.slurs) && cand.slurs.includes('start')) {
              break;
            }
          }

          if (stopIdx === i + 1) {
            const nextN = musicNotes[stopIdx];
            ev.glissandoTo = {
              freq: pitchToFreq(nextN.pitch),
              durationBeats: nextN.durationBeats,
              gainScale: typeof nextN.gainScale === 'number' ? nextN.gainScale : 1.0
            };
            i = stopIdx;
          } else if (stopIdx > i + 1) {
            const chain = [];
            for (let k = i; k <= stopIdx; k++) {
              const kn = musicNotes[k];
              chain.push({
                freq: pitchToFreq(kn.pitch),
                durationBeats: kn.durationBeats,
                gainScale: typeof kn.gainScale === 'number' ? kn.gainScale : 1.0
              });
            }
            ev.glissandoChain = chain;
            i = stopIdx;
          }
        }

        noteEvents.push(ev);
      }
    }
    noteEvents.sort((a, b) => a.beat - b.beat);

    let isPlaying = false;
    let isDestroyed = false;
    let pausedAtBeat = 0;
    let startAudioTime = 0;
    let nextMetroIdx = 0;
    let nextNoteIdx = 0;
    let schedulerId = null;
    let rafId = null;
    let activeSources = [];

    const SCHEDULE_AHEAD_SEC = 0.14;
    const LOOKAHEAD_MS = 25;

    function stopAllAudioSources() {
      for (const node of activeSources) {
        try {
          node.source.stop();
        } catch (_) {
          // Already stopped
        }
        try {
          node.source.disconnect();
          node.gain.disconnect();
        } catch (_) {
          // Already disconnected
        }
      }
      activeSources = [];
    }

    function startAudioTracksFromBeat(ctx, beat) {
      stopAllAudioSources();
      if (!hasAudio || !ctx) return;

      for (const track of audioTracks) {
        const trackBaseBps = (track.baseTempo || baseTempo) / 60;
        const trackScoreStartBeat = countInBeats + (track.startBeatOffset || 0);
        const bufBaseOffsetSec = (track.bufferOffsetBeats || 0) / trackBaseBps;

        let when;
        let audioOffsetSec;

        if (beat <= trackScoreStartBeat) {
          when = Math.max(ctx.currentTime, startAudioTime + trackScoreStartBeat / beatsPerSec);
          audioOffsetSec = bufBaseOffsetSec;
        } else {
          const elapsedBeats = beat - trackScoreStartBeat;
          audioOffsetSec = bufBaseOffsetSec + elapsedBeats / trackBaseBps;
          when = Math.max(ctx.currentTime, startAudioTime + beat / beatsPerSec);
        }

        if (audioOffsetSec < 0 || audioOffsetSec >= track.buffer.duration - 0.02) {
          continue;
        }

        const source = ctx.createBufferSource();
        source.buffer = track.buffer;
        source.playbackRate.value = tempo / (track.baseTempo || baseTempo);

        const targetGain = typeof track.gain === 'number' ? track.gain : 0.95;
        const fadeInBeats = track.fadeInBeats || 0;
        const gainNode = ctx.createGain();

        if (fadeInBeats > 0) {
          const fadeStartBeat = trackScoreStartBeat;
          const fadeEndBeat = trackScoreStartBeat + fadeInBeats;
          const playBeat = Math.max(beat, trackScoreStartBeat);

          if (playBeat < fadeEndBeat) {
            const frac = Math.max(0, (playBeat - fadeStartBeat) / fadeInBeats);
            const startGain = Math.max(0.0001, targetGain * frac);
            const remainingFadeSec = (fadeEndBeat - playBeat) / beatsPerSec;
            gainNode.gain.setValueAtTime(startGain, when);
            gainNode.gain.linearRampToValueAtTime(targetGain, when + remainingFadeSec);
          } else {
            gainNode.gain.setValueAtTime(targetGain, when);
          }
        } else {
          gainNode.gain.setValueAtTime(targetGain, when);
        }

        source.connect(gainNode);
        gainNode.connect(ctx.destination);
        source.start(when, audioOffsetSec);

        activeSources.push({ source, gain: gainNode });
      }
    }

    function getCurrentBeat(ctx) {
      if (!isPlaying || !ctx) return pausedAtBeat;
      return Math.max(0, (ctx.currentTime - startAudioTime) * beatsPerSec);
    }

    function schedulerTick() {
      if (!isPlaying || isDestroyed) return;
      const ctx = global.ChoirAudio.getContext();
      if (!ctx) return;

      const horizonTime = ctx.currentTime + SCHEDULE_AHEAD_SEC;

      while (nextMetroIdx < metronomeBeats.length) {
        const ev = metronomeBeats[nextMetroIdx];
        if (stopAtBeat !== null && ev.beat >= stopAtBeat - 0.001) break;
        const evTime = startAudioTime + ev.beat / beatsPerSec;
        if (evTime > horizonTime) break;
        if (evTime >= ctx.currentTime - 0.03) {
          const gainScale = (hasAudio && !ev.isCountIn) ? 0.50 : 1.0;
          if (ev.isSubdivision) {
            scheduleEighthChirp(ctx, Math.max(ctx.currentTime, evTime), gainScale);
          } else {
            scheduleMetronomeTick(ctx, Math.max(ctx.currentTime, evTime), ev.isDownbeat, gainScale);
          }
        }
        nextMetroIdx += 1;
      }

      while (nextNoteIdx < noteEvents.length) {
        const ev = noteEvents[nextNoteIdx];
        if (stopAtBeat !== null && ev.beat >= stopAtBeat - 0.001) break;
        const evTime = startAudioTime + ev.beat / beatsPerSec;
        if (evTime > horizonTime) break;
        if (evTime >= ctx.currentTime - 0.03) {
          const t = Math.max(ctx.currentTime, evTime);
          if (ev.isShout) {
            scheduleShoutBuzzer(
              ctx,
              t,
              (ev.durationBeats || 0.5) / beatsPerSec,
              ev.gainScale
            );
          } else if (playPitchedNotes) {
            let glissSpec = null;
            if (Array.isArray(ev.glissandoChain) && ev.glissandoChain.length >= 2) {
              glissSpec = {
                chain: ev.glissandoChain.map((st) => ({
                  freq: st.freq,
                  durationSec: (st.durationBeats || 0.25) / beatsPerSec,
                  gainScale: st.gainScale
                }))
              };
            } else if (ev.glissandoTo) {
              glissSpec = {
                freq: ev.glissandoTo.freq,
                durationSec: (ev.glissandoTo.durationBeats || 0.5) / beatsPerSec,
                gainScale: ev.glissandoTo.gainScale
              };
            }
            schedulePitchedNote(
              ctx,
              t,
              ev.freq,
              (ev.durationBeats || 0.25) / beatsPerSec,
              ev.gainScale,
              glissSpec,
              ev.toneStyle
            );
          } else {
            scheduleRhythmHit(ctx, t, ev.isAccent, ev.gainScale);
          }
        }
        nextNoteIdx += 1;
      }
    }

    function buildPhaseInfo(beat) {
      const isCountIn = beat < countInBeats;
      const measureIdx = Math.min(
        score.measures.length - 1,
        Math.max(0, Math.floor(beat / score.beatsPerMeasure))
      );
      const beatInMeasure = Math.floor(beat % score.beatsPerMeasure) + 1;
      return {
        isCountIn,
        countInMeasure: isCountIn ? Math.min(score.countInMeasures, measureIdx + 1) : 0,
        beatInMeasure,
        progressRatio: Math.min(1, Math.max(0, beat / totalBeats))
      };
    }

    function visualLoop() {
      if (!isPlaying || isDestroyed) return;
      const ctx = global.ChoirAudio.getContext();
      if (!ctx) return;

      const beat = getCurrentBeat(ctx);
      if (stopAtBeat !== null && beat >= stopAtBeat) {
        const reached = Math.min(totalBeats, stopAtBeat);
        const visualBeat = reached < totalBeats ? Math.max(0, reached - 0.002) : reached;
        onProgress(visualBeat, buildPhaseInfo(visualBeat), false);
        pauseInternal(true);
        pausedAtBeat = reached;
        onStateChange(false);
        if (onStopBeat) {
          onStopBeat(reached);
        } else if (reached >= totalBeats - 0.001) {
          pausedAtBeat = 0;
          onComplete();
        }
        return;
      }

      if (beat >= totalBeats) {
        onProgress(totalBeats, buildPhaseInfo(totalBeats), false);
        pauseInternal(true);
        pausedAtBeat = 0;
        onComplete();
        return;
      }

      onProgress(beat, buildPhaseInfo(beat), false);
      rafId = global.requestAnimationFrame(visualLoop);
    }

    function pauseInternal(silent) {
      const ctx = global.ChoirAudio.getContext();
      if (isPlaying && ctx) {
        pausedAtBeat = Math.min(totalBeats, getCurrentBeat(ctx));
      }
      isPlaying = false;
      if (global.ChoirAudio && typeof global.ChoirAudio.releaseWakeLock === 'function') {
        global.ChoirAudio.releaseWakeLock(wakeTag);
      }
      stopAllAudioSources();
      if (schedulerId !== null) {
        global.clearInterval(schedulerId);
        schedulerId = null;
      }
      if (rafId !== null) {
        global.cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (!silent) {
        onStateChange(false);
      }
    }

    function play() {
      if (isPlaying || isDestroyed) return;
      const ctx = global.ChoirAudio.getContext();
      if (!ctx) return;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }

      if (pausedAtBeat >= totalBeats - 0.01) {
        pausedAtBeat = 0;
      }

      const startDelay = 0.05;
      startAudioTime = ctx.currentTime + startDelay - pausedAtBeat / beatsPerSec;

      nextMetroIdx = metronomeBeats.findIndex((e) => e.beat >= pausedAtBeat - 0.001);
      if (nextMetroIdx < 0) nextMetroIdx = metronomeBeats.length;

      nextNoteIdx = noteEvents.findIndex((e) => e.beat >= pausedAtBeat - 0.001);
      if (nextNoteIdx < 0) nextNoteIdx = noteEvents.length;

      isPlaying = true;
      if (global.ChoirAudio && typeof global.ChoirAudio.acquireWakeLock === 'function') {
        global.ChoirAudio.acquireWakeLock(wakeTag);
      }
      onStateChange(true);

      startAudioTracksFromBeat(ctx, pausedAtBeat);
      schedulerTick();
      schedulerId = global.setInterval(schedulerTick, LOOKAHEAD_MS);
      rafId = global.requestAnimationFrame(visualLoop);
    }

    function pause() {
      pauseInternal(false);
    }

    function stop() {
      pauseInternal(true);
      pausedAtBeat = 0;
      onStateChange(false);
    }

    function toggle() {
      if (isPlaying) {
        pause();
      } else {
        play();
      }
    }

    function seekToBeat(targetBeat) {
      const clamped = Math.min(totalBeats, Math.max(0, targetBeat));
      pausedAtBeat = clamped;

      const ctx = global.ChoirAudio.getContext();
      if (isPlaying && ctx) {
        startAudioTime = ctx.currentTime + 0.02 - clamped / beatsPerSec;
        startAudioTracksFromBeat(ctx, clamped);
      }

      nextMetroIdx = metronomeBeats.findIndex((e) => e.beat >= clamped - 0.001);
      if (nextMetroIdx < 0) nextMetroIdx = metronomeBeats.length;

      nextNoteIdx = noteEvents.findIndex((e) => e.beat >= clamped - 0.001);
      if (nextNoteIdx < 0) nextNoteIdx = noteEvents.length;

      onProgress(clamped, buildPhaseInfo(clamped), true);
    }

    function setTempo(newTempo, newTracks) {
      const ctx = global.ChoirAudio.getContext();
      const tracksChanged = Array.isArray(newTracks);
      if ((!newTempo || newTempo <= 0 || newTempo === tempo) && !tracksChanged) return;

      const currentBeat = (isPlaying && ctx) ? getCurrentBeat(ctx) : pausedAtBeat;

      if (newTempo && newTempo > 0) {
        tempo = newTempo;
        beatsPerSec = tempo / 60;
      }
      if (tracksChanged) {
        audioTracks = newTracks.filter((t) => t && t.buffer);
        hasAudio = audioTracks.length > 0;
        baseTempo = tempo;
        baseBeatsPerSec = tempo / 60;
      }

      if (isPlaying && ctx) {
        startAudioTime = ctx.currentTime - currentBeat / beatsPerSec;
        if (hasAudio) {
          startAudioTracksFromBeat(ctx, currentBeat);
        }
      }
    }

    function setStopBeat(beat) {
      stopAtBeat = typeof beat === 'number' && !Number.isNaN(beat) ? beat : null;
    }

    function destroy() {
      isDestroyed = true;
      pauseInternal(true);
    }

    return {
      play,
      pause,
      stop,
      toggle,
      seekToBeat,
      setTempo,
      setStopBeat,
      destroy,
      isPlaying: () => isPlaying,
      getTempo: () => tempo,
      getTotalBeats: () => totalBeats,
      getCurrentBeat: () => getCurrentBeat(global.ChoirAudio.getContext())
    };
  }

  global.ChoirRhythmPlayer = {
    createPlayer,
    playSingleNote
  };
})(window);
