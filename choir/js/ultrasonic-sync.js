(function (global) {
  'use strict';

  /**
   * Near-Ultrasonic Synchronized PWA Audio Engine (Leader TX + Follower RX)
   *
   * Zero-network acoustic synchronization in the ~18.0 - 20.0 kHz band:
   *  - PLAY cue: 80 ms Hann-windowed 18.0 -> 19.5 kHz linear chirp
   *              + optional 14-bit FSK payload (18.2 / 19.2 kHz, CRC-4) carrying
   *                start measure (0..112) & tempo index (0..6)
   *  - Future-timestamp scheduling: T_play = T_detect + DELTA_MARGIN - tau_output
   *  - STOP cue: 3x 15 ms dual-tone (18.5 + 19.5 kHz) bursts with 10 ms gaps
   *              for immediate (< 45 ms) graceful 30 ms fade-out
   */

  const WORKLET_URL = './js/ultrasonic-worklet.js';
  const LATENCY_STORAGE_KEY = 'konryd_choir_bt_latency_ms_v1';

  const CHIRP_F0 = 18000;
  const CHIRP_F1 = 19500;
  const CHIRP_DUR_SEC = 0.080;

  const PAYLOAD_GAP_SEC = 0.020;
  const PAYLOAD_BIT_SEC = 0.024;
  const PAYLOAD_F0 = 18200;
  const PAYLOAD_F1 = 19200;
  const PAYLOAD_BITS = 14;

  const STOP_F1 = 18500;
  const STOP_F2 = 19500;
  const STOP_BURST_SEC = 0.015;
  const STOP_GAP_SEC = 0.010;
  const STOP_BURST_COUNT = 3;

  // Fixed future execution margin after chirp end (allows FSK payload + Bluetooth compensation)
  const DELTA_MARGIN_SEC = 0.650;

  function crc4(val10) {
    let rem = (val10 & 0x3FF) << 4;
    const poly = 0x13;
    for (let bit = 13; bit >= 4; bit--) {
      if (rem & (1 << bit)) {
        rem ^= (poly << (bit - 4));
      }
    }
    return rem & 0x0F;
  }

  function encodePayloadBits(measureIdx, tempoIdx) {
    const m = Math.max(0, Math.min(112, Math.round(measureIdx || 0)));
    const t = Math.max(0, Math.min(6, Math.round(tempoIdx || 0)));
    const data10 = ((m & 0x7F) << 3) | (t & 0x07);
    const check = crc4(data10);
    return (data10 << 4) | check;
  }

  function loadLatencyOffsetMs() {
    try {
      const raw = global.localStorage.getItem(LATENCY_STORAGE_KEY);
      const val = parseInt(raw, 10);
      if (!Number.isNaN(val) && val >= 0 && val <= 400) return val;
    } catch (_) {}
    return 0;
  }

  function saveLatencyOffsetMs(ms) {
    try {
      global.localStorage.setItem(LATENCY_STORAGE_KEY, String(ms));
    } catch (_) {}
  }

  // ==================== LEADER WAVEFORM SYNTHESIS ====================
  function buildPlayCueSamples(sr, measureIdx, tempoIdx) {
    const chirpN = Math.round(CHIRP_DUR_SEC * sr);
    const gapN = Math.round(PAYLOAD_GAP_SEC * sr);
    const bitN = Math.round(PAYLOAD_BIT_SEC * sr);
    const totalN = chirpN + gapN + PAYLOAD_BITS * bitN;
    const samples = new Float32Array(totalN);

    // 1. 80 ms Hann-windowed linear chirp: 18.0 kHz -> 19.5 kHz
    const k = (CHIRP_F1 - CHIRP_F0) / CHIRP_DUR_SEC;
    for (let n = 0; n < chirpN; n++) {
      const t = n / sr;
      const w = 0.5 * (1 - Math.cos((2 * Math.PI * n) / (chirpN - 1)));
      const phase = 2 * Math.PI * (CHIRP_F0 * t + 0.5 * k * t * t);
      samples[n] = 0.92 * w * Math.sin(phase);
    }

    // 2. 14-bit Hann-tapered FSK payload (measureIdx + tempoIdx + CRC-4)
    const word = encodePayloadBits(measureIdx, tempoIdx);
    const edgeN = Math.max(8, Math.round(0.0025 * sr));
    for (let b = 0; b < PAYLOAD_BITS; b++) {
      const bitVal = (word >> (PAYLOAD_BITS - 1 - b)) & 1;
      const freq = bitVal ? PAYLOAD_F1 : PAYLOAD_F0;
      const base = chirpN + gapN + b * bitN;
      for (let n = 0; n < bitN; n++) {
        let env = 1.0;
        if (n < edgeN) {
          env = 0.5 * (1 - Math.cos((Math.PI * n) / edgeN));
        } else if (n > bitN - edgeN) {
          env = 0.5 * (1 - Math.cos((Math.PI * (bitN - n)) / edgeN));
        }
        samples[base + n] = 0.72 * env * Math.sin((2 * Math.PI * freq * n) / sr);
      }
    }

    return samples;
  }

  function buildStopCueSamples(sr) {
    const burstN = Math.round(STOP_BURST_SEC * sr);
    const gapN = Math.round(STOP_GAP_SEC * sr);
    const totalN = STOP_BURST_COUNT * burstN + (STOP_BURST_COUNT - 1) * gapN;
    const samples = new Float32Array(totalN);
    const edgeN = Math.max(8, Math.round(0.002 * sr));

    for (let b = 0; b < STOP_BURST_COUNT; b++) {
      const base = b * (burstN + gapN);
      for (let n = 0; n < burstN; n++) {
        let env = 1.0;
        if (n < edgeN) {
          env = 0.5 * (1 - Math.cos((Math.PI * n) / edgeN));
        } else if (n > burstN - edgeN) {
          env = 0.5 * (1 - Math.cos((Math.PI * (burstN - n)) / edgeN));
        }
        const t = n / sr;
        const sig = 0.5 * Math.sin(2 * Math.PI * STOP_F1 * t) + 0.5 * Math.sin(2 * Math.PI * STOP_F2 * t);
        samples[base + n] = 0.90 * env * sig;
      }
    }
    return samples;
  }

  function createAudioBufferFromFloat32(ctx, samples) {
    const buf = ctx.createBuffer(1, samples.length, ctx.sampleRate);
    buf.copyToChannel(samples, 0);
    return buf;
  }

  // ==================== RUNTIME STATE ====================
  const rx = {
    state: 'IDLE', // 'IDLE' | 'STARTING' | 'LISTENING' | 'ARMED' | 'PLAYING' | 'ERROR'
    audioCtx: null,
    mediaStream: null,
    sourceNode: null,
    workletNode: null,
    sinkGain: null,
    workletLoadedCtx: null,
    btLatencyMs: loadLatencyOffsetMs(),
    lastSnrDb: -20,
    errorMessage: '',
    armedTimer: null,
    pendingPlayMeta: null,
    callbacks: {
      onStateChange: null,
      onPlayCue: null,
      onStopCue: null,
      onTelemetry: null
    }
  };

  function setRxState(nextState, detail) {
    rx.state = nextState;
    if (typeof rx.callbacks.onStateChange === 'function') {
      rx.callbacks.onStateChange(nextState, detail || {});
    }
  }

  function clearArmedTimer() {
    if (rx.armedTimer) {
      clearTimeout(rx.armedTimer);
      rx.armedTimer = null;
    }
    rx.pendingPlayMeta = null;
  }

  // ==================== LEADER TX API ====================
  function emitPlayCue(audioCtx, opts) {
    if (!audioCtx) return null;
    const measureIdx = opts && typeof opts.measureIdx === 'number' ? opts.measureIdx : 0;
    const tempoIdx = opts && typeof opts.tempoIdx === 'number' ? opts.tempoIdx : 3;

    const samples = buildPlayCueSamples(audioCtx.sampleRate, measureIdx, tempoIdx);
    const buf = createAudioBufferFromFloat32(audioCtx, samples);
    const src = audioCtx.createBufferSource();
    const txGain = audioCtx.createGain();
    txGain.gain.value = 0.95;

    src.buffer = buf;
    src.connect(txGain);
    txGain.connect(audioCtx.destination);

    const txStart = audioCtx.currentTime + 0.035;
    src.start(txStart);

    // Exact synchronized execution timestamp matching follower's T_detect + DELTA_MARGIN
    const chirpEnd = txStart + CHIRP_DUR_SEC;
    const playAtAudioTime = chirpEnd + DELTA_MARGIN_SEC;
    return { txStart, chirpEnd, playAtAudioTime, durationSec: samples.length / audioCtx.sampleRate };
  }

  function emitStopCue(audioCtx) {
    if (!audioCtx) return null;
    const samples = buildStopCueSamples(audioCtx.sampleRate);
    const buf = createAudioBufferFromFloat32(audioCtx, samples);
    const src = audioCtx.createBufferSource();
    const txGain = audioCtx.createGain();
    txGain.gain.value = 0.95;

    src.buffer = buf;
    src.connect(txGain);
    txGain.connect(audioCtx.destination);

    const txStart = audioCtx.currentTime + 0.01;
    src.start(txStart);
    return { txStart, durationSec: samples.length / audioCtx.sampleRate };
  }

  // ==================== FOLLOWER RX API ====================
  async function startListening(audioCtx, callbacks) {
    stopListening();
    rx.audioCtx = audioCtx;
    rx.callbacks = Object.assign({
      onStateChange: null,
      onPlayCue: null,
      onStopCue: null,
      onTelemetry: null
    }, callbacks || {});
    rx.errorMessage = '';

    if (!audioCtx) {
      rx.errorMessage = 'Brak aktywnego kontekstu audio.';
      setRxState('ERROR', { error: rx.errorMessage });
      return false;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      rx.errorMessage = 'Ta przeglądarka nie obsługuje dostępu do mikrofonu.';
      setRxState('ERROR', { error: rx.errorMessage });
      return false;
    }

    if (!audioCtx.audioWorklet) {
      rx.errorMessage = 'Brak obsługi AudioWorklet (wymagane HTTPS lub localhost).';
      setRxState('ERROR', { error: rx.errorMessage });
      return false;
    }

    setRxState('STARTING', {});

    try {
      // Exact raw acoustic capture constraints (Section 4.1) — disables speech low-pass filters!
      const constraints = {
        audio: {
          channelCount: 1,
          sampleRate: { ideal: 48000 },
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false
        }
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      rx.mediaStream = stream;

      if (rx.workletLoadedCtx !== audioCtx) {
        await audioCtx.audioWorklet.addModule(WORKLET_URL);
        rx.workletLoadedCtx = audioCtx;
      }

      const sourceNode = audioCtx.createMediaStreamSource(stream);
      const workletNode = new AudioWorkletNode(audioCtx, 'acoustic-detector-processor', {
        numberOfInputs: 1,
        numberOfOutputs: 1,
        channelCount: 1,
        processorOptions: {
          snrThresholdDb: 12.0
        }
      });

      // Route muted output to destination so Chrome/Safari reliably clock the AudioWorklet graph
      const sinkGain = audioCtx.createGain();
      sinkGain.gain.value = 0;

      sourceNode.connect(workletNode);
      workletNode.connect(sinkGain);
      sinkGain.connect(audioCtx.destination);

      workletNode.port.onmessage = (event) => handleWorkletMessage(event.data);

      rx.sourceNode = sourceNode;
      rx.workletNode = workletNode;
      rx.sinkGain = sinkGain;

      setRxState('LISTENING', { sampleRate: audioCtx.sampleRate });
      return true;
    } catch (err) {
      let friendly = 'Nie udało się uruchomić mikrofonu.';
      if (err && (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError')) {
        friendly = 'Brak zgody na mikrofon — zezwól w ustawieniach przeglądarki.';
      } else if (err && err.name === 'NotFoundError') {
        friendly = 'Nie wykryto mikrofonu w urządzeniu.';
      }
      rx.errorMessage = friendly;
      stopListening(true);
      setRxState('ERROR', { error: friendly });
      return false;
    }
  }

  function handleWorkletMessage(msg) {
    if (!msg || typeof msg !== 'object' || !rx.audioCtx) return;

    if (msg.command === 'TELEMETRY') {
      rx.lastSnrDb = msg.snrDb;
      if (typeof rx.callbacks.onTelemetry === 'function') {
        rx.callbacks.onTelemetry(msg);
      }
      return;
    }

    if (msg.command === 'DETECTED_PLAY') {
      clearArmedTimer();
      const now = rx.audioCtx.currentTime;
      const ageSec = typeof msg.ageSeconds === 'number' ? msg.ageSeconds : 0;
      const detectTime = now - ageSec;
      const hwOutputLatency = typeof rx.audioCtx.outputLatency === 'number' ? rx.audioCtx.outputLatency : 0;
      const btOffsetSec = rx.btLatencyMs / 1000;
      const targetPlayTime = Math.max(now + 0.04, detectTime + DELTA_MARGIN_SEC - hwOutputLatency - btOffsetSec);

      const meta = {
        chirpEndSample: msg.sampleOffset,
        targetPlayTime,
        snrDb: msg.snrDb,
        measureIdx: null,
        tempoIdx: null,
        committed: false
      };
      rx.pendingPlayMeta = meta;
      setRxState('ARMED', { targetPlayTime, snrDb: msg.snrDb });

      // Wait briefly (~390 ms) for optional FSK payload (measure/tempo), then commit at exact T_play
      const commitWaitMs = Math.max(20, Math.min(410, (targetPlayTime - rx.audioCtx.currentTime - 0.08) * 1000));
      rx.armedTimer = setTimeout(() => {
        commitArmedPlay(meta);
      }, commitWaitMs);
      return;
    }

    if (msg.command === 'PLAY_PAYLOAD') {
      const meta = rx.pendingPlayMeta;
      if (!meta || meta.committed) return;
      meta.measureIdx = msg.measureIdx;
      meta.tempoIdx = msg.tempoIdx;
      clearTimeout(rx.armedTimer);
      rx.armedTimer = null;
      commitArmedPlay(meta);
      return;
    }

    if (msg.command === 'DETECTED_STOP') {
      clearArmedTimer();
      if (typeof rx.callbacks.onStopCue === 'function') {
        rx.callbacks.onStopCue({ snrDb: msg.snrDb });
      }
      setRxState('LISTENING', { lastEvent: 'STOP', snrDb: msg.snrDb });
    }
  }

  function commitArmedPlay(meta) {
    if (!meta || meta.committed) return;
    meta.committed = true;
    rx.pendingPlayMeta = null;
    rx.armedTimer = null;
    setRxState('PLAYING', {
      targetPlayTime: meta.targetPlayTime,
      measureIdx: meta.measureIdx,
      tempoIdx: meta.tempoIdx,
      snrDb: meta.snrDb
    });
    if (typeof rx.callbacks.onPlayCue === 'function') {
      rx.callbacks.onPlayCue({
        targetPlayTime: meta.targetPlayTime,
        measureIdx: meta.measureIdx,
        tempoIdx: meta.tempoIdx,
        snrDb: meta.snrDb
      });
    }
  }

  function notifyPlaybackStopped() {
    if (rx.state === 'PLAYING' || rx.state === 'ARMED') {
      clearArmedTimer();
      setRxState('LISTENING', {});
    }
  }

  function stopListening(preserveError) {
    clearArmedTimer();
    if (rx.workletNode) {
      try { rx.workletNode.port.onmessage = null; } catch (_) {}
      try { rx.workletNode.disconnect(); } catch (_) {}
      rx.workletNode = null;
    }
    if (rx.sourceNode) {
      try { rx.sourceNode.disconnect(); } catch (_) {}
      rx.sourceNode = null;
    }
    if (rx.sinkGain) {
      try { rx.sinkGain.disconnect(); } catch (_) {}
      rx.sinkGain = null;
    }
    if (rx.mediaStream) {
      try {
        rx.mediaStream.getTracks().forEach((t) => t.stop());
      } catch (_) {}
      rx.mediaStream = null;
    }
    if (!preserveError) {
      setRxState('IDLE', {});
    }
  }

  function setLatencyOffsetMs(ms) {
    const clamped = Math.max(0, Math.min(350, Math.round(ms || 0)));
    rx.btLatencyMs = clamped;
    saveLatencyOffsetMs(clamped);
    return clamped;
  }

  // ==================== OFFLINE DSP LOOPBACK VERIFIER ====================
  // Feeds real Leader-synthesized PLAY & STOP cues + ambient noise through the actual
  // AudioWorklet in an OfflineAudioContext (zero mic required) to prove end-to-end DSP accuracy!
  async function runLoopbackSelfTest(opts) {
    const sr = 48000;
    const testMeasure = opts && typeof opts.measureIdx === 'number' ? opts.measureIdx : 49; // Section G
    const testTempoIdx = opts && typeof opts.tempoIdx === 'number' ? opts.tempoIdx : 2; // 60 BPM
    const totalSec = 2.0;
    const offCtx = new OfflineAudioContext(1, Math.round(totalSec * sr), sr);
    await offCtx.audioWorklet.addModule(WORKLET_URL);

    const mix = new Float32Array(Math.round(totalSec * sr));
    // 1. Add loud broadband noise burst (clap simulation at 0.15s) to verify zero false triggers
    const clapStart = Math.round(0.15 * sr);
    for (let i = 0; i < Math.round(0.06 * sr); i++) {
      const env = Math.exp(-i / (0.015 * sr));
      mix[clapStart + i] += 0.65 * env * (Math.random() * 2 - 1);
    }
    // 2. Add continuous room noise floor across entire buffer
    for (let i = 0; i < mix.length; i++) {
      mix[i] += 0.015 * (Math.random() * 2 - 1);
    }
    // 3. Inject real Leader PLAY cue (chirp + FSK payload) at 0.45s
    const playSamples = buildPlayCueSamples(sr, testMeasure, testTempoIdx);
    const playStart = Math.round(0.45 * sr);
    for (let i = 0; i < playSamples.length; i++) {
      mix[playStart + i] += 0.35 * playSamples[i];
    }
    // 4. Inject real Leader STOP cue (3x 15 ms dual-tone bursts) at 1.45s
    const stopSamples = buildStopCueSamples(sr);
    const stopStart = Math.round(1.45 * sr);
    for (let i = 0; i < stopSamples.length; i++) {
      mix[stopStart + i] += 0.35 * stopSamples[i];
    }

    const buf = offCtx.createBuffer(1, mix.length, sr);
    buf.copyToChannel(mix, 0);
    const src = offCtx.createBufferSource();
    src.buffer = buf;

    const worklet = new AudioWorkletNode(offCtx, 'acoustic-detector-processor', {
      numberOfInputs: 1,
      numberOfOutputs: 1,
      channelCount: 1
    });

    const events = [];
    worklet.port.onmessage = (e) => {
      if (e.data && e.data.command !== 'TELEMETRY') {
        events.push(e.data);
      }
    };

    src.connect(worklet);
    worklet.connect(offCtx.destination);
    src.start(0);

    await offCtx.startRendering();
    // Flush microtask queue so port messages settle
    await new Promise((r) => setTimeout(r, 40));

    const playEv = events.find((e) => e.command === 'DETECTED_PLAY');
    const payloadEv = events.find((e) => e.command === 'PLAY_PAYLOAD');
    const stopEv = events.find((e) => e.command === 'DETECTED_STOP');
    const falseEarly = events.filter((e) => e.sampleOffset && e.sampleOffset < playStart);

    return {
      ok: Boolean(
        playEv &&
        payloadEv &&
        payloadEv.measureIdx === testMeasure &&
        payloadEv.tempoIdx === testTempoIdx &&
        stopEv &&
        falseEarly.length === 0
      ),
      expected: { measureIdx: testMeasure, tempoIdx: testTempoIdx },
      playDetected: Boolean(playEv),
      playSnrDb: playEv ? playEv.snrDb : null,
      playTimingErrorMs: playEv ? Math.round(((playEv.sampleOffset - (playStart + Math.round(CHIRP_DUR_SEC * sr))) / sr) * 10000) / 10 : null,
      payloadDecoded: payloadEv ? { measureIdx: payloadEv.measureIdx, tempoIdx: payloadEv.tempoIdx } : null,
      stopDetected: Boolean(stopEv),
      stopSnrDb: stopEv ? stopEv.snrDb : null,
      stopLatencyMs: stopEv ? Math.round(((stopEv.sampleOffset - stopStart) / sr) * 1000) : null,
      falseTriggersOnClap: falseEarly.length,
      events
    };
  }

  global.ChoirUltrasonicSync = {
    DELTA_MARGIN_SEC,
    CHIRP_DUR_SEC,
    emitPlayCue,
    emitStopCue,
    startListening,
    stopListening,
    notifyPlaybackStopped,
    setLatencyOffsetMs,
    getLatencyOffsetMs: () => rx.btLatencyMs,
    getState: () => ({
      rxState: rx.state,
      btLatencyMs: rx.btLatencyMs,
      lastSnrDb: rx.lastSnrDb,
      errorMessage: rx.errorMessage
    }),
    runLoopbackSelfTest
  };
})(window);
