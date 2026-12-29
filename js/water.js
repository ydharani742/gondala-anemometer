(function (global) {
  "use strict";

  global.GondolaApp = global.GondolaApp || {};

  const DEFAULT_SURGE_INTERVAL = 10.0;
  const MAX_WATER_HEIGHT_RATIO = 0.42;

  function getWaterSurfaceY(height, waterLevelPct) {
    const maxWaterHeight = height * MAX_WATER_HEIGHT_RATIO;
    const clamped = Math.max(0, Math.min(100, waterLevelPct));
    return height - (clamped / 100) * maxWaterHeight;
  }

  function isLeverSubmerged(waterLevelPct, leverThresholdPct) {
    if (typeof leverThresholdPct !== "number") return false;
    return waterLevelPct >= leverThresholdPct;
  }

  function canUseRotor(rotor) {
    return Boolean(rotor && !rotor.submerged);
  }

  /**
   * Hit-test pointer coordinates (CSS pixels) against the physical lower
   * control levers rendered under each tower during rising-water levels.
   */
  function hitTestLever(env, state, px, py) {
    if (
      !env ||
      !env.towers ||
      !state ||
      !state.water ||
      !state.water.risingActive ||
      !state.rotors
    ) {
      return -1;
    }
    const height = state.viewport.height;
    for (let i = 0; i < env.towers.length; i += 1) {
      const rotor = state.rotors[i];
      if (!rotor || rotor.leverThreshold === null) continue;
      const lx = env.towers[i].x;
      const ly = getWaterSurfaceY(height, rotor.leverThreshold);
      if (Math.abs(px - lx) <= 26 && Math.abs(py - ly) <= 24) {
        return i;
      }
    }
    return -1;
  }

  /**
   * Compare each tower's lower control lever elevation against the live
   * waterline and lock any submerged levers so players cannot use them.
   */
  function detectSubmergedLevers(appState) {
    const rotors = appState.rotors || [];
    const waterLevel = appState.water ? appState.water.level : 0;
    const newlySubmerged = [];
    let submergedCount = 0;

    for (const rotor of rotors) {
      if (rotor.leverThreshold === null) continue;
      const nowSubmerged = isLeverSubmerged(waterLevel, rotor.leverThreshold);
      if (nowSubmerged) {
        if (!rotor.submerged) {
          rotor.submerged = true;
          rotor.lockedFlash = 1;
          rotor.submergedAt = appState.elapsedTime || 0;
          newlySubmerged.push(rotor);
        }
        submergedCount += 1;
      }
    }

    return {
      submergedCount,
      totalCount: rotors.length,
      newlySubmerged,
      allSubmerged: rotors.length > 0 && submergedCount === rotors.length,
    };
  }

  /**
   * Advance the 10-second rising-water surge timer, smoothly raise the
   * waterline, and detect newly submerged lower control levers.
   */
  function updateWaterSystem(appState, level, dt) {
    const water = appState.water;
    if (!water || !water.risingActive) {
      return { surged: false, newlySubmerged: [], allSubmerged: false };
    }

    const interval = level.waterRiseInterval || DEFAULT_SURGE_INTERVAL;
    const maxWater = level.maxWaterLevel || 100;
    let surged = false;

    water.riseInterval = interval;

    if (water.surgeFlash > 0) {
      water.surgeFlash = Math.max(0, water.surgeFlash - dt * 1.4);
    }

    if (water.targetLevel < maxWater) {
      water.nextSurgeIn -= dt;
      if (water.nextSurgeIn <= 0) {
        surged = true;
        water.surgeCount += 1;
        water.targetLevel = Math.min(maxWater, water.targetLevel + water.riseStep);
        water.nextSurgeIn += interval;
        water.surgeFlash = 1;
      }
    } else {
      water.nextSurgeIn = 0;
    }

    // Smoothly rise toward the latest surge height.
    const riseRate = Math.max(6, water.riseStep * 1.4);
    if (water.level < water.targetLevel) {
      water.level = Math.min(water.targetLevel, water.level + riseRate * dt);
    }

    const detection = detectSubmergedLevers(appState);

    return {
      surged,
      submergedCount: detection.submergedCount,
      newlySubmerged: detection.newlySubmerged,
      allSubmerged: detection.allSubmerged,
    };
  }

  global.GondolaApp.water = {
    DEFAULT_SURGE_INTERVAL,
    MAX_WATER_HEIGHT_RATIO,
    getWaterSurfaceY,
    isLeverSubmerged,
    canUseRotor,
    hitTestLever,
    detectSubmergedLevers,
    updateWaterSystem,
  };
})(window);
