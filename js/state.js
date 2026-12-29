(function (global) {
  "use strict";

  global.GondolaApp = global.GondolaApp || {};

  const { CONFIG } = global.GondolaApp;

  function getLevelById(levelId) {
    return CONFIG.LEVELS.find((level) => level.id === levelId) || CONFIG.LEVELS[0];
  }

  function createInitialState() {
    return {
      // Active UI screen: "menu" | "instructions" | "playing"
      screen: "menu",
      selectedLevelId: CONFIG.LEVELS[0].id,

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

      // Placeholder domain entities for upcoming phases
      wind: {
        speed: 0,
        direction: 0,
      },
      gondola: {
        progress: 0.375,
        swayAngle: 0,
      },
      anemometer: {
        rotorAngle: 0,
      },
    };
  }

  function resetRunState(state) {
    state.elapsedTime = 0;
    state.deltaTime = 0;
    state.frameCount = 0;
    state.wind.speed = 0;
    state.wind.direction = 0;
    state.gondola.progress = 0.375;
    state.gondola.swayAngle = 0;
    state.anemometer.rotorAngle = 0;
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
  }

  global.GondolaApp.state = {
    getLevelById,
    createInitialState,
    resetRunState,
    resetState,
  };
})(window);
