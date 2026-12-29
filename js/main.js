(function (global) {
  "use strict";

  const {
    CONFIG,
    rotors: rotorsApi,
    state: stateApi,
    renderer,
    createGameLoop,
    createHudController,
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
    const heldKeys = new Set();
    let shiftHeld = false;
    let dragState = null;
    let previewTime = 0;
    let instructionsReturnScreen = "menu";

    function selectRotor(index) {
      if (!appState.rotors || !appState.rotors.length) return;
      const clamped = Math.max(0, Math.min(index, appState.rotors.length - 1));
      appState.selectedRotorIndex = clamped;
      appState.anemometer.tiltAngle = appState.rotors[clamped].tiltAngle;
      syncHeaderAndHud();
      renderer.render(ctx, appState);
    }

    function setSelectedRotorAngle(targetDeg) {
      const rotor = appState.rotors && appState.rotors[appState.selectedRotorIndex];
      if (!rotor) return;
      const result = rotorsApi.setRotorAngle(rotor, targetDeg);
      appState.anemometer.tiltAngle = result.angle;
      rotor.efficiency = rotorsApi.getRotorEfficiency(result.angle, appState.wind.direction);
      syncHeaderAndHud();
      renderer.render(ctx, appState);
    }

    function nudgeSelectedRotor(deltaDeg) {
      const rotor = appState.rotors && appState.rotors[appState.selectedRotorIndex];
      if (!rotor) return;
      setSelectedRotorAngle(rotor.tiltAngle + deltaDeg);
    }

    const hud = createHudController({
      onSelectRotor: selectRotor,
      onNudgeRotor: nudgeSelectedRotor,
      onSetRotorAngle: setSelectedRotorAngle,
    });

    function syncHeaderAndHud() {
      const activeLevel = stateApi.getLevelById(appState.selectedLevelId);
      const inPlaying = appState.screen === "playing";

      guideBtn.classList.toggle("is-hidden", !inPlaying);
      menuBtn.classList.toggle("is-hidden", !inPlaying);
      togglePauseBtn.classList.toggle("is-hidden", !inPlaying);
      resetBtn.classList.toggle("is-hidden", !inPlaying);

      hud.setVisible(inPlaying);
      if (inPlaying) {
        hud.update(appState);
      }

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
      heldKeys.clear();
      shiftHeld = false;
      dragState = null;
      appState.hoveredRotorIndex = -1;
      canvas.style.cursor = "";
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
      const level = stateApi.getLevelById(levelId);
      appState.rotors = rotorsApi.createInitialRotors(level);
      appState.selectedRotorIndex = 0;
      appState.wind.speed = level.windBase;
      appState.wind.zone = stateApi.getWindZone(level.windBase);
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

    function applyKeyboardRotorInput(dt) {
      let tiltDir = 0;
      if (heldKeys.has("ArrowLeft") || heldKeys.has("KeyA") || heldKeys.has("KeyQ")) {
        tiltDir -= 1;
      }
      if (heldKeys.has("ArrowRight") || heldKeys.has("KeyD") || heldKeys.has("KeyE")) {
        tiltDir += 1;
      }

      const selectedRotor = appState.rotors[appState.selectedRotorIndex];
      if (tiltDir === 0 || !selectedRotor) return;

      const rate =
        CONFIG.ROTORS.adjustSpeedDegPerSec *
        (shiftHeld ? CONFIG.ROTORS.fineMultiplier : 1);
      const result = rotorsApi.setRotorAngle(selectedRotor, selectedRotor.tiltAngle + tiltDir * rate * dt);
      appState.anemometer.tiltAngle = result.angle;
      selectedRotor.efficiency = rotorsApi.getRotorEfficiency(result.angle, appState.wind.direction);
    }

    function updateTelemetry(level, t, dt) {
      const wave =
        Math.sin(t * 0.65) * level.windAmp +
        Math.pow(Math.max(0, Math.sin(t * 0.42 + 1.1)), 2) * level.windGustAmp;
      const windSpeed = Math.min(
        CONFIG.WIND_GAUGE.max,
        Math.max(CONFIG.WIND_GAUGE.min, level.windBase + wave)
      );

      appState.wind.speed = windSpeed;
      appState.wind.direction = Math.sin(t * 0.35) * 14;
      appState.wind.zone = stateApi.getWindZone(windSpeed);

      // Gust peak tracks recent highs and gently decays.
      if (windSpeed > appState.wind.gustPeak) {
        appState.wind.gustPeak = windSpeed;
      } else {
        appState.wind.gustPeak = Math.max(windSpeed, appState.wind.gustPeak - dt * 1.6);
      }

      // Spin all three tower cable-sheave rotors according to wind & individual tilt angle.
      rotorsApi.updateRotors(appState.rotors, appState.wind, dt);

      // Sync cabin roof anemometer angle & spin to the selected rotor.
      const selectedRotor = appState.rotors[appState.selectedRotorIndex];
      if (selectedRotor) {
        appState.anemometer.tiltAngle = selectedRotor.tiltAngle;
        appState.anemometer.rotorAngle =
          (appState.anemometer.rotorAngle + selectedRotor.spinSpeed * dt) % (Math.PI * 2);
      }

      // Cabin ballast slosh and cable sway respond to wind speed.
      const gustFactor =
        (windSpeed - level.windBase) / Math.max(1, level.windAmp + level.windGustAmp);
      appState.water.slosh =
        Math.sin(t * level.previewSwayFreq) * Math.min(1, 0.25 + windSpeed / 60);

      const swayAmp = level.previewSwayAmp * (0.75 + 0.35 * Math.max(0, gustFactor));
      appState.gondola.swayAngle = Math.sin(t * level.previewSwayFreq) * swayAmp;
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

      // Keep the alpine tramway & sheave rotors animated behind the menu/instructions screen.
      if (appState.screen !== "playing") {
        previewTime += dt;
        const previewWind = { speed: activeLevel.windBase, direction: 0 };
        rotorsApi.updateRotors(appState.rotors, previewWind, dt);
        appState.anemometer.tiltAngle = 0;
        appState.gondola.swayAngle =
          Math.sin(previewTime * activeLevel.previewSwayFreq) * activeLevel.previewSwayAmp;
        appState.anemometer.rotorAngle =
          (appState.anemometer.rotorAngle + dt * activeLevel.previewRotorSpeed) % (Math.PI * 2);
        return;
      }

      // Allow responsive keyboard angle adjustments even while paused.
      applyKeyboardRotorInput(dt);

      if (!appState.running) return;

      appState.deltaTime = dt;
      appState.elapsedTime += dt;
      appState.frameCount += 1;

      updateTelemetry(activeLevel, appState.elapsedTime, dt);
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

    function getCanvasPoint(event) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
      };
    }

    canvas.addEventListener("pointerdown", (event) => {
      if (appState.screen !== "playing") return;
      const pt = getCanvasPoint(event);
      const hitIndex = rotorsApi.hitTestRotor(appState.environment, pt.x, pt.y);
      if (hitIndex === -1) return;

      selectRotor(hitIndex);
      dragState = {
        pointerId: event.pointerId,
        rotorIndex: hitIndex,
        startX: pt.x,
        startAngle: appState.rotors[hitIndex].tiltAngle,
      };
      canvas.setPointerCapture(event.pointerId);
      canvas.style.cursor = "ew-resize";
    });

    canvas.addEventListener("pointermove", (event) => {
      if (appState.screen !== "playing") return;
      const pt = getCanvasPoint(event);

      if (dragState && event.pointerId === dragState.pointerId) {
        const rotor = appState.rotors[dragState.rotorIndex];
        if (rotor) {
          const sens =
            CONFIG.ROTORS.dragDegPerPx *
            (event.shiftKey ? CONFIG.ROTORS.fineMultiplier : 1);
          const result = rotorsApi.setRotorAngle(
            rotor,
            dragState.startAngle + (pt.x - dragState.startX) * sens
          );
          appState.anemometer.tiltAngle = result.angle;
          rotor.efficiency = rotorsApi.getRotorEfficiency(result.angle, appState.wind.direction);
          syncHeaderAndHud();
          renderer.render(ctx, appState);
        }
        return;
      }

      const hoverIndex = rotorsApi.hitTestRotor(appState.environment, pt.x, pt.y);
      appState.hoveredRotorIndex = hoverIndex;
      canvas.style.cursor = hoverIndex !== -1 ? "pointer" : "";
    });

    canvas.addEventListener("dblclick", (event) => {
      if (appState.screen !== "playing") return;
      const pt = getCanvasPoint(event);
      const hitIndex = rotorsApi.hitTestRotor(appState.environment, pt.x, pt.y);
      if (hitIndex === -1) return;
      selectRotor(hitIndex);
      setSelectedRotorAngle(0);
    });

    canvas.addEventListener(
      "wheel",
      (event) => {
        if (appState.screen !== "playing") return;
        event.preventDefault();
        const pt = getCanvasPoint(event);
        const hitIndex = rotorsApi.hitTestRotor(appState.environment, pt.x, pt.y);
        if (hitIndex !== -1 && hitIndex !== appState.selectedRotorIndex) {
          selectRotor(hitIndex);
        }
        const direction = event.deltaY < 0 ? 1 : -1;
        const step = event.shiftKey ? CONFIG.ROTORS.nudgeStep * 2 : CONFIG.ROTORS.wheelStep;
        nudgeSelectedRotor(direction * step);
      },
      { passive: false }
    );

    function endDrag(event) {
      if (!dragState || event.pointerId !== dragState.pointerId) return;
      if (canvas.hasPointerCapture(event.pointerId)) {
        canvas.releasePointerCapture(event.pointerId);
      }
      dragState = null;
      canvas.style.cursor = appState.hoveredRotorIndex !== -1 ? "pointer" : "";
    }

    canvas.addEventListener("pointerup", endDrag);
    canvas.addEventListener("pointercancel", endDrag);
    canvas.addEventListener("pointerleave", () => {
      if (!dragState) {
        appState.hoveredRotorIndex = -1;
        canvas.style.cursor = "";
      }
    });

    guideBtn.addEventListener("click", () => openInstructions("playing"));
    menuBtn.addEventListener("click", () => setScreen("menu"));
    togglePauseBtn.addEventListener("click", togglePause);
    resetBtn.addEventListener("click", resetSimulation);

    global.addEventListener("resize", handleResize);
    global.addEventListener("blur", () => {
      heldKeys.clear();
      shiftHeld = false;
    });

    global.addEventListener("keydown", (event) => {
      if (event.target.tagName === "INPUT" || event.target.tagName === "TEXTAREA") return;

      shiftHeld = event.shiftKey;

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

      if (event.code === "Digit1") {
        selectRotor(0);
      } else if (event.code === "Digit2") {
        selectRotor(1);
      } else if (event.code === "Digit3") {
        selectRotor(2);
      } else if (event.code === "Tab") {
        event.preventDefault();
        selectRotor((appState.selectedRotorIndex + 1) % appState.rotors.length);
      } else if (event.code === "Digit0" || event.code === "KeyC") {
        setSelectedRotorAngle(0);
      } else if (event.code === "Home") {
        event.preventDefault();
        setSelectedRotorAngle(CONFIG.ROTORS.minTilt);
      } else if (event.code === "End") {
        event.preventDefault();
        setSelectedRotorAngle(CONFIG.ROTORS.maxTilt);
      } else if (
        event.code === "ArrowLeft" ||
        event.code === "ArrowRight" ||
        event.code === "KeyA" ||
        event.code === "KeyD" ||
        event.code === "KeyQ" ||
        event.code === "KeyE"
      ) {
        if (event.code === "ArrowLeft" || event.code === "ArrowRight") {
          event.preventDefault();
        }
        heldKeys.add(event.code);
      } else if (event.code === "Space") {
        event.preventDefault();
        togglePause();
      } else if (event.code === "KeyR") {
        resetSimulation();
      }
    });

    global.addEventListener("keyup", (event) => {
      shiftHeld = event.shiftKey;
      heldKeys.delete(event.code);
    });

    menu.buildLevelCards(appState.selectedLevelId);
    handleResize();
    setScreen("menu");

    const loop = createGameLoop({ onUpdate: update, onRender: render });
    loop.start();
  }

  document.addEventListener("DOMContentLoaded", init);
})(window);
