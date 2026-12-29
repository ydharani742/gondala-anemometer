(function (global) {
  "use strict";

  global.GondolaApp = global.GondolaApp || {};

  const { CONFIG } = global.GondolaApp;

  function clampTilt(deg) {
    const { minTilt, maxTilt } = CONFIG.ROTORS;
    return Math.min(Math.max(deg, minTilt), maxTilt);
  }

  /**
   * Apply a new tilt angle through a single limit-enforcing path.
   * Returns metadata indicating whether the angle hit a mechanical limit.
   */
  function setRotorAngle(rotor, targetDeg) {
    const { minTilt, maxTilt } = CONFIG.ROTORS;
    const clamped = clampTilt(targetDeg);
    if (rotor) {
      rotor.tiltAngle = clamped;
    }
    return {
      angle: clamped,
      clamped: clamped !== targetDeg,
      hitMin: clamped <= minTilt,
      hitMax: clamped >= maxTilt,
      atLimit: clamped <= minTilt || clamped >= maxTilt,
    };
  }

  /**
   * Compute rotor aerodynamic capture efficiency (0..1) from its tilt angle
   * relative to the incoming wind direction. Head-on alignment (0 deg offset)
   * produces maximum spin speed; feathering away slows rotation.
   */
  function getRotorEfficiency(tiltDeg, windDirectionDeg) {
    const relRad = ((tiltDeg - (windDirectionDeg || 0)) * Math.PI) / 180;
    const aligned = Math.abs(Math.cos(relRad));
    return Math.max(0.08, Math.pow(aligned, 1.35));
  }

  /**
   * Create one adjustable cup-rotor state object per cable-sheave tower.
   */
  function createInitialRotors(level) {
    const offsets = (level && level.initialRotorTilts) || [];
    return CONFIG.TRAMWAY.towers.map((tower, index) => {
      const tiltAngle = clampTilt(offsets[index] || 0);
      return {
        id: tower.id,
        label: tower.label,
        tiltAngle,
        phase: index * 1.1, // stagger initial cup positions visually
        spinSpeed: 0,
        efficiency: getRotorEfficiency(tiltAngle, 0),
        localWind: 0,
        localDirection: 0,
        measuredWind: 0,
      };
    });
  }

  /**
   * Return the screen-space pivot point for a tower's sheave-mounted cup rotor.
   */
  function getRotorPivot(tower) {
    return {
      x: tower.anchorX,
      y: tower.anchorY - CONFIG.ROTORS.mastHeight,
    };
  }

  /**
   * Advance each tower rotor's cup spin phase according to wind speed and
   * its individual adjustable tilt angle.
   */
  function updateRotors(rotors, wind, dt) {
    const { spinFactor, minSpinRate, maxSpinRate } = CONFIG.ROTORS;
    const fallbackSpeed = Math.max(0, wind.ambientSpeed ?? wind.speed ?? 0);
    const fallbackDir = wind.direction || 0;

    for (const rotor of rotors) {
      const localSpeed = rotor.localWind !== undefined && rotor.localWind > 0
        ? rotor.localWind
        : fallbackSpeed;
      const localDir = rotor.localDirection !== undefined ? rotor.localDirection : fallbackDir;
      const efficiency = getRotorEfficiency(rotor.tiltAngle, localDir);
      const targetSpeed = Math.min(
        maxSpinRate,
        minSpinRate + localSpeed * spinFactor * efficiency
      );

      // Smooth angular inertia so tilting a rotor ramps speed naturally.
      const blend = Math.min(1, dt * 6.5);
      rotor.spinSpeed += (targetSpeed - rotor.spinSpeed) * blend;
      rotor.phase = (rotor.phase + rotor.spinSpeed * dt) % (Math.PI * 2);
      rotor.efficiency = efficiency;
      rotor.measuredWind = localSpeed * efficiency;
    }
  }

  /**
   * Hit-test pointer coordinates (CSS pixels) against each tower's rotor.
   * Returns the matched rotor index (0..N-1) or -1 if none matched.
   */
  function hitTestRotor(env, px, py) {
    if (!env || !env.towers) return -1;
    const hitRadius = CONFIG.ROTORS.hitRadius;

    let closestIndex = -1;
    let closestDist = hitRadius;
    for (let i = 0; i < env.towers.length; i += 1) {
      const pivot = getRotorPivot(env.towers[i]);
      const dist = Math.hypot(px - pivot.x, py - pivot.y);
      if (dist <= closestDist) {
        closestDist = dist;
        closestIndex = i;
      }
    }
    return closestIndex;
  }

  global.GondolaApp.rotors = {
    clampTilt,
    setRotorAngle,
    getRotorEfficiency,
    createInitialRotors,
    getRotorPivot,
    updateRotors,
    hitTestRotor,
  };
})(window);
