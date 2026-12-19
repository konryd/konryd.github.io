(function (global) {
  'use strict';

  let audioCtx = null;

  function getContext() {
    const AudioContextClass = global.AudioContext || global.webkitAudioContext;
    if (!AudioContextClass) return null;
    if (!audioCtx) {
      audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function unlock() {
    getContext();
  }

  function playTone(ctx, freq, startTime, duration, options) {
    const opts = Object.assign({
      type: 'triangle',
      gain: 0.16,
      attack: 0.015,
      filterFreq: 3200
    }, options);

    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gainNode = ctx.createGain();

    osc.type = opts.type;
    osc.frequency.setValueAtTime(freq, startTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(opts.filterFreq, startTime);

    gainNode.gain.setValueAtTime(0.0001, startTime);
    gainNode.gain.exponentialRampToValueAtTime(opts.gain, startTime + opts.attack);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.03);
  }

  function playTap() {
    const ctx = getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    playTone(ctx, 520, now, 0.07, { type: 'sine', gain: 0.08 });
  }

  function playStepDone(kind) {
    const ctx = getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (kind === 'super') {
      playTone(ctx, 523.25, now, 0.14, { type: 'triangle', gain: 0.15 });
      playTone(ctx, 659.25, now + 0.08, 0.16, { type: 'triangle', gain: 0.16 });
      playTone(ctx, 783.99, now + 0.16, 0.24, { type: 'sine', gain: 0.16 });
    } else {
      playTone(ctx, 493.88, now, 0.12, { type: 'triangle', gain: 0.12 });
      playTone(ctx, 659.25, now + 0.08, 0.18, { type: 'sine', gain: 0.13 });
    }
  }

  function playRetry() {
    const ctx = getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    playTone(ctx, 440, now, 0.11, { type: 'triangle', gain: 0.11 });
    playTone(ctx, 349.23, now + 0.08, 0.12, { type: 'triangle', gain: 0.1 });
    playTone(ctx, 440, now + 0.16, 0.15, { type: 'sine', gain: 0.11 });
  }

  function playMascot() {
    const ctx = getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [587.33, 783.99, 987.77];
    notes.forEach((f, idx) => {
      playTone(ctx, f, now + idx * 0.06, 0.14, { type: 'sine', gain: 0.1 });
    });
  }

  function playSlideChime(slideIndex, isBombastic) {
    const ctx = getContext();
    if (!ctx) return;
    const now = ctx.currentTime + 0.015;

    if (isBombastic) {
      // Grand sparkling arpeggio + triumphant radiant C-major chord!
      const arp = [
        { f: 523.25, t: 0.00, d: 0.22, g: 0.13 }, // C5
        { f: 659.25, t: 0.08, d: 0.24, g: 0.14 }, // E5
        { f: 783.99, t: 0.16, d: 0.26, g: 0.15 }, // G5
        { f: 1046.50, t: 0.25, d: 0.65, g: 0.17 }, // C6
        { f: 1318.51, t: 0.34, d: 0.55, g: 0.11 }, // E6
        { f: 1567.98, t: 0.43, d: 0.55, g: 0.09 }  // G6
      ];
      arp.forEach((n) => {
        playTone(ctx, n.f, now + n.t, n.d, {
          type: 'triangle',
          gain: n.g,
          attack: 0.012,
          filterFreq: 4200
        });
        playTone(ctx, n.f * 2, now + n.t + 0.01, n.d * 0.75, {
          type: 'sine',
          gain: n.g * 0.28,
          attack: 0.01,
          filterFreq: 5500
        });
      });

      const chord = [261.63, 392.00, 523.25, 659.25, 783.99];
      chord.forEach((freq) => {
        playTone(ctx, freq, now + 0.24, 0.78, {
          type: 'triangle',
          gain: 0.085,
          attack: 0.03,
          filterFreq: 2800
        });
      });
      return;
    }

    // Friendly warm climbing bell-chime pair for each motivation slide
    const pairs = [
      [523.25, 659.25], // C5 -> E5
      [587.33, 739.99], // D5 -> F#5
      [659.25, 830.61], // E5 -> G#5
      [698.46, 880.00]  // F5 -> A5
    ];
    const idx = Math.max(0, Math.min(pairs.length - 1, slideIndex || 0));
    const [f1, f2] = pairs[idx];
    playTone(ctx, f1, now, 0.22, { type: 'sine', gain: 0.11, attack: 0.014, filterFreq: 3600 });
    playTone(ctx, f1 * 2, now, 0.14, { type: 'triangle', gain: 0.03, attack: 0.01, filterFreq: 4800 });
    playTone(ctx, f2, now + 0.11, 0.34, { type: 'sine', gain: 0.13, attack: 0.014, filterFreq: 4000 });
    playTone(ctx, f2 * 2, now + 0.11, 0.20, { type: 'triangle', gain: 0.035, attack: 0.01, filterFreq: 5200 });
  }

  function playFanfare() {
    const ctx = getContext();
    if (!ctx) return;
    const now = ctx.currentTime + 0.02;

    // Bright brassy melody: G4 -> C5 -> E5 -> G5 -> E5 -> C6!
    const melody = [
      { f: 392.00, t: 0.00, d: 0.13 }, // G4
      { f: 523.25, t: 0.13, d: 0.13 }, // C5
      { f: 659.25, t: 0.26, d: 0.13 }, // E5
      { f: 783.99, t: 0.39, d: 0.26 }, // G5
      { f: 659.25, t: 0.67, d: 0.14 }, // E5
      { f: 1046.50, t: 0.82, d: 0.85 } // C6 triumphant peak
    ];

    melody.forEach((note) => {
      // Brass-like sawtooth softened by lowpass
      playTone(ctx, note.f, now + note.t, note.d, {
        type: 'sawtooth',
        gain: 0.11,
        attack: 0.02,
        filterFreq: 2100
      });
      // Warm body
      playTone(ctx, note.f, now + note.t, note.d, {
        type: 'triangle',
        gain: 0.14,
        attack: 0.015,
        filterFreq: 3500
      });
    });

    // Harmony brass chord on the grand finale (C major: C4, G4, C5, E5, G5)
    const chordStart = now + 0.82;
    const chordNotes = [261.63, 392.00, 523.25, 659.25, 783.99];
    chordNotes.forEach((freq) => {
      playTone(ctx, freq, chordStart, 0.92, {
        type: 'triangle',
        gain: 0.09,
        attack: 0.03,
        filterFreq: 2600
      });
    });

    // Sparkling bell shimmer over the final chord
    const shimmer = [1046.50, 1318.51, 1567.98, 2093.00];
    shimmer.forEach((freq, i) => {
      playTone(ctx, freq, chordStart + 0.08 + i * 0.075, 0.45, {
        type: 'sine',
        gain: 0.07,
        attack: 0.01,
        filterFreq: 5000
      });
    });
  }

  // ---- Enthusiastic crowd "YEAH!" shout synthesizer (cached AudioBuffers) ----
  const crowdShoutCache = { sr: 0, buffers: [] };

  function buildCrowdShoutBuffer(ctx, variantIndex) {
    const sr = ctx.sampleRate || 48000;
    const dur = 0.78; // Dry shout (~0.26s) + natural small rehearsal-room tail (~0.48s)
    const nSamples = Math.max(1, Math.round(sr * dur));
    const buf = ctx.createBuffer(1, nSamples, sr);
    const out = new Float32Array(nSamples);

    // Deterministic LCG PRNG so each variant (0, 1, 2) is reproducible & slightly distinct
    let seed = ((variantIndex || 0) + 1) * 2654435761 >>> 0;
    function rand() {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    function randRange(lo, hi) {
      return lo + (hi - lo) * rand();
    }

    const TWO_PI = Math.PI * 2;
    const ctrlStep = 32;

    function bpCoeffs(fc, q) {
      const clamped = Math.max(85, Math.min(fc, sr * 0.43));
      const w0 = (TWO_PI * clamped) / sr;
      const cw = Math.cos(w0);
      const sw = Math.sin(w0);
      const alpha = sw / (2 * q);
      const a0 = 1 + alpha;
      return [alpha / a0, -alpha / a0, (-2 * cw) / a0, (1 - alpha) / a0];
    }

    // 18 staggered human voices across bass, tenor, alto, and soprano shout registers
    // Non-harmonic spacing prevents perceived pitch while preserving warm vocal chorus density
    const baseF0s = [
      128, 143, 158, 173, 189, 205, 221, 238, 255,
      273, 292, 311, 331, 352, 374, 396, 419, 444
    ];

    for (let v = 0; v < baseF0s.length; v++) {
      const f0 = baseF0s[v] * randRange(0.95, 1.05);
      // Shorter vocal tracts for higher voices -> natural mixed-choir formant spread
      const vt = 0.86 + (v / (baseF0s.length - 1)) * 0.28 + randRange(-0.04, 0.04);
      const onset = randRange(0.0, 0.026);
      const vdur = randRange(0.19, 0.285);
      const amp = randRange(0.74, 1.16);

      const startI = Math.floor(onset * sr);
      const endI = Math.min(nSamples, Math.floor((onset + vdur) * sr));
      let phase = rand();
      let lpGlottal = 0;
      let jit = 0;

      // Parallel F1, F2, F3 formant resonator states
      let x1_1 = 0, x2_1 = 0, y1_1 = 0, y2_1 = 0;
      let x1_2 = 0, x2_2 = 0, y1_2 = 0, y2_2 = 0;
      let x1_3 = 0, x2_3 = 0, y1_3 = 0, y2_3 = 0;
      let c1 = [0, 0, 0, 0];
      let c2 = [0, 0, 0, 0];
      let c3 = [0, 0, 0, 0];

      for (let i = startI; i < endI; i++) {
        const local = i - startI;
        const t = local / sr;
        const u = t / vdur;

        if ((local & (ctrlStep - 1)) === 0) {
          // Vowel trajectory: palatal glide [j] -> wide enthusiastic open [ae] ("Y-EA-H!")
          const g = Math.min(1, t / 0.046);
          const gs = g * g * (3 - 2 * g);
          const f1 = (310 + (790 - 310) * gs) * vt;
          const f2 = (2240 + (1710 - 2240) * gs) * vt;
          const f3 = (2840 - 110 * gs) * vt;
          c1 = bpCoeffs(f1, 4.0);
          c2 = bpCoeffs(f2, 5.4);
          c3 = bpCoeffs(f3, 6.4);
          jit = randRange(-0.026, 0.026);
        }

        // Enthusiastic shout pitch inflection: quick excited scoop up, then joyful fall
        const pmul = u < 0.22
          ? (0.90 + 0.19 * (u / 0.22))
          : (1.09 - 0.22 * ((u - 0.22) / 0.78));

        phase += (f0 * pmul * (1 + jit)) / sr;
        if (phase >= 1) phase -= 1;

        // Soft Rosenberg glottal pulse (warm human vocal cords without sawtooth mosquito buzz)
        let gl;
        if (phase < 0.62) {
          const s = Math.sin((Math.PI * phase) / 0.62);
          gl = s * Math.sqrt(Math.max(0, s)) - 0.36;
        } else {
          gl = -0.36;
        }
        lpGlottal += 0.44 * (gl - lpGlottal);

        // Breathy vocal shout aspiration noise blended into the same formant tract
        const wn = rand() * 2 - 1;
        const breathMix = 0.44 + 0.24 * (1 - Math.min(1, t / 0.042));
        const src = lpGlottal * 0.78 + wn * breathMix;

        const y1 = c1[0] * src + c1[1] * x2_1 - c1[2] * y1_1 - c1[3] * y2_1;
        x2_1 = x1_1; x1_1 = src; y2_1 = y1_1; y1_1 = y1;

        const y2 = c2[0] * src + c2[1] * x2_2 - c2[2] * y1_2 - c2[3] * y2_2;
        x2_2 = x1_2; x1_2 = src; y2_2 = y1_2; y1_2 = y2;

        const y3 = c3[0] * src + c3[1] * x2_3 - c3[2] * y1_3 - c3[3] * y2_3;
        x2_3 = x1_3; x1_3 = src; y2_3 = y1_3; y1_3 = y3;

        let env = 1;
        if (t < 0.015) {
          env = t / 0.015;
        } else if (u > 0.58) {
          const r = (u - 0.58) / 0.42;
          env = Math.pow(Math.max(0, 1 - r), 1.45);
        }

        out[i] += amp * env * (1.02 * y1 + 1.15 * y2 + 0.56 * y3);
      }
    }

    // Subtle celebratory crowd energy burst on attack (3 micro-staggered soft air/clap pops)
    const popC = bpCoeffs(1750, 1.3);
    for (let p = 0; p < 3; p++) {
      const pStart = Math.floor((0.002 + p * 0.007 + randRange(0, 0.003)) * sr);
      const pLen = Math.floor(0.028 * sr);
      let px1 = 0, px2 = 0, py1 = 0, py2 = 0;
      for (let k = 0; k < pLen && (pStart + k) < nSamples; k++) {
        const env = Math.exp(-k / (0.007 * sr));
        const x = (rand() * 2 - 1) * env;
        const y = popC[0] * x + popC[1] * px2 - popC[2] * py1 - popC[3] * py2;
        px2 = px1; px1 = x; py2 = py1; py1 = y;
        out[pStart + k] += y * 0.42;
      }
    }

    // Small rehearsal-room reverb: tight early reflections + 4 damped combs + 2 allpasses
    const early = new Float32Array(out);
    const erTaps = [
      [Math.floor(0.007 * sr), 0.19],
      [Math.floor(0.0125 * sr), 0.14],
      [Math.floor(0.019 * sr), 0.10],
      [Math.floor(0.027 * sr), 0.06]
    ];
    for (let t = 0; t < erTaps.length; t++) {
      const d = erTaps[t][0];
      const g = erTaps[t][1];
      for (let i = d; i < nSamples; i++) {
        early[i] += out[i - d] * g;
      }
    }

    const rev = new Float32Array(nSamples);
    const combSpecs = [
      [Math.max(32, Math.round(0.0193 * sr)), 0.77],
      [Math.max(32, Math.round(0.0233 * sr)), 0.76],
      [Math.max(32, Math.round(0.0271 * sr)), 0.75],
      [Math.max(32, Math.round(0.0313 * sr)), 0.74]
    ];
    const combDamp = 0.36;
    for (let c = 0; c < combSpecs.length; c++) {
      const d = combSpecs[c][0];
      const fb = combSpecs[c][1];
      const cBuf = new Float32Array(d);
      let cIdx = 0;
      let lp = 0;
      for (let i = 0; i < nSamples; i++) {
        const y = cBuf[cIdx];
        lp = y * (1 - combDamp) + lp * combDamp;
        cBuf[cIdx] = early[i] + lp * fb;
        rev[i] += y * 0.25;
        cIdx++;
        if (cIdx >= d) cIdx = 0;
      }
    }

    const apDelays = [
      Math.max(16, Math.round(0.0039 * sr)),
      Math.max(16, Math.round(0.0015 * sr))
    ];
    for (let a = 0; a < apDelays.length; a++) {
      const d = apDelays[a];
      const aBuf = new Float32Array(d);
      let aIdx = 0;
      const g = 0.46;
      for (let i = 0; i < nSamples; i++) {
        const x = rev[i];
        const b = aBuf[aIdx];
        const y = -x + b;
        aBuf[aIdx] = x + b * g;
        rev[i] = y;
        aIdx++;
        if (aIdx >= d) aIdx = 0;
      }
    }

    const wet = new Float32Array(nSamples);
    for (let i = 0; i < nSamples; i++) {
      wet[i] = early[i] + rev[i] * 0.56;
    }

    // Clean high-pass (~95 Hz) + warm low-pass (~4.8 kHz) + gentle saturation + peak normalize
    let hpX = 0, hpY = 0, lpY = 0, peak = 1e-6;
    for (let i = 0; i < nSamples; i++) {
      const x = wet[i];
      hpY = 0.987 * (hpY + x - hpX);
      hpX = x;
      lpY += 0.48 * (hpY - lpY);
      wet[i] = lpY;
      const a = Math.abs(lpY);
      if (a > peak) peak = a;
    }

    const chData = buf.getChannelData(0);
    const normTanh = Math.tanh(1.5);
    const fadeTail = Math.max(1, Math.floor(0.10 * sr));
    for (let i = 0; i < nSamples; i++) {
      let v = Math.tanh((wet[i] / peak) * 1.5) / normTanh;
      if (i > nSamples - fadeTail) {
        v *= (nSamples - i) / fadeTail;
      }
      chData[i] = v * 0.92;
    }
    return buf;
  }

  function getCrowdShoutBuffer(ctx, variantIndex) {
    const sr = ctx.sampleRate || 48000;
    if (crowdShoutCache.sr !== sr) {
      crowdShoutCache.sr = sr;
      crowdShoutCache.buffers = [];
    }
    const idx = Math.abs(variantIndex || 0) % 3;
    if (!crowdShoutCache.buffers[idx]) {
      crowdShoutCache.buffers[idx] = buildCrowdShoutBuffer(ctx, idx);
    }
    return crowdShoutCache.buffers[idx];
  }

  /**
   * Schedules an enthusiastic unpitched crowd "YEAH!" chant with natural hall reverb tail.
   * Returns { source, stopAt } so callers can optionally track active sources.
   */
  function scheduleCrowdShout(ctx, destNode, startTime, durationSec, gainVal, variantIndex) {
    const buf = getCrowdShoutBuffer(ctx, variantIndex);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    // Slight natural energy variation across repetitions without changing crowd character
    const rateJitter = [1.0, 1.03, 0.975][Math.abs(variantIndex || 0) % 3];
    src.playbackRate.setValueAtTime(rateJitter, startTime);

    const g = ctx.createGain();
    const peakGain = Math.min(1.15, Math.max(0.01, typeof gainVal === 'number' ? gainVal : 0.65));
    // Let the full baked reverb tail resonate naturally across the rests after "Yeah!"
    const maxPlay = buf.duration / rateJitter;
    const fadeStart = Math.max(startTime + 0.25, startTime + maxPlay - 0.08);
    const stopAt = startTime + maxPlay + 0.015;

    g.gain.setValueAtTime(peakGain, startTime);
    g.gain.setValueAtTime(peakGain, fadeStart);
    g.gain.exponentialRampToValueAtTime(0.0001, startTime + maxPlay);

    src.connect(g);
    g.connect(destNode || ctx.destination);
    src.start(startTime);
    src.stop(stopAt);

    return { source: src, stopAt };
  }

  // ---- Acoustic Piano Engine (per-AudioContext cached waves, felt hammer & small-room reverb) ----
  const pianoCtxCache = new WeakMap();

  function buildSmallRoomIR(ctx) {
    const sr = ctx.sampleRate || 48000;
    const dur = 0.58;
    const len = Math.max(1, Math.round(sr * dur));
    const ir = ctx.createBuffer(2, len, sr);
    let seed = 918273645 >>> 0;
    function rand() {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return (seed / 2147483648) - 1;
    }

    for (let ch = 0; ch < 2; ch++) {
      const data = ir.getChannelData(ch);
      let lp = 0;
      // Pre-delay ~6ms for clarity so hammer attack stays crisp upfront
      const preDelay = Math.floor(0.006 * sr);
      for (let i = preDelay; i < len; i++) {
        const t = (i - preDelay) / sr;
        // Exponential decay (RT60 ~ 0.42s) with progressive warm wooden high-freq damping
        const env = Math.exp(-t * 10.5);
        const raw = rand() * env;
        const alpha = Math.max(0.12, 0.46 * Math.exp(-t * 3.8));
        lp += alpha * (raw - lp);
        data[i] = lp * 0.42;
      }
      // Subtle early wooden room wall reflections (L/R slightly offset for natural stereo width)
      const reflections = ch === 0
        ? [[0.009, 0.30], [0.017, 0.22], [0.028, 0.14], [0.041, 0.08]]
        : [[0.011, 0.28], [0.020, 0.20], [0.032, 0.13], [0.046, 0.08]];
      for (let r = 0; r < reflections.length; r++) {
        const idx = Math.floor(reflections[r][0] * sr);
        if (idx < len) data[idx] += reflections[r][1];
      }
    }
    return ir;
  }

  function buildHammerBuffer(ctx) {
    const sr = ctx.sampleRate || 48000;
    const len = Math.max(1, Math.round(sr * 0.030));
    const buf = ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    let seed = 135792468 >>> 0;
    function rand() {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return (seed / 2147483648) - 1;
    }
    let lp1 = 0;
    let lp2 = 0;
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      // Soft wooden felt thump (~210 Hz body) + brief damped felt-on-string noise (<12ms)
      const thump = Math.sin(2 * Math.PI * 215 * t) * Math.exp(-t / 0.0055) * 0.45;
      const noise = rand() * Math.exp(-t / 0.0042);
      lp1 += 0.28 * (noise - lp1);
      lp2 += 0.28 * (lp1 - lp2);
      const fade = i < 16 ? i / 16 : 1;
      data[i] = (thump + lp2 * 1.15) * fade * 0.55;
    }
    return buf;
  }

  function buildPianoPeriodicWaves(ctx) {
    // Real piano harmonic profiles with natural ~1/7th hammer strike-point dip at partials 7 & 8
    function makeWave(amps) {
      const real = new Float32Array(amps.length);
      const imag = new Float32Array(amps.length);
      for (let k = 1; k < amps.length; k++) {
        imag[k] = amps[k];
      }
      return ctx.createPeriodicWave(real, imag, { disableNormalization: false });
    }
    return {
      // Bass/low register (<240 Hz): rich woody overtones
      low: makeWave([0, 1.0, 0.78, 0.52, 0.38, 0.27, 0.19, 0.06, 0.08, 0.075, 0.055, 0.038, 0.024, 0.014, 0.008]),
      // Mid register (240..540 Hz): warm singing grand piano
      mid: makeWave([0, 1.0, 0.68, 0.42, 0.28, 0.18, 0.11, 0.035, 0.045, 0.032, 0.018, 0.010]),
      // Treble register (>540 Hz): clear bell-like singing tone without aliasing
      high: makeWave([0, 1.0, 0.50, 0.26, 0.14, 0.075, 0.035, 0.012])
    };
  }

  function getPianoResources(ctx) {
    let res = pianoCtxCache.get(ctx);
    if (!res) {
      res = {
        waves: buildPianoPeriodicWaves(ctx),
        hammerBuf: buildHammerBuffer(ctx),
        roomIR: buildSmallRoomIR(ctx),
        defaultBus: null
      };
      pianoCtxCache.set(ctx, res);
    }
    return res;
  }

  /**
   * Creates a lightweight small-room reverb send attached to a given output bus
   * (used by conductor.js so STOP's micro-fade silences both dry & reverb cleanly).
   */
  function attachSmallRoomReverb(ctx, inputNode, outputNode, wetLevel) {
    const res = getPianoResources(ctx);
    const convolver = ctx.createConvolver();
    convolver.buffer = res.roomIR;
    const wetGain = ctx.createGain();
    wetGain.gain.value = typeof wetLevel === 'number' ? wetLevel : 0.20;
    inputNode.connect(convolver);
    convolver.connect(wetGain);
    wetGain.connect(outputNode);
    return { convolver, wetGain };
  }

  function getDefaultPianoDestination(ctx) {
    const res = getPianoResources(ctx);
    if (!res.defaultBus) {
      const bus = ctx.createGain();
      bus.gain.value = 1.0;
      bus.connect(ctx.destination);
      attachSmallRoomReverb(ctx, bus, ctx.destination, 0.20);
      res.defaultBus = bus;
    }
    return res.defaultBus;
  }

  /**
   * Schedules an acoustic piano note (with optional smooth vocal glissando/slur automation).
   * Options:
   * - destNode: AudioNode (defaults to shared piano+small-room bus -> ctx.destination)
   * - gainScale: number (default 1.0)
   * - peakBase: number (base linear peak before gainScale; default 0.34)
   * - toneStyle: 'accent' | 'soft' | 'normal'
   * - voiceColor: 'sop' | 'alt' | 'kontralt' | 'solo' | 'default'
   * - applyPitchCurve: optional callback(osc1FreqParam, osc2FreqParam, ctx) for slurs/glissandos
   * - customEnv: optional callback(envGainParam, filterFreqParam, basePeak) for expressive glissando blooms
   * - totalDurationSec: optional override for end-to-end duration when gliding across multiple notes
   * Returns { stopAt, sources, stopNow }.
   */
  function schedulePianoNote(ctx, startTime, freq, durationSec, options) {
    const opts = options || {};
    const res = getPianoResources(ctx);
    const dest = opts.destNode || getDefaultPianoDestination(ctx);
    const scale = typeof opts.gainScale === 'number' ? opts.gainScale : 1.0;
    const isAccent = opts.toneStyle === 'accent';
    const isSoft = opts.toneStyle === 'soft';
    const vColor = opts.voiceColor || 'default';

    // Select register-appropriate piano harmonic wave
    const wave = freq < 240 ? res.waves.low : (freq < 540 ? res.waves.mid : res.waves.high);

    // Twin slightly detuned unison strings (±1.8 cents) -> rich acoustic piano shimmer
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.setPeriodicWave(wave);
    osc2.setPeriodicWave(wave);

    osc1.frequency.setValueAtTime(freq, startTime);
    osc2.frequency.setValueAtTime(freq, startTime);

    // Subtle string-tension pitch impact on attack (+2.6 cents settling in 18ms) + unison spread
    osc1.detune.setValueAtTime(1.2, startTime);
    osc1.detune.linearRampToValueAtTime(-1.6, startTime + 0.020);
    osc2.detune.setValueAtTime(4.2, startTime);
    osc2.detune.linearRampToValueAtTime(1.8, startTime + 0.020);

    const mix1 = ctx.createGain();
    const mix2 = ctx.createGain();
    mix1.gain.value = 0.56;
    mix2.gain.value = 0.44;

    // Velocity- & register-sensitive lowpass filter (bright hammer burst decaying into warm woody sustain)
    const lpFilter = ctx.createBiquadFilter();
    lpFilter.type = 'lowpass';
    lpFilter.Q.setValueAtTime(isAccent ? 1.0 : 0.72, startTime);

    let brightMul = 8.2;
    let tailMul = 2.5;
    if (vColor === 'kontralt') {
      brightMul = 6.8;
      tailMul = 2.2;
    } else if (vColor === 'alt') {
      brightMul = 7.6;
      tailMul = 2.4;
    } else if (vColor === 'solo') {
      brightMul = 9.0;
      tailMul = 2.7;
    } else if (vColor === 'sop') {
      brightMul = 8.8;
      tailMul = 2.8;
    }
    if (isAccent) {
      brightMul *= 1.45;
      tailMul *= 1.32;
    } else if (isSoft) {
      brightMul *= 0.55;
      tailMul *= 0.65;
    } else if (scale < 0.55) {
      // Softer background voices sound naturally played with gentler touch
      brightMul *= 0.74;
      tailMul *= 0.82;
    }

    const brightStart = Math.max(650, Math.min(7600, freq * brightMul));
    const warmTail = Math.max(380, Math.min(2800, freq * tailMul));

    const envGain = ctx.createGain();
    const basePeak = (typeof opts.peakBase === 'number' ? opts.peakBase : 0.36) * scale;
    const peak = Math.min(0.95, Math.max(0.001, basePeak));

    // Apply optional custom pitch curve (slurs / vocal glissandos)
    if (typeof opts.applyPitchCurve === 'function') {
      opts.applyPitchCurve(osc1.frequency, osc2.frequency, ctx);
    }

    let stopTime;
    if (typeof opts.customEnv === 'function') {
      stopTime = opts.customEnv(envGain.gain, lpFilter.frequency, peak, brightStart, warmTail);
    } else {
      const holdDur = Math.max(0.065, opts.totalDurationSec || durationSec || 0.35);
      // Natural felt-damper release tail so piano notes ring gracefully without abrupt cutoffs
      const damperRel = Math.min(0.11, Math.max(0.048, holdDur * 0.24));
      const releaseStart = startTime + Math.max(0.04, holdDur * 0.92);
      const endTime = releaseStart + damperRel;
      const attackSec = isAccent ? 0.004 : (isSoft ? 0.011 : 0.006);

      const hasSlurHold = typeof opts.decayStartOffsetSec === 'number'
        && opts.decayStartOffsetSec > 0.015
        && releaseStart > startTime + attackSec + 0.025;

      if (hasSlurHold) {
        // Slurred phrase: sustain steady volume & singing brightness across earlier notes;
        // apply piano volume/brightness decay ONLY on the last note of the slur.
        const decayStart = Math.min(
          releaseStart - 0.015,
          Math.max(startTime + attackSec + 0.006, startTime + opts.decayStartOffsetSec)
        );
        const tailDur = Math.max(0.02, releaseStart - decayStart);
        const holdBright = Math.max(warmTail, brightStart * 0.72);
        const brightDecayEnd = Math.min(releaseStart, decayStart + Math.max(0.08, Math.min(0.40, tailDur * 0.70)));

        lpFilter.frequency.setValueAtTime(brightStart, startTime);
        lpFilter.frequency.exponentialRampToValueAtTime(holdBright, decayStart);
        lpFilter.frequency.exponentialRampToValueAtTime(warmTail, brightDecayEnd);

        const holdLevel = Math.max(0.0005, peak * 0.94);
        const promptEnd = Math.min(releaseStart, decayStart + Math.max(0.03, Math.min(0.26, tailDur * 0.48)));
        const promptLevel = Math.max(0.0005, holdLevel * 0.68);
        const sustainDecayFactor = Math.exp(-Math.max(0, tailDur - 0.22) * 0.68);
        const sustainLevel = Math.max(0.0005, promptLevel * Math.max(0.28, sustainDecayFactor));

        envGain.gain.setValueAtTime(0.0001, startTime);
        envGain.gain.linearRampToValueAtTime(peak, startTime + attackSec);
        envGain.gain.linearRampToValueAtTime(holdLevel, decayStart);
        envGain.gain.exponentialRampToValueAtTime(promptLevel, promptEnd);
        if (releaseStart > promptEnd + 0.008) {
          envGain.gain.exponentialRampToValueAtTime(sustainLevel, releaseStart);
        }
        envGain.gain.exponentialRampToValueAtTime(0.0001, endTime);
      } else {
        // Authentic piano brightness decay: upper partials fade over ~240ms while warm fundamental sings
        const brightDecayEnd = Math.min(releaseStart, startTime + Math.max(0.14, Math.min(0.42, holdDur * 0.65)));
        lpFilter.frequency.setValueAtTime(brightStart, startTime);
        lpFilter.frequency.exponentialRampToValueAtTime(warmTail, brightDecayEnd);

        // Authentic two-stage piano amplitude decay (prompt sound -> singing sustain -> damper lift)
        const promptEnd = Math.min(releaseStart, startTime + Math.max(0.08, Math.min(0.28, holdDur * 0.45)));
        const promptLevel = Math.max(0.0005, peak * 0.68);
        const sustainDecayFactor = Math.exp(-Math.max(0, holdDur - 0.25) * 0.68);
        const sustainLevel = Math.max(0.0005, promptLevel * Math.max(0.28, sustainDecayFactor));

        envGain.gain.setValueAtTime(0.0001, startTime);
        envGain.gain.linearRampToValueAtTime(peak, startTime + attackSec);
        envGain.gain.exponentialRampToValueAtTime(promptLevel, promptEnd);
        if (releaseStart > promptEnd + 0.008) {
          envGain.gain.exponentialRampToValueAtTime(sustainLevel, releaseStart);
        }
        envGain.gain.exponentialRampToValueAtTime(0.0001, endTime);
      }

      stopTime = endTime + 0.025;
    }

    // Subtle acoustic felt-hammer strike transient (gives immediate piano attack realism)
    const hammerSrc = ctx.createBufferSource();
    hammerSrc.buffer = res.hammerBuf;
    const hammerRate = Math.max(0.72, Math.min(1.55, 0.82 + (freq / 650) * 0.5));
    hammerSrc.playbackRate.setValueAtTime(hammerRate, startTime);
    const hammerGain = ctx.createGain();
    const hammerLevel = peak * (isAccent ? 0.34 : (isSoft ? 0.10 : 0.22));
    hammerGain.gain.setValueAtTime(hammerLevel, startTime);

    osc1.connect(mix1);
    osc2.connect(mix2);
    mix1.connect(lpFilter);
    mix2.connect(lpFilter);
    lpFilter.connect(envGain);
    hammerSrc.connect(hammerGain);
    hammerGain.connect(dest);
    envGain.connect(dest);

    osc1.start(startTime);
    osc2.start(startTime);
    hammerSrc.start(startTime);
    osc1.stop(stopTime);
    osc2.stop(stopTime);
    const hammerStop = startTime + 0.036;
    hammerSrc.stop(hammerStop);

    const sources = [
      { node: osc1, stopAt: stopTime },
      { node: osc2, stopAt: stopTime },
      { node: hammerSrc, stopAt: hammerStop }
    ];

    function stopNow() {
      try {
        const now = ctx.currentTime;
        envGain.gain.cancelScheduledValues(now);
        envGain.gain.setValueAtTime(Math.max(0.0001, envGain.gain.value || 0.01), now);
        envGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.018);
        osc1.stop(now + 0.024);
        osc2.stop(now + 0.024);
        hammerSrc.stop(now + 0.01);
      } catch (_) {}
    }

    return { stopAt: stopTime, sources, stopNow };
  }

  // ---- Christmas Sleigh Bells Metronome (cached per AudioContext, active during Santa season) ----
  const sleighBellCache = new WeakMap();
  let sleighBeatCounter = 0;

  function buildSleighBellBuffer(ctx, kind, variantSeed) {
    const sr = ctx.sampleRate || 48000;
    const isDown = kind === 'downbeat';
    const isSub = kind === 'sub';
    const dur = isDown ? 0.22 : (isSub ? 0.075 : 0.145);
    const len = Math.max(1, Math.round(sr * dur));
    const buf = ctx.createBuffer(1, len, sr);
    const out = new Float32Array(len);

    // Deterministic PRNG per kind + variant
    let seed = (variantSeed || (isDown ? 12252026 : (isSub ? 12240001 : 12262026))) >>> 0;
    function rand() {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    }

    const TWO_PI = Math.PI * 2;

    // Dense cloud of many small, light metal jingle bells (4.6 kHz - 11.8 kHz, zero glass-like low-mid ping!)
    const nBells = isDown ? 30 : (isSub ? 7 : 18);
    const spread = isDown ? 0.050 : (isSub ? 0.016 : 0.032);

    for (let b = 0; b < nBells; b++) {
      // Concentrate hits toward onset for crisp rhythmic beat, trailing naturally into a shake shimmer
      const u = Math.pow(rand(), 1.35);
      const t0 = u * spread;
      const startI = Math.floor(t0 * sr);
      // Small, light sleigh bell fundamentals (4.6 kHz .. 9.8 kHz)
      const f1 = 4600 + rand() * 5200;
      // Tight metallic spherical-shell pair
      const f2 = f1 * (1.29 + rand() * 0.14);
      const tau = (0.020 + rand() * 0.026) * (isDown ? 1.18 : (isSub ? 0.55 : 0.85));
      const amp = (0.45 + rand() * 0.55) * (1 - 0.35 * u);
      const ph1 = rand() * TWO_PI;
      const ph2 = rand() * TWO_PI;
      const w1 = (TWO_PI * f1) / sr;
      const w2 = (TWO_PI * f2) / sr;
      const useF2 = f2 < sr * 0.45;

      for (let i = startI; i < len; i++) {
        const dt = (i - startI) / sr;
        let env = Math.exp(-dt / tau);
        if (env < 0.002) break;
        if (dt < 0.0008) env *= dt / 0.0008;
        let s = Math.sin(w1 * (i - startI) + ph1);
        if (useF2) {
          s += 0.65 * Math.sin(w2 * (i - startI) + ph2);
        }
        out[i] += amp * env * s;
      }
    }

    // Silvery metallic shimmer bed (bandpass 6.5 - 11.5 kHz chaotic pellet chatter)
    const fc = Math.min(8400, sr * 0.36);
    const q = 1.4;
    const w0 = (TWO_PI * fc) / sr;
    const alpha = Math.sin(w0) / (2 * q);
    const a0 = 1 + alpha;
    const b0 = alpha / a0;
    const b2 = -alpha / a0;
    const a1 = (-2 * Math.cos(w0)) / a0;
    const a2 = (1 - alpha) / a0;
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    const shimmerTau = isDown ? 0.050 : (isSub ? 0.018 : 0.032);
    const shimmerLvl = isDown ? 3.4 : (isSub ? 1.8 : 2.6);

    for (let i = 0; i < len; i++) {
      const t = i / sr;
      // Crisp wrist-shake bloom peaking ~6-12 ms then tapering into airy sleigh shimmer
      const env = (1 - Math.exp(-t / 0.004)) * Math.exp(-t / shimmerTau);
      const flutter = 0.72 + 0.28 * Math.sin(TWO_PI * 96 * t);
      const x = (rand() * 2 - 1) * env * flutter;
      const y = b0 * x + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1; x1 = x; y2 = y1; y1 = y;
      out[i] += y * shimmerLvl;
    }

    // Subtle soft leather-strap accent thump on Beat 1 (~12 ms, warm low-mid, zero glass ring)
    if (isDown) {
      let ph = 0;
      const tapN = Math.min(len, Math.floor(0.020 * sr));
      for (let i = 0; i < tapN; i++) {
        const t = i / sr;
        const f = 275 * Math.exp(-t * 28);
        ph += (TWO_PI * f) / sr;
        out[i] += 0.55 * Math.exp(-t / 0.005) * Math.sin(ph);
      }
    }

    // Peak normalize + clean fadeout
    let peak = 1e-6;
    for (let i = 0; i < len; i++) {
      const a = Math.abs(out[i]);
      if (a > peak) peak = a;
    }
    const chData = buf.getChannelData(0);
    const fadeTail = Math.max(1, Math.floor(0.016 * sr));
    for (let i = 0; i < len; i++) {
      let v = (out[i] / peak) * 0.88;
      if (i > len - fadeTail) {
        v *= (len - i) / fadeTail;
      }
      chData[i] = v;
    }
    return buf;
  }

  function getSleighBellBuffers(ctx) {
    let pack = sleighBellCache.get(ctx);
    if (!pack) {
      pack = {
        downbeat: buildSleighBellBuffer(ctx, 'downbeat', 12252026),
        beats: [
          buildSleighBellBuffer(ctx, 'beat', 12262026),
          buildSleighBellBuffer(ctx, 'beat', 12272026)
        ],
        sub: buildSleighBellBuffer(ctx, 'sub', 12240001)
      };
      sleighBellCache.set(ctx, pack);
    }
    return pack;
  }

  /**
   * Schedules a festive Christmas sleigh-bell jingle metronome click (many small, light bells).
   * Returns { source, stopAt }.
   */
  function scheduleSleighBellClick(ctx, destNode, startTime, isDownbeat, gainScale, isSubdivision) {
    const pack = getSleighBellBuffers(ctx);
    const buf = isSubdivision
      ? pack.sub
      : (isDownbeat ? pack.downbeat : pack.beats[(sleighBeatCounter++) % pack.beats.length]);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    // Tiny organic shimmer variance so consecutive shakes feel alive
    const jitter = 0.975 + Math.random() * 0.05;
    src.playbackRate.setValueAtTime(jitter, startTime);

    const g = ctx.createGain();
    const scale = typeof gainScale === 'number' ? gainScale : 1.0;
    const baseGain = isSubdivision ? 0.058 : (isDownbeat ? 0.22 : 0.135);
    g.gain.setValueAtTime(Math.min(0.55, Math.max(0.005, baseGain * scale)), startTime);

    src.connect(g);
    g.connect(destNode || ctx.destination);
    const stopAt = startTime + (buf.duration / jitter) + 0.01;
    src.start(startTime);
    src.stop(stopAt);
    return { source: src, stopAt };
  }

  // ---- Screen Wake Lock Manager (keeps screen awake during playback only) ----
  const activeWakeTags = new Set();
  let wakeLockSentinel = null;
  let wakeLockPending = false;
  let wakeLockEpoch = 0;

  function requestScreenWakeLock() {
    if (activeWakeTags.size === 0) return;
    if (document.visibilityState && document.visibilityState !== 'visible') return;
    if (!navigator.wakeLock || typeof navigator.wakeLock.request !== 'function') return;
    if (wakeLockSentinel || wakeLockPending) return;

    const epoch = ++wakeLockEpoch;
    wakeLockPending = true;
    try {
      navigator.wakeLock.request('screen').then((sentinel) => {
        wakeLockPending = false;
        if (activeWakeTags.size === 0 || epoch !== wakeLockEpoch) {
          sentinel.release().catch(() => {});
          return;
        }
        wakeLockSentinel = sentinel;
        sentinel.addEventListener('release', () => {
          if (wakeLockSentinel === sentinel) {
            wakeLockSentinel = null;
          }
        });
      }).catch(() => {
        wakeLockPending = false;
      });
    } catch (_) {
      wakeLockPending = false;
    }
  }

  function releaseScreenWakeLockNow() {
    wakeLockEpoch++;
    wakeLockPending = false;
    const sentinel = wakeLockSentinel;
    wakeLockSentinel = null;
    if (sentinel) {
      try {
        sentinel.release().catch(() => {});
      } catch (_) {}
    }
  }

  function acquireWakeLock(tag) {
    activeWakeTags.add(tag || 'default');
    requestScreenWakeLock();
  }

  function releaseWakeLock(tag) {
    activeWakeTags.delete(tag || 'default');
    if (activeWakeTags.size === 0) {
      releaseScreenWakeLockNow();
    }
  }

  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && activeWakeTags.size > 0) {
        requestScreenWakeLock();
      }
    });
  }

  global.ChoirAudio = {
    getContext,
    unlock,
    playTap,
    playStepDone,
    playRetry,
    playMascot,
    playSlideChime,
    playFanfare,
    getCrowdShoutBuffer,
    scheduleCrowdShout,
    attachSmallRoomReverb,
    schedulePianoNote,
    scheduleSleighBellClick,
    acquireWakeLock,
    releaseWakeLock
  };
})(window);
