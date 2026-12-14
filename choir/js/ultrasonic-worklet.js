/* global AudioWorkletProcessor, registerProcessor, sampleRate, currentFrame */
/**
 * Near-Ultrasonic Acoustic Sync AudioWorkletProcessor
 *
 * Implements the off-main-thread DSP pipeline:
 *  - 128-sample render quantum circular ring buffer
 *  - Phase-invariant I/Q matched filter for 80 ms Hann-windowed 18.0 -> 19.5 kHz PLAY chirp
 *  - Multi-bin Goertzel spectral energy evaluation:
 *      Target band:    18.0, 18.5, 19.0, 19.5 kHz
 *      Reference band: 15.5, 16.0, 16.5, 17.0 kHz
 *      SNR gate:       10 * log10(E_target / E_floor) >= threshold (default 12 dB)
 *  - Optional 14-bit FSK payload decoder right after PLAY chirp (18.2 / 19.2 kHz, CRC-4)
 *    encoding start measure (0..112) and tempo index (0..6)
 *  - Redundant 3-burst STOP detector (18.5 + 19.5 kHz, 15 ms bursts, 10 ms gaps):
 *    triggers immediate DETECTED_STOP once >= 2 bursts pass the SNR gate (< 45 ms latency)
 */

'use strict';

// ==================== SHARED PROTOCOL CONSTANTS ====================
const CHIRP_F0 = 18000;
const CHIRP_F1 = 19500;
const CHIRP_DUR_SEC = 0.080;

const STOP_F1 = 18500;
const STOP_F2 = 19500;
const STOP_BURST_SEC = 0.015;

const PAYLOAD_GAP_SEC = 0.020;
const PAYLOAD_BIT_SEC = 0.024;
const PAYLOAD_F0 = 18200;
const PAYLOAD_F1 = 19200;
const PAYLOAD_BITS = 14; // 7-bit measure (0..112) + 3-bit tempoIdx (0..6) + 4-bit CRC-4

const TARGET_BINS_HZ = [18000, 18500, 19000, 19500];
const FLOOR_BINS_HZ = [15500, 16000, 16500, 17000];

function crc4(val10) {
  let rem = (val10 & 0x3FF) << 4;
  const poly = 0x13; // x^4 + x + 1
  for (let bit = 13; bit >= 4; bit--) {
    if (rem & (1 << bit)) {
      rem ^= (poly << (bit - 4));
    }
  }
  return rem & 0x0F;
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
    this.minEnergyFloor = 1e-10;
    this.isPlaying = false;
    this.enabled = true;

    // Power-of-two ring buffer holding ~0.7s of audio at 48 kHz (32768 samples)
    this.ringSize = 32768;
    this.ringMask = this.ringSize - 1;
    this.ring = new Float32Array(this.ringSize);
    this.writePos = 0;
    this.totalSamples = 0;

    // Build I/Q Hann-windowed linear chirp matched-filter templates (decimated step = 1)
    this.chirpLen = Math.round(CHIRP_DUR_SEC * this.sr);
    this.chirpI = new Float32Array(this.chirpLen);
    this.chirpQ = new Float32Array(this.chirpLen);
    const k = (CHIRP_F1 - CHIRP_F0) / CHIRP_DUR_SEC;
    let templateNormSq = 0;
    for (let n = 0; n < this.chirpLen; n++) {
      const t = n / this.sr;
      const w = 0.5 * (1 - Math.cos((2 * Math.PI * n) / (this.chirpLen - 1)));
      const phase = 2 * Math.PI * (CHIRP_F0 * t + 0.5 * k * t * t);
      const ci = w * Math.cos(phase);
      const sq = w * Math.sin(phase);
      this.chirpI[n] = ci;
      this.chirpQ[n] = sq;
      templateNormSq += w * w;
    }
    // Normalize so matched filter output matches RMS amplitude scale
    this.templateScale = 2.0 / Math.max(1, templateNormSq);

    // Goertzel window for STOP 15 ms burst & SNR evaluation
    this.burstLen = Math.round(STOP_BURST_SEC * this.sr);
    this.payloadGapLen = Math.round(PAYLOAD_GAP_SEC * this.sr);
    this.payloadBitLen = Math.round(PAYLOAD_BIT_SEC * this.sr);

    // Evaluation hop: evaluate every 2 render quanta (256 samples ~ 5.3 ms at 48 kHz)
    this.blocksSinceEval = 0;
    this.evalHopBlocks = 2;

    // Peak-tracking state for exact chirp arrival sample
    this.playCooldownUntil = 0;
    this.stopCooldownUntil = 0;
    this.peakActive = false;
    this.peakScore = 0;
    this.peakSnrDb = 0;
    this.peakSample = 0;
    this.peakHoldCount = 0;

    // Optional post-chirp FSK payload capture
    this.pendingPayload = null;

    // STOP redundant burst accumulator (needs >= 2 distinct bursts within 95 ms)
    this.stopBurstHits = [];
    this.inStopBurst = false;

    // Low-rate telemetry to UI (~6 Hz)
    this.telemetryCounter = 0;

    this.port.onmessage = (event) => {
      const msg = event.data;
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'SET_STATE') {
        if (typeof msg.isPlaying === 'boolean') this.isPlaying = msg.isPlaying;
        if (typeof msg.enabled === 'boolean') this.enabled = msg.enabled;
        if (typeof msg.snrThresholdDb === 'number') this.snrThresholdDb = msg.snrThresholdDb;
      } else if (msg.type === 'RESET') {
        this.peakActive = false;
        this.pendingPayload = null;
        this.stopBurstHits = [];
        this.inStopBurst = false;
      }
    };
  }

  evaluateSnr(startIdx, length) {
    let eTarget = 0;
    for (let i = 0; i < TARGET_BINS_HZ.length; i++) {
      eTarget += goertzelPower(this.ring, this.ringMask, startIdx, length, TARGET_BINS_HZ[i], this.sr);
    }
    eTarget /= TARGET_BINS_HZ.length;

    let eFloor = 0;
    for (let i = 0; i < FLOOR_BINS_HZ.length; i++) {
      eFloor += goertzelPower(this.ring, this.ringMask, startIdx, length, FLOOR_BINS_HZ[i], this.sr);
    }
    eFloor /= FLOOR_BINS_HZ.length;

    const snrDb = 10 * Math.log10((eTarget + 1e-12) / (eFloor + 1e-12));
    return { eTarget, eFloor, snrDb };
  }

  evaluateChirpCorrelation(startIdx) {
    let sumI = 0;
    let sumQ = 0;
    let sigEnergy = 0;
    const ring = this.ring;
    const mask = this.ringMask;
    const cI = this.chirpI;
    const cQ = this.chirpQ;
    const len = this.chirpLen;

    // Stride-2 correlation cuts CPU by 50% while preserving full 18–19.5 kHz matched-filter response
    // (at 48 kHz, stride-1 is safest against aliasing 19.5 kHz, so keep stride-1 — 3840 ops per 5.3 ms
    // is < 1% CPU on mobile!)
    for (let n = 0; n < len; n++) {
      const s = ring[(startIdx + n) & mask];
      sumI += s * cI[n];
      sumQ += s * cQ[n];
      sigEnergy += s * s;
    }

    const corrMagSq = (sumI * sumI + sumQ * sumQ) * this.templateScale;
    const rmsEnergy = sigEnergy / len;
    // Normalized matched-filter concentration ratio in [0, 1+]: high ONLY for matching 18->19.5 kHz sweep
    const normScore = rmsEnergy > 1e-11 ? (corrMagSq / Math.max(1e-11, sigEnergy)) : 0;
    return { corrMag: Math.sqrt(Math.max(0, corrMagSq)), rmsEnergy, normScore };
  }

  decodePendingPayload() {
    const p = this.pendingPayload;
    if (!p) return;
    const payloadEndSample = p.chirpEndSample + this.payloadGapLen + PAYLOAD_BITS * this.payloadBitLen;
    if (this.totalSamples < payloadEndSample + 64) return;

    this.pendingPayload = null;
    const samplesAgo = this.totalSamples - p.chirpEndSample;
    if (samplesAgo >= this.ringSize - 256) return;

    const chirpEndRingIdx = (this.writePos - samplesAgo + this.ringSize) & this.ringMask;
    let bitsVal = 0;
    let confidenceSum = 0;

    for (let b = 0; b < PAYLOAD_BITS; b++) {
      // Evaluate inner 70% of each 24 ms symbol to dodge inter-symbol multipath smear
      const bitStart = (chirpEndRingIdx + this.payloadGapLen + b * this.payloadBitLen + Math.round(this.payloadBitLen * 0.15)) & this.ringMask;
      const evalLen = Math.round(this.payloadBitLen * 0.70);
      const p0 = goertzelPower(this.ring, this.ringMask, bitStart, evalLen, PAYLOAD_F0, this.sr);
      const p1 = goertzelPower(this.ring, this.ringMask, bitStart, evalLen, PAYLOAD_F1, this.sr);
      const bit = p1 > p0 ? 1 : 0;
      bitsVal = (bitsVal << 1) | bit;
      const ratio = Math.max(p0, p1) / (Math.min(p0, p1) + 1e-12);
      confidenceSum += Math.min(10, ratio);
    }

    const data10 = (bitsVal >> 4) & 0x3FF;
    const rxCrc = bitsVal & 0x0F;
    if (crc4(data10) === rxCrc) {
      const measureIdx = (data10 >> 3) & 0x7F;
      const tempoIdx = data10 & 0x07;
      if (measureIdx <= 112 && tempoIdx <= 6) {
        this.port.postMessage({
          command: 'PLAY_PAYLOAD',
          measureIdx,
          tempoIdx,
          chirpEndSample: p.chirpEndSample,
          avgRatio: confidenceSum / PAYLOAD_BITS
        });
      }
    }
  }

  evaluateWindow() {
    if (this.totalSamples < this.chirpLen + 256) return;

    // Check if an earlier PLAY chirp's FSK payload is now complete
    if (this.pendingPayload) {
      this.decodePendingPayload();
    }

    const burstStartIdx = (this.writePos - this.burstLen + this.ringSize) & this.ringMask;
    const burstSnr = this.evaluateSnr(burstStartIdx, this.burstLen);

    // Emit lightweight telemetry every ~160 ms
    this.telemetryCounter++;
    if (this.telemetryCounter >= 30) {
      this.telemetryCounter = 0;
      this.port.postMessage({
        command: 'TELEMETRY',
        snrDb: Math.round(burstSnr.snrDb * 10) / 10,
        eTarget: burstSnr.eTarget,
        sampleRate: this.sr
      });
    }

    // 1. STOP detection (redundant 3x 15ms dual-tone 18.5 + 19.5 kHz FSK bursts, >= 2 hits)
    if (this.totalSamples >= this.stopCooldownUntil) {
      const p185 = goertzelPower(this.ring, this.ringMask, burstStartIdx, this.burstLen, STOP_F1, this.sr);
      const p195 = goertzelPower(this.ring, this.ringMask, burstStartIdx, this.burstLen, STOP_F2, this.sr);
      const p180 = goertzelPower(this.ring, this.ringMask, burstStartIdx, this.burstLen, CHIRP_F0, this.sr);
      const p190 = goertzelPower(this.ring, this.ringMask, burstStartIdx, this.burstLen, 19000, this.sr);

      const dualToneEnergy = (p185 + p195) * 0.5;
      const dualToneSnrDb = 10 * Math.log10((dualToneEnergy + 1e-12) / (burstSnr.eFloor + 1e-12));
      // Require BOTH 18.5 & 19.5 kHz present (within 10 dB of each other) and dominant over 18.0/19.0 kHz
      const balanceRatio = Math.min(p185, p195) / (Math.max(p185, p195) + 1e-12);
      const selectivity = dualToneEnergy / (((p180 + p190) * 0.5) + 1e-12);

      const isBurstNow =
        dualToneEnergy > this.minEnergyFloor &&
        dualToneSnrDb >= this.snrThresholdDb &&
        balanceRatio >= 0.14 &&
        selectivity >= 2.2;

      if (isBurstNow && !this.inStopBurst) {
        this.inStopBurst = true;
        const nowSamp = this.totalSamples;
        const minGap = Math.round(0.016 * this.sr);
        const maxSpan = Math.round(0.115 * this.sr);
        // Prune stale hits older than 115 ms
        this.stopBurstHits = this.stopBurstHits.filter((s) => (nowSamp - s) <= maxSpan);
        const lastHit = this.stopBurstHits.length ? this.stopBurstHits[this.stopBurstHits.length - 1] : 0;
        if (!lastHit || (nowSamp - lastHit) >= minGap) {
          this.stopBurstHits.push(nowSamp);
        }

        if (this.stopBurstHits.length >= 2) {
          this.stopBurstHits = [];
          this.inStopBurst = false;
          this.peakActive = false;
          this.pendingPayload = null;
          this.stopCooldownUntil = nowSamp + Math.round(0.40 * this.sr);
          this.playCooldownUntil = nowSamp + Math.round(0.35 * this.sr);
          this.port.postMessage({
            command: 'DETECTED_STOP',
            sampleOffset: nowSamp,
            snrDb: Math.round(dualToneSnrDb * 10) / 10
          });
          return;
        }
      } else if (!isBurstNow) {
        this.inStopBurst = false;
      }
    }

    // 2. PLAY chirp detection (80 ms Hann-windowed 18.0 -> 19.5 kHz linear sweep matched filter)
    if (this.totalSamples < this.playCooldownUntil) return;

    const chirpStartIdx = (this.writePos - this.chirpLen + this.ringSize) & this.ringMask;
    const chirpSnr = this.evaluateSnr(chirpStartIdx, this.chirpLen);

    if (chirpSnr.eTarget > this.minEnergyFloor && chirpSnr.snrDb >= this.snrThresholdDb) {
      const mf = this.evaluateChirpCorrelation(chirpStartIdx);
      // True linear chirp yields very strong matched-filter concentration; random noise yields ~0.002
      if (mf.corrMag > 0.0005 && mf.normScore >= 0.065) {
        if (!this.peakActive || mf.corrMag > this.peakScore) {
          this.peakActive = true;
          this.peakScore = mf.corrMag;
          this.peakSnrDb = chirpSnr.snrDb;
          this.peakSample = this.totalSamples;
          this.peakHoldCount = 0;
        } else {
          this.peakHoldCount++;
        }
      } else if (this.peakActive) {
        this.peakHoldCount++;
      }
    } else if (this.peakActive) {
      this.peakHoldCount++;
    }

    // Commit peak as soon as correlation turns downward (2 hops ~ 10.6 ms confirmation)
    if (this.peakActive && this.peakHoldCount >= 2) {
      const peakSample = this.peakSample;
      const peakSnrDb = this.peakSnrDb;
      const peakScore = this.peakScore;
      const ageSamples = Math.max(0, this.totalSamples - peakSample);
      this.peakActive = false;
      this.peakScore = 0;
      this.peakHoldCount = 0;
      this.playCooldownUntil = this.totalSamples + Math.round(0.65 * this.sr);
      this.pendingPayload = { chirpEndSample: peakSample };

      this.port.postMessage({
        command: 'DETECTED_PLAY',
        sampleOffset: peakSample,
        ageSeconds: ageSamples / this.sr,
        snrDb: Math.round(peakSnrDb * 10) / 10,
        corrMag: Math.round(peakScore * 10000) / 10000
      });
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

    // Output silence so connecting to destination (needed by some browsers to clock worklet) stays muted
    if (outputs && outputs[0] && outputs[0][0]) {
      outputs[0][0].fill(0);
    }
    return true;
  }
}

registerProcessor('acoustic-detector-processor', AcousticDetectorProcessor);
