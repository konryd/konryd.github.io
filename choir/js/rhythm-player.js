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

  // Mild, warm wood/rim pulse for steady metronome beats (distinct from lower hand-drum syllable hits)
  function scheduleMetronomeTick(ctx, time, isDownbeat, gainScale) {
    const scale = typeof gainScale === 'number' ? gainScale : 1;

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

  // Teeny-tiny gentle chirp on off-beat eighths for slow-tempo subdivision
  function scheduleEighthChirp(ctx, time, gainScale) {
    const scale = typeof gainScale === 'number' ? gainScale : 1;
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
    const isAccentTone = toneStyle === 'accent';
    const isSoftTone = toneStyle === 'soft';

    // Glottal-inspired source (warm sawtooth with spectral tilt + clean fundamental sine)
    const osc = ctx.createOscillator();
    const subOsc = ctx.createOscillator();
    const tiltFilter = ctx.createBiquadFilter();
    const subGain = ctx.createGain();
    const masterGain = ctx.createGain();

    osc.type = 'sawtooth';
    subOsc.type = 'sine';
    subGain.gain.setValueAtTime(isSoftTone ? 0.52 : (isAccentTone ? 0.26 : 0.32), time);

    tiltFilter.type = 'lowpass';
    tiltFilter.Q.setValueAtTime(isAccentTone ? 1.05 : 0.7, time);

    // Stationary vocal-tract formant resonators (brighter upper formants on accented notes, darker hum on soft notes)
    const upperBoost = isAccentTone ? 1.32 : (isSoftTone ? 0.45 : 1.0);
    const formants = [
      { freq: isSoftTone ? 390 : 440, q: 4.2, gain: isSoftTone ? 0.85 : 0.92 },
      { freq: isAccentTone ? 2100 : 1950, q: 5.5, gain: 0.44 * upperBoost },
      { freq: isAccentTone ? 3050 : 2900, q: 6.5, gain: 0.22 * upperBoost }
    ];

    osc.connect(tiltFilter);
    for (const fm of formants) {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(fm.freq, time);
      bp.Q.setValueAtTime(fm.q, time);

      const fg = ctx.createGain();
      fg.gain.setValueAtTime(fm.gain, time);

      tiltFilter.connect(bp);
      bp.connect(fg);
      fg.connect(masterGain);
    }

    subOsc.connect(subGain);
    subGain.connect(masterGain);
    masterGain.connect(ctx.destination);

    let stopTime;
    let vibOsc = null;

    if (glissandoSpec && Array.isArray(glissandoSpec.chain) && glissandoSpec.chain.length >= 2) {
      // Smooth continuous legato across 3+ slurred notes (e.g. M96 4-note "Fly" descending run)
      const chain = glissandoSpec.chain;
      const totalDur = chain.reduce((sum, st) => sum + Math.max(0.08, st.durationSec || 0.25), 0);
      const endTime = time + Math.max(0.18, totalDur * 0.96);
      const releaseStart = Math.max(time + 0.08, endTime - 0.09);

      osc.frequency.setValueAtTime(chain[0].freq, time);
      subOsc.frequency.setValueAtTime(chain[0].freq, time);

      let cursor = time;
      for (let k = 0; k < chain.length - 1; k++) {
        const curStep = chain[k];
        const nextStep = chain[k + 1];
        const stepDur = Math.max(0.08, curStep.durationSec || 0.25);
        const glideDur = Math.min(0.16, stepDur * 0.52);
        const glideStart = Math.max(cursor + 0.02, cursor + stepDur - glideDur * 0.45);
        const curve = buildVocalPortamentoCurve(curStep.freq, nextStep.freq, 64);
        osc.frequency.setValueCurveAtTime(curve, glideStart, glideDur);
        subOsc.frequency.setValueCurveAtTime(curve, glideStart, glideDur);
        cursor += stepDur;
      }

      const tiltFreq = scale < 0.6 ? 1150 : 1900;
      tiltFilter.frequency.setValueAtTime(tiltFreq, time);

      const peak = Math.min(0.88, Math.max(0.001, 0.36 * scale));
      const hold = Math.min(0.82, Math.max(0.001, 0.29 * scale));
      masterGain.gain.setValueAtTime(0.0001, time);
      masterGain.gain.linearRampToValueAtTime(peak, time + 0.022);
      masterGain.gain.exponentialRampToValueAtTime(hold, Math.max(time + 0.04, releaseStart));
      masterGain.gain.exponentialRampToValueAtTime(0.0001, endTime);

      stopTime = endTime + 0.04;
    } else if (glissandoSpec && glissandoSpec.freq > 0) {
      const firstDur = Math.max(0.16, durationSec);
      const secondDur = Math.max(0.18, glissandoSpec.durationSec || firstDur);
      const targetScale = typeof glissandoSpec.gainScale === 'number' ? glissandoSpec.gainScale : scale;

      // Center the crisp vocal crossing across the beat boundary (firstDur)
      const curveDur = Math.min(0.38, firstDur * 0.76);
      const preLead = curveDur * 0.37; // ~140ms before beat -> crosses midpoint right on the beat!
      const glideStart = Math.max(time + 0.04, time + firstDur - preLead);
      const glideEnd = glideStart + curveDur;
      const endTime = Math.max(glideEnd + 0.14, time + firstDur + secondDur * 0.95);
      const releaseStart = Math.max(glideEnd + 0.02, endTime - 0.10);
      const curveSteps = 128;

      const portamentoCurve = buildVocalPortamentoCurve(freq, glissandoSpec.freq, curveSteps);

      osc.frequency.setValueAtTime(freq, time);
      osc.frequency.setValueCurveAtTime(portamentoCurve, glideStart, curveDur);

      subOsc.frequency.setValueAtTime(freq, time);
      subOsc.frequency.setValueCurveAtTime(portamentoCurve, glideStart, curveDur);

      // Gentle 5.4 Hz vocal vibrato blooming organically after the overshoot settles on the target pitch
      vibOsc = ctx.createOscillator();
      const vibGain = ctx.createGain();
      vibOsc.type = 'sine';
      vibOsc.frequency.setValueAtTime(5.4, time);
      const vibStart = glideStart + curveDur * 0.58;
      const vibDepthHz = glissandoSpec.freq * 0.008; // ~±14 cents
      vibGain.gain.setValueAtTime(0.0001, time);
      vibGain.gain.setValueAtTime(0.0001, vibStart);
      vibGain.gain.linearRampToValueAtTime(vibDepthHz, Math.min(releaseStart, vibStart + 0.16));
      vibGain.gain.linearRampToValueAtTime(vibDepthHz * 0.5, endTime);
      vibOsc.connect(vibGain);
      vibGain.connect(osc.frequency);
      vibGain.connect(subOsc.frequency);

      // Glottal brightness opens smoothly as the singer blooms into the louder target note
      const startTilt = scale < 0.6 ? 1100 : 1550;
      const targetTilt = targetScale > 1.2 ? 3200 : 2100;
      const tiltCurve = buildEaseCurve(startTilt, targetTilt, 64, true, 1.1);
      tiltFilter.frequency.setValueAtTime(startTilt, time);
      tiltFilter.frequency.setValueCurveAtTime(tiltCurve, glideStart, curveDur);

      // Expressive vocal amplitude: warm hold -> brief mid-crossing dip -> louder bloom on target
      const firstPeak = Math.min(0.85, Math.max(0.001, 0.34 * scale));
      const firstHold = Math.min(0.85, Math.max(0.001, 0.28 * scale));
      const crossDip = Math.max(0.001, firstHold * 0.78);
      const targetPeak = Math.min(0.95, Math.max(0.001, 0.42 * targetScale));
      const targetHold = Math.min(0.90, Math.max(0.001, targetPeak * 0.86));

      const dipEnd = glideStart + curveDur * 0.28;
      const bloomDur = Math.max(0.05, curveDur * 0.56);
      const bloomEnd = dipEnd + bloomDur;
      const bloomCurve = buildEaseCurve(crossDip, targetPeak, 48, false, 1.0);

      masterGain.gain.setValueAtTime(0.0001, time);
      masterGain.gain.linearRampToValueAtTime(firstPeak, time + 0.024);
      masterGain.gain.exponentialRampToValueAtTime(firstHold, Math.max(time + 0.03, glideStart - 0.004));
      masterGain.gain.exponentialRampToValueAtTime(crossDip, dipEnd - 0.002);
      masterGain.gain.setValueCurveAtTime(bloomCurve, dipEnd, bloomDur);
      masterGain.gain.setValueAtTime(targetPeak, bloomEnd + 0.002);
      masterGain.gain.exponentialRampToValueAtTime(targetHold, Math.max(bloomEnd + 0.01, releaseStart));
      masterGain.gain.exponentialRampToValueAtTime(0.0001, endTime);

      stopTime = endTime + 0.04;
    } else {
      const maxDur = durationSec > 0.9 ? 1.85 : 0.9;
      const dur = Math.max(0.08, Math.min(durationSec * 0.92, maxDur));

      osc.frequency.setValueAtTime(freq, time);
      subOsc.frequency.setValueAtTime(freq, time);

      const tiltFreq = isAccentTone
        ? 3300
        : (isSoftTone ? 780 : (scale < 0.6 ? 1150 : (scale > 1.2 ? 3000 : 1750)));
      tiltFilter.frequency.setValueAtTime(tiltFreq, time);

      const attackSec = isAccentTone ? 0.011 : (isSoftTone ? 0.024 : 0.016);
      const peak = Math.min(0.92, Math.max(0.001, 0.38 * scale));
      const sustain = Math.min(0.68, Math.max(0.0005, (durationSec > 0.9 ? 0.28 : 0.23) * scale));
      masterGain.gain.setValueAtTime(0.0001, time);
      masterGain.gain.linearRampToValueAtTime(peak, time + attackSec);
      masterGain.gain.exponentialRampToValueAtTime(sustain, time + dur * 0.62);
      masterGain.gain.exponentialRampToValueAtTime(0.0001, time + dur);

      stopTime = time + dur + 0.03;
    }

    osc.start(time);
    subOsc.start(time);
    if (vibOsc) vibOsc.start(time);
    osc.stop(stopTime);
    subOsc.stop(stopTime);
    if (vibOsc) vibOsc.stop(stopTime);

    return function stopNow() {
      try {
        const now = ctx.currentTime;
        masterGain.gain.cancelScheduledValues(now);
        masterGain.gain.setValueAtTime(Math.max(0.0001, masterGain.gain.value || 0.01), now);
        masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.014);
        osc.stop(now + 0.02);
        subOsc.stop(now + 0.02);
        if (vibOsc) vibOsc.stop(now + 0.02);
      } catch (_) {}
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

  function createPlayer(options) {
    const score = options.score;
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
          if (n.ties && n.ties.includes('stop')) return;
          musicNotes.push(n);
        });
      });

      for (let i = 0; i < musicNotes.length; i++) {
        const n = musicNotes[i];
        const isOnBeat = Math.abs(n.offsetBeats - Math.round(n.offsetBeats)) < 0.001;
        const ev = {
          beat: n.startBeat,
          durationBeats: n.durationBeats,
          freq: pitchToFreq(n.pitch),
          gainScale: typeof n.gainScale === 'number' ? n.gainScale : 1.0,
          toneStyle: n.toneStyle || null,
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
          if (playPitchedNotes) {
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
