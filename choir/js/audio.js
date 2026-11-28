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
    playFanfare
  };
})(window);
