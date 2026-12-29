(function (global) {
  "use strict";

  const {
    CONFIG,
    state: stateApi,
    renderer,
    createGameLoop,
    createMenuController,
  } = global.GondolaApp;

  function init() {
    const canvas = document.getElementById("game-canvas");
    const ctx = canvas.getContext("2d");
    const guideBtn = document.getElementById("guide-btn");
    const menuBtn = document.getElementById("menu-btn");
    const togglePauseBtn = document.getElementById("toggle-pause-btn");
    const resetBtn = document.getElementById("reset-btn");
    const levelValue = document.getElementById("level-value");
    const statusValue = document.getElementById("status-value");
    const fpsValue = document.getElementById("fps-value");
    const timeValue = document.getElementById("time-value");
    const frameValue = document.getElementById("frame-value");

    const appState = stateApi.createInitialState();
    let previewTime = 0;
    let instructionsReturnScreen = "menu";

    function syncHeaderAndHud() {
      const activeLevel = stateApi.getLevelById(appState.selectedLevelId);
      const inPlaying = appState.screen === "playing";

      guideBtn.classList.toggle("is-hidden", !inPlaying);
      menuBtn.classList.toggle("is-hidden", !inPlaying);
      togglePauseBtn.classList.toggle("is-hidden", !inPlaying);
      resetBtn.classList.toggle("is-hidden", !inPlaying);

      levelValue.textContent = `${activeLevel.number} · ${activeLevel.name}`;
      if (appState.screen === "menu") {
        statusValue.textContent = "Menu";
      } else if (appState.screen === "instructions") {
        statusValue.textContent = "Instructions";
      } else {
        statusValue.textContent = appState.running ? "Running" : "Paused";
      }

      fpsValue.textContent = Math.round(appState.fps).toString();
      timeValue.textContent = `${appState.elapsedTime.toFixed(1)}s`;
      frameValue.textContent = appState.frameCount.toString();

      togglePauseBtn.textContent = appState.running ? "Pause" : "Resume";
      togglePauseBtn.setAttribute("aria-pressed", String(!appState.running));
    }

    function setScreen(nextScreen) {
      appState.screen = nextScreen;
      menu.setScreen(nextScreen, instructionsReturnScreen);
      syncHeaderAndHud();
      renderer.render(ctx, appState);
    }

    function openInstructions(fromScreen) {
      instructionsReturnScreen = fromScreen;
      setScreen("instructions");
    }

    function backFromInstructions() {
      setScreen(instructionsReturnScreen);
    }

    function startLevel() {
      instructionsReturnScreen = "menu";
      stateApi.resetRunState(appState);
      appState.running = true;
      setScreen("playing");
    }

    function selectLevel(levelId) {
      appState.selectedLevelId = levelId;
      menu.setSelectedLevel(levelId);
      syncHeaderAndHud();
    }

    const menu = createMenuController({
      onPlay: startLevel,
      onSelectLevel: selectLevel,
      onOpenInstructions: () => openInstructions("menu"),
      onBackFromInstructions: backFromInstructions,
    });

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

      const activeLevel = stateApi.getLevelById(appState.selectedLevelId);

      // Keep the alpine tramway gently animated behind the menu/instructions screen.
      if (appState.screen !== "playing") {
        previewTime += dt;
        appState.gondola.swayAngle =
          Math.sin(previewTime * activeLevel.previewSwayFreq) * activeLevel.previewSwayAmp;
        appState.anemometer.rotorAngle =
          (appState.anemometer.rotorAngle + dt * activeLevel.previewRotorSpeed) % (Math.PI * 2);
        return;
      }

      if (!appState.running) return;

      appState.deltaTime = dt;
      appState.elapsedTime += dt;
      appState.frameCount += 1;

      // Placeholder motion driven by selected level until full wind physics phase.
      appState.gondola.swayAngle =
        Math.sin(appState.elapsedTime * activeLevel.previewSwayFreq) * activeLevel.previewSwayAmp;
      appState.anemometer.rotorAngle =
        (appState.anemometer.rotorAngle + dt * activeLevel.previewRotorSpeed) % (Math.PI * 2);
    }

    function render() {
      renderer.render(ctx, appState);
      syncHeaderAndHud();
    }

    function togglePause() {
      if (appState.screen !== "playing") return;
      appState.running = !appState.running;
      syncHeaderAndHud();
      renderer.render(ctx, appState);
    }

    function resetSimulation() {
      if (appState.screen !== "playing") return;
      stateApi.resetState(appState);
      syncHeaderAndHud();
      renderer.render(ctx, appState);
    }

    guideBtn.addEventListener("click", () => openInstructions("playing"));
    menuBtn.addEventListener("click", () => setScreen("menu"));
    togglePauseBtn.addEventListener("click", togglePause);
    resetBtn.addEventListener("click", resetSimulation);

    global.addEventListener("resize", handleResize);
    global.addEventListener("keydown", (event) => {
      if (event.target.tagName === "INPUT" || event.target.tagName === "TEXTAREA") return;

      if (event.code === "Escape") {
        if (appState.screen === "instructions") {
          event.preventDefault();
          backFromInstructions();
        } else if (appState.screen === "playing") {
          event.preventDefault();
          setScreen("menu");
        }
        return;
      }

      if (appState.screen !== "playing") return;

      if (event.code === "Space") {
        event.preventDefault();
        togglePause();
      } else if (event.code === "KeyR") {
        resetSimulation();
      }
    });

    menu.buildLevelCards(appState.selectedLevelId);
    handleResize();
    setScreen("menu");

    const loop = createGameLoop({ onUpdate: update, onRender: render });
    loop.start();
  }

  document.addEventListener("DOMContentLoaded", init);
})(window);
