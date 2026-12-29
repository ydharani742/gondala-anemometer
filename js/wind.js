(function (global) {
  "use strict";

  global.GondolaApp = global.GondolaApp || {};

  const { CONFIG, rotors: rotorsApi } = global.GondolaApp;

  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  function getWindZone(speed) {
    if (speed < CONFIG.WIND_GAUGE.safeMax) return "safe";
    if (speed <= CONFIG.WIND_GAUGE.cautionMax) return "caution";
    return "gale";
  }

  function getLevelTolerance(appState) {
    const level = CONFIG.LEVELS.find((l) => l.id === appState.selectedLevelId) || CONFIG.LEVELS[0];
    return (level && level.equalizeTolerance) || CONFIG.EQUALIZATION.defaultTolerance;
  }

  /**
   * Compute a smooth, predictable crosswind force scaled to level difficulty.
   * Uses a repeatable cycle so players can anticipate Calm -> Building ->
   * Gust Peak -> Easing phases as the cable gradually shifts.
   */
  function computeCrosswindForce(level, t) {
    const profiles = CONFIG.CROSSWIND_PROFILES || {};
    const profile = profiles[level.difficulty] || profiles.Easy || {
      intensity: 0.25,
      cyclePeriodSec: 16,
      baseAmpX: 1.2,
      baseAmpY: 3.2,
      baseFreq: 0.72,
    };

    const period = profile.cyclePeriodSec || 14;
    const cyclePhase = (((t % period) + period) % period) / period; // 0..1
    const rad = cyclePhase * Math.PI * 2;

    // Predictable envelope (0.35..1.0) so cables always breathe smoothly.
    const envelope = 0.675 - 0.325 * Math.cos(rad);
    const derivative = Math.sin(rad); // >0 building, <0 easing
    const force = clamp(envelope * profile.intensity, 0, 1);

    // Direction oscillates gently over two full gust cycles.
    const dirSign = Math.sin(rad * 0.5);
    const phaseLabel =
      envelope < 0.45
        ? "Calm"
        : envelope > 0.88
          ? "Gust Peak"
          : derivative >= 0
            ? "Building"
            : "Easing";

    const rawAmpX = Math.max(level.cableSwayAmpX || 0, profile.baseAmpX);
    const rawAmpY = Math.max(level.cableSwayAmpY || 0, profile.baseAmpY);
    const rawFreq = Math.max(level.cableSwayFreq || 0, profile.baseFreq);

    return {
      force,
      envelope,
      intensity: profile.intensity,
      cyclePhase,
      cyclePeriodSec: period,
      phaseLabel,
      dirSign,
      targetAmpX: rawAmpX * envelope,
      targetAmpY: rawAmpY * envelope,
      targetFreq: rawFreq,
    };
  }

  /**
   * Compute ambient alpine wind conditions (speed + direction) at time `t`
   * for the active level before rotor-angle capture efficiency is applied.
   */
  function sampleAmbientWind(level, t) {
    const wave =
      Math.sin(t * 0.65) * level.windAmp +
      Math.pow(Math.max(0, Math.sin(t * 0.42 + 1.1)), 2) * level.windGustAmp;
    const ambientSpeed = clamp(
      level.windBase + wave,
      CONFIG.WIND_GAUGE.min,
      CONFIG.WIND_GAUGE.max
    );
    const dirAmp = level.windDirAmp || 14;
    const ambientDirection = Math.sin(t * 0.35 + 0.4) * dirAmp + Math.sin(t * 0.85) * (dirAmp * 0.25);

    return {
      speed: ambientSpeed,
      direction: ambientDirection,
    };
  }

  /**
   * Check whether wind-speed readings across all towers fall within tolerance.
   */
  function evaluateEqualization(appState, avgMeasured) {
    const rotors = appState.rotors || [];
    const tolerance = getLevelTolerance(appState);
    const { nearFactor, minAvgReading } = CONFIG.EQUALIZATION;

    if (!rotors.length) {
      return {
        minReading: 0,
        maxReading: 0,
        spread: 0,
        tolerance,
        status: "unbalanced",
        isEqualized: false,
      };
    }

    let minReading = Infinity;
    let maxReading = -Infinity;
    for (const rotor of rotors) {
      const value = rotor.measuredWind || 0;
      if (value < minReading) minReading = value;
      if (value > maxReading) maxReading = value;
      rotor.deviation = value - avgMeasured;
    }

    const spread = Math.max(0, maxReading - minReading);
    const isEqualized = spread <= tolerance && avgMeasured >= minAvgReading;
    const status = isEqualized
      ? "equalized"
      : spread <= tolerance * nearFactor && avgMeasured >= minAvgReading
        ? "near"
        : "unbalanced";

    return {
      minReading,
      maxReading,
      spread,
      tolerance,
      status,
      isEqualized,
    };
  }

  /**
   * Recalculate every tower rotor's wind-speed reading, the composite
   * anemometer gauge reading, and equalization status across all towers.
   * Safe to invoke immediately whenever a rotor angle changes (even if paused).
   */
  function recalculateReadings(appState) {
    const level =
      CONFIG.LEVELS.find((l) => l.id === appState.selectedLevelId) || CONFIG.LEVELS[0];
    const towers =
      level && Array.isArray(level.towers) && level.towers.length
        ? level.towers
        : CONFIG.TRAMWAY.towers;
    const rotors = appState.rotors || [];
    const ambientSpeed = appState.wind.ambientSpeed;
    const ambientDirection = appState.wind.direction;

    let measuredSum = 0;
    let ambientSum = 0;
    let count = 0;

    for (let i = 0; i < rotors.length; i += 1) {
      const rotor = rotors[i];
      const towerDef = towers[i] || rotor || {};
      const elevationFactor = rotor.windFactor || towerDef.windFactor || 1;
      const dirOffset = rotor.dirOffset !== undefined ? rotor.dirOffset : (towerDef.dirOffset || 0);

      const localWind = clamp(
        ambientSpeed * elevationFactor,
        CONFIG.WIND_GAUGE.min,
        CONFIG.WIND_GAUGE.max
      );
      const localDir = ambientDirection + dirOffset;
      const efficiency = rotorsApi.getRotorEfficiency(rotor.tiltAngle, localDir);
      const measuredWind = localWind * efficiency;

      rotor.localWind = localWind;
      rotor.localDirection = localDir;
      rotor.efficiency = efficiency;
      rotor.measuredWind = measuredWind;

      measuredSum += measuredWind;
      ambientSum += localWind;
      count += 1;
    }

    const avgMeasured = count > 0 ? measuredSum / count : ambientSpeed;
    const avgAmbient = count > 0 ? ambientSum / count : ambientSpeed;

    appState.wind.speed = avgMeasured;
    appState.wind.zone = getWindZone(avgMeasured);
    appState.wind.accuracy =
      avgAmbient > 0.1 ? Math.round(clamp((avgMeasured / avgAmbient) * 100, 0, 100)) : 100;

    if (avgMeasured > appState.wind.gustPeak) {
      appState.wind.gustPeak = avgMeasured;
    }

    const eq = evaluateEqualization(appState, avgMeasured);
    const prevHold = appState.equalization ? appState.equalization.holdTime : 0;
    const prevGoal = appState.equalization ? appState.equalization.holdGoal : 3.0;
    appState.equalization = {
      ...eq,
      holdTime: eq.isEqualized ? prevHold : 0,
      holdGoal: prevGoal,
    };
  }

  /**
   * Advance ambient wind conditions, recalculate gauge readings, decay the
   * gust-peak marker, and track continuous equalized hold time.
   */
  function updateWind(appState, level, t, dt) {
    const sample = sampleAmbientWind(level, t);
    appState.wind.ambientSpeed = sample.speed;
    appState.wind.direction = sample.direction;

    recalculateReadings(appState);

    if (appState.equalization && appState.equalization.isEqualized) {
      appState.equalization.holdTime += dt;
    }

    // Smoothly decay gust peak toward current measured speed.
    appState.wind.gustPeak = Math.max(
      appState.wind.speed,
      appState.wind.gustPeak - dt * 1.6
    );
  }

  global.GondolaApp.wind = {
    getWindZone,
    computeCrosswindForce,
    sampleAmbientWind,
    evaluateEqualization,
    recalculateReadings,
    updateWind,
  };
})(window);
