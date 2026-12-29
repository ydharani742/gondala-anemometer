(function (global) {
  "use strict";

  global.GondolaApp = global.GondolaApp || {};

  const { CONFIG, rotors: rotorsApi } = global.GondolaApp;

  /**
   * Compute the minimum and maximum wind-speed reading a single rotor can
   * achieve at its current local wind/direction.
   * Submerged rotors are locked to their current measured reading.
   */
  function getAchievableReadingRange(rotor) {
    if (rotor.submerged) {
      const lockedVal = rotor.measuredWind || 0;
      return { min: lockedVal, max: lockedVal };
    }

    const { minTilt, maxTilt } = CONFIG.ROTORS;
    const localWind = rotor.localWind || 0;
    const localDir = rotor.localDirection || 0;

    const effMinTilt = rotorsApi.getRotorEfficiency(minTilt, localDir);
    const effMaxTilt = rotorsApi.getRotorEfficiency(maxTilt, localDir);
    let minEff = Math.min(effMinTilt, effMaxTilt);

    // Minimum efficiency (0.08) can also occur strictly inside [minTilt, maxTilt]
    // whenever the rotor is perpendicular to local wind (localDir ± 90°).
    if (
      (localDir - 90 >= minTilt && localDir - 90 <= maxTilt) ||
      (localDir + 90 >= minTilt && localDir + 90 <= maxTilt)
    ) {
      minEff = 0.08;
    }

    // Maximum efficiency (1.0) is reachable whenever head-on wind lies inside tilt limits.
    const maxEff =
      localDir >= minTilt && localDir <= maxTilt
        ? 1.0
        : Math.max(effMinTilt, effMaxTilt);

    return {
      min: localWind * minEff,
      max: localWind * maxEff,
    };
  }

  /**
   * Exact mathematical check: can all tower gauges still be equalized within
   * `tolerance` by adjusting only the remaining unsubmerged rotors?
   * An interval [T, T + tol] hits every [lo_i, hi_i] iff max(lo_i) - min(hi_i) <= tol.
   */
  function isStageCompletable(appState) {
    const rotors = appState.rotors || [];
    const tol = (appState.equalization && appState.equalization.tolerance) || 1.5;
    if (!rotors.length) return { completable: true, minPossibleSpread: 0 };

    let hasSubmerged = false;
    let highestMin = -Infinity;
    let lowestMax = Infinity;

    for (const rotor of rotors) {
      if (rotor.submerged) hasSubmerged = true;
      const range = getAchievableReadingRange(rotor);
      if (range.min > highestMin) highestMin = range.min;
      if (range.max < lowestMax) lowestMax = range.max;
    }

    // If no levers are locked yet, assume the stage is completable.
    if (!hasSubmerged) {
      return { completable: true, minPossibleSpread: 0 };
    }

    const minPossibleSpread = Math.max(0, highestMin - lowestMax);
    return {
      completable: minPossibleSpread <= tol + 0.05,
      minPossibleSpread,
      tolerance: tol,
    };
  }

  /**
   * Evaluate victory and failure conditions each active gameplay tick.
   */
  function evaluateConditions(appState, waterOutcome, dt) {
    const eq = appState.equalization;

    // 1. Victory: all tower gauges held equalized for the required hold goal.
    if (eq && eq.isEqualized && eq.holdTime >= (eq.holdGoal || 3.0)) {
      appState.unsolvableTime = 0;
      return { outcome: "win" };
    }

    // 2. Loss — Time exceeded.
    if (appState.remainingTime <= 0) {
      return {
        outcome: "lose",
        failType: "timeout",
        reason: "The countdown expired before all tower gauges were equalized.",
        tip: "Tip: Watch the ▲ (too high) / ▼ (too low) arrows and tune the furthest tower first.",
      };
    }

    // 3. Loss — All lower control levers submerged before equalizing.
    if (waterOutcome && waterOutcome.allSubmerged && !(eq && eq.isEqualized)) {
      return {
        outcome: "lose",
        failType: "flooded",
        reason: `Rising water submerged all ${appState.rotors.length} lower control levers before the gauges were equalized.`,
        tip: "Tip: Lock the lowest-numbered towers (T1, T2) first before each 10s water surge.",
      };
    }

    // 4. Loss — Locked submerged levers make equalization mathematically impossible.
    const check = isStageCompletable(appState);
    if (!check.completable && !(eq && eq.isEqualized)) {
      appState.unsolvableTime = (appState.unsolvableTime || 0) + dt;
      if (appState.unsolvableTime >= 1.5) {
        return {
          outcome: "lose",
          failType: "unsolvable",
          reason: `Locked levers can no longer be equalized (best possible Δ ${check.minPossibleSpread.toFixed(1)} > ${check.tolerance.toFixed(1)} km/h).`,
          tip: "Tip: Set lower towers closer to the target wind speed before they submerge.",
        };
      }
    } else {
      appState.unsolvableTime = 0;
    }

    return { outcome: "playing" };
  }

  global.GondolaApp.conditions = {
    getAchievableReadingRange,
    isStageCompletable,
    evaluateConditions,
  };
})(window);
