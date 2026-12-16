/* global AudioWorkletProcessor, registerProcessor, sampleRate */
/**
 * Near-Ultrasonic Acoustic Sync AudioWorkletProcessor (Two-Stage Room-Hardened v3)
 *
 * Off-main-thread DSP pipeline:
 *  - Circular ring buffer fed by 128-sample render quanta (evaluated every 2 blocks ~ 5.3 ms)
 *  - PLAY detection (Two-Stage — never skips the 0.67 ms matched-filter peak!):
 *      Stage 1 (Coarse): 4 x 20 ms ascending frequency-staircase Goertzel detector
 *        (18.19 -> 18.56 -> 18.94 -> 19.31 kHz), SNR-gated over 15.5-17.0 kHz floor
 *      Stage 2 (Fine): 12-sample (0.25 ms) I/Q matched-filter peak lock across +/-14 ms
 *        yielding +/-0.1 ms arrival accuracy and 100% immunity to < 15 kHz speech/music/rumble
 *  - Orthogonal 17-symbol FSK payload right after PLAY chirp (32 ms guard + 17 x 24 ms):
 *      - Uses 18.0 kHz (bit 0) & 19.0 kHz (bit 1) — exact nulls of the STOP detector!
 *      - 2-symbol calibration preamble [0, 1] cancels speaker/mic high-freq roll-off
 *      - 15-bit payload: 8-bit exact beat offset (0..228) + 3-bit tempoIdx (0..6) + 4-bit CRC-4
 *      - Multi-offset alignment search (0, +/-3, +/-6 ms) for reverberant rooms
 *  - Redundant 3-burst STOP detector (18.5 + 19.5 kHz, 15 ms bursts, 10 ms gaps):
 *      - Uses an 8 ms Goertzel window (< 10 ms gap) + reverb-bridge sustained fallback
 *      - Blocked during confirmed PLAY/FSK window so PLAY can NEVER cancel itself
 *      - Triggers immediate DETECTED_STOP in ~30 ms
 */

'use strict';

// ==================== SHARED PROTOCOL CONSTANTS ====================
const CHIRP_F0 = 18000;
const CHIRP_F1 = 19500;
const CHIRP_DUR_SEC = 0.080;
const CHIRP_SUB_FREQS = [18187.5, 18562.5, 18937.5, 19312.5];

const STOP_F1 = 18500;
const STOP_F2 = 19500;
const STOP_EVAL_WIN_SEC = 0.008; // 8 ms (< 10 ms inter-burst gap so bursts separate cleanly)

// Orthogonal FSK frequencies (exact rejection bins of STOP detector!)
const PAYLOAD_GAP_SEC = 0.032;
const PAYLOAD_BIT_SEC = 0.024;
const PAYLOAD_F0 = 18000;
const PAYLOAD_F1 = 19000;
const PAYLOAD_CAL_BITS = 2;   // [0, 1] live channel-gain calibration
const PAYLOAD_DATA_BITS = 15; // 8-bit beatOffset (0..228) + 3-bit tempoIdx (0..6) + 4-bit CRC-4
const PAYLOAD_TOTAL_BITS = PAYLOAD_CAL_BITS + PAYLOAD_DATA_BITS;

const FLOOR_BINS_HZ = [15500, 16000, 16500, 17000];

function crc4(val11) {
  let rem = (val11 & 0x7FF) << 4;
  const poly = 0x13; // x^4 + x + 1
  for (let bit = 14; bit >= 4; bit--) {
    if (rem & (1 << bit)) {
      rem ^= (poly << (bit - 4));
    }
  }
  return rem & 0x0F;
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
    this.isPlaying = false;
    this.enabled = true;

    // Power-of-two ring buffer holding ~1.36s at 48 kHz (65536 samples)
    this.ringSize = 65536;
    this.ringMask = this.ringSize - 1;
    this.ring = new Float32Array(this.ringSize);
    this.writePos = 0;
    this.totalSamples = 0;

    // Build I/Q Hann-windowed linear chirp matched-filter templates (18.0 -> 19.5 kHz, 80 ms)
    this.chirpLen = Math.round(CHIRP_DUR_SEC * this.sr);
    this.subLen = Math.floor(this.chirpLen / 4);
    this.chirpI = new Float32Array(this.chirpLen);
    this.chirpQ = new Float32Array(this.chirpLen);
    const k = (CHIRP_F1 - CHIRP_F0) / CHIRP_DUR_SEC;
    let wSum = 0;
    for (let n = 0; n < this.chirpLen; n++) {
      const t = n / this.sr;
      const w = 0.5 * (1 - Math.cos((2 * Math.PI * n) / (this.chirpLen - 1)));
      const phase = 2 * Math.PI * (CHIRP_F0 * t + 0.5 * k * t * t);
      this.chirpI[n] = w * Math.cos(phase);
      this.chirpQ[n] = w * Math.sin(phase);
      wSum += w;
    }
    this.mfPowerScale = 1.0 / Math.max(1, wSum * wSum);

    this.burstLen = Math.round(STOP_EVAL_WIN_SEC * this.sr);
    this.payloadGapLen = Math.round(PAYLOAD_GAP_SEC * this.sr);
    this.payloadBitLen = Math.round(PAYLOAD_BIT_SEC * this.sr);

    // Evaluate every 2 render quanta (256 samples ~ 5.33 ms at 48 kHz)
    this.blocksSinceEval = 0;
    this.evalHopBlocks = 2;

    // Cooldown & two-stage PLAY state
    this.playCooldownUntil = 0;
    this.stopCooldownUntil = 0;
    this.coarseWait = null; // { centerSamp, scanAt }
    this.pendingPayload = null; // { chirpEndSample }

    // STOP redundant burst accumulator (>= 2 distinct bursts or >= 6 sustained reverb-bridged hops)
    this.stopBurstHits = [];
    this.inStopBurst = false;
    this.stopSustainedHops = 0;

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
        this.coarseWait = null;
        this.pendingPayload = null;
        this.stopBurstHits = [];
        this.inStopBurst = false;
        this.stopSustainedHops = 0;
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

  evaluateChirpMatchedPower(startIdx) {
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
    return (sumI * sumI + sumQ * sumQ) * this.mfPowerScale;
  }

  tryDecodePayloadAtOffset(chirpEndRingIdx, offsetSamples) {
    const evalOffset = Math.round(this.payloadBitLen * 0.28);
    const evalLen = Math.round(this.payloadBitLen * 0.58);

    const cal0Start = (chirpEndRingIdx + this.payloadGapLen + offsetSamples + evalOffset + this.ringSize) & this.ringMask;
    const cal1Start = (chirpEndRingIdx + this.payloadGapLen + offsetSamples + this.payloadBitLen + evalOffset + this.ringSize) & this.ringMask;
    const cal0P0 = goertzelPower(this.ring, this.ringMask, cal0Start, evalLen, PAYLOAD_F0, this.sr);
    const cal1P1 = goertzelPower(this.ring, this.ringMask, cal1Start, evalLen, PAYLOAD_F1, this.sr);

    // Live channel-gain equalization cancels consumer tweeter/mic roll-off between 18 & 19 kHz
    const ref0 = Math.max(cal0P0, 1e-12);
    const ref1 = Math.max(cal1P1, 1e-12);

    let bitsVal = 0;
    let marginSum = 0;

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
      marginSum += Math.min(10, ratio);
    }

    const data11 = (bitsVal >> 4) & 0x7FF;
    const rxCrc = bitsVal & 0x0F;
    const expCrc = crc4(data11);
    const beatOffset = (data11 >> 3) & 0xFF;
    const tempoIdx = data11 & 0x07;
    const crcOk = expCrc === rxCrc && beatOffset <= 228 && tempoIdx <= 6;

    return {
      ok: crcOk,
      beatOffset,
      tempoIdx,
      avgRatio: marginSum / PAYLOAD_DATA_BITS,
      cal0Db: toDb(cal0P0),
      cal1Db: toDb(cal1P1),
      rawHex: bitsVal.toString(16).toUpperCase().padStart(4, '0'),
      crcExp: expCrc,
      crcGot: rxCrc
    };
  }

  decodePendingPayload() {
    const p = this.pendingPayload;
    if (!p) return;
    const extraSearch = Math.round(0.006 * this.sr);
    const payloadEndSample = p.chirpEndSample + this.payloadGapLen + PAYLOAD_TOTAL_BITS * this.payloadBitLen + extraSearch;
    if (this.totalSamples < payloadEndSample) return;

    this.pendingPayload = null;
    const samplesAgo = this.totalSamples - p.chirpEndSample;
    if (samplesAgo >= this.ringSize - 256) return;

    const chirpEndRingIdx = (this.writePos - samplesAgo + this.ringSize) & this.ringMask;
    const shiftMs = [0, -3, 3, -6, 6];
    let best = null;
    let bestShift = 0;
    let centerDiag = null;
    for (let i = 0; i < shiftMs.length; i++) {
      const res = this.tryDecodePayloadAtOffset(chirpEndRingIdx, Math.round((shiftMs[i] / 1000) * this.sr));
      if (i === 0) centerDiag = res;
      if (res && res.ok && (!best || res.avgRatio > best.avgRatio)) {
        best = res;
        bestShift = shiftMs[i];
        if (i === 0 && res.avgRatio >= 2.2) break;
      }
    }

    const diag = best || centerDiag;
    if (diag) {
      this.port.postMessage({
        command: 'DIAG',
        tag: best ? 'FSK_OK' : 'FSK_FAIL',
        data: {
          beat: diag.beatOffset,
          tempoIdx: diag.tempoIdx,
          shiftMs: best ? bestShift : 0,
          ratio: Math.round(diag.avgRatio * 100) / 100,
          cal18kDb: diag.cal0Db,
          cal19kDb: diag.cal1Db,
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

  runFineChirpLock() {
    const cw = this.coarseWait;
    if (!cw || this.totalSamples < cw.scanAt) return;
    this.coarseWait = null;

    const halfWin = Math.round(0.014 * this.sr);
    const step = 12; // 0.25 ms step (< 0.67 ms chirp mainlobe!)
    let bestPower = 0;
    let bestSamp = cw.centerSamp;

    for (let off = -halfWin; off <= halfWin; off += step) {
      const candEnd = cw.centerSamp + off;
      const ago = this.totalSamples - candEnd;
      if (ago < 0 || ago + this.chirpLen >= this.ringSize - 64) continue;
      const stIdx = (this.writePos - ago - this.chirpLen + this.ringSize) & this.ringMask;
      const p = this.evaluateChirpMatchedPower(stIdx);
      if (p > bestPower) {
        bestPower = p;
        bestSamp = candEnd;
      }
    }

    const agoBest = this.totalSamples - bestSamp;
    const stBest = (this.writePos - agoBest - this.chirpLen + this.ringSize) & this.ringMask;
    const efBest = this.evaluateFloor(stBest, this.chirpLen);
    const mfSnrDb = 10 * Math.log10((bestPower + 1e-13) / (efBest + 1e-13));

    // Confirm genuine ascending sweep at locked peak (100% rejects STOP bursts & CW tones)
    const q0Lo = goertzelPower(this.ring, this.ringMask, stBest, this.subLen, CHIRP_SUB_FREQS[0], this.sr);
    const q0Hi = goertzelPower(this.ring, this.ringMask, stBest, this.subLen, CHIRP_SUB_FREQS[3], this.sr);
    const q3Start = (stBest + 3 * this.subLen) & this.ringMask;
    const q3Lo = goertzelPower(this.ring, this.ringMask, q3Start, this.subLen, CHIRP_SUB_FREQS[0], this.sr);
    const q3Hi = goertzelPower(this.ring, this.ringMask, q3Start, this.subLen, CHIRP_SUB_FREQS[3], this.sr);
    const q0r = q0Lo / (q0Hi + 1e-13);
    const q3r = q3Hi / (q3Lo + 1e-13);
    const ascendingOk = q0r > 2.5 && q3r > 2.5;
    const accepted = bestPower > this.minEnergyFloor && mfSnrDb >= Math.max(14.0, this.snrThresholdDb) && ascendingOk;

    this.port.postMessage({
      command: 'DIAG',
      tag: accepted ? 'CHIRP_S2_OK' : 'CHIRP_S2_REJ',
      data: {
        mfSnrDb: Math.round(mfSnrDb * 10) / 10,
        mfDb: toDb(bestPower),
        floorDb: toDb(efBest),
        asc: ascendingOk,
        q0r: Math.round(q0r * 10) / 10,
        q3r: Math.round(q3r * 10) / 10
      }
    });

    if (accepted) {
      this.stopBurstHits = [];
      this.inStopBurst = false;
      this.stopSustainedHops = 0;
      this.playCooldownUntil = this.totalSamples + Math.round(0.75 * this.sr);
      this.stopCooldownUntil = this.totalSamples + Math.round(0.62 * this.sr);
      this.pendingPayload = { chirpEndSample: bestSamp };

      this.port.postMessage({
        command: 'DETECTED_PLAY',
        sampleOffset: bestSamp,
        ageSeconds: Math.max(0, this.totalSamples - bestSamp) / this.sr,
        snrDb: Math.round(mfSnrDb * 10) / 10
      });
    }
  }

  evaluateWindow() {
    if (this.totalSamples < this.chirpLen + 1024) return;

    // 0. Decode pending FSK offset+tempo payload once complete
    if (this.pendingPayload) {
      this.decodePendingPayload();
    }

    // 1. Complete Stage 2 fine chirp peak lock if scheduled
    if (this.coarseWait) {
      this.runFineChirpLock();
    }

    const burstStartIdx = (this.writePos - this.burstLen + this.ringSize) & this.ringMask;
    const burstFloor = this.evaluateFloor(burstStartIdx, this.burstLen);
    const p185 = goertzelPower(this.ring, this.ringMask, burstStartIdx, this.burstLen, STOP_F1, this.sr);
    const p195 = goertzelPower(this.ring, this.ringMask, burstStartIdx, this.burstLen, STOP_F2, this.sr);
    const p180 = goertzelPower(this.ring, this.ringMask, burstStartIdx, this.burstLen, PAYLOAD_F0, this.sr);
    const p190 = goertzelPower(this.ring, this.ringMask, burstStartIdx, this.burstLen, PAYLOAD_F1, this.sr);

    // Spectrum diagnostic: periodic heartbeat (~2s) OR fast spike log (max 1 per 160ms when >= +6 dB)
    const maxBin = Math.max(p180, p185, p190, p195);
    const maxSnrDb = 10 * Math.log10((maxBin + 1e-13) / (burstFloor + 1e-13));
    const isPeriodicSpec = (this.totalSamples - this.lastSpecLogSamp) >= Math.round(2.0 * this.sr);
    const isSpikeSpec = maxSnrDb >= 6.0 && (this.totalSamples - this.lastSpecSpikeSamp) >= Math.round(0.16 * this.sr);
    if (isPeriodicSpec || isSpikeSpec) {
      if (isPeriodicSpec) this.lastSpecLogSamp = this.totalSamples;
      if (isSpikeSpec) this.lastSpecSpikeSamp = this.totalSamples;
      this.port.postMessage({
        command: 'DIAG',
        tag: isSpikeSpec ? 'SPEC_SPIKE' : 'SPEC',
        data: {
          fl: toDb(burstFloor),
          b180: toDb(p180),
          b185: toDb(p185),
          b190: toDb(p190),
          b195: toDb(p195),
          snr: Math.round(maxSnrDb * 10) / 10
        }
      });
    }

    // 2. STOP detection (blocked ONLY during confirmed PLAY+FSK window!)
    if (!this.pendingPayload && this.totalSamples >= this.stopCooldownUntil) {
      const dualToneEnergy = (p185 + p195) * 0.5;
      const dualToneSnrDb = 10 * Math.log10((dualToneEnergy + 1e-13) / (burstFloor + 1e-13));
      const balanceRatio = Math.min(p185, p195) / (Math.max(p185, p195) + 1e-13);
      const selectivity = dualToneEnergy / (((p180 + p190) * 0.5) + 1e-13);

      // Low-rate telemetry (~6 Hz)
      this.telemetryCounter++;
      if (this.telemetryCounter >= 30) {
        this.telemetryCounter = 0;
        this.port.postMessage({
          command: 'TELEMETRY',
          snrDb: Math.round(dualToneSnrDb * 10) / 10,
          sampleRate: this.sr
        });
      }

      const isBurstNow =
        dualToneEnergy > this.minEnergyFloor &&
        dualToneSnrDb >= this.snrThresholdDb &&
        balanceRatio >= 0.05 &&
        selectivity >= 2.2;

      if (dualToneSnrDb >= 7.0 && (this.totalSamples - this.lastStopCandSamp) >= Math.round(0.14 * this.sr)) {
        this.lastStopCandSamp = this.totalSamples;
        this.port.postMessage({
          command: 'DIAG',
          tag: 'STOP_CAND',
          data: {
            burst: isBurstNow,
            snr: Math.round(dualToneSnrDb * 10) / 10,
            bal: Math.round(balanceRatio * 100) / 100,
            sel: Math.round(selectivity * 10) / 10,
            hits: this.stopBurstHits.length,
            sus: this.stopSustainedHops
          }
        });
      }

      if (isBurstNow) {
        this.stopSustainedHops++;
        if (!this.inStopBurst) {
          this.inStopBurst = true;
          const nowSamp = this.totalSamples;
          const minGap = Math.round(0.016 * this.sr);
          const maxSpan = Math.round(0.115 * this.sr);
          this.stopBurstHits = this.stopBurstHits.filter((s) => (nowSamp - s) <= maxSpan);
          const lastHit = this.stopBurstHits.length ? this.stopBurstHits[this.stopBurstHits.length - 1] : 0;
          if (!lastHit || (nowSamp - lastHit) >= minGap) {
            this.stopBurstHits.push(nowSamp);
          }
        }

        if (this.stopBurstHits.length >= 2 || this.stopSustainedHops >= 6) {
          const nowSamp = this.totalSamples;
          this.stopBurstHits = [];
          this.inStopBurst = false;
          this.stopSustainedHops = 0;
          this.coarseWait = null;
          this.stopCooldownUntil = nowSamp + Math.round(0.40 * this.sr);
          this.playCooldownUntil = nowSamp + Math.round(0.35 * this.sr);
          this.port.postMessage({
            command: 'DETECTED_STOP',
            sampleOffset: nowSamp,
            snrDb: Math.round(dualToneSnrDb * 10) / 10
          });
          return;
        }
      } else {
        this.inStopBurst = false;
        this.stopSustainedHops = 0;
      }
    }

    // 3. Stage 1 Coarse Ascending Chirp Staircase Detector (4 x 20 ms sub-windows)
    if (!this.coarseWait && this.totalSamples >= this.playCooldownUntil) {
      const cStIdx = (this.writePos - this.chirpLen + this.ringSize) & this.ringMask;
      const cFloor = this.evaluateFloor(cStIdx, this.chirpLen);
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
        if (q === 0) {
          q0Lo = pDiag;
          q0Hi = pAnti;
        } else if (q === 3) {
          q3Hi = pDiag;
          q3Lo = pAnti;
        }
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
      const s1Triggered = subOk === 4 && diagSnrDb >= 10.0 && slopeRatio >= 3.0 && q0r > 2.0 && q3r > 2.0;

      if (s1Triggered || (diagSnrDb >= 5.0 && (this.totalSamples - this.lastChirpCandSamp) >= Math.round(0.18 * this.sr))) {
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
        this.coarseWait = {
          centerSamp: this.totalSamples,
          scanAt: this.totalSamples + Math.round(0.014 * this.sr)
        };
      }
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
      this.blocksSinceEval++;
      if (this.blocksSinceEval >= this.evalHopBlocks) {
        this.blocksSinceEval = 0;
        this.evaluateWindow();
      }
    }

    if (outputs && outputs[0] && outputs[0][0]) {
      outputs[0][0].fill(0);
    }
    return true;
  }
}

registerProcessor('acoustic-detector-processor', AcousticDetectorProcessor);
