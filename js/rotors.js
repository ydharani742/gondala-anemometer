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
   * Triggers visual sheave/cable feedback state when the angle changes
   * or hits a mechanical stop.
   */
  function setRotorAngle(rotor, targetDeg) {
    const { minTilt, maxTilt } = CONFIG.ROTORS;
    if (rotor && rotor.submerged) {
      rotor.lockedFlash = 1;
      rotor.changeFlash = 0;
      return {
        angle: rotor.tiltAngle,
        delta: 0,
        clamped: true,
        locked: true,
        hitMin: false,
        hitMax: false,
        atLimit: false,
      };
    }

    const prev = rotor ? rotor.tiltAngle : targetDeg;
    const clamped = clampTilt(targetDeg);
    const actualDelta = clamped - prev;
    const hitMin = clamped <= minTilt;
    const hitMax = clamped >= maxTilt;
    const hitLimit = clamped !== targetDeg;

    if (rotor) {
      rotor.tiltAngle = clamped;

      if (Math.abs(actualDelta) >= 0.05) {
        const dir = Math.sign(actualDelta);
        rotor.changeFlash = 1;
        rotor.changeDir = dir;
        if (rotor.deltaBadgeTimer > 0.12 && Math.sign(rotor.lastDeltaDeg) === dir) {
          rotor.lastDeltaDeg += actualDelta;
        } else {
          rotor.lastDeltaDeg = actualDelta;
        }
        rotor.deltaBadgeTimer = 0.85;
      }

      if (hitLimit) {
        rotor.changeFlash = Math.max(rotor.changeFlash || 0, 0.85);
        rotor.limitFlash = 1;
      }
    }

    return {
      angle: clamped,
      delta: actualDelta,
      clamped: hitLimit,
      hitMin,
      hitMax,
      atLimit: hitMin || hitMax,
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
    const towerDefs =
      level && Array.isArray(level.towers) && level.towers.length
        ? level.towers
        : CONFIG.TRAMWAY.towers;
    const offsets = (level && level.initialRotorTilts) || [];
    return towerDefs.map((tower, index) => {
      const tiltAngle = clampTilt(offsets[index] || 0);
      return {
        id: tower.id,
        label: tower.label,
        windFactor: tower.windFactor || 1,
        dirOffset: tower.dirOffset || 0,
        tiltAngle,
        phase: index * 1.1, // stagger initial cup positions visually
        sheaveWheelPhase: index * 0.7,
        spinSpeed: 0,
        efficiency: getRotorEfficiency(tiltAngle, 0),
        localWind: 0,
        localDirection: 0,
        measuredWind: 0,
        deviation: 0,
        changeFlash: 0, // 0..1 glow pulse when adjusted
        limitFlash: 0, // 0..1 amber flash when hitting -60/+60 stop
        lockedFlash: 0, // 0..1 red/cyan flash when trying to move a submerged lever
        leverThreshold:
          typeof tower.leverThreshold === "number" ? tower.leverThreshold : null,
        submerged: false,
        changeDir: 0, // -1 / 0 / +1
        lastDeltaDeg: 0,
        deltaBadgeTimer: 0,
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
   * Smoothly decay visual feedback timers so pulses animate even while paused.
   */
  function decayRotorFeedback(rotors, dt) {
    if (!rotors) return;
    for (const rotor of rotors) {
      if (rotor.changeFlash > 0) {
        rotor.changeFlash = Math.max(0, rotor.changeFlash - dt * 2.1);
      }
      if (rotor.limitFlash > 0) {
        rotor.limitFlash = Math.max(0, rotor.limitFlash - dt * 2.6);
      }
      if (rotor.lockedFlash > 0) {
        rotor.lockedFlash = Math.max(0, rotor.lockedFlash - dt * 2.2);
      }
      if (rotor.deltaBadgeTimer > 0) {
        rotor.deltaBadgeTimer = Math.max(0, rotor.deltaBadgeTimer - dt);
        if (rotor.deltaBadgeTimer === 0) {
          rotor.lastDeltaDeg = 0;
          rotor.changeDir = 0;
        }
      }
    }
  }

  /**
   * Advance each tower rotor's cup spin phase and coupled sheave wheel motion
   * according to local wind speed and its individual adjustable tilt angle.
   */
  function updateRotors(rotors, wind, dt) {
    const { spinFactor, minSpinRate, maxSpinRate } = CONFIG.ROTORS;
    const fallbackSpeed = Math.max(0, wind.ambientSpeed ?? wind.speed ?? 0);
    const fallbackDir = wind.direction || 0;

    for (const rotor of rotors) {
      const localSpeed =
        rotor.localWind !== undefined && rotor.localWind > 0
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
      // Coupled sheave pulleys turn gently in proportion to rotor spin.
      rotor.sheaveWheelPhase =
        (rotor.sheaveWheelPhase + rotor.spinSpeed * 0.28 * dt) % (Math.PI * 2);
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
    decayRotorFeedback,
    updateRotors,
    hitTestRotor,
  };
})(window);
