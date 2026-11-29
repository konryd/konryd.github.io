(function (global) {
  'use strict';

  function scheduleMetronomeTick(ctx, time, isDownbeat, gainScale) {
    const scale = typeof gainScale === 'number' ? gainScale : 1;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(isDownbeat ? 1180 : 860, time);
    osc.frequency.exponentialRampToValueAtTime(isDownbeat ? 920 : 700, time + 0.028);

    const peak = (isDownbeat ? 0.13 : 0.085) * scale;
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(peak, time + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.036);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(time);
    osc.stop(time + 0.042);
  }

  function scheduleRhythmHit(ctx, time, isAccent) {
    const bodyOsc = ctx.createOscillator();
    const bodyFilter = ctx.createBiquadFilter();
    const bodyGain = ctx.createGain();

    bodyOsc.type = 'triangle';
    bodyOsc.frequency.setValueAtTime(isAccent ? 490 : 440, time);
    bodyOsc.frequency.exponentialRampToValueAtTime(220, time + 0.075);

    bodyFilter.type = 'bandpass';
    bodyFilter.frequency.setValueAtTime(620, time);
    bodyFilter.Q.setValueAtTime(1.4, time);

    const bodyPeak = isAccent ? 0.48 : 0.40;
    bodyGain.gain.setValueAtTime(0.0001, time);
    bodyGain.gain.linearRampToValueAtTime(bodyPeak, time + 0.004);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.09);

    bodyOsc.connect(bodyFilter);
    bodyFilter.connect(bodyGain);
    bodyGain.connect(ctx.destination);

    bodyOsc.start(time);
    bodyOsc.stop(time + 0.098);

    const snapOsc = ctx.createOscillator();
    const snapGain = ctx.createGain();
    snapOsc.type = 'square';
    snapOsc.frequency.setValueAtTime(1550, time);
    snapOsc.frequency.exponentialRampToValueAtTime(520, time + 0.02);

    snapGain.gain.setValueAtTime(0.0001, time);
    snapGain.gain.linearRampToValueAtTime(0.18, time + 0.002);
    snapGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.024);

    snapOsc.connect(snapGain);
    snapGain.connect(ctx.destination);

    snapOsc.start(time);
    snapOsc.stop(time + 0.03);
  }

  function createPlayer(options) {
    const score = options.score;
    let tempo = options.tempo || score.tempo || 40;
    const baseTempo = options.baseTempo || tempo;

    // Support one or multiple synchronized audio tracks with independent GainNode volumes
    const audioTracks = Array.isArray(options.audioTracks)
      ? options.audioTracks.filter((t) => t && t.buffer)
      : (options.audioBuffer
          ? [{ buffer: options.audioBuffer, gain: 0.95, startBeatOffset: 0, bufferOffsetBeats: 0 }]
          : []);

    const hasAudio = audioTracks.length > 0;
    const playRhythmHits = options.playRhythmHits !== undefined ? options.playRhythmHits : !hasAudio;
    const onProgress = options.onProgress || function () {};
    const onStateChange = options.onStateChange || function () {};
    const onComplete = options.onComplete || function () {};

    let beatsPerSec = tempo / 60;
    const baseBeatsPerSec = baseTempo / 60;
    const totalBeats = score.totalBeats;
    const countInBeats = score.countInMeasures * score.beatsPerMeasure;

    const metronomeBeats = [];
    for (let b = 0; b < totalBeats; b += 1) {
      metronomeBeats.push({
        beat: b,
        isDownbeat: (b % score.beatsPerMeasure) === 0,
        isCountIn: b < countInBeats
      });
    }

    const noteEvents = [];
    if (playRhythmHits) {
      score.measures.forEach((m) => {
        if (m.isCountIn) return;
        m.notes.forEach((n) => {
          if (n.isRest) return;
          if (n.ties && n.ties.includes('stop')) return;
          const isOnBeat = Math.abs(n.offsetBeats - Math.round(n.offsetBeats)) < 0.001;
          noteEvents.push({
            beat: n.startBeat,
            isAccent: isOnBeat && n.offsetBeats === 0
          });
        });
      });
    }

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

        const gainNode = ctx.createGain();
        gainNode.gain.value = typeof track.gain === 'number' ? track.gain : 0.95;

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
        const evTime = startAudioTime + ev.beat / beatsPerSec;
        if (evTime > horizonTime) break;
        if (evTime >= ctx.currentTime - 0.03) {
          const gainScale = (hasAudio && !ev.isCountIn) ? 0.50 : 1.0;
          scheduleMetronomeTick(ctx, Math.max(ctx.currentTime, evTime), ev.isDownbeat, gainScale);
        }
        nextMetroIdx += 1;
      }

      while (nextNoteIdx < noteEvents.length) {
        const ev = noteEvents[nextNoteIdx];
        const evTime = startAudioTime + ev.beat / beatsPerSec;
        if (evTime > horizonTime) break;
        if (evTime >= ctx.currentTime - 0.03) {
          scheduleRhythmHit(ctx, Math.max(ctx.currentTime, evTime), ev.isAccent);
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

    function setTempo(newTempo) {
      if (!newTempo || newTempo <= 0 || newTempo === tempo) return;
      const ctx = global.ChoirAudio.getContext();
      if (isPlaying && ctx) {
        const currentBeat = getCurrentBeat(ctx);
        tempo = newTempo;
        beatsPerSec = tempo / 60;
        startAudioTime = ctx.currentTime - currentBeat / beatsPerSec;
        if (hasAudio) {
          startAudioTracksFromBeat(ctx, currentBeat);
        }
      } else {
        tempo = newTempo;
        beatsPerSec = tempo / 60;
      }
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
      destroy,
      isPlaying: () => isPlaying,
      getTempo: () => tempo,
      getTotalBeats: () => totalBeats,
      getCurrentBeat: () => getCurrentBeat(global.ChoirAudio.getContext())
    };
  }

  global.ChoirRhythmPlayer = {
    createPlayer
  };
})(window);
