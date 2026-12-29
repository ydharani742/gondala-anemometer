(function (global) {
  "use strict";

  global.GondolaApp = global.GondolaApp || {};

  const { CONFIG, rotors: rotorsApi } = global.GondolaApp;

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
      remainingTime: initialLevel.timeLimitSec || 90,
      timeLimit: initialLevel.timeLimitSec || 90,
      deltaTime: 0,
      frameCount: 0,
      fps: 0,
      unsolvableTime: 0,

      // Score tracking state
      score: {
        current: 0,
        holdBonus: 0,
        earningRate: 0,
      },

      // Logical canvas dimensions (CSS pixels)
      viewport: {
        width: 0,
        height: 0,
        dpr: 1,
      },

      // Cached procedural layout for stations, towers, terrain, and cables
      environment: null,

      // Adjustable tower cable-sheave cup rotors (T1, T2, T3)
      selectedRotorIndex: 0,
      hoveredRotorIndex: -1,
      rotors: rotorsApi.createInitialRotors(initialLevel),

      // Domain telemetry state
      wind: {
        ambientSpeed: initialLevel.windBase, // true line-average wind (km/h)
        speed: initialLevel.windBase, // calculated reading from rotor angles (km/h)
        gustPeak: initialLevel.windBase,
        direction: 0, // degrees: 0 = West->East (left to right)
        accuracy: 100, // % capture efficiency across T1-T3
        zone: getWindZone(initialLevel.windBase),
      },
      equalization: {
        minReading: initialLevel.windBase,
        maxReading: initialLevel.windBase,
        spread: 0,
        tolerance: initialLevel.equalizeTolerance || CONFIG.EQUALIZATION.defaultTolerance,
        status: "unbalanced", // "equalized" | "near" | "unbalanced"
        isEqualized: false,
        holdTime: 0,
        holdGoal: initialLevel.holdGoalSeconds || 3.0,
      },
      tutorial: {
        active: Boolean(initialLevel.isTutorial),
        dismissed: false,
        targetIndex: initialLevel.tutorialTargetIndex ?? 2,
        step: 1, // 1: select T3, 2: adjust angle, 3: equalize, 4: hold
        targetSelected: false,
        targetAdjusted: false,
        startAngle: 0,
      },
      completion: {
        completed: false,
        failed: false,
        reason: "",
        time: 0,
        accuracy: 100,
        spread: 0,
      },
      water: {
        level: initialLevel.initialWater,
        targetLevel: initialLevel.initialWater,
        slosh: 0,
        risingActive: Boolean(initialLevel.risingWater),
        riseInterval: initialLevel.waterRiseInterval || 10.0,
        riseStep: initialLevel.waterRiseStep || 18,
        nextSurgeIn: initialLevel.waterRiseInterval || 10.0,
        surgeCount: 0,
        surgeFlash: 0,
      },
      gondola: {
        progress: 0.375,
        swayAngle: 0,
      },
      cableSway: {
        phase: 0,
        ampX: 0,
        ampY: 0,
        force: 0,
        intensity: 0.25,
        phaseLabel: "Calm",
        cyclePhase: 0,
        dirSign: 0,
        level: "low", // "low" | "mild" | "high"
      },
      anemometer: {
        rotorAngle: 0, // spinning cup phase (radians)
        tiltAngle: 0, // active selected rotor tilt angle (degrees)
      },
    };
  }

  function resetRunState(state) {
    const level = getLevelById(state.selectedLevelId);
    state.elapsedTime = 0;
    state.timeLimit = level.timeLimitSec || 90;
    state.remainingTime = state.timeLimit;
    state.deltaTime = 0;
    state.frameCount = 0;
    state.unsolvableTime = 0;
    state.score = {
      current: 0,
      holdBonus: 0,
      earningRate: 0,
    };
    state.selectedRotorIndex = 0;
    state.hoveredRotorIndex = -1;
    state.rotors = rotorsApi.createInitialRotors(level);
    state.wind.ambientSpeed = level.windBase;
    state.wind.speed = level.windBase;
    state.wind.gustPeak = level.windBase;
    state.wind.direction = 0;
    state.wind.accuracy = 100;
    state.wind.zone = getWindZone(level.windBase);
    state.equalization = {
      minReading: level.windBase,
      maxReading: level.windBase,
      spread: 0,
      tolerance: level.equalizeTolerance || CONFIG.EQUALIZATION.defaultTolerance,
      status: "unbalanced",
      isEqualized: false,
      holdTime: 0,
      holdGoal: level.holdGoalSeconds || 3.0,
    };
    const tutIdx = level.tutorialTargetIndex ?? 2;
    state.tutorial = {
      active: Boolean(level.isTutorial),
      dismissed: false,
      targetIndex: tutIdx,
      step: 1,
      targetSelected: false,
      targetAdjusted: false,
      startAngle: state.rotors[tutIdx] ? state.rotors[tutIdx].tiltAngle : 0,
    };
    state.completion = {
      completed: false,
      failed: false,
      reason: "",
      time: 0,
      accuracy: 100,
      spread: 0,
    };
    state.water.level = level.initialWater;
    state.water.targetLevel = level.initialWater;
    state.water.slosh = 0;
    state.water.risingActive = Boolean(level.risingWater);
    state.water.riseInterval = level.waterRiseInterval || 10.0;
    state.water.riseStep = level.waterRiseStep || 18;
    state.water.nextSurgeIn = level.waterRiseInterval || 10.0;
    state.water.surgeCount = 0;
    state.water.surgeFlash = 0;
    state.gondola.progress = level.gondolaProgress !== undefined ? level.gondolaProgress : 0.375;
    state.gondola.swayAngle = 0;
    state.cableSway = {
      phase: 0,
      ampX: 0,
      ampY: 0,
      force: 0,
      intensity: (CONFIG.CROSSWIND_PROFILES[level.difficulty] || {}).intensity || 0.25,
      phaseLabel: "Calm",
      cyclePhase: 0,
      dirSign: 0,
      level: level.difficulty === "Extreme" ? "high" : level.crosswindSway ? "mild" : "low",
    };
    state.anemometer.rotorAngle = 0;
    state.anemometer.tiltAngle = state.rotors[0] ? state.rotors[0].tiltAngle : 0;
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
