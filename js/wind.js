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
   * Recalculate every tower rotor's wind-speed reading and the composite
   * anemometer gauge reading from current ambient wind and rotor tilt angles.
   * Safe to invoke immediately whenever a rotor angle changes (even if paused).
   */
  function recalculateReadings(appState) {
    const towers = CONFIG.TRAMWAY.towers;
    const rotors = appState.rotors || [];
    const ambientSpeed = appState.wind.ambientSpeed;
    const ambientDirection = appState.wind.direction;

    let measuredSum = 0;
    let ambientSum = 0;
    let count = 0;

    for (let i = 0; i < rotors.length; i += 1) {
      const rotor = rotors[i];
      const towerDef = towers[i] || {};
      const elevationFactor = towerDef.windFactor || 1;
      const dirOffset = towerDef.dirOffset || 0;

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
  }

  /**
   * Advance ambient wind conditions, recalculate gauge readings, and decay
   * the gust-peak marker smoothly over time.
   */
  function updateWind(appState, level, t, dt) {
    const sample = sampleAmbientWind(level, t);
    appState.wind.ambientSpeed = sample.speed;
    appState.wind.direction = sample.direction;

    recalculateReadings(appState);

    // Smoothly decay gust peak toward current measured speed.
    appState.wind.gustPeak = Math.max(
      appState.wind.speed,
      appState.wind.gustPeak - dt * 1.6
    );
  }

  global.GondolaApp.wind = {
    getWindZone,
    sampleAmbientWind,
    recalculateReadings,
    updateWind,
  };
})(window);
