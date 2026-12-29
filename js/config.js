(function (global) {
  "use strict";

  global.GondolaApp = global.GondolaApp || {};

  global.GondolaApp.CONFIG = Object.freeze({
    // Clamp delta time (seconds) to avoid huge jumps when switching tabs.
    MAX_DELTA_TIME: 0.05,
    // Exponential smoothing factor for FPS readout.
    FPS_SMOOTHING: 0.1,
    // Maximum device pixel ratio to keep rendering crisp and fast.
    MAX_DPR: 2,

    // Clear alpine daytime visual palette with strong foreground contrast.
    COLORS: Object.freeze({
      skyTop: "#3b82c4",
      skyMid: "#7ab8e8",
      skyHorizon: "#d8eefb",
      sunCore: "rgba(255, 252, 235, 0.96)",
      sunGlow: "rgba(255, 248, 214, 0.30)",
      cloud: "rgba(255, 255, 255, 0.72)",

      mountainFar: "#7f9bb8",
      mountainFarShadow: "#6783a1",
      snowCap: "#f4f8fc",
      snowShadow: "#d5e4f2",
      midRidge: "#58728c",

      slopeTop: "#52735c",
      slopeBody: "#375041",
      slopeHighlight: "#739475",
      rockPatch: "#5c6770",
      treeDark: "#244032",
      treeLight: "#315742",
      trunk: "#4b382a",

      concrete: "#94a3b8",
      concreteDark: "#64748b",
      towerSteel: "#334155",
      towerSteelLight: "#64748b",
      towerSheave: "#0f172a",
      towerLabelBg: "rgba(15, 23, 42, 0.74)",

      stationWall: "#e2e8f0",
      stationWallShade: "#cbd5e1",
      stationRoof: "#334155",
      stationRoofEdge: "#ef4444",
      stationGlass: "#38bdf8",

      trackCable: "#1e293b",
      haulCable: "#475569",

      gondolaBody: "#f8fafc",
      gondolaAccent: "#ef4444",
      gondolaTrim: "#1e293b",
      gondolaWindow: "#1e3a5f",
      anemometerMast: "#334155",
      anemometerCup: "#0284c7",

      textPrimary: "#f8fafc",
      textHudDark: "rgba(15, 23, 42, 0.78)",
      hudBadgeBg: "rgba(248, 250, 252, 0.72)",
    }),

    // Gauge scale and safety thresholds (aligned with the Field Manual).
    WIND_GAUGE: Object.freeze({
      min: 0,
      max: 65,
      safeMax: 20,
      cautionMax: 38,
    }),
    WATER_BALLAST: Object.freeze({
      optimalMin: 40,
      optimalMax: 65,
      initialLevel: 52,
    }),

    // Playable levels selectable from the main menu.
    LEVELS: Object.freeze([
      Object.freeze({
        id: "valley",
        number: 1,
        name: "Calm Valley",
        difficulty: "Easy",
        windRange: "8–16 km/h",
        description: "Gentle morning breeze across the lower span.",
        windBase: 11.5,
        windAmp: 3.5,
        windGustAmp: 1.5,
        initialWater: 50,
        rotorTiltAmp: 6,
        previewRotorSpeed: 4.5,
        previewSwayAmp: 0.035,
        previewSwayFreq: 1.2,
      }),
      Object.freeze({
        id: "ridge",
        number: 2,
        name: "Ridge Crosswind",
        difficulty: "Medium",
        windRange: "20–36 km/h",
        description: "Shifting alpine gusts between towers T1 and T3.",
        windBase: 27,
        windAmp: 6.5,
        windGustAmp: 3.5,
        initialWater: 56,
        rotorTiltAmp: 16,
        previewRotorSpeed: 9.0,
        previewSwayAmp: 0.075,
        previewSwayFreq: 1.8,
      }),
      Object.freeze({
        id: "summit",
        number: 3,
        name: "Summit Gale",
        difficulty: "Hard",
        windRange: "38–58 km/h",
        description: "High-altitude storm winds near the summit terminal.",
        windBase: 46,
        windAmp: 8.5,
        windGustAmp: 5.0,
        initialWater: 62,
        rotorTiltAmp: 28,
        previewRotorSpeed: 15.0,
        previewSwayAmp: 0.13,
        previewSwayFreq: 2.5,
      }),
    ]),

    // Normalized terrain contours (x, y in [0..1] of viewport).
    TERRAIN: Object.freeze({
      farMountains: Object.freeze([
        { x: -0.02, y: 0.62, snowLine: 0.70 },
        { x: 0.12, y: 0.42, snowLine: 0.56 },
        { x: 0.23, y: 0.55, snowLine: 0.62 },
        { x: 0.36, y: 0.34, snowLine: 0.49 },
        { x: 0.49, y: 0.52, snowLine: 0.60 },
        { x: 0.64, y: 0.30, snowLine: 0.47 },
        { x: 0.77, y: 0.44, snowLine: 0.55 },
        { x: 0.89, y: 0.28, snowLine: 0.45 },
        { x: 1.02, y: 0.43, snowLine: 0.55 },
      ]),
      midRidge: Object.freeze([
        { x: 0.0, y: 0.70 },
        { x: 0.14, y: 0.62 },
        { x: 0.28, y: 0.68 },
        { x: 0.43, y: 0.58 },
        { x: 0.57, y: 0.65 },
        { x: 0.71, y: 0.56 },
        { x: 0.85, y: 0.61 },
        { x: 1.0, y: 0.50 },
      ]),
      slope: Object.freeze([
        { x: 0.0, y: 0.82 },
        { x: 0.12, y: 0.82 },
        { x: 0.24, y: 0.77 },
        { x: 0.35, y: 0.84 },
        { x: 0.49, y: 0.86 },
        { x: 0.62, y: 0.74 },
        { x: 0.76, y: 0.67 },
        { x: 0.88, y: 0.58 },
        { x: 1.0, y: 0.58 },
      ]),
    }),

    // Tramway stations, intermediate towers, cable sag, and subtle scene dressing.
    TRAMWAY: Object.freeze({
      cableSagRatio: 0.048,
      haulCableOffset: 7,
      stations: Object.freeze([
        {
          id: "valley",
          label: "VALLEY",
          side: "left",
          x: 0.065,
          width: 0.095,
          platformHeight: 0.042,
          roofHeight: 0.072,
          cableClearance: 0.14,
        },
        {
          id: "summit",
          label: "SUMMIT",
          side: "right",
          x: 0.935,
          width: 0.095,
          platformHeight: 0.042,
          roofHeight: 0.072,
          cableClearance: 0.14,
        },
      ]),
      towers: Object.freeze([
        {
          id: "T1",
          label: "T1",
          x: 0.255,
          height: 0.22,
          baseHalfWidth: 0.019,
          topHalfWidth: 0.007,
          armHalfWidth: 0.024,
          bays: 4,
        },
        {
          id: "T2",
          label: "T2",
          x: 0.51,
          height: 0.36,
          baseHalfWidth: 0.026,
          topHalfWidth: 0.0085,
          armHalfWidth: 0.028,
          bays: 6,
        },
        {
          id: "T3",
          label: "T3",
          x: 0.745,
          height: 0.23,
          baseHalfWidth: 0.019,
          topHalfWidth: 0.007,
          armHalfWidth: 0.024,
          bays: 4,
        },
      ]),
      trees: Object.freeze([
        { x: 0.16, scale: 0.055 },
        { x: 0.185, scale: 0.042 },
        { x: 0.32, scale: 0.052 },
        { x: 0.35, scale: 0.038 },
        { x: 0.39, scale: 0.048 },
        { x: 0.42, scale: 0.035 },
        { x: 0.455, scale: 0.044 },
        { x: 0.575, scale: 0.052 },
        { x: 0.605, scale: 0.038 },
        { x: 0.655, scale: 0.046 },
        { x: 0.685, scale: 0.034 },
        { x: 0.815, scale: 0.042 },
        { x: 0.84, scale: 0.033 },
      ]),
      clouds: Object.freeze([
        { x: 0.31, y: 0.16, scale: 0.9 },
        { x: 0.58, y: 0.13, scale: 1.05 },
        { x: 0.79, y: 0.19, scale: 0.78 },
      ]),
    }),
  });
})(window);
