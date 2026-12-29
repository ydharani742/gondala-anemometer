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
    // Visual theme palette for the canvas scene.
    COLORS: Object.freeze({
      skyTop: "#0f2744",
      skyMid: "#2a5d8f",
      skyHorizon: "#8cc5e3",
      mountainFar: "#274363",
      mountainNear: "#1b3048",
      cable: "#dbeafe",
      gondolaBody: "#f8fafc",
      gondolaAccent: "#ef4444",
      gondolaTrim: "#1e293b",
      anemometerMast: "#cbd5e1",
      anemometerCup: "#38bdf8",
      textPrimary: "#f8fafc",
      textMuted: "rgba(226, 232, 240, 0.78)",
      gridLine: "rgba(255, 255, 255, 0.06)",
    }),
  });
})(window);
