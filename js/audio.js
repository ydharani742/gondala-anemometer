(function (global) {
  "use strict";

  global.GondolaApp = global.GondolaApp || {};

  const STORAGE_KEY = "gondola_anemometer_sound_v1";

  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  function loadMutedPref() {
    try {
      return global.localStorage.getItem(STORAGE_KEY) === "muted";
    } catch (_) {
      return false;
    }
  }

  function saveMutedPref(muted) {
    try {
      global.localStorage.setItem(STORAGE_KEY, muted ? "muted" : "on");
    } catch (_) {
      // Ignore storage restrictions cleanly.
    }
  }

  function createNoiseBuffer(ctx, durationSec) {
    const sampleRate = ctx.sampleRate || 44100;
    const length = Math.max(1, Math.floor(sampleRate * durationSec));
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);

    // Soft pink-ish filtered noise sounds far smoother than harsh white noise.
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = clamp((b0 + b1 + b2 + white * 0.08) * 1.9, -1, 1);
    }
    return buffer;
  }

  function createAudioController() {
    const AudioCtx = global.AudioContext || global.webkitAudioContext;
    let ctx = null;
    let masterGain = null;
    let windFilter = null;
    let windGain = null;
    let whistleOsc = null;
    let whistleGain = null;
    let noiseBuffer = null;
    let initialized = false;
    let muted = loadMutedPref();
    let lastTickMs = 0;
    let lastThudMs = 0;

    function ensureInit() {
      if (initialized || !AudioCtx) return initialized;
      try {
        ctx = new AudioCtx();
        noiseBuffer = createNoiseBuffer(ctx, 3.0);

        masterGain = ctx.createGain();
        masterGain.gain.value = muted ? 0 : 0.72;
        masterGain.connect(ctx.destination);

        // Continuous alpine wind bed (looped pink-ish noise through bandpass).
        const windSource = ctx.createBufferSource();
        windSource.buffer = noiseBuffer;
        windSource.loop = true;

        windFilter = ctx.createBiquadFilter();
        windFilter.type = "bandpass";
        windFilter.frequency.value = 320;
        windFilter.Q.value = 1.6;

        windGain = ctx.createGain();
        windGain.gain.value = 0;

        windSource.connect(windFilter);
        windFilter.connect(windGain);
        windGain.connect(masterGain);
        windSource.start();

        // Subtle high-altitude whistle harmonic that fades in during strong gusts.
        whistleOsc = ctx.createOscillator();
        whistleOsc.type = "sine";
        whistleOsc.frequency.value = 540;

        whistleGain = ctx.createGain();
        whistleGain.gain.value = 0;

        whistleOsc.connect(whistleGain);
        whistleGain.connect(masterGain);
        whistleOsc.start();

        initialized = true;
      } catch (_) {
        initialized = false;
      }
      return initialized;
    }

    function unlock() {
      if (!ensureInit()) return;
      if (ctx.state === "suspended") {
        ctx.resume().catch(() => {});
      }
    }

    function isMuted() {
      return muted;
    }

    function setMuted(nextMuted) {
      muted = Boolean(nextMuted);
      saveMutedPref(muted);
      if (masterGain && ctx) {
        masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, ctx.currentTime, 0.05);
      }
      return muted;
    }

    function toggleMute() {
      unlock();
      return setMuted(!muted);
    }

    /**
     * Smoothly modulate the continuous alpine wind bed and gust whistle.
     */
    function updateWindBed(ambientSpeed, crosswindForce, active) {
      if (!initialized || !ctx || !windGain || !windFilter) return;
      const now = ctx.currentTime;

      if (!active || muted || ctx.state !== "running") {
        windGain.gain.setTargetAtTime(0, now, 0.14);
        whistleGain.gain.setTargetAtTime(0, now, 0.12);
        return;
      }

      const normWind = clamp((ambientSpeed || 0) / 58, 0, 1);
      const cw = clamp(crosswindForce || 0, 0, 1);

      const targetFreq = 190 + normWind * 580 + cw * 160;
      const targetVol = 0.045 + normWind * 0.14 + cw * 0.05;
      windFilter.frequency.setTargetAtTime(targetFreq, now, 0.15);
      windGain.gain.setTargetAtTime(targetVol, now, 0.15);

      // Gentle whistling tone emerges only during strong crosswinds / gales.
      const whistleVol = normWind > 0.48 ? (normWind - 0.48) * 0.038 * (0.4 + 0.6 * cw) : 0;
      const whistleFreq = 460 + normWind * 360 + cw * 90;
      whistleOsc.frequency.setTargetAtTime(whistleFreq, now, 0.2);
      whistleGain.gain.setTargetAtTime(whistleVol, now, 0.18);
    }

    function playRotorTick(tiltDeg) {
      if (!initialized || muted || ctx.state !== "running") return;
      const nowMs = performance.now();
      if (nowMs - lastTickMs < 65) return;
      lastTickMs = nowMs;

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const norm = clamp(((tiltDeg || 0) + 60) / 120, 0, 1);

      osc.type = "triangle";
      osc.frequency.setValueAtTime(340 + norm * 160, now);
      osc.frequency.exponentialRampToValueAtTime(190, now + 0.045);

      gain.gain.setValueAtTime(0.055, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.055);
    }

    function playLimitThud(isLocked) {
      if (!initialized || muted || ctx.state !== "running") return;
      const nowMs = performance.now();
      if (nowMs - lastThudMs < 140) return;
      lastThudMs = nowMs;

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = isLocked ? "sawtooth" : "sine";
      osc.frequency.setValueAtTime(isLocked ? 145 : 185, now);
      osc.frequency.exponentialRampToValueAtTime(isLocked ? 72 : 95, now + 0.11);

      gain.gain.setValueAtTime(isLocked ? 0.09 : 0.075, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.13);
    }

    function playWaterSurge() {
      if (!initialized || muted || !noiseBuffer || ctx.state !== "running") return;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(180, now);
      filter.frequency.exponentialRampToValueAtTime(920, now + 0.25);
      filter.frequency.exponentialRampToValueAtTime(210, now + 0.9);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.28, now + 0.18);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.95);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(masterGain);
      src.start(now);
      src.stop(now + 1.0);
    }

    function playEqualizedChime() {
      if (!initialized || muted || ctx.state !== "running") return;
      const now = ctx.currentTime;
      const notes = [523.25, 659.25, 783.99]; // C5 -> E5 -> G5

      notes.forEach((freq, i) => {
        const start = now + i * 0.075;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, start);

        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(0.11, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.42);

        osc.connect(gain);
        gain.connect(masterGain);
        osc.start(start);
        osc.stop(start + 0.45);
      });
    }

    function playVictoryFanfare() {
      if (!initialized || muted || ctx.state !== "running") return;
      const now = ctx.currentTime;
      const chord = [523.25, 659.25, 783.99, 1046.5];

      chord.forEach((freq, i) => {
        const start = now + i * 0.095;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = i === chord.length - 1 ? "triangle" : "sine";
        osc.frequency.setValueAtTime(freq, start);

        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(0.12, start + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.9);

        osc.connect(gain);
        gain.connect(masterGain);
        osc.start(start);
        osc.stop(start + 0.95);
      });
    }

    function playFailureTone() {
      if (!initialized || muted || ctx.state !== "running") return;
      const now = ctx.currentTime;
      const notes = [293.66, 246.94, 196.0]; // D4 -> B3 -> G3

      notes.forEach((freq, i) => {
        const start = now + i * 0.14;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, start);

        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(0.11, start + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.45);

        osc.connect(gain);
        gain.connect(masterGain);
        osc.start(start);
        osc.stop(start + 0.48);
      });
    }

    return {
      unlock,
      isMuted,
      setMuted,
      toggleMute,
      updateWindBed,
      playRotorTick,
      playLimitThud,
      playWaterSurge,
      playEqualizedChime,
      playVictoryFanfare,
      playFailureTone,
    };
  }

  global.GondolaApp.createAudioController = createAudioController;
})(window);
