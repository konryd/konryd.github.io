(function (global) {
  'use strict';

  /**
   * Near-Ultrasonic Synchronized PWA Audio Engine (Leader TX + Follower RX, v2)
   *
   * Zero-network acoustic synchronization in the ~18.0 - 20.0 kHz band:
   *  - PLAY cue: 80 ms Hann-windowed 18.0 -> 19.5 kHz linear chirp
   *              + 32 ms guard + 2-bit channel calibration [0, 1]
   *              + 15-bit orthogonal FSK payload (18.0 kHz = 0, 19.0 kHz = 1):
   *                8-bit exact beat offset (0..227) + 3-bit tempoIdx (0..6) + 4-bit CRC-4
   *  - Future-timestamp scheduling: T_play = T_detect + DELTA_MARGIN - tau_output
   *  - STOP cue: 3x 15 ms dual-tone (18.5 + 19.5 kHz) bursts with 10 ms gaps
   *              for immediate (< 45 ms) graceful 30 ms fade-out
   */

  const WORKLET_URL = './js/ultrasonic-worklet.js';
  const LATENCY_STORAGE_KEY = 'konryd_choir_bt_latency_ms_v1';
  const DEVICE_ID_STORAGE_KEY = 'konryd_choir_device_id_v1';
  const MAX_LOG_ENTRIES = 350;

  const CHIRP_F0 = 18000;
  const CHIRP_F1 = 19500;
  const CHIRP_DUR_SEC = 0.080;

  // Orthogonal FSK frequencies (18.0 & 19.0 kHz) so PLAY payload NEVER overlaps STOP (18.5 & 19.5 kHz)
  const PAYLOAD_GAP_SEC = 0.032;
  const PAYLOAD_BIT_SEC = 0.024;
  const PAYLOAD_F0 = 18000;
  const PAYLOAD_F1 = 19000;
  const PAYLOAD_DATA_BITS = 15; // 8-bit beatOffset (0..227) + 3-bit tempoIdx (0..6) + 4-bit CRC-4

  const STOP_F1 = 18500;
  const STOP_F2 = 19500;
  const STOP_BURST_SEC = 0.015;
  const STOP_GAP_SEC = 0.010;
  const STOP_BURST_COUNT = 3;

  // Fixed future execution margin after chirp end (440 ms payload + 310 ms Bluetooth headroom)
  const DELTA_MARGIN_SEC = 0.750;

  function crc4(val11) {
    let rem = (val11 & 0x7FF) << 4;
    const poly = 0x13;
    for (let bit = 14; bit >= 4; bit--) {
      if (rem & (1 << bit)) {
        rem ^= (poly << (bit - 4));
      }
    }
    return rem & 0x0F;
  }

  function encodePayloadBits(beatOffset, tempoIdx) {
    const b = Math.max(0, Math.min(228, Math.round(beatOffset || 0)));
    const t = Math.max(0, Math.min(6, Math.round(tempoIdx || 0)));
    const data11 = ((b & 0xFF) << 3) | (t & 0x07);
    const check = crc4(data11);
    return (data11 << 4) | check;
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

  function detectPlatformPrefix() {
    const ua = (navigator.userAgent || '').toLowerCase();
    if (/ipad/.test(ua) || (/macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'IPAD';
    if (/iphone|ipod/.test(ua)) return 'IOS';
    if (/android/.test(ua)) return 'AND';
    if (/mac os x|macintosh/.test(ua)) return 'MAC';
    if (/windows/.test(ua)) return 'WIN';
    return 'DEV';
  }

  function getOrCreateDeviceId() {
    try {
      const existing = global.localStorage.getItem(DEVICE_ID_STORAGE_KEY);
      if (existing && /^[A-Z0-9-]{5,16}$/.test(existing)) return existing;
    } catch (_) {}
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    const id = `${detectPlatformPrefix()}-${code}`;
    try {
      global.localStorage.setItem(DEVICE_ID_STORAGE_KEY, id);
    } catch (_) {}
    return id;
  }

  // ==================== DIAGNOSTIC LOGGER ====================
  const logState = {
    deviceId: getOrCreateDeviceId(),
    role: 'IDLE',
    micInfo: null,
    lastAudioCtx: null,
    entries: [],
    listeners: []
  };

  function pad2(n) { return n < 10 ? `0${n}` : String(n); }
  function pad3(n) { return n < 10 ? `00${n}` : (n < 100 ? `0${n}` : String(n)); }

  function formatWallTime(d) {
    return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}.${pad3(d.getMilliseconds())}`;
  }

  function serializeFields(fields) {
    if (!fields) return '';
    if (typeof fields === 'string') return fields;
    return Object.keys(fields)
      .filter((k) => fields[k] !== undefined && fields[k] !== null && fields[k] !== '')
      .map((k) => {
        const v = fields[k];
        if (typeof v === 'number') {
          return `${k}=${Number.isInteger(v) ? v : Math.round(v * 1000) / 1000}`;
        }
        return `${k}=${v}`;
      })
      .join(' ');
  }

  function logEvent(tag, fields, audioCtxOverride) {
    const ctx = audioCtxOverride || rx.audioCtx || logState.lastAudioCtx;
    if (audioCtxOverride) logState.lastAudioCtx = audioCtxOverride;
    const now = new Date();
    const ctxSec = ctx && typeof ctx.currentTime === 'number' ? ctx.currentTime.toFixed(3) : '-';
    const detailStr = serializeFields(fields);
    const line = `${formatWallTime(now)} [t=${ctxSec}s] [${logState.deviceId}|${logState.role}] ${tag}${detailStr ? ` ${detailStr}` : ''}`;
    logState.entries.push(line);
    if (logState.entries.length > MAX_LOG_ENTRIES) {
      logState.entries.splice(0, logState.entries.length - MAX_LOG_ENTRIES);
    }
    logState.listeners.forEach((fn) => {
      try { fn(line); } catch (_) {}
    });
  }

  function setRole(roleLabel, audioCtxOverride) {
    const next = String(roleLabel || 'IDLE');
    if (audioCtxOverride) logState.lastAudioCtx = audioCtxOverride;
    if (logState.role !== next) {
      logState.role = next;
      logEvent('ROLE_SET', { role: next }, audioCtxOverride);
    }
  }

  function clearLog() {
    logState.entries.length = 0;
    logEvent('LOG_CLEARED', { role: logState.role });
  }

  function getFormattedLog(extraAudioCtx) {
    const ctx = extraAudioCtx || rx.audioCtx || logState.lastAudioCtx;
    const ver = global.__CHOIR_APP_VERSION__ || 'unknown';
    const ctxLine = ctx
      ? `state=${ctx.state} sr=${ctx.sampleRate}Hz outLat=${typeof ctx.outputLatency === 'number' ? Math.round(ctx.outputLatency * 1000) + 'ms' : 'n/a'} baseLat=${typeof ctx.baseLatency === 'number' ? Math.round(ctx.baseLatency * 1000) + 'ms' : 'n/a'} btOff=${rx.btLatencyMs}ms`
      : `none btOff=${rx.btLatencyMs}ms`;
    const micLine = logState.micInfo ? serializeFields(logState.micInfo) : 'none';
    const header = [
      '=== ULTRASONIC SYNC DEBUG LOG ===',
      `DeviceID: ${logState.deviceId}`,
      `Role: ${logState.role}`,
      `AppVersion: ${ver}`,
      `CapturedAt: ${new Date().toISOString()}`,
      `Viewport: ${global.innerWidth}x${global.innerHeight}`,
      `UA: ${navigator.userAgent || 'unknown'}`,
      `AudioCtx: ${ctxLine}`,
      `MicTrack: ${micLine}`,
      `RxState: ${rx.state} lastSnr=${rx.lastSnrDb}dB`,
      '---------------------------------'
    ];
    if (!logState.entries.length) {
      header.push('(brak zdarzeń w logu)');
    } else {
      header.push(...logState.entries);
    }
    return header.join('\n');
  }

  function onLogChange(fn) {
    if (typeof fn !== 'function') return () => {};
    logState.listeners.push(fn);
    return () => {
      const idx = logState.listeners.indexOf(fn);
      if (idx >= 0) logState.listeners.splice(idx, 1);
    };
  }

  // ==================== LEADER WAVEFORM SYNTHESIS ====================
  function buildPlayCueSamples(sr, beatOffset, tempoIdx) {
    const chirpN = Math.round(CHIRP_DUR_SEC * sr);
    const gapN = Math.round(PAYLOAD_GAP_SEC * sr);
    const bitN = Math.round(PAYLOAD_BIT_SEC * sr);
    const totalSyms = 2 + PAYLOAD_DATA_BITS; // [0, 1] calibration preamble + 15 data bits
    const totalN = chirpN + gapN + totalSyms * bitN;
    const samples = new Float32Array(totalN);

    // 1. 80 ms Hann-windowed linear chirp: 18.0 kHz -> 19.5 kHz
    const k = (CHIRP_F1 - CHIRP_F0) / CHIRP_DUR_SEC;
    for (let n = 0; n < chirpN; n++) {
      const t = n / sr;
      const w = 0.5 * (1 - Math.cos((2 * Math.PI * n) / (chirpN - 1)));
      const phase = 2 * Math.PI * (CHIRP_F0 * t + 0.5 * k * t * t);
      samples[n] = 0.94 * w * Math.sin(phase);
    }

    // 2. Build symbol stream: [0, 1] live channel-rolloff calibration + 15-bit payload
    const word = encodePayloadBits(beatOffset, tempoIdx);
    const syms = [0, 1];
    for (let b = 0; b < PAYLOAD_DATA_BITS; b++) {
      syms.push((word >> (PAYLOAD_DATA_BITS - 1 - b)) & 1);
    }

    // Pre-boost 19.0 kHz slightly (0.88 vs 0.72) to counter consumer speaker roll-off
    const edgeN = Math.max(8, Math.round(0.0025 * sr));
    for (let sIdx = 0; sIdx < syms.length; sIdx++) {
      const bitVal = syms[sIdx];
      const freq = bitVal ? PAYLOAD_F1 : PAYLOAD_F0;
      const amp = bitVal ? 0.88 : 0.72;
      const base = chirpN + gapN + sIdx * bitN;
      for (let n = 0; n < bitN; n++) {
        let env = 1.0;
        if (n < edgeN) {
          env = 0.5 * (1 - Math.cos((Math.PI * n) / edgeN));
        } else if (n > bitN - edgeN) {
          env = 0.5 * (1 - Math.cos((Math.PI * (bitN - n)) / edgeN));
        }
        samples[base + n] = amp * env * Math.sin((2 * Math.PI * freq * n) / sr);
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
        // Pre-boost 19.5 kHz slightly (0.58 vs 0.42) to counter consumer speaker roll-off
        const sig = 0.42 * Math.sin(2 * Math.PI * STOP_F1 * t) + 0.58 * Math.sin(2 * Math.PI * STOP_F2 * t);
        samples[base + n] = 0.94 * env * sig;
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
    const beatOffset = opts && typeof opts.beatOffset === 'number' ? opts.beatOffset : 0;
    const tempoIdx = opts && typeof opts.tempoIdx === 'number' ? opts.tempoIdx : 3;

    const samples = buildPlayCueSamples(audioCtx.sampleRate, beatOffset, tempoIdx);
    const buf = createAudioBufferFromFloat32(audioCtx, samples);
    const src = audioCtx.createBufferSource();
    const txGain = audioCtx.createGain();
    txGain.gain.value = 0.98;

    src.buffer = buf;
    src.connect(txGain);
    txGain.connect(audioCtx.destination);

    const txStart = audioCtx.currentTime + 0.035;
    src.start(txStart);

    // Exact synchronized execution timestamp matching follower's T_detect + DELTA_MARGIN
    const chirpEnd = txStart + CHIRP_DUR_SEC;
    const playAtAudioTime = chirpEnd + DELTA_MARGIN_SEC;
    const durSec = samples.length / audioCtx.sampleRate;
    logEvent('TX_PLAY', {
      beat: beatOffset,
      tempoIdx,
      sr: audioCtx.sampleRate,
      ctxState: audioCtx.state,
      txStart,
      chirpEnd,
      playAt: playAtAudioTime,
      durMs: Math.round(durSec * 1000)
    }, audioCtx);
    return { txStart, chirpEnd, playAtAudioTime, durationSec: durSec };
  }

  function emitStopCue(audioCtx) {
    if (!audioCtx) return null;
    const samples = buildStopCueSamples(audioCtx.sampleRate);
    const buf = createAudioBufferFromFloat32(audioCtx, samples);
    const src = audioCtx.createBufferSource();
    const txGain = audioCtx.createGain();
    txGain.gain.value = 0.98;

    src.buffer = buf;
    src.connect(txGain);
    txGain.connect(audioCtx.destination);

    const txStart = audioCtx.currentTime + 0.01;
    src.start(txStart);
    const durSec = samples.length / audioCtx.sampleRate;
    logEvent('TX_STOP', {
      sr: audioCtx.sampleRate,
      ctxState: audioCtx.state,
      txStart,
      durMs: Math.round(durSec * 1000)
    }, audioCtx);
    return { txStart, durationSec: durSec };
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

      logEvent('MIC_REQ', { ctxState: audioCtx.state, ctxSr: audioCtx.sampleRate }, audioCtx);
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      rx.mediaStream = stream;

      const track = stream.getAudioTracks && stream.getAudioTracks()[0];
      if (track) {
        const s = typeof track.getSettings === 'function' ? track.getSettings() : {};
        logState.micInfo = {
          label: track.label || 'unknown',
          sr: s.sampleRate,
          ch: s.channelCount,
          ec: s.echoCancellation,
          ns: s.noiseSuppression,
          agc: s.autoGainControl
        };
        logEvent('MIC_OK', logState.micInfo, audioCtx);
      }

      if (rx.workletLoadedCtx !== audioCtx) {
        await audioCtx.audioWorklet.addModule(WORKLET_URL);
        rx.workletLoadedCtx = audioCtx;
        logEvent('WORKLET_LOADED', { sr: audioCtx.sampleRate }, audioCtx);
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
      logEvent('RX_LISTENING', { sr: audioCtx.sampleRate, btOffMs: rx.btLatencyMs }, audioCtx);
      return true;
    } catch (err) {
      let friendly = 'Nie udało się uruchomić mikrofonu.';
      if (err && (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError')) {
        friendly = 'Brak zgody na mikrofon — zezwól w ustawieniach przeglądarki.';
      } else if (err && err.name === 'NotFoundError') {
        friendly = 'Nie wykryto mikrofonu w urządzeniu.';
      }
      logEvent('MIC_ERR', { name: err && err.name, msg: err && err.message }, audioCtx);
      rx.errorMessage = friendly;
      stopListening(true);
      setRxState('ERROR', { error: friendly });
      return false;
    }
  }

  function handleWorkletMessage(msg) {
    if (!msg || typeof msg !== 'object' || !rx.audioCtx) return;

    if (msg.command === 'DIAG') {
      logEvent(msg.tag || 'DIAG', msg.data || {}, rx.audioCtx);
      return;
    }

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
        beatOffset: null,
        tempoIdx: null,
        committed: false
      };
      rx.pendingPlayMeta = meta;
      setRxState('ARMED', { targetPlayTime, snrDb: msg.snrDb });

      // Wait up to ~480 ms for the 17-symbol FSK offset+tempo payload, then commit at exact T_play
      const commitWaitMs = Math.max(30, Math.min(485, (targetPlayTime - rx.audioCtx.currentTime - 0.045) * 1000));
      logEvent('RX_PLAY_ARMED', {
        snrDb: msg.snrDb,
        ageMs: Math.round(ageSec * 1000),
        outLatMs: Math.round(hwOutputLatency * 1000),
        btOffMs: rx.btLatencyMs,
        targetPlay: targetPlayTime,
        waitMs: Math.round(commitWaitMs)
      }, rx.audioCtx);
      rx.armedTimer = setTimeout(() => {
        commitArmedPlay(meta, 'timeout');
      }, commitWaitMs);
      return;
    }

    if (msg.command === 'PLAY_PAYLOAD') {
      const meta = rx.pendingPlayMeta;
      if (!meta || meta.committed) {
        logEvent('RX_PAYLOAD_LATE', { beat: msg.beatOffset, tempoIdx: msg.tempoIdx }, rx.audioCtx);
        return;
      }
      meta.beatOffset = msg.beatOffset;
      meta.tempoIdx = msg.tempoIdx;
      clearTimeout(rx.armedTimer);
      rx.armedTimer = null;
      logEvent('RX_PAYLOAD_RX', { beat: msg.beatOffset, tempoIdx: msg.tempoIdx, ratio: msg.avgRatio }, rx.audioCtx);
      commitArmedPlay(meta, 'payload');
      return;
    }

    if (msg.command === 'DETECTED_STOP') {
      // Never allow stray STOP while armed for an incoming PLAY payload
      if (rx.state === 'ARMED' && rx.pendingPlayMeta) {
        logEvent('RX_STOP_IGNORED_ARMED', { snrDb: msg.snrDb }, rx.audioCtx);
        return;
      }
      clearArmedTimer();
      logEvent('RX_STOP', { snrDb: msg.snrDb, prevState: rx.state }, rx.audioCtx);
      if (typeof rx.callbacks.onStopCue === 'function') {
        rx.callbacks.onStopCue({ snrDb: msg.snrDb });
      }
      setRxState('LISTENING', { lastEvent: 'STOP', snrDb: msg.snrDb });
    }
  }

  function commitArmedPlay(meta, reason) {
    if (!meta || meta.committed) return;
    meta.committed = true;
    rx.pendingPlayMeta = null;
    rx.armedTimer = null;
    logEvent('RX_PLAY_COMMIT', {
      reason: reason || 'unknown',
      beat: meta.beatOffset === null ? 'fallback' : meta.beatOffset,
      tempoIdx: meta.tempoIdx === null ? 'fallback' : meta.tempoIdx,
      targetPlay: meta.targetPlayTime,
      leadMs: rx.audioCtx ? Math.round((meta.targetPlayTime - rx.audioCtx.currentTime) * 1000) : 0
    }, rx.audioCtx);
    setRxState('PLAYING', {
      targetPlayTime: meta.targetPlayTime,
      beatOffset: meta.beatOffset,
      tempoIdx: meta.tempoIdx,
      snrDb: meta.snrDb
    });
    if (typeof rx.callbacks.onPlayCue === 'function') {
      rx.callbacks.onPlayCue({
        targetPlayTime: meta.targetPlayTime,
        beatOffset: meta.beatOffset,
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
  async function runLoopbackSelfTest(opts) {
    const sr = 48000;
    const testBeat = opts && typeof opts.beatOffset === 'number' ? opts.beatOffset : 100; // Section G M49 beat 1
    const testTempoIdx = opts && typeof opts.tempoIdx === 'number' ? opts.tempoIdx : 2;  // 60 BPM
    const totalSec = 2.2;
    const offCtx = new OfflineAudioContext(1, Math.round(totalSec * sr), sr);
    await offCtx.audioWorklet.addModule(WORKLET_URL);

    const mix = new Float32Array(Math.round(totalSec * sr));
    // Loud low-frequency speech/music + broadband clap + noise floor
    for (let i = 0; i < mix.length; i++) {
      const t = i / sr;
      mix[i] += 0.35 * Math.sin(2 * Math.PI * 440 * t) + 0.25 * Math.sin(2 * Math.PI * 1200 * t);
      mix[i] += 0.008 * (Math.random() * 2 - 1);
    }
    const clapStart = Math.round(0.15 * sr);
    for (let i = 0; i < Math.round(0.06 * sr); i++) {
      const env = Math.exp(-i / (0.015 * sr));
      mix[clapStart + i] += 0.55 * env * (Math.random() * 2 - 1);
    }
    const playSamples = buildPlayCueSamples(sr, testBeat, testTempoIdx);
    const playStart = Math.round(0.45 * sr);
    for (let i = 0; i < playSamples.length; i++) {
      mix[playStart + i] += 0.12 * playSamples[i];
    }
    const stopSamples = buildStopCueSamples(sr);
    const stopStart = Math.round(1.55 * sr);
    for (let i = 0; i < stopSamples.length; i++) {
      mix[stopStart + i] += 0.12 * stopSamples[i];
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
    await new Promise((r) => setTimeout(r, 40));

    const playEv = events.find((e) => e.command === 'DETECTED_PLAY');
    const payloadEv = events.find((e) => e.command === 'PLAY_PAYLOAD');
    const stopEv = events.find((e) => e.command === 'DETECTED_STOP');
    const falseStopDuringPlay = events.filter((e) => e.command === 'DETECTED_STOP' && e.sampleOffset < stopStart);

    return {
      ok: Boolean(
        playEv &&
        payloadEv &&
        payloadEv.beatOffset === testBeat &&
        payloadEv.tempoIdx === testTempoIdx &&
        stopEv &&
        falseStopDuringPlay.length === 0
      ),
      expected: { beatOffset: testBeat, tempoIdx: testTempoIdx },
      playDetected: Boolean(playEv),
      playSnrDb: playEv ? playEv.snrDb : null,
      payloadDecoded: payloadEv ? { beatOffset: payloadEv.beatOffset, tempoIdx: payloadEv.tempoIdx } : null,
      stopDetected: Boolean(stopEv),
      falseStopDuringPlay: falseStopDuringPlay.length,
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
    getDeviceId: () => logState.deviceId,
    getRole: () => logState.role,
    setRole,
    logEvent,
    clearLog,
    getFormattedLog,
    onLogChange,
    getState: () => ({
      deviceId: logState.deviceId,
      role: logState.role,
      rxState: rx.state,
      btLatencyMs: rx.btLatencyMs,
      lastSnrDb: rx.lastSnrDb,
      errorMessage: rx.errorMessage,
      logCount: logState.entries.length
    }),
    runLoopbackSelfTest
  };
})(window);
