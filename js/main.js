(function (global) {
  "use strict";

  const { CONFIG, state: stateApi, renderer, createGameLoop } = global.GondolaApp;

  function init() {
    const canvas = document.getElementById("game-canvas");
    const ctx = canvas.getContext("2d");
    const togglePauseBtn = document.getElementById("toggle-pause-btn");
    const resetBtn = document.getElementById("reset-btn");
    const statusValue = document.getElementById("status-value");
    const fpsValue = document.getElementById("fps-value");
    const timeValue = document.getElementById("time-value");
    const frameValue = document.getElementById("frame-value");

    const appState = stateApi.createInitialState();

    function syncHud() {
      statusValue.textContent = appState.running ? "Running" : "Paused";
      fpsValue.textContent = Math.round(appState.fps).toString();
      timeValue.textContent = `${appState.elapsedTime.toFixed(1)}s`;
      frameValue.textContent = appState.frameCount.toString();

      togglePauseBtn.textContent = appState.running ? "Pause" : "Resume";
      togglePauseBtn.setAttribute("aria-pressed", String(!appState.running));
    }

    function handleResize() {
      renderer.resizeCanvas(canvas, ctx, appState);
      renderer.render(ctx, appState);
    }

    function update(dt, rawDt) {
      if (rawDt > 0) {
        const instantFps = 1 / rawDt;
        appState.fps =
          appState.fps === 0
            ? instantFps
            : appState.fps + (instantFps - appState.fps) * CONFIG.FPS_SMOOTHING;
      }

      if (!appState.running) return;

      appState.deltaTime = dt;
      appState.elapsedTime += dt;
      appState.frameCount += 1;

      // Placeholder motion to verify the main loop is ticking smoothly.
      appState.gondola.swayAngle = Math.sin(appState.elapsedTime * 1.4) * 0.04;
      appState.anemometer.rotorAngle = (appState.anemometer.rotorAngle + dt * 5.0) % (Math.PI * 2);
    }

    function render() {
      renderer.render(ctx, appState);
      syncHud();
    }

    function togglePause() {
      appState.running = !appState.running;
      syncHud();
      renderer.render(ctx, appState);
    }

    function resetSimulation() {
      stateApi.resetState(appState);
      syncHud();
      renderer.render(ctx, appState);
    }

    togglePauseBtn.addEventListener("click", togglePause);
    resetBtn.addEventListener("click", resetSimulation);

    global.addEventListener("resize", handleResize);
    global.addEventListener("keydown", (event) => {
      if (event.target.tagName === "INPUT" || event.target.tagName === "TEXTAREA") return;

      if (event.code === "Space") {
        event.preventDefault();
        togglePause();
      } else if (event.code === "KeyR") {
        resetSimulation();
      }
    });

    handleResize();
    syncHud();

    const loop = createGameLoop({ onUpdate: update, onRender: render });
    loop.start();
  }

  document.addEventListener("DOMContentLoaded", init);
})(window);
