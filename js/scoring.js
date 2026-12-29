(function (global) {
  "use strict";

  global.GondolaApp = global.GondolaApp || {};

  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  function formatTime(seconds) {
    const total = Math.max(0, Math.ceil(seconds || 0));
    const mins = Math.floor(total / 60);
    const secs = total % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  function formatElapsed(seconds) {
    const total = Math.max(0, Math.floor(seconds || 0));
    const mins = Math.floor(total / 60);
    const secs = total % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  function getLevelTimeLimit(level) {
    return (level && level.timeLimitSec) || 90;
  }

  /**
   * Award continuous score points while holding gauges equalized.
   * Tighter spread (Δ closer to 0) and higher capture accuracy earn more points.
   */
  function updateLiveScore(appState, dt) {
    const eq = appState.equalization;
    if (!eq || !eq.isEqualized) {
      appState.score.earningRate = 0;
      return;
    }

    const tol = Math.max(0.1, eq.tolerance || 1.5);
    const tightness = 1 - clamp(eq.spread / tol, 0, 1); // 0..1
    const accuracy = clamp((appState.wind.accuracy || 0) / 100, 0, 1);
    const rate = 60 * (0.75 + 0.5 * accuracy) * (1 + 0.5 * tightness);

    appState.score.earningRate = Math.round(rate);
    appState.score.holdBonus += rate * dt;
    appState.score.current = Math.round(appState.score.holdBonus);
  }

  /**
   * Compute final completion score breakdown and 1–3 star rating.
   */
  function calculateClearScore(level, stats) {
    const timeLimit = getLevelTimeLimit(level);
    const remaining = clamp(stats.remainingTime || 0, 0, timeLimit);
    const accuracy = clamp(Math.round(stats.accuracy || 0), 0, 100);
    const spread = Math.max(0, stats.spread || 0);
    const tol = Math.max(0.1, level.equalizeTolerance || 1.5);
    const holdBonus = Math.round(stats.holdBonus || 0);

    const baseClear = 500 * (level.number || 1);
    const accuracyBonus = accuracy * 10;
    const precisionBonus = Math.round((1 - clamp(spread / tol, 0, 1)) * 500);
    const timeBonus = Math.round(remaining * 15);
    const total = baseClear + accuracyBonus + precisionBonus + timeBonus + holdBonus;

    const timeRatio = remaining / timeLimit;
    let stars = 1;
    if ((accuracy >= 88 && timeRatio >= 0.30) || (spread <= tol * 0.45 && timeRatio >= 0.25)) {
      stars = 3;
    } else if (accuracy >= 72 || timeRatio >= 0.15) {
      stars = 2;
    }

    return {
      baseClear,
      accuracyBonus,
      precisionBonus,
      timeBonus,
      holdBonus,
      total,
      stars,
      remainingTime: remaining,
    };
  }

  global.GondolaApp.scoring = {
    formatTime,
    formatElapsed,
    getLevelTimeLimit,
    updateLiveScore,
    calculateClearScore,
  };
})(window);
