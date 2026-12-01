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

  global.ChoirAudio = {
    getContext,
    unlock,
    playTap,
    playStepDone,
    playRetry,
    playMascot,
    playSlideChime,
    playFanfare
  };
})(window);
