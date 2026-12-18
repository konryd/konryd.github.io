/* global AudioWorkletProcessor, registerProcessor, sampleRate */
/**
 * Near-Ultrasonic Acoustic Sync AudioWorkletProcessor (v5.3 — Gentle Ultra-Quiet Band)
 *
 * Designed to be imperceptible / non-disturbing even to young ears:
 *  A. 19.1 - 20.2 kHz upper passband (guard floor 16.0 - 17.5 kHz) — +1.6 kHz higher bottom edge
 *  B. Smooth Tukey windows (alpha=0.40 on PLAY, alpha=0.45 on STOP, 4.5 ms FSK ramps) — zero clicks
 *  C. 420 ms PLAY upward chirp (19.1 -> 20.2 kHz) for high processing gain at low speaker SPL (0.38)
 *     with incremental chunked Stage 2 peak lock (<= 10 offsets/quantum = < 0.28 ms mobile CPU)
 *  D. 3x 48 ms downward chirp STOP (20.2 -> 19.1 kHz, 60 ms cadence) with 2-of-3 burst confirmation
 *     (~116 ms latency) + adaptive in-band ambient noise floor (neutralizes iPad ADC noise & whine)
 */

'use strict';

// ==================== SHARED v5.3 PROTOCOL CONSTANTS ====================
const CHIRP_F0 = 19100;
const CHIRP_F1 = 20200;
const CHIRP_DUR_SEC = 0.420;
const CHIRP_TUKEY_ALPHA = 0.40;
const CHIRP_SUB_FREQS = [19237.5, 19512.5, 19787.5, 20062.5];

const STOP_F0 = 20200;
const STOP_F1 = 19100;
const STOP_BURST_SEC = 0.048;
const STOP_TUKEY_ALPHA = 0.45;
const STOP_SUB_FREQS = [20062.5, 19787.5, 19512.5, 19237.5];

// Orthogonal FSK inside 19.1-20.2 kHz passband (56 ms post-chirp gap > 48 ms STOP window!)
const PAYLOAD_GAP_SEC = 0.056;
const PAYLOAD_BIT_SEC = 0.025;
const PAYLOAD_TONE_SEC = 0.019;
const PAYLOAD_F0 = 19200;
const PAYLOAD_F1 = 20100;
const PAYLOAD_CAL_BITS = 2;   // [0, 1] live channel-gain calibration
const PAYLOAD_DATA_BITS = 17; // 8-bit beatOffset (0..228) + 3-bit tempoIdx (0..6) + 6-bit masked CRC-6
const PAYLOAD_TOTAL_BITS = PAYLOAD_CAL_BITS + PAYLOAD_DATA_BITS;

const FLOOR_BINS_HZ = [16000, 16500, 17000, 17500];
const SPEC_WIN_SEC = 0.012;
const DIAG_MIN_POWER = 1e-9; // -90 dB gate so silence & -96 dB phone coil whine never spam logs
const CRC6_XOR_MASK = 0x2A;  // Rejects all-zeros (0x00000) & all-ones (0x1FFFF) noise frames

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
  // CRC-6-ITU polynomial: x^6 + x + 1 (0x43), XOR-masked so 0x00000 never passes!
  let rem = (val11 & 0x7FF) << 6;
  const poly = 0x43;
  for (let bit = 16; bit >= 6; bit--) {
    if (rem & (1 << bit)) {
      rem ^= (poly << (bit - 6));
    }
  }
  return (rem & 0x3F) ^ CRC6_XOR_MASK;
}

function toDb(power) {
  return Math.round(10 * Math.log10(Math.max(power || 0, 1e-13)) * 10) / 10;
}

function goertzelPower(ring, ringMask, startIdx, length, freqHz, sr) {
  const omega = (2 * Math.PI * freqHz) / sr;
  const coeff = 2 * Math.cos(omega);
  let s1 = 0;
  let s2 = 0;
  for (let i = 0; i < length; i++) {
    const x = ring[(startIdx + i) & ringMask];
    const s0 = x + coeff * s1 - s2;
    s2 = s1;
    s1 = s0;
  }
  const power = s1 * s1 + s2 * s2 - coeff * s1 * s2;
  return power > 0 ? power / (length * length) : 0;
}

class AcousticDetectorProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super();

    const opts = (options && options.processorOptions) || {};
    this.sr = sampleRate || 48000;
    this.snrThresholdDb = typeof opts.snrThresholdDb === 'number' ? opts.snrThresholdDb : 12.0;
    this.minEnergyFloor = 1e-11;
    this.stopMinPower = 1e-10;   // -100 dB gate (above iPad -106 dB ADC noise, 20-35 dB below real STOP)
    this.ambientInBandPower = 0; // Adaptive slow EMA of 12 ms in-band floor (for SPEC telemetry)
    this.stopAmbientPower = 0;   // Adaptive slow EMA matched to STOP quarter window (12 ms)
    this.playAmbientPower = 0;   // Adaptive slow EMA matched to PLAY quarter window (105 ms)
    this.isPlaying = false;
    this.enabled = true;

    // Power-of-two ring buffer holding ~1.365 s at 48 kHz (65536 samples)
    this.ringSize = 65536;
    this.ringMask = this.ringSize - 1;
    this.ring = new Float32Array(this.ringSize);
    this.writePos = 0;
    this.totalSamples = 0;

    // Build PLAY upward Tukey(0.15) linear chirp I/Q templates (17.5 -> 19.0 kHz, 280 ms)
    this.chirpLen = Math.round(CHIRP_DUR_SEC * this.sr);
    this.subLen = Math.floor(this.chirpLen / 4);
    this.chirpI = new Float32Array(this.chirpLen);
    this.chirpQ = new Float32Array(this.chirpLen);
    const kPlay = (CHIRP_F1 - CHIRP_F0) / CHIRP_DUR_SEC;
    let wPlaySum = 0;
    for (let n = 0; n < this.chirpLen; n++) {
      const t = n / this.sr;
      const w = tukeyWindow(n, this.chirpLen, CHIRP_TUKEY_ALPHA);
      const phase = 2 * Math.PI * (CHIRP_F0 * t + 0.5 * kPlay * t * t);
      this.chirpI[n] = w * Math.cos(phase);
      this.chirpQ[n] = w * Math.sin(phase);
      wPlaySum += w;
    }
    this.mfPlayScale = 1.0 / Math.max(1, wPlaySum * wPlaySum);

    // Build STOP downward Tukey(0.20) linear chirp I/Q templates (19.0 -> 17.5 kHz, 36 ms)
    this.stopLen = Math.round(STOP_BURST_SEC * this.sr);
    this.stopSubLen = Math.floor(this.stopLen / 4);
    this.stopI = new Float32Array(this.stopLen);
    this.stopQ = new Float32Array(this.stopLen);
    const kStop = (STOP_F1 - STOP_F0) / STOP_BURST_SEC;
    let wStopSum = 0;
    for (let n = 0; n < this.stopLen; n++) {
      const t = n / this.sr;
      const w = tukeyWindow(n, this.stopLen, STOP_TUKEY_ALPHA);
      const phase = 2 * Math.PI * (STOP_F0 * t + 0.5 * kStop * t * t);
      this.stopI[n] = w * Math.cos(phase);
      this.stopQ[n] = w * Math.sin(phase);
      wStopSum += w;
    }
    this.mfStopScale = 1.0 / Math.max(1, wStopSum * wStopSum);

    this.specWinLen = Math.round(SPEC_WIN_SEC * this.sr);
    this.payloadGapLen = Math.round(PAYLOAD_GAP_SEC * this.sr);
    this.payloadBitLen = Math.round(PAYLOAD_BIT_SEC * this.sr);
    this.payloadToneLen = Math.round(PAYLOAD_TONE_SEC * this.sr);

    // Evaluation cadences: STOP every 2 quanta (5.33 ms), PLAY Stage 1 every 4 quanta (10.67 ms)
    this.blocksSinceStopEval = 0;
    this.blocksSincePlayEval = 0;

    // Cooldown & two-stage PLAY / 2-of-3 STOP state
    this.playCooldownUntil = 0;
    this.stopCooldownUntil = 0;
    this.stopBurstGuardUntil = 0;
    this.s1Peak = null;       // { diag, samp, hold }
    this.coarseWait = null;   // { centerSamp, scanAt }
    this.fineScan = null;     // Incremental chunked PLAY Stage 2 job (<= 16 offsets / quantum)
    this.pendingPayload = null;
    this.stopWait = null;     // { centerSamp, scanAt }
    this.stopFirstBurst = null; // { samp, snrDb } awaiting 2nd confirming burst (48 ms or 96 ms later)

    this.telemetryCounter = 0;
    this.lastSpecLogSamp = 0;
    this.lastSpecSpikeSamp = 0;
    this.lastChirpCandSamp = 0;
    this.lastStopCandSamp = 0;

    this.port.onmessage = (event) => {
      const msg = event.data;
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'SET_STATE') {
        if (typeof msg.isPlaying === 'boolean') this.isPlaying = msg.isPlaying;
        if (typeof msg.enabled === 'boolean') this.enabled = msg.enabled;
        if (typeof msg.snrThresholdDb === 'number') this.snrThresholdDb = msg.snrThresholdDb;
      } else if (msg.type === 'RESET') {
        this.s1Peak = null;
        this.coarseWait = null;
        this.fineScan = null;
        this.pendingPayload = null;
        this.stopWait = null;
        this.stopFirstBurst = null;
        this.stopBurstGuardUntil = 0;
        this.ambientInBandPower = 0;
        this.stopAmbientPower = 0;
        this.playAmbientPower = 0;
      }
    };
  }

  evaluateFloor(startIdx, length) {
    let eFloor = 0;
    for (let i = 0; i < FLOOR_BINS_HZ.length; i++) {
      eFloor += goertzelPower(this.ring, this.ringMask, startIdx, length, FLOOR_BINS_HZ[i], this.sr);
    }
    return eFloor / FLOOR_BINS_HZ.length;
  }

  effectiveFloor(outBandFloor, ambientPower) {
    return Math.max(outBandFloor, ambientPower || 0);
  }

  updateAmbientEma(currentEma, samplePower, initCap) {
    if (currentEma <= 0) {
      return Math.min(samplePower, initCap);
    }
    if (samplePower < currentEma) {
      return 0.92 * currentEma + 0.08 * samplePower;
    }
    const capped = Math.min(samplePower, currentEma * 2.5);
    return 0.985 * currentEma + 0.015 * capped;
  }

  evaluatePlayMatchedPower(startIdx) {
    let sumI = 0;
    let sumQ = 0;
    const ring = this.ring;
    const mask = this.ringMask;
    const cI = this.chirpI;
    const cQ = this.chirpQ;
    const len = this.chirpLen;

    for (let n = 0; n < len; n++) {
      const s = ring[(startIdx + n) & mask];
      sumI += s * cI[n];
      sumQ += s * cQ[n];
    }
    return (sumI * sumI + sumQ * sumQ) * this.mfPlayScale;
  }

  evaluateStopMatchedPower(startIdx) {
    let sumI = 0;
    let sumQ = 0;
    const ring = this.ring;
    const mask = this.ringMask;
    const sI = this.stopI;
    const sQ = this.stopQ;
    const len = this.stopLen;

    for (let n = 0; n < len; n++) {
      const s = ring[(startIdx + n) & mask];
      sumI += s * sI[n];
      sumQ += s * sQ[n];
    }
    return (sumI * sumI + sumQ * sumQ) * this.mfStopScale;
  }

  // ==================== FSK BEAT-OFFSET + TEMPO PAYLOAD DECODER ====================
  tryDecodePayloadAtOffset(chirpEndRingIdx, offsetSamples) {
    const evalOffset = Math.round(this.payloadToneLen * 0.22);
    const evalLen = Math.round(this.payloadToneLen * 0.66);

    const cal0Start = (chirpEndRingIdx + this.payloadGapLen + offsetSamples + evalOffset + this.ringSize) & this.ringMask;
    const cal1Start = (chirpEndRingIdx + this.payloadGapLen + offsetSamples + this.payloadBitLen + evalOffset + this.ringSize) & this.ringMask;
    const cal0P0 = goertzelPower(this.ring, this.ringMask, cal0Start, evalLen, PAYLOAD_F0, this.sr);
    const cal1P1 = goertzelPower(this.ring, this.ringMask, cal1Start, evalLen, PAYLOAD_F1, this.sr);
    const cal0Fl = this.evaluateFloor(cal0Start, evalLen);
    const cal1Fl = this.evaluateFloor(cal1Start, evalLen);

    // Reject silent/noise frames where calibration symbols aren't genuinely above the floor
    if (cal0P0 < 1e-10 || cal1P1 < 1e-10 || (cal0P0 / (cal0Fl + 1e-13)) < 5.0 || (cal1P1 / (cal1Fl + 1e-13)) < 5.0) {
      return {
        ok: false,
        correctedBit: -1,
        beatOffset: 0,
        tempoIdx: 0,
        avgRatio: 0,
        cal0Db: toDb(cal0P0),
        cal1Db: toDb(cal1P1),
        rawHex: '00000',
        crcExp: CRC6_XOR_MASK,
        crcGot: 0
      };
    }

    const ref0 = Math.max(cal0P0, 1e-12);
    const ref1 = Math.max(cal1P1, 1e-12);

    let bitsVal = 0;
    let marginSum = 0;
    const bitRatios = new Float32Array(PAYLOAD_DATA_BITS);

    for (let b = 0; b < PAYLOAD_DATA_BITS; b++) {
      const symIdx = PAYLOAD_CAL_BITS + b;
      const bitStart = (chirpEndRingIdx + this.payloadGapLen + offsetSamples + symIdx * this.payloadBitLen + evalOffset + this.ringSize) & this.ringMask;
      const p0 = goertzelPower(this.ring, this.ringMask, bitStart, evalLen, PAYLOAD_F0, this.sr);
      const p1 = goertzelPower(this.ring, this.ringMask, bitStart, evalLen, PAYLOAD_F1, this.sr);
      const n0 = p0 / ref0;
      const n1 = p1 / ref1;
      const bit = n1 > n0 ? 1 : 0;
      bitsVal = (bitsVal << 1) | bit;
      const ratio = Math.max(n0, n1) / (Math.min(n0, n1) + 1e-9);
      bitRatios[b] = ratio;
      marginSum += Math.min(10, ratio);
    }

    const checkWord = (word) => {
      const data11 = (word >> 6) & 0x7FF;
      const rxCrc = word & 0x3F;
      const expCrc = crc6(data11);
      const beatOffset = (data11 >> 3) & 0xFF;
      const tempoIdx = data11 & 0x07;
      return {
        ok: expCrc === rxCrc && beatOffset <= 255 && tempoIdx <= 6,
        beatOffset,
        tempoIdx,
        crcExp: expCrc,
        crcGot: rxCrc
      };
    };

    const rawCheck = checkWord(bitsVal);
    if (rawCheck.ok) {
      return {
        ok: true,
        correctedBit: -1,
        beatOffset: rawCheck.beatOffset,
        tempoIdx: rawCheck.tempoIdx,
        avgRatio: marginSum / PAYLOAD_DATA_BITS,
        cal0Db: toDb(cal0P0),
        cal1Db: toDb(cal1P1),
        rawHex: bitsVal.toString(16).toUpperCase().padStart(5, '0'),
        crcExp: rawCheck.crcExp,
        crcGot: rawCheck.crcGot
      };
    }

    // Soft-decision 1-bit recovery (up to 4 weakest bits with ratio <= 6.0, verified by CRC-6)
    const ranked = [];
    for (let b = 0; b < PAYLOAD_DATA_BITS; b++) {
      ranked.push({ b, ratio: bitRatios[b] });
    }
    ranked.sort((a, b) => a.ratio - b.ratio);

    for (let i = 0; i < Math.min(4, ranked.length); i++) {
      if (ranked[i].ratio > 6.0) break;
      const bIdx = ranked[i].b;
      const flipped = bitsVal ^ (1 << (PAYLOAD_DATA_BITS - 1 - bIdx));
      const fixCheck = checkWord(flipped);
      if (fixCheck.ok) {
        return {
          ok: true,
          correctedBit: bIdx,
          beatOffset: fixCheck.beatOffset,
          tempoIdx: fixCheck.tempoIdx,
          avgRatio: (marginSum / PAYLOAD_DATA_BITS) * 0.92,
          cal0Db: toDb(cal0P0),
          cal1Db: toDb(cal1P1),
          rawHex: flipped.toString(16).toUpperCase().padStart(5, '0'),
          crcExp: fixCheck.crcExp,
          crcGot: fixCheck.crcGot
        };
      }
    }

    return {
      ok: false,
      correctedBit: -1,
      beatOffset: rawCheck.beatOffset,
      tempoIdx: rawCheck.tempoIdx,
      avgRatio: marginSum / PAYLOAD_DATA_BITS,
      cal0Db: toDb(cal0P0),
      cal1Db: toDb(cal1P1),
      rawHex: bitsVal.toString(16).toUpperCase().padStart(5, '0'),
      crcExp: rawCheck.crcExp,
      crcGot: rawCheck.crcGot
    };
  }

  decodePendingPayload() {
    const p = this.pendingPayload;
    if (!p) return;
    const extraSearch = Math.round(0.016 * this.sr);
    const payloadEndSample = p.chirpEndSample + this.payloadGapLen + PAYLOAD_TOTAL_BITS * this.payloadBitLen + extraSearch;
    if (this.totalSamples < payloadEndSample) return;

    this.pendingPayload = null;
    const samplesAgo = this.totalSamples - p.chirpEndSample;
    if (samplesAgo >= this.ringSize - 256) return;

    const chirpEndRingIdx = (this.writePos - samplesAgo + this.ringSize) & this.ringMask;
    const shiftMs = [0, 3, -3, 6, -6, 9, -9, 12, -12, 15, -15];
    let bestExact = null;
    let bestExactShift = 0;
    let bestCorrected = null;
    let bestCorrectedShift = 0;
    let centerDiag = null;

    for (let i = 0; i < shiftMs.length; i++) {
      const res = this.tryDecodePayloadAtOffset(chirpEndRingIdx, Math.round((shiftMs[i] / 1000) * this.sr));
      if (i === 0) centerDiag = res;
      if (res && res.ok) {
        if (res.correctedBit < 0) {
          if (!bestExact || res.avgRatio > bestExact.avgRatio) {
            bestExact = res;
            bestExactShift = shiftMs[i];
            if (i === 0 && res.avgRatio >= 3.0) break;
          }
        } else if (!bestCorrected || res.avgRatio > bestCorrected.avgRatio) {
          bestCorrected = res;
          bestCorrectedShift = shiftMs[i];
        }
      }
    }

    const best = bestExact || bestCorrected;
    const bestShift = bestExact ? bestExactShift : bestCorrectedShift;
    const diag = best || centerDiag;

    if (diag) {
      this.port.postMessage({
        command: 'DIAG',
        tag: best ? (best.correctedBit >= 0 ? 'FSK_FIXED' : 'FSK_OK') : 'FSK_FAIL',
        data: {
          beat: diag.beatOffset,
          tempoIdx: diag.tempoIdx,
          shiftMs: best ? bestShift : 0,
          fixBit: best ? best.correctedBit : -1,
          ratio: Math.round(diag.avgRatio * 100) / 100,
          cal192Db: diag.cal0Db,
          cal201Db: diag.cal1Db,
          hex: diag.rawHex,
          crc: `${diag.crcGot}/${diag.crcExp}`
        }
      });
    }

    if (best) {
      this.port.postMessage({
        command: 'PLAY_PAYLOAD',
        beatOffset: best.beatOffset,
        tempoIdx: best.tempoIdx,
        chirpEndSample: p.chirpEndSample,
        avgRatio: Math.round(best.avgRatio * 100) / 100
      });
    }
  }

  // ==================== PLAY INCREMENTAL STAGE 2 PEAK LOCK ====================
  stepPlayFineScan() {
    // Promote coarseWait -> incremental fineScan once [-20 ms .. +48 ms] neighborhood is buffered
    if (this.coarseWait && !this.fineScan && this.totalSamples >= this.coarseWait.scanAt) {
      const offMin = -Math.round(0.020 * this.sr);
      const offMax = Math.round(0.048 * this.sr);
      this.fineScan = {
        centerSamp: this.coarseWait.centerSamp,
        off: offMin,
        offMax,
        step: 12,
        bestPower: 0,
        bestSamp: this.coarseWait.centerSamp
      };
      this.coarseWait = null;
    }

    const scan = this.fineScan;
    if (!scan) return;

    // Evaluate at most 10 candidate offsets per 128-sample quantum (< 0.28 ms mobile CPU for 420 ms chirp)
    let evals = 0;
    while (scan.off <= scan.offMax && evals < 10) {
      const candEnd = scan.centerSamp + scan.off;
      const ago = this.totalSamples - candEnd;
      if (ago >= 0 && ago + this.chirpLen < this.ringSize - 64) {
        const stIdx = (this.writePos - ago - this.chirpLen + this.ringSize) & this.ringMask;
        const p = this.evaluatePlayMatchedPower(stIdx);
        if (p > scan.bestPower) {
          scan.bestPower = p;
          scan.bestSamp = candEnd;
        }
      }
      scan.off += scan.step;
      evals++;
    }

    if (scan.off <= scan.offMax) return; // Continue remaining chunks on next quantum

    // Scan complete — finalize verification
    this.fineScan = null;
    const bestSamp = scan.bestSamp;
    const bestPower = scan.bestPower;
    const agoBest = this.totalSamples - bestSamp;
    if (agoBest < 0 || agoBest + this.chirpLen >= this.ringSize - 64) return;

    const stBest = (this.writePos - agoBest - this.chirpLen + this.ringSize) & this.ringMask;
    const efBest = this.effectiveFloor(this.evaluateFloor(stBest, this.chirpLen), this.playAmbientPower * 0.5);
    const mfSnrDb = 10 * Math.log10((bestPower + 1e-13) / (efBest + 1e-13));

    // Confirm continuous ascending sweep across ALL 4 quarters (rejects STOP & 2-tone FSK!)
    let diag = 0;
    let anti = 0;
    let q0Lo = 0;
    let q0Hi = 0;
    let q1Mid = 0;
    let q2Mid = 0;
    let q3Lo = 0;
    let q3Hi = 0;
    for (let q = 0; q < 4; q++) {
      const qSt = (stBest + q * this.subLen) & this.ringMask;
      const pDiag = goertzelPower(this.ring, this.ringMask, qSt, this.subLen, CHIRP_SUB_FREQS[q], this.sr);
      const pAnti = goertzelPower(this.ring, this.ringMask, qSt, this.subLen, CHIRP_SUB_FREQS[3 - q], this.sr);
      if (q === 0) { q0Lo = pDiag; q0Hi = pAnti; }
      else if (q === 1) { q1Mid = pDiag; }
      else if (q === 2) { q2Mid = pDiag; }
      else if (q === 3) { q3Hi = pDiag; q3Lo = pAnti; }
      diag += pDiag;
      anti += pAnti;
    }
    const q0r = q0Lo / (q0Hi + 1e-13);
    const q3r = q3Hi / (q3Lo + 1e-13);
    const slope = diag / (anti + 1e-13);
    const midOk = q1Mid > this.minEnergyFloor && q2Mid > this.minEnergyFloor &&
      (q1Mid / (efBest + 1e-13)) > 4.0 && (q2Mid / (efBest + 1e-13)) > 4.0;
    const ascendingOk = q0Lo > this.minEnergyFloor && q3Hi > this.minEnergyFloor && midOk &&
      q0r > 2.2 && q3r > 2.2 && slope > 2.2;
    const accepted = bestPower > this.minEnergyFloor && mfSnrDb >= Math.max(14.0, this.snrThresholdDb) && ascendingOk;

    this.port.postMessage({
      command: 'DIAG',
      tag: accepted ? 'CHIRP_S2_OK' : 'CHIRP_S2_REJ',
      data: {
        mfSnrDb: Math.round(mfSnrDb * 10) / 10,
        mfDb: toDb(bestPower),
        floorDb: toDb(efBest),
        asc: ascendingOk,
        slope: Math.round(slope * 10) / 10,
        q0r: Math.round(q0r * 10) / 10,
        q3r: Math.round(q3r * 10) / 10
      }
    });

    if (accepted) {
      this.stopWait = null;
      this.stopFirstBurst = null;
      this.s1Peak = null;
      this.playCooldownUntil = this.totalSamples + Math.round(0.95 * this.sr);
      this.stopCooldownUntil = this.totalSamples + Math.round(0.72 * this.sr);
      this.pendingPayload = { chirpEndSample: bestSamp };

      this.port.postMessage({
        command: 'DETECTED_PLAY',
        sampleOffset: bestSamp,
        ageSeconds: Math.max(0, this.totalSamples - bestSamp) / this.sr,
        snrDb: Math.round(mfSnrDb * 10) / 10
      });
    }
  }

  // ==================== STOP DOWNWARD-CHIRP STAGE 2 LOCK (2-OF-3 CONFIRMATION) ====================
  runStopFineLock() {
    // Expire stale first burst if no confirming 2nd/3rd burst arrived within 150 ms
    if (this.stopFirstBurst && (this.totalSamples - this.stopFirstBurst.samp) > Math.round(0.150 * this.sr)) {
      this.stopFirstBurst = null;
    }

    const sw = this.stopWait;
    if (!sw || this.totalSamples < sw.scanAt) return;
    this.stopWait = null;
    // Never interrupt an active confirmed PLAY FSK payload decode!
    if (this.pendingPayload || this.totalSamples < this.stopCooldownUntil) return;

    const halfWin = Math.round(0.008 * this.sr);
    const step = 12; // 0.25 ms step across short 36 ms template (< 0.2 ms total CPU)
    let bestPower = 0;
    let bestSamp = sw.centerSamp;

    for (let off = -halfWin; off <= halfWin; off += step) {
      const candEnd = sw.centerSamp + off;
      const ago = this.totalSamples - candEnd;
      if (ago < 0 || ago + this.stopLen >= this.ringSize - 64) continue;
      const stIdx = (this.writePos - ago - this.stopLen + this.ringSize) & this.ringMask;
      const p = this.evaluateStopMatchedPower(stIdx);
      if (p > bestPower) {
        bestPower = p;
        bestSamp = candEnd;
      }
    }

    const agoBest = this.totalSamples - bestSamp;
    if (agoBest < 0 || agoBest + this.stopLen >= this.ringSize - 64) return;
    const stBest = (this.writePos - agoBest - this.stopLen + this.ringSize) & this.ringMask;
    const efBest = this.effectiveFloor(this.evaluateFloor(stBest, this.stopLen), this.stopAmbientPower);
    const stopMfSnrDb = 10 * Math.log10((bestPower + 1e-13) / (efBest + 1e-13));

    // Confirm continuous descending sweep across ALL 4 quarters (rejects gap/step artifacts!)
    const sq0Hi = goertzelPower(this.ring, this.ringMask, stBest, this.stopSubLen, STOP_SUB_FREQS[0], this.sr);
    const sq0Lo = goertzelPower(this.ring, this.ringMask, stBest, this.stopSubLen, STOP_SUB_FREQS[3], this.sr);
    const sq1Mid = goertzelPower(this.ring, this.ringMask, (stBest + this.stopSubLen) & this.ringMask, this.stopSubLen, STOP_SUB_FREQS[1], this.sr);
    const sq2Mid = goertzelPower(this.ring, this.ringMask, (stBest + 2 * this.stopSubLen) & this.ringMask, this.stopSubLen, STOP_SUB_FREQS[2], this.sr);
    const sq3St = (stBest + 3 * this.stopSubLen) & this.ringMask;
    const sq3Lo = goertzelPower(this.ring, this.ringMask, sq3St, this.stopSubLen, STOP_SUB_FREQS[3], this.sr);
    const sq3Hi = goertzelPower(this.ring, this.ringMask, sq3St, this.stopSubLen, STOP_SUB_FREQS[0], this.sr);
    const sq0r = sq0Hi / (sq0Lo + 1e-13);
    const sq3r = sq3Lo / (sq3Hi + 1e-13);
    const midEnergy = sq1Mid + sq2Mid;
    const endEnergy = sq0Hi + sq3Lo;
    const midOk = sq1Mid > this.minEnergyFloor && sq2Mid > this.minEnergyFloor &&
      (sq1Mid / (efBest + 1e-13)) > 6.0 && (sq2Mid / (efBest + 1e-13)) > 6.0 &&
      midEnergy > endEnergy * 0.12;
    const descendingOk = sq0r > 2.2 && sq3r > 2.2 && midOk;
    const burstAccepted = bestPower > this.stopMinPower && stopMfSnrDb >= Math.max(14.0, this.snrThresholdDb) && descendingOk;

    if (!burstAccepted) {
      this.port.postMessage({
        command: 'DIAG',
        tag: 'STOP_S2_REJ',
        data: {
          mfSnrDb: Math.round(stopMfSnrDb * 10) / 10,
          mfDb: toDb(bestPower),
          floorDb: toDb(efBest),
          desc: descendingOk,
          sq0r: Math.round(sq0r * 10) / 10,
          sq3r: Math.round(sq3r * 10) / 10
        }
      });
      return;
    }

    // 2-of-3 redundant burst confirmation (leader emits 3 bursts spaced 60 ms center-to-center: 0, 60, 120 ms)
    const prev = this.stopFirstBurst;
    const dtSec = prev ? (bestSamp - prev.samp) / this.sr : -1;
    const confirmedPair = prev && dtSec >= 0.044 && dtSec <= 0.138;

    if (!confirmedPair) {
      // Arm Burst 1 and wait for confirming Burst 2 (at +60 ms) or Burst 3 (at +120 ms)
      this.stopFirstBurst = { samp: bestSamp, snrDb: stopMfSnrDb };
      this.stopBurstGuardUntil = bestSamp + Math.round(0.036 * this.sr);
      this.port.postMessage({
        command: 'DIAG',
        tag: 'STOP_S2_B1',
        data: {
          mfSnrDb: Math.round(stopMfSnrDb * 10) / 10,
          mfDb: toDb(bestPower),
          floorDb: toDb(efBest),
          sq0r: Math.round(sq0r * 10) / 10,
          sq3r: Math.round(sq3r * 10) / 10
        }
      });
      return;
    }

    // Confirmed 2-burst STOP (~116 ms total latency, immune to single-burst ADC noise & FSK transitions)
    const nowSamp = this.totalSamples;
    this.stopFirstBurst = null;
    this.s1Peak = null;
    this.coarseWait = null;
    this.fineScan = null;
    this.pendingPayload = null;
    this.stopCooldownUntil = nowSamp + Math.round(0.40 * this.sr);
    this.playCooldownUntil = nowSamp + Math.round(0.26 * this.sr);

    this.port.postMessage({
      command: 'DIAG',
      tag: 'STOP_S2_OK',
      data: {
        mfSnrDb: Math.round(stopMfSnrDb * 10) / 10,
        mfDb: toDb(bestPower),
        floorDb: toDb(efBest),
        dtMs: Math.round(dtSec * 1000),
        sq0r: Math.round(sq0r * 10) / 10,
        sq3r: Math.round(sq3r * 10) / 10
      }
    });

    this.port.postMessage({
      command: 'DETECTED_STOP',
      sampleOffset: bestSamp,
      snrDb: Math.round(stopMfSnrDb * 10) / 10
    });
  }

  // ==================== STAGE 1 DETECTORS & TELEMETRY ====================
  evaluateStopAndTelemetry() {
    const specStartIdx = (this.writePos - this.specWinLen + this.ringSize) & this.ringMask;
    const specFloor = this.evaluateFloor(specStartIdx, this.specWinLen);
    const b192 = goertzelPower(this.ring, this.ringMask, specStartIdx, this.specWinLen, 19200, this.sr);
    const b195 = goertzelPower(this.ring, this.ringMask, specStartIdx, this.specWinLen, 19500, this.sr);
    const b198 = goertzelPower(this.ring, this.ringMask, specStartIdx, this.specWinLen, 19800, this.sr);
    const b201 = goertzelPower(this.ring, this.ringMask, specStartIdx, this.specWinLen, 20100, this.sr);
    const b202 = goertzelPower(this.ring, this.ringMask, specStartIdx, this.specWinLen, 20200, this.sr);

    const maxBin = Math.max(b192, b195, b198, b201, b202);
    const inBandMean = (b192 + b195 + b198 + b201 + b202) / 5.0;

    // Update adaptive slow EMA of 12 ms in-band floor for SPEC telemetry on quiet idle frames
    const isIdle = !this.s1Peak && !this.coarseWait && !this.fineScan && !this.pendingPayload &&
      !this.stopWait && !this.stopFirstBurst &&
      this.totalSamples >= this.playCooldownUntil && this.totalSamples >= this.stopCooldownUntil;
    if (isIdle) {
      this.ambientInBandPower = this.updateAmbientEma(this.ambientInBandPower, inBandMean, 1e-8);
    }

    const effSpecFloor = this.effectiveFloor(specFloor, this.ambientInBandPower);
    const maxSnrDb = 10 * Math.log10((maxBin + 1e-13) / (effSpecFloor + 1e-13));

    // Low-rate UI telemetry (~6 Hz)
    this.telemetryCounter++;
    if (this.telemetryCounter >= 30) {
      this.telemetryCounter = 0;
      this.port.postMessage({
        command: 'TELEMETRY',
        snrDb: Math.round(maxSnrDb * 10) / 10,
        sampleRate: this.sr
      });
    }

    // Spectrum diagnostic: quiet heartbeat every 4s OR real acoustic spike (> -90 dB & >= +8 dB SNR)
    const isPeriodicSpec = (this.totalSamples - this.lastSpecLogSamp) >= Math.round(4.0 * this.sr);
    const isSpikeSpec = maxBin > DIAG_MIN_POWER && maxSnrDb >= 8.0 && (this.totalSamples - this.lastSpecSpikeSamp) >= Math.round(0.20 * this.sr);
    if (isPeriodicSpec || isSpikeSpec) {
      if (isPeriodicSpec) this.lastSpecLogSamp = this.totalSamples;
      if (isSpikeSpec) this.lastSpecSpikeSamp = this.totalSamples;
      this.port.postMessage({
        command: 'DIAG',
        tag: isSpikeSpec ? 'SPEC_SPIKE' : 'SPEC',
        data: {
          fl: toDb(specFloor),
          amb: toDb(this.ambientInBandPower),
          b192: toDb(b192),
          b195: toDb(b195),
          b198: toDb(b198),
          b201: toDb(b201),
          b202: toDb(b202),
          snr: Math.round(maxSnrDb * 10) / 10
        }
      });
    }

    // STOP Stage 1: 48 ms descending staircase (blocked while a confirmed PLAY FSK decode is active)
    if (!this.pendingPayload && !this.stopWait && this.totalSamples >= this.stopCooldownUntil && this.totalSamples >= this.stopBurstGuardUntil) {
      const sStIdx = (this.writePos - this.stopLen + this.ringSize) & this.ringMask;
      const sFloor = this.effectiveFloor(this.evaluateFloor(sStIdx, this.stopLen), this.stopAmbientPower);
      let sDiag = 0;
      let sAnti = 0;
      let sSubOk = 0;
      let sq0Hi = 0;
      let sq0Lo = 0;
      let sq3Lo = 0;
      let sq3Hi = 0;

      for (let q = 0; q < 4; q++) {
        const qSt = (sStIdx + q * this.stopSubLen) & this.ringMask;
        const pDesc = goertzelPower(this.ring, this.ringMask, qSt, this.stopSubLen, STOP_SUB_FREQS[q], this.sr);
        const pAsc = goertzelPower(this.ring, this.ringMask, qSt, this.stopSubLen, STOP_SUB_FREQS[3 - q], this.sr);
        if (q === 0) { sq0Hi = pDesc; sq0Lo = pAsc; }
        else if (q === 3) { sq3Lo = pDesc; sq3Hi = pAsc; }
        sDiag += pDesc;
        sAnti += pAsc;
        if (pDesc > this.minEnergyFloor && (pDesc / (sFloor + 1e-13)) >= 4.0) {
          sSubOk++;
        }
      }

      const sDiagAvg = sDiag / 4.0;
      const sDiagSnrDb = 10 * Math.log10((sDiagAvg + 1e-13) / (sFloor + 1e-13));
      const sSlope = sDiag / (sAnti + 1e-13);
      const sq0r = sq0Hi / (sq0Lo + 1e-13);
      const sq3r = sq3Lo / (sq3Hi + 1e-13);
      const stopS1Ok = sDiagAvg > this.stopMinPower && sSubOk >= 3 && sDiagSnrDb >= 10.0 && sSlope >= 2.6 && sq0r > 1.8 && sq3r > 1.8;

      if (isIdle && !stopS1Ok) {
        this.stopAmbientPower = this.updateAmbientEma(this.stopAmbientPower, (sDiag + sAnti) / 8.0, 1e-8);
      }

      if (stopS1Ok || (sDiagAvg > DIAG_MIN_POWER && sSubOk >= 2 && sDiagSnrDb >= 8.0 && (this.totalSamples - this.lastStopCandSamp) >= Math.round(0.18 * this.sr))) {
        this.lastStopCandSamp = this.totalSamples;
        this.port.postMessage({
          command: 'DIAG',
          tag: stopS1Ok ? 'STOP_S1_OK' : 'STOP_S1_NEAR',
          data: {
            subOk: sSubOk,
            snr: Math.round(sDiagSnrDb * 10) / 10,
            slope: Math.round(sSlope * 10) / 10,
            sq0r: Math.round(sq0r * 10) / 10,
            sq3r: Math.round(sq3r * 10) / 10,
            fl: toDb(sFloor)
          }
        });
      }

      if (stopS1Ok) {
        this.stopWait = {
          centerSamp: this.totalSamples,
          scanAt: this.totalSamples + Math.round(0.008 * this.sr)
        };
      }
    }
  }

  evaluatePlayStage1() {
    if (this.coarseWait || this.fineScan || this.totalSamples < this.playCooldownUntil) return;

    const cStIdx = (this.writePos - this.chirpLen + this.ringSize) & this.ringMask;
    const cFloor = this.effectiveFloor(this.evaluateFloor(cStIdx, this.chirpLen), this.playAmbientPower);
    let diag = 0;
    let anti = 0;
    let subOk = 0;
    let q0Lo = 0;
    let q0Hi = 0;
    let q3Lo = 0;
    let q3Hi = 0;

    for (let q = 0; q < 4; q++) {
      const qSt = (cStIdx + q * this.subLen) & this.ringMask;
      const pDiag = goertzelPower(this.ring, this.ringMask, qSt, this.subLen, CHIRP_SUB_FREQS[q], this.sr);
      const pAnti = goertzelPower(this.ring, this.ringMask, qSt, this.subLen, CHIRP_SUB_FREQS[3 - q], this.sr);
      if (q === 0) { q0Lo = pDiag; q0Hi = pAnti; }
      else if (q === 3) { q3Hi = pDiag; q3Lo = pAnti; }
      diag += pDiag;
      anti += pAnti;
      if (pDiag > this.minEnergyFloor && (pDiag / (cFloor + 1e-13)) >= 4.0) {
        subOk++;
      }
    }

    const diagAvg = diag / 4.0;
    const diagSnrDb = 10 * Math.log10((diagAvg + 1e-13) / (cFloor + 1e-13));
    const slopeRatio = diag / (anti + 1e-13);
    const q0r = q0Lo / (q0Hi + 1e-13);
    const q3r = q3Hi / (q3Lo + 1e-13);
    // Relaxed to subOk >= 3 so extreme roll-off at 20.1 kHz still invokes Stage 2 I/Q lock
    const s1Triggered = subOk >= 3 && diagSnrDb >= 10.0 && slopeRatio >= 2.8 && q0r > 1.8 && q3r > 1.8;

    // Track ambient in-band noise floor at exact PLAY quarter resolution (105 ms) on quiet idle frames
    if (!s1Triggered && !this.s1Peak && !this.pendingPayload && !this.stopWait && !this.stopFirstBurst && this.totalSamples >= this.stopCooldownUntil) {
      this.playAmbientPower = this.updateAmbientEma(this.playAmbientPower, (diag + anti) / 8.0, 1e-9);
    }

    if (s1Triggered || (diagAvg > DIAG_MIN_POWER && subOk >= 2 && diagSnrDb >= 8.0 && (this.totalSamples - this.lastChirpCandSamp) >= Math.round(0.20 * this.sr))) {
      this.lastChirpCandSamp = this.totalSamples;
      this.port.postMessage({
        command: 'DIAG',
        tag: s1Triggered ? 'CHIRP_S1_OK' : 'CHIRP_S1_NEAR',
        data: {
          subOk,
          snr: Math.round(diagSnrDb * 10) / 10,
          slope: Math.round(slopeRatio * 10) / 10,
          q0r: Math.round(q0r * 10) / 10,
          q3r: Math.round(q3r * 10) / 10,
          fl: toDb(cFloor)
        }
      });
    }

    if (s1Triggered) {
      if (!this.s1Peak || diag > this.s1Peak.diag) {
        this.s1Peak = { diag, samp: this.totalSamples, hold: 0 };
      } else {
        this.s1Peak.hold++;
      }
    } else if (this.s1Peak) {
      this.s1Peak.hold++;
    }

    if (this.s1Peak && this.s1Peak.hold >= 2) {
      const peakS = this.s1Peak.samp;
      this.s1Peak = null;
      this.coarseWait = {
        centerSamp: peakS,
        scanAt: Math.max(this.totalSamples, peakS + Math.round(0.048 * this.sr))
      };
    }
  }

  process(inputs, outputs) {
    const input = inputs && inputs[0] && inputs[0][0];
    if (input && this.enabled) {
      const len = input.length;
      for (let i = 0; i < len; i++) {
        this.ring[this.writePos] = input[i];
        this.writePos = (this.writePos + 1) & this.ringMask;
      }
      this.totalSamples += len;

      if (this.totalSamples >= this.chirpLen + 1024) {
        // Run incremental chunked PLAY Stage 2 scan on every quantum (<= 16 offsets/quantum)
        if (this.coarseWait || this.fineScan) {
          this.stepPlayFineScan();
        }
        // Complete STOP Stage 2 lock promptly once buffered (and expire stale Burst 1)
        if (this.stopWait || this.stopFirstBurst) {
          this.runStopFineLock();
        }
        // Decode pending FSK payload as soon as all 19 symbols + search margin arrive
        if (this.pendingPayload) {
          this.decodePendingPayload();
        }

        // STOP Stage 1 & spectrum diagnostics every 2 quanta (5.33 ms)
        this.blocksSinceStopEval++;
        if (this.blocksSinceStopEval >= 2) {
          this.blocksSinceStopEval = 0;
          this.evaluateStopAndTelemetry();
        }

        // PLAY Stage 1 ascending staircase every 4 quanta (10.67 ms)
        this.blocksSincePlayEval++;
        if (this.blocksSincePlayEval >= 4) {
          this.blocksSincePlayEval = 0;
          this.evaluatePlayStage1();
        }
      }
    }

    if (outputs && outputs[0] && outputs[0][0]) {
      outputs[0][0].fill(0);
    }
    return true;
  }
}

registerProcessor('acoustic-detector-processor', AcousticDetectorProcessor);
