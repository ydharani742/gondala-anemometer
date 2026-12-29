(function (global) {
  "use strict";

  global.GondolaApp = global.GondolaApp || {};

  const { CONFIG } = global.GondolaApp;

  function createGameLoop({ onUpdate, onRender }) {
    let rafId = null;
    let lastTimestamp = null;
    let isActive = false;

    function tick(timestamp) {
      if (!isActive) return;

      if (lastTimestamp === null) {
        lastTimestamp = timestamp;
      }

      const rawDt = (timestamp - lastTimestamp) / 1000;
      const dt = Math.min(Math.max(rawDt, 0), CONFIG.MAX_DELTA_TIME);
      lastTimestamp = timestamp;

      onUpdate(dt, rawDt);
      onRender();

      rafId = global.requestAnimationFrame(tick);
    }

    function start() {
      if (isActive) return;
      isActive = true;
      lastTimestamp = null;
      rafId = global.requestAnimationFrame(tick);
    }

    function stop() {
      if (!isActive) return;
      isActive = false;
      if (rafId !== null) {
        global.cancelAnimationFrame(rafId);
        rafId = null;
      }
      lastTimestamp = null;
    }

    return { start, stop };
  }

  global.GondolaApp.createGameLoop = createGameLoop;
})(window);
