(function (global) {
  "use strict";

  global.GondolaApp = global.GondolaApp || {};

  const { CONFIG } = global.GondolaApp;

  function getLevelById(levelId) {
    return CONFIG.LEVELS.find((level) => level.id === levelId) || CONFIG.LEVELS[0];
  }

  function getWindZone(speed) {
    if (speed < CONFIG.WIND_GAUGE.safeMax) return "safe";
    if (speed <= CONFIG.WIND_GAUGE.cautionMax) return "caution";
    return "gale";
  }

  function getWaterStatus(level) {
    if (level < CONFIG.WATER_BALLAST.optimalMin) return "low";
    if (level > CONFIG.WATER_BALLAST.optimalMax) return "heavy";
    return "optimal";
  }

  function createInitialState() {
    const initialLevel = CONFIG.LEVELS[0];
    return {
      // Active UI screen: "menu" | "instructions" | "playing"
      screen: "menu",
      selectedLevelId: initialLevel.id,

      // Loop and timing state
      running: true,
      elapsedTime: 0,
      deltaTime: 0,
      frameCount: 0,
      fps: 0,

      // Logical canvas dimensions (CSS pixels)
      viewport: {
        width: 0,
        height: 0,
        dpr: 1,
      },

      // Cached procedural layout for stations, towers, terrain, and cables
      environment: null,

      // Domain telemetry state
      wind: {
        speed: initialLevel.windBase,
        gustPeak: initialLevel.windBase,
        direction: 0, // degrees: 0 = West->East (left to right)
        zone: getWindZone(initialLevel.windBase),
      },
      water: {
        level: initialLevel.initialWater,
        slosh: 0,
      },
      gondola: {
        progress: 0.375,
        swayAngle: 0,
      },
      anemometer: {
        rotorAngle: 0, // spinning cup phase (radians)
        tiltAngle: 0, // rotor tilt angle (degrees, -45..+45)
      },
    };
  }

  function resetRunState(state) {
    const level = getLevelById(state.selectedLevelId);
    state.elapsedTime = 0;
    state.deltaTime = 0;
    state.frameCount = 0;
    state.wind.speed = level.windBase;
    state.wind.gustPeak = level.windBase;
    state.wind.direction = 0;
    state.wind.zone = getWindZone(level.windBase);
    state.water.level = level.initialWater;
    state.water.slosh = 0;
    state.gondola.progress = 0.375;
    state.gondola.swayAngle = 0;
    state.anemometer.rotorAngle = 0;
    state.anemometer.tiltAngle = 0;
  }

  function resetState(state) {
    const fresh = createInitialState();
    fresh.screen = state.screen;
    fresh.selectedLevelId = state.selectedLevelId;
    fresh.viewport.width = state.viewport.width;
    fresh.viewport.height = state.viewport.height;
    fresh.viewport.dpr = state.viewport.dpr;
    fresh.environment = state.environment;
    fresh.running = state.running;
    Object.assign(state, fresh);
    resetRunState(state);
  }

  global.GondolaApp.state = {
    getLevelById,
    getWindZone,
    getWaterStatus,
    createInitialState,
    resetRunState,
    resetState,
  };
})(window);
