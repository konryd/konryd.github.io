(function (global) {
  'use strict';

  /**
   * Near-Ultrasonic Synchronized PWA Audio Engine (Leader TX + Follower RX, v5.3)
   *
   * Gentle, young-ear-friendly acoustic synchronization in 19.1 - 20.2 kHz:
   *  - Reduced digital TX gain (0.38) prevents tiny phone speaker distortion/rattle
   *  - Smooth Tukey envelopes (alpha=0.40 PLAY, alpha=0.45 STOP, 4.5 ms FSK ramps) remove onset clicks
   *  - Warm low/mid-frequency musical chime psychoacoustically masks the carrier on the Leader
   *  - PLAY cue: 420 ms Tukey(0.40) upward linear chirp (19.1 -> 20.2 kHz)
   *              + 56 ms guard + 2-bit channel calibration [0, 1]
   *              + 17-bit FSK payload (19.2 kHz = 0, 20.1 kHz = 1, 19 ms tone + 6 ms silence):
   *                8-bit exact beat offset (0..228) + 3-bit tempoIdx (0..6) + 6-bit masked CRC-6
   *  - Future-timestamp scheduling: T_play = T_detect + DELTA_MARGIN - tau_output
   *  - STOP cue: 3x 48 ms Tukey(0.45) downward linear chirps (20.2 -> 19.1 kHz, 12 ms gaps)
   *              confirmed via 2-of-3 bursts (~116 ms latency) for zero false stops
   */

  const WORKLET_URL = './js/ultrasonic-worklet.js';
  const LATENCY_STORAGE_KEY = 'konryd_choir_bt_latency_ms_v1';
  const DEVICE_ID_STORAGE_KEY = 'konryd_choir_device_id_v1';
  const MAX_LOG_ENTRIES = 350;

  // Gentle linear-region speaker drive (relies on 420 ms matched-filter processing gain instead of high SPL)
  const ULTRASONIC_TX_GAIN = 0.38;

  const CHIRP_F0 = 19100;
  const CHIRP_F1 = 20200;
  const CHIRP_DUR_SEC = 0.420;
  const CHIRP_TUKEY_ALPHA = 0.40;

  // Orthogonal FSK with 56 ms post-chirp gap (> 48 ms STOP window) & 4.5 ms smooth cosine symbol ramps
  const PAYLOAD_GAP_SEC = 0.056;
  const PAYLOAD_BIT_SEC = 0.025;
  const PAYLOAD_TONE_SEC = 0.019;
  const PAYLOAD_F0 = 19200;
  const PAYLOAD_F1 = 20100;
  const PAYLOAD_DATA_BITS = 17; // 8-bit beatOffset (0..228) + 3-bit tempoIdx (0..6) + 6-bit masked CRC-6
  const CRC6_XOR_MASK = 0x2A;   // Prevents all-zeros (0x00000) noise from ever passing CRC

  // Smooth downward linear chirp STOP bursts (20.2 -> 19.1 kHz, 60 ms center-to-center cadence)
  const STOP_F0 = 20200;
  const STOP_F1 = 19100;
  const STOP_BURST_SEC = 0.048;
  const STOP_GAP_SEC = 0.012;
  const STOP_BURST_COUNT = 3;
  const STOP_TUKEY_ALPHA = 0.45;

  // Fixed future execution margin after chirp end (547 ms payload + 333 ms Bluetooth headroom)
  const DELTA_MARGIN_SEC = 0.880;

  function tukeyWindow(n, length, alpha) {
    if (length <= 1 || alpha <= 0) return 1.0;
    const edge = 0.5 * alpha * (length - 1);
    if (n < edge) {
      return 0.5 * (1 - Math.cos((Math.PI * n) / edge));
    }
    if (n > (length - 1) - edge) {
      return 0.5 * (1 - Math.cos((Math.PI * (length - 1 - n)) / edge));
    }
    return 1.0;
  }

  function crc6(val11) {
    let rem = (val11 & 0x7FF) << 6;
    const poly = 0x43; // x^6 + x + 1
    for (let bit = 16; bit >= 6; bit--) {
      if (rem & (1 << bit)) {
        rem ^= (poly << (bit - 6));
      }
    }
    return (rem & 0x3F) ^ CRC6_XOR_MASK;
  }

  function encodePayloadBits(beatOffset, tempoIdx) {
    const b = Math.max(0, Math.min(228, Math.round(beatOffset || 0)));
    const t = Math.max(0, Math.min(6, Math.round(tempoIdx || 0)));
    const data11 = ((b & 0xFF) << 3) | (t & 0x07);
    const check = crc6(data11);
    return (data11 << 6) | check;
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
    const toneN = Math.round(PAYLOAD_TONE_SEC * sr);
    const totalSyms = 2 + PAYLOAD_DATA_BITS; // [0, 1] calibration preamble + 17 data+CRC6 bits
    const totalN = chirpN + gapN + totalSyms * bitN;
    const samples = new Float32Array(totalN);

    // 1. 420 ms Tukey(0.40) upward linear chirp: 19.1 kHz -> 20.2 kHz (smooth 84 ms fades)
    const k = (CHIRP_F1 - CHIRP_F0) / CHIRP_DUR_SEC;
    for (let n = 0; n < chirpN; n++) {
      const t = n / sr;
      const w = tukeyWindow(n, chirpN, CHIRP_TUKEY_ALPHA);
      const phase = 2 * Math.PI * (CHIRP_F0 * t + 0.5 * k * t * t);
      samples[n] = 0.96 * w * Math.sin(phase);
    }

    // 2. Build symbol stream: [0, 1] live channel-rolloff calibration + 17-bit payload
    const word = encodePayloadBits(beatOffset, tempoIdx);
    const syms = [0, 1];
    for (let b = 0; b < PAYLOAD_DATA_BITS; b++) {
      syms.push((word >> (PAYLOAD_DATA_BITS - 1 - b)) & 1);
    }

    // Gentle pre-emphasis (0.96 @ 20.1 kHz vs 0.78 @ 19.2 kHz) + 4.5 ms cosine ramps (zero buzz/clicks)
    const edgeN = Math.max(12, Math.round(0.0045 * sr));
    for (let sIdx = 0; sIdx < syms.length; sIdx++) {
      const bitVal = syms[sIdx];
      const freq = bitVal ? PAYLOAD_F1 : PAYLOAD_F0;
      const amp = bitVal ? 0.96 : 0.78;
      const base = chirpN + gapN + sIdx * bitN;
      for (let n = 0; n < toneN; n++) {
        let env = 1.0;
        if (n < edgeN) {
          env = 0.5 * (1 - Math.cos((Math.PI * n) / edgeN));
        } else if (n > toneN - edgeN) {
          env = 0.5 * (1 - Math.cos((Math.PI * (toneN - n)) / edgeN));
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
    const kStop = (STOP_F1 - STOP_F0) / STOP_BURST_SEC; // negative slope: 19.0 -> 17.5 kHz

    for (let b = 0; b < STOP_BURST_COUNT; b++) {
      const base = b * (burstN + gapN);
      for (let n = 0; n < burstN; n++) {
        const t = n / sr;
        const w = tukeyWindow(n, burstN, STOP_TUKEY_ALPHA);
        const phase = 2 * Math.PI * (STOP_F0 * t + 0.5 * kStop * t * t);
        samples[base + n] = 0.96 * w * Math.sin(phase);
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
  const txState = {
    activeSrc: null,
    activeGain: null,
    activeCtx: null,
    activeMaskNodes: []
  };

  function cancelActiveTx(audioCtx) {
    const prevCtx = txState.activeCtx || audioCtx;
    if (txState.activeSrc) {
      const prevSrc = txState.activeSrc;
      const prevGain = txState.activeGain;
      txState.activeSrc = null;
      txState.activeGain = null;
      try {
        if (prevGain && prevCtx) {
          const now = prevCtx.currentTime;
          prevGain.gain.cancelScheduledValues(now);
          prevGain.gain.setValueAtTime(prevGain.gain.value, now);
          prevGain.gain.linearRampToValueAtTime(0.0001, now + 0.004);
        }
        prevSrc.stop(prevCtx ? prevCtx.currentTime + 0.006 : 0);
      } catch (_) {}
    }
    if (txState.activeMaskNodes.length) {
      const nodes = txState.activeMaskNodes.splice(0);
      nodes.forEach(({ osc, gain }) => {
        try {
          if (gain && prevCtx) {
            const now = prevCtx.currentTime;
            gain.gain.cancelScheduledValues(now);
            gain.gain.setValueAtTime(gain.gain.value, now);
            gain.gain.linearRampToValueAtTime(0.0001, now + 0.015);
          }
          osc.stop(prevCtx ? prevCtx.currentTime + 0.02 : 0);
        } catch (_) {}
      });
    }
    txState.activeCtx = null;
  }

  /**
   * Psychoacoustic musical masking cue (strictly pure sines <= 1.2 kHz -> zero leakage above 3 kHz).
   * Soft warm bell fifth on PLAY and gentle muted chime on STOP so young ears hear only a pleasant cue.
   */
  function scheduleMaskingChime(audioCtx, kind, startTime) {
    const notes = kind === 'play'
      ? [
          { freq: 392.00, delay: 0.00, dur: 0.44, peak: 0.095 }, // G4 warm fundamental
          { freq: 783.99, delay: 0.00, dur: 0.26, peak: 0.028 }, // G5 soft octave shimmer
          { freq: 587.33, delay: 0.16, dur: 0.56, peak: 0.085 }, // D5 gentle ascending fifth
          { freq: 1174.66, delay: 0.16, dur: 0.30, peak: 0.022 } // D6 soft upper overtone
        ]
      : [
          { freq: 523.25, delay: 0.00, dur: 0.15, peak: 0.075 }, // C5 soft muted tap
          { freq: 392.00, delay: 0.05, dur: 0.18, peak: 0.070 }  // G4 gentle release
        ];

    notes.forEach(({ freq, delay, dur, peak }) => {
      try {
        const osc = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        const t0 = startTime + delay;
        const attack = 0.022;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t0);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(peak, t0 + attack);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(g);
        g.connect(audioCtx.destination);
        osc.start(t0);
        osc.stop(t0 + dur + 0.02);
        const entry = { osc, gain: g };
        txState.activeMaskNodes.push(entry);
        osc.onended = () => {
          const idx = txState.activeMaskNodes.indexOf(entry);
          if (idx >= 0) txState.activeMaskNodes.splice(idx, 1);
        };
      } catch (_) {}
    });
  }

  function emitPlayCue(audioCtx, opts) {
    if (!audioCtx) return null;
    cancelActiveTx(audioCtx);
    const beatOffset = opts && typeof opts.beatOffset === 'number' ? opts.beatOffset : 0;
    const tempoIdx = opts && typeof opts.tempoIdx === 'number' ? opts.tempoIdx : 3;

    const samples = buildPlayCueSamples(audioCtx.sampleRate, beatOffset, tempoIdx);
    const buf = createAudioBufferFromFloat32(audioCtx, samples);
    const src = audioCtx.createBufferSource();
    const txGain = audioCtx.createGain();
    txGain.gain.value = ULTRASONIC_TX_GAIN;

    src.buffer = buf;
    src.connect(txGain);
    txGain.connect(audioCtx.destination);
    txState.activeSrc = src;
    txState.activeGain = txGain;
    txState.activeCtx = audioCtx;
    src.onended = () => {
      if (txState.activeSrc === src) {
        txState.activeSrc = null;
        txState.activeGain = null;
        txState.activeCtx = null;
      }
    };

    const txStart = audioCtx.currentTime + 0.035;
    src.start(txStart);
    scheduleMaskingChime(audioCtx, 'play', txStart);

    // Exact synchronized execution timestamp matching follower's T_detect + DELTA_MARGIN
    const chirpEnd = txStart + CHIRP_DUR_SEC;
    const playAtAudioTime = chirpEnd + DELTA_MARGIN_SEC;
    const durSec = samples.length / audioCtx.sampleRate;
    logEvent('TX_PLAY', {
      beat: beatOffset,
      tempoIdx,
      gain: ULTRASONIC_TX_GAIN,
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
    cancelActiveTx(audioCtx);
    const samples = buildStopCueSamples(audioCtx.sampleRate);
    const buf = createAudioBufferFromFloat32(audioCtx, samples);
    const src = audioCtx.createBufferSource();
    const txGain = audioCtx.createGain();
    txGain.gain.value = ULTRASONIC_TX_GAIN;

    src.buffer = buf;
    src.connect(txGain);
    txGain.connect(audioCtx.destination);
    txState.activeSrc = src;
    txState.activeGain = txGain;
    txState.activeCtx = audioCtx;
    src.onended = () => {
      if (txState.activeSrc === src) {
        txState.activeSrc = null;
        txState.activeGain = null;
        txState.activeCtx = null;
      }
    };

    const txStart = audioCtx.currentTime + 0.01;
    src.start(txStart);
    scheduleMaskingChime(audioCtx, 'stop', txStart);
    const durSec = samples.length / audioCtx.sampleRate;
    logEvent('TX_STOP', {
      gain: ULTRASONIC_TX_GAIN,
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

      // Wait up to ~600 ms for the 19-symbol FSK offset+tempo payload, then commit at exact T_play
      const commitWaitMs = Math.max(30, Math.min(600, (targetPlayTime - rx.audioCtx.currentTime - 0.045) * 1000));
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

  // ==================== OFFLINE DSP LOOPBACK VERIFIER (v5) ====================
  async function runLoopbackSelfTest(opts) {
    const sr = 48000;
    const testBeat = opts && typeof opts.beatOffset === 'number' ? opts.beatOffset : 100;
    const testTempoIdx = opts && typeof opts.tempoIdx === 'number' ? opts.tempoIdx : 2;
    const totalSec = 2.6;
    const offCtx = new OfflineAudioContext(1, Math.round(totalSec * sr), sr);
    await offCtx.audioWorklet.addModule(WORKLET_URL);

    const mix = new Float32Array(Math.round(totalSec * sr));
    // Loud low-frequency speech/music + broadband clap + noise floor
    for (let i = 0; i < mix.length; i++) {
      const t = i / sr;
      mix[i] += 0.35 * Math.sin(2 * Math.PI * 440 * t) + 0.25 * Math.sin(2 * Math.PI * 1200 * t);
      mix[i] += 0.005 * (Math.random() * 2 - 1);
    }
    const clapStart = Math.round(0.15 * sr);
    for (let i = 0; i < Math.round(0.06 * sr); i++) {
      const env = Math.exp(-i / (0.015 * sr));
      mix[clapStart + i] += 0.55 * env * (Math.random() * 2 - 1);
    }
    // 280 ms Tukey up-chirp + 19-symbol CRC-6 FSK (785 ms total) at 0.45 s
    const playSamples = buildPlayCueSamples(sr, testBeat, testTempoIdx);
    const playStart = Math.round(0.45 * sr);
    for (let i = 0; i < playSamples.length; i++) {
      mix[playStart + i] += 0.06 * playSamples[i];
    }
    // 3x 36 ms Tukey down-chirp STOP (132 ms total) at 1.90 s
    const stopSamples = buildStopCueSamples(sr);
    const stopStart = Math.round(1.90 * sr);
    for (let i = 0; i < stopSamples.length; i++) {
      mix[stopStart + i] += 0.06 * stopSamples[i];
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
