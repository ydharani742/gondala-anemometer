(function (global) {
  "use strict";

  const {
    CONFIG,
    rotors: rotorsApi,
    wind: windApi,
    water: waterApi,
    scoring: scoringApi,
    conditions: conditionsApi,
    createAudioController,
    progression: progressApi,
    state: stateApi,
    renderer,
    createGameLoop,
    createHudController,
    createMenuController,
  } = global.GondolaApp;

  function init() {
    const canvas = document.getElementById("game-canvas");
    const ctx = canvas.getContext("2d");
    const soundBtn = document.getElementById("sound-btn");
    const guideBtn = document.getElementById("guide-btn");
    const menuBtn = document.getElementById("menu-btn");
    const togglePauseBtn = document.getElementById("toggle-pause-btn");
    const resetBtn = document.getElementById("reset-btn");
    const levelValue = document.getElementById("level-value");
    const statusValue = document.getElementById("status-value");
    const fpsValue = document.getElementById("fps-value");
    const scoreValue = document.getElementById("score-value");
    const timeValue = document.getElementById("time-value");
    const tutorialBar = document.getElementById("tutorial-bar");
    const tutorialStepBadge = document.getElementById("tutorial-step-badge");
    const tutorialTitle = document.getElementById("tutorial-title");
    const tutorialBody = document.getElementById("tutorial-body");
    const tutorialDismissBtn = document.getElementById("tutorial-dismiss-btn");
    const completeOverlay = document.getElementById("complete-overlay");
    const completeCard = document.getElementById("complete-card");
    const completeIcon = document.getElementById("complete-icon");
    const completeEyebrow = document.getElementById("complete-eyebrow");
    const completeTitle = document.getElementById("complete-title");
    const completeSubtitle = document.getElementById("complete-subtitle");
    const completeTip = document.getElementById("complete-tip");
    const completeStars = document.getElementById("complete-stars");
    const completeScore = document.getElementById("complete-score");
    const completeTime = document.getElementById("complete-time");
    const completeRemaining = document.getElementById("complete-remaining");
    const completeAccuracy = document.getElementById("complete-accuracy");
    const completeBreakdown = document.getElementById("complete-breakdown");
    const completeUnlockBanner = document.getElementById("complete-unlock-banner");
    const completeReplayBtn = document.getElementById("complete-replay-btn");
    const completeNextBtn = document.getElementById("complete-next-btn");
    const completeMenuBtn = document.getElementById("complete-menu-btn");
    const pauseOverlay = document.getElementById("pause-overlay");
    const pauseSubtitle = document.getElementById("pause-subtitle");
    const pauseScore = document.getElementById("pause-score");
    const pauseRemaining = document.getElementById("pause-remaining");
    const pauseWater = document.getElementById("pause-water");
    const pauseResumeBtn = document.getElementById("pause-resume-btn");
    const pauseRestartBtn = document.getElementById("pause-restart-btn");
    const pauseGuideBtn = document.getElementById("pause-guide-btn");
    const pauseMenuBtn = document.getElementById("pause-menu-btn");
    const waterAlertToast = document.getElementById("water-alert-toast");

    const appState = stateApi.createInitialState();
    appState.progress = progressApi.loadProgress();
    appState.eqFlash = 0;
    const audio = createAudioController();
    let wasEqualized = false;
    let waterAlertTimer = 0;

    function syncSoundBtn() {
      if (!soundBtn) return;
      const muted = audio.isMuted();
      soundBtn.textContent = muted ? "Sound: Off" : "Sound: On";
      soundBtn.classList.toggle("is-muted", muted);
      soundBtn.setAttribute("aria-pressed", String(muted));
    }

    function toggleSound() {
      audio.toggleMute();
      syncSoundBtn();
    }

    function checkEqualizationTransition() {
      const nowEq = Boolean(appState.equalization && appState.equalization.isEqualized);
      if (nowEq && !wasEqualized && appState.screen === "playing") {
        appState.eqFlash = 1;
        audio.playEqualizedChime();
      }
      wasEqualized = nowEq;
    }

    function showWaterAlert(message, duration, variant) {
      waterAlertTimer = duration || 2.4;
      if (waterAlertToast) {
        waterAlertToast.textContent = message;
        waterAlertToast.classList.toggle("is-info", variant === "info");
        waterAlertToast.classList.remove("is-hidden");
      }
    }

    function updateWaterAlert(dt) {
      if (waterAlertTimer <= 0) return;
      waterAlertTimer = Math.max(0, waterAlertTimer - dt);
      if (waterAlertTimer === 0 && waterAlertToast) {
        waterAlertToast.classList.add("is-hidden");
        waterAlertToast.classList.remove("is-info");
      }
    }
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
      if (result.locked) {
        audio.playLimitThud(true);
        showWaterAlert(`${rotor.label} lower control lever is submerged — locked!`, 2.0);
        syncHeaderAndHud();
        renderer.render(ctx, appState);
        return;
      }
      if (result.clamped) {
        audio.playLimitThud(false);
      } else if (Math.abs(result.delta) >= 0.4) {
        audio.playRotorTick(result.angle);
      }
      appState.anemometer.tiltAngle = result.angle;
      windApi.recalculateReadings(appState);
      checkEqualizationTransition();
      if (appState.running && Math.abs(result.delta) >= 0.5) {
        // Subtle mechanical impulse along the connected cable when running
        appState.gondola.swayAngle += result.delta * 0.0011;
      }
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

    function formatClock(seconds) {
      const total = Math.max(0, Math.floor(seconds));
      const mins = Math.floor(total / 60);
      const secs = total % 60;
      return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
    }

    function updateTutorialUI() {
      const tut = appState.tutorial;
      const inPlaying = appState.screen === "playing";
      const completed = Boolean(appState.completion && appState.completion.completed);
      const showTutorial = inPlaying && tut && tut.active && !tut.dismissed && !completed;

      tutorialBar.classList.toggle("is-hidden", !showTutorial);
      if (!showTutorial) return;

      const eq = appState.equalization;
      const targetRotor = appState.rotors[tut.targetIndex];
      const targetLabel = targetRotor ? targetRotor.label : "T3";

      if (appState.selectedRotorIndex === tut.targetIndex) {
        tut.targetSelected = true;
      }
      if (targetRotor && Math.abs(targetRotor.tiltAngle - tut.startAngle) >= 8) {
        tut.targetAdjusted = true;
      }

      if (eq.isEqualized) {
        tut.step = 4;
      } else if (tut.targetAdjusted) {
        tut.step = 3;
      } else if (tut.targetSelected) {
        tut.step = 2;
      } else {
        tut.step = 1;
      }

      tutorialStepBadge.textContent = `${tut.step} / 4`;
      if (tut.step === 1) {
        tutorialTitle.textContent = `Select Tower ${targetLabel}`;
        tutorialBody.textContent = `Click ${targetLabel} on the cable (or press 3) — its gauge is running low (▼).`;
      } else if (tut.step === 2) {
        tutorialTitle.textContent = `Adjust ${targetLabel}'s Rotor Angle`;
        tutorialBody.textContent = `Drag ${targetLabel}, scroll the wheel, or press D / → to aim it closer to 0°.`;
      } else if (tut.step === 3) {
        tutorialTitle.textContent = "Equalize All Three Gauges";
        tutorialBody.textContent = `Match T1, T2, and T3 within Δ ≤ ${eq.tolerance.toFixed(1)} km/h (currently Δ ${eq.spread.toFixed(1)}).`;
      } else {
        const goal = eq.holdGoal || 3.0;
        tutorialTitle.textContent = "Hold Steady!";
        tutorialBody.textContent = `Gauges equalized! Hold steady for ${goal.toFixed(1)}s (${eq.holdTime.toFixed(1)}s / ${goal.toFixed(1)}s) to clear Level 1.`;
      }
    }

    function updateCompletionUI() {
      const comp = appState.completion;
      const inPlaying = appState.screen === "playing";
      const ended = Boolean(comp && (comp.completed || comp.failed));
      const show = inPlaying && ended;
      completeOverlay.classList.toggle("is-hidden", !show);
      completeOverlay.setAttribute("aria-hidden", String(!show));
      if (!show) return;

      const activeLevel = stateApi.getLevelById(appState.selectedLevelId);
      const nextIndex = CONFIG.LEVELS.findIndex((l) => l.id === activeLevel.id) + 1;
      const hasNext = comp.completed && nextIndex > 0 && nextIndex < CONFIG.LEVELS.length;

      if (completeCard) {
        completeCard.classList.toggle("is-victory", Boolean(comp.completed));
        completeCard.classList.toggle("is-failure", Boolean(comp.failed));
      }
      if (completeIcon) {
        completeIcon.textContent = comp.failed
          ? comp.failType === "timeout"
            ? "⏰"
            : comp.failType === "unsolvable"
              ? "⚠️"
              : "🌊"
          : !hasNext && activeLevel.number === CONFIG.LEVELS.length
            ? "🏆"
            : "🎉";
      }

      if (completeEyebrow) {
        completeEyebrow.textContent = comp.failed
          ? comp.failType === "timeout"
            ? "Time Expired"
            : comp.failType === "unsolvable"
              ? "Stage Unsolvable"
              : "Controls Submerged"
          : !hasNext && activeLevel.number === CONFIG.LEVELS.length
            ? "All 6 Levels Cleared"
            : "Stage Cleared";
        completeEyebrow.className = comp.failed
          ? "menu-eyebrow menu-eyebrow--danger"
          : "menu-eyebrow menu-eyebrow--success";
      }

      completeTitle.textContent = comp.failed
        ? comp.failType === "timeout"
          ? "Time's Up!"
          : comp.failType === "unsolvable"
            ? "Cannot Equalize"
            : `Level ${activeLevel.number} Flooded`
        : !hasNext && activeLevel.number === CONFIG.LEVELS.length
          ? "Master Operator!"
          : `Level ${activeLevel.number} Complete!`;
      completeSubtitle.textContent = comp.failed
        ? comp.reason || "Rising water submerged all lower control levers before equalization."
        : !hasNext && activeLevel.number === CONFIG.LEVELS.length
          ? `Conquered ${activeLevel.name} across all ${appState.rotors.length} towers under gale winds and rising floodwater!`
          : `${activeLevel.name} gauges held equalized for ${(appState.equalization.holdGoal || 3).toFixed(1)}s.`;

      if (completeTip) {
        const showTip = Boolean(comp.failed && comp.tip);
        completeTip.classList.toggle("is-hidden", !showTip);
        if (showTip) completeTip.textContent = comp.tip;
      }

      if (completeStars) {
        const showStars = comp.completed && comp.stars;
        completeStars.classList.toggle("is-hidden", !showStars);
        if (showStars) {
          completeStars.textContent = "★".repeat(comp.stars) + "☆".repeat(3 - comp.stars);
        }
      }
      if (completeScore) {
        completeScore.textContent = (comp.score || 0).toLocaleString();
      }
      completeTime.textContent = formatClock(comp.time);
      if (completeRemaining) {
        completeRemaining.textContent = scoringApi.formatTime(comp.remainingTime || 0);
      }
      completeAccuracy.textContent = `${comp.accuracy}%`;
      if (completeBreakdown) {
        const b = comp.breakdown;
        completeBreakdown.classList.toggle("is-hidden", !b);
        if (b) {
          completeBreakdown.textContent = `Clear +${b.baseClear} · Acc +${b.accuracyBonus} · Prec +${b.precisionBonus} · Time +${b.timeBonus} · Hold +${b.holdBonus}`;
        }
      }
      if (completeUnlockBanner) {
        const newlyUnlocked = comp.newlyUnlockedLevel;
        completeUnlockBanner.classList.toggle("is-hidden", !newlyUnlocked);
        if (newlyUnlocked) {
          completeUnlockBanner.textContent = `🔓 Level ${newlyUnlocked.number}: ${newlyUnlocked.name} Unlocked!`;
        }
      }
      completeReplayBtn.textContent = comp.failed ? "Retry Level" : "Replay";
      completeNextBtn.classList.toggle("is-hidden", !hasNext);
      if (hasNext) {
        completeNextBtn.textContent = `Next: Level ${CONFIG.LEVELS[nextIndex].number}`;
      }
    }

    function triggerLevelComplete() {
      if (appState.completion.completed || appState.completion.failed) return;
      const activeLevel = stateApi.getLevelById(appState.selectedLevelId);
      const accuracy = appState.wind.accuracy ?? 100;
      const spread = appState.equalization.spread;
      const breakdown = scoringApi.calculateClearScore(activeLevel, {
        remainingTime: appState.remainingTime,
        accuracy,
        spread,
        holdBonus: appState.score.holdBonus,
      });

      appState.score.current = breakdown.total;
      const stats = {
        time: appState.elapsedTime,
        remainingTime: breakdown.remainingTime,
        accuracy,
        spread,
        score: breakdown.total,
        stars: breakdown.stars,
      };
      const outcome = progressApi.recordLevelClear(appState.progress, activeLevel, stats);
      appState.progress = outcome.progress;

      appState.completion = {
        completed: true,
        failed: false,
        failType: "",
        reason: "",
        newlyUnlockedLevel: outcome.newlyUnlockedLevel,
        time: stats.time,
        remainingTime: stats.remainingTime,
        accuracy: stats.accuracy,
        spread: stats.spread,
        score: breakdown.total,
        stars: breakdown.stars,
        breakdown,
      };
      menu.buildLevelCards(appState.selectedLevelId, appState.progress);
      appState.eqFlash = 1;
      audio.playVictoryFanfare();
      syncHeaderAndHud();
      renderer.render(ctx, appState);
    }

    function triggerLevelFailed(reason, failType, tip) {
      if (appState.completion.completed || appState.completion.failed) return;
      appState.completion = {
        completed: false,
        failed: true,
        failType: failType || "flooded",
        reason,
        tip: tip || "",
        time: appState.elapsedTime,
        remainingTime: Math.max(0, appState.remainingTime),
        accuracy: appState.wind.accuracy ?? 100,
        spread: appState.equalization.spread,
        score: appState.score.current,
        stars: 0,
        breakdown: null,
      };
      audio.playFailureTone();
      syncHeaderAndHud();
      renderer.render(ctx, appState);
    }

    function updatePauseUI() {
      const inPlaying = appState.screen === "playing";
      const ended = Boolean(
        appState.completion && (appState.completion.completed || appState.completion.failed)
      );
      const showPause = inPlaying && !appState.running && !ended;
      if (!pauseOverlay) return;

      pauseOverlay.classList.toggle("is-hidden", !showPause);
      pauseOverlay.setAttribute("aria-hidden", String(!showPause));
      if (!showPause) return;

      const activeLevel = stateApi.getLevelById(appState.selectedLevelId);
      if (pauseSubtitle) {
        pauseSubtitle.textContent = `Level ${activeLevel.number} · ${activeLevel.name}`;
      }
      if (pauseScore) {
        pauseScore.textContent = (appState.score ? appState.score.current : 0).toLocaleString();
      }
      if (pauseRemaining) {
        pauseRemaining.textContent = scoringApi.formatTime(appState.remainingTime);
      }
      if (pauseWater) {
        pauseWater.textContent = `${Math.round(appState.water.level)}%`;
      }
    }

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
      updateTutorialUI();
      updatePauseUI();
      updateCompletionUI();

      levelValue.textContent = `${activeLevel.number} · ${activeLevel.name}`;
      if (appState.screen === "menu") {
        statusValue.textContent = "Menu";
      } else if (appState.screen === "instructions") {
        statusValue.textContent = "Instructions";
      } else if (appState.completion && appState.completion.failed) {
        statusValue.textContent =
          appState.completion.failType === "timeout"
            ? "Time's Up"
            : appState.completion.failType === "unsolvable"
              ? "Unsolvable"
              : "Flooded";
      } else if (appState.completion && appState.completion.completed) {
        statusValue.textContent = "Complete";
      } else {
        statusValue.textContent = appState.running ? "Running" : "Paused";
      }

      if (scoreValue) {
        scoreValue.textContent = (appState.score ? appState.score.current : 0).toLocaleString();
      }
      fpsValue.textContent = Math.round(appState.fps).toString();
      timeValue.textContent = scoringApi.formatTime(appState.remainingTime);

      togglePauseBtn.textContent = appState.running ? "Pause" : "Resume";
      togglePauseBtn.setAttribute("aria-pressed", String(!appState.running));
    }

    function setScreen(nextScreen) {
      appState.screen = nextScreen;
      heldKeys.clear();
      shiftHeld = false;
      dragState = null;
      appState.hoveredRotorIndex = -1;
      waterAlertTimer = 0;
      if (waterAlertToast) waterAlertToast.classList.add("is-hidden");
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
      const level = stateApi.getLevelById(appState.selectedLevelId);
      if (!progressApi.isLevelUnlocked(appState.progress, level)) return;
      instructionsReturnScreen = "menu";
      stateApi.resetRunState(appState);
      wasEqualized = false;
      appState.eqFlash = 0;
      renderer.resizeCanvas(canvas, ctx, appState);
      windApi.recalculateReadings(appState);
      appState.wind.gustPeak = appState.wind.speed;
      appState.running = true;
      setScreen("playing");
    }

    function selectLevel(levelId) {
      const level = stateApi.getLevelById(levelId);
      if (!progressApi.isLevelUnlocked(appState.progress, level)) return;
      appState.selectedLevelId = levelId;
      appState.rotors = rotorsApi.createInitialRotors(level);
      appState.selectedRotorIndex = 0;
      appState.gondola.progress =
        level.gondolaProgress !== undefined ? level.gondolaProgress : 0.375;
      appState.wind.ambientSpeed = level.windBase;
      appState.wind.direction = 0;
      renderer.resizeCanvas(canvas, ctx, appState);
      windApi.recalculateReadings(appState);
      appState.wind.gustPeak = appState.wind.speed;
      menu.setSelectedLevel(levelId, appState.progress);
      syncHeaderAndHud();
    }

    function handleResetProgress() {
      appState.progress = progressApi.resetProgress();
      appState.selectedLevelId = CONFIG.LEVELS[0].id;
      menu.buildLevelCards(appState.selectedLevelId, appState.progress);
      selectLevel(appState.selectedLevelId);
    }

    const menu = createMenuController({
      onPlay: startLevel,
      onSelectLevel: selectLevel,
      onOpenInstructions: () => openInstructions("menu"),
      onBackFromInstructions: backFromInstructions,
      onResetProgress: handleResetProgress,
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
      if (result.locked) {
        audio.playLimitThud(true);
      } else if (result.clamped) {
        audio.playLimitThud(false);
      } else if (Math.abs(result.delta) >= 0.25) {
        audio.playRotorTick(result.angle);
      }
      appState.anemometer.tiltAngle = result.angle;
      windApi.recalculateReadings(appState);
      checkEqualizationTransition();
    }

    function updateTelemetry(level, t, dt) {
      // Advance ambient wind conditions and compute rotor-based wind readings.
      windApi.updateWind(appState, level, t, dt);

      // Spin all three tower cable-sheave rotors from local wind & tilt angle.
      rotorsApi.updateRotors(appState.rotors, appState.wind, dt);

      // Sync cabin roof anemometer angle & spin to the selected rotor.
      const selectedRotor = appState.rotors[appState.selectedRotorIndex];
      if (selectedRotor) {
        appState.anemometer.tiltAngle = selectedRotor.tiltAngle;
        appState.anemometer.rotorAngle =
          (appState.anemometer.rotorAngle + selectedRotor.spinSpeed * dt) % (Math.PI * 2);
      }

      // Predictable crosswind forces scale smoothly by level difficulty.
      const ambientWind = appState.wind.ambientSpeed;
      const cw = windApi.computeCrosswindForce(level, t);
      const eqDamp = appState.equalization && appState.equalization.isEqualized ? 0.65 : 1.0;

      appState.water.slosh =
        Math.sin(t * level.previewSwayFreq) * Math.min(1, 0.2 + cw.force * 0.85) * eqDamp;

      // Advance cable phase gradually based on predictable crosswind frequency.
      const blend = Math.min(1, dt * 2.2);
      appState.cableSway.phase += dt * cw.targetFreq * (0.9 + cw.envelope * 0.25);
      appState.cableSway.ampX += (cw.targetAmpX * eqDamp - appState.cableSway.ampX) * blend;
      appState.cableSway.ampY += (cw.targetAmpY * eqDamp - appState.cableSway.ampY) * blend;
      appState.cableSway.force = cw.force * eqDamp;
      appState.cableSway.intensity = cw.intensity;
      appState.cableSway.phaseLabel = cw.phaseLabel;
      appState.cableSway.cyclePhase = cw.cyclePhase;
      appState.cableSway.dirSign = cw.dirSign;
      appState.cableSway.level =
        appState.cableSway.ampY >= 16
          ? "high"
          : appState.cableSway.ampY >= 6
            ? "mild"
            : "low";

      const swayAmp =
        level.previewSwayAmp * (0.65 + 0.55 * cw.envelope) * eqDamp;
      appState.gondola.swayAngle = Math.sin(appState.cableSway.phase * 0.9) * swayAmp;

      // Rising floodwater every 10 seconds detects and locks submerged lower control levers.
      const waterOutcome = waterApi.updateWaterSystem(appState, level, dt);
      if (waterOutcome.newlySubmerged.length > 0) {
        const names = waterOutcome.newlySubmerged.map((r) => r.label).join(", ");
        audio.playWaterSurge();
        audio.playLimitThud(true);
        showWaterAlert(`⚠ Water surge! ${names} lower lever submerged — control locked.`, 3.0);
      } else if (waterOutcome.surged && !waterOutcome.allSubmerged) {
        audio.playWaterSurge();
        showWaterAlert(`⚠ Floodwater surged +${appState.water.riseStep}%!`, 2.0);
      }
      checkEqualizationTransition();
      return waterOutcome;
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
        const previewCw = windApi.computeCrosswindForce(activeLevel, previewTime);
        appState.cableSway.phase += dt * previewCw.targetFreq;
        appState.cableSway.ampX = previewCw.targetAmpX * 0.6;
        appState.cableSway.ampY = previewCw.targetAmpY * 0.6;
        appState.cableSway.force = previewCw.force;
        appState.cableSway.phaseLabel = previewCw.phaseLabel;
        appState.anemometer.tiltAngle = 0;
        appState.gondola.swayAngle =
          Math.sin(previewTime * activeLevel.previewSwayFreq) * activeLevel.previewSwayAmp;
        appState.anemometer.rotorAngle =
          (appState.anemometer.rotorAngle + dt * activeLevel.previewRotorSpeed) % (Math.PI * 2);
        return;
      }

      const runEnded = Boolean(
        appState.completion && (appState.completion.completed || appState.completion.failed)
      );
      rotorsApi.decayRotorFeedback(appState.rotors, dt);
      if (appState.eqFlash > 0) {
        appState.eqFlash = Math.max(0, appState.eqFlash - dt * 1.35);
      }
      updateWaterAlert(dt);

      // Modulate continuous alpine wind audio based on active play state & wind speed.
      audio.updateWindBed(
        appState.wind.ambientSpeed,
        appState.cableSway ? appState.cableSway.force : 0,
        appState.running && !runEnded
      );

      if (!appState.running || runEnded) return;

      applyKeyboardRotorInput(dt);

      appState.deltaTime = dt;
      appState.elapsedTime += dt;
      appState.remainingTime = Math.max(0, appState.timeLimit - appState.elapsedTime);
      appState.frameCount += 1;

      const waterOutcome = updateTelemetry(activeLevel, appState.elapsedTime, dt);
      scoringApi.updateLiveScore(appState, dt);

      // Evaluate centralized win / lose conditions (victory, timeout, flooded, unsolvable).
      const verdict = conditionsApi.evaluateConditions(appState, waterOutcome, dt);
      if (verdict.outcome === "win") {
        triggerLevelComplete();
      } else if (verdict.outcome === "lose") {
        triggerLevelFailed(verdict.reason, verdict.failType, verdict.tip);
      }
    }

    function render() {
      renderer.render(ctx, appState);
      syncHeaderAndHud();
    }

    function togglePause() {
      if (appState.screen !== "playing") return;
      const ended = Boolean(
        appState.completion && (appState.completion.completed || appState.completion.failed)
      );
      if (ended) return;

      appState.running = !appState.running;
      heldKeys.clear();
      dragState = null;
      canvas.style.cursor = "";
      syncHeaderAndHud();
      renderer.render(ctx, appState);
      if (!appState.running && pauseResumeBtn) {
        pauseResumeBtn.focus({ preventScroll: true });
      }
    }

    function resetSimulation() {
      if (appState.screen !== "playing") return;
      // Clear active input and pointer drag state immediately.
      heldKeys.clear();
      shiftHeld = false;
      dragState = null;
      appState.hoveredRotorIndex = -1;
      canvas.style.cursor = "";

      // Reset rotor angles, water levels, wind conditions, cable sway, score & timer.
      stateApi.resetRunState(appState);
      wasEqualized = false;
      appState.eqFlash = 0;
      renderer.resizeCanvas(canvas, ctx, appState);
      windApi.recalculateReadings(appState);
      appState.wind.gustPeak = appState.wind.speed;
      appState.running = true;

      showWaterAlert("↺ Level restarted — rotors, water & wind reset.", 1.9, "info");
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
      if (appState.screen !== "playing" || !appState.running) return;
      if (appState.completion && (appState.completion.completed || appState.completion.failed)) return;
      audio.unlock();
      const pt = getCanvasPoint(event);
      let hitIndex = rotorsApi.hitTestRotor(appState.environment, pt.x, pt.y);
      if (hitIndex === -1) {
        hitIndex = waterApi.hitTestLever(appState.environment, appState, pt.x, pt.y);
      }
      if (hitIndex === -1) return;

      selectRotor(hitIndex);
      const rotor = appState.rotors[hitIndex];
      if (!waterApi.canUseRotor(rotor)) {
        rotor.lockedFlash = 1;
        audio.playLimitThud(true);
        showWaterAlert(`${rotor.label} lower control lever is submerged — locked!`, 2.0);
        syncHeaderAndHud();
        renderer.render(ctx, appState);
        return;
      }

      dragState = {
        pointerId: event.pointerId,
        rotorIndex: hitIndex,
        startX: pt.x,
        startAngle: rotor.tiltAngle,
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
          if (result.clamped) {
            audio.playLimitThud(false);
          } else if (Math.abs(result.delta) >= 0.4) {
            audio.playRotorTick(result.angle);
          }
          appState.anemometer.tiltAngle = result.angle;
          windApi.recalculateReadings(appState);
          checkEqualizationTransition();
          syncHeaderAndHud();
          renderer.render(ctx, appState);
        }
        return;
      }

      let hoverIndex = rotorsApi.hitTestRotor(appState.environment, pt.x, pt.y);
      if (hoverIndex === -1) {
        hoverIndex = waterApi.hitTestLever(appState.environment, appState, pt.x, pt.y);
      }
      appState.hoveredRotorIndex = hoverIndex;
      if (hoverIndex !== -1) {
        const hoveredRotor = appState.rotors[hoverIndex];
        canvas.style.cursor = waterApi.canUseRotor(hoveredRotor) ? "pointer" : "not-allowed";
      } else {
        canvas.style.cursor = "";
      }
    });

    canvas.addEventListener("dblclick", (event) => {
      if (appState.screen !== "playing" || !appState.running) return;
      if (appState.completion && (appState.completion.completed || appState.completion.failed)) return;
      const pt = getCanvasPoint(event);
      let hitIndex = rotorsApi.hitTestRotor(appState.environment, pt.x, pt.y);
      if (hitIndex === -1) {
        hitIndex = waterApi.hitTestLever(appState.environment, appState, pt.x, pt.y);
      }
      if (hitIndex === -1) return;
      selectRotor(hitIndex);
      setSelectedRotorAngle(0);
    });

    canvas.addEventListener(
      "wheel",
      (event) => {
        if (appState.screen !== "playing" || !appState.running) return;
        if (appState.completion && (appState.completion.completed || appState.completion.failed)) return;
        event.preventDefault();
        const pt = getCanvasPoint(event);
        let hitIndex = rotorsApi.hitTestRotor(appState.environment, pt.x, pt.y);
        if (hitIndex === -1) {
          hitIndex = waterApi.hitTestLever(appState.environment, appState, pt.x, pt.y);
        }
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

    if (soundBtn) soundBtn.addEventListener("click", toggleSound);
    guideBtn.addEventListener("click", () => openInstructions("playing"));
    menuBtn.addEventListener("click", () => setScreen("menu"));
    togglePauseBtn.addEventListener("click", togglePause);
    resetBtn.addEventListener("click", resetSimulation);

    if (pauseResumeBtn) pauseResumeBtn.addEventListener("click", togglePause);
    if (pauseRestartBtn) pauseRestartBtn.addEventListener("click", resetSimulation);
    if (pauseGuideBtn) pauseGuideBtn.addEventListener("click", () => openInstructions("playing"));
    if (pauseMenuBtn) pauseMenuBtn.addEventListener("click", () => setScreen("menu"));

    tutorialDismissBtn.addEventListener("click", () => {
      appState.tutorial.dismissed = true;
      syncHeaderAndHud();
      renderer.render(ctx, appState);
    });
    completeReplayBtn.addEventListener("click", startLevel);
    completeNextBtn.addEventListener("click", () => {
      const idx = CONFIG.LEVELS.findIndex((l) => l.id === appState.selectedLevelId);
      const next = CONFIG.LEVELS[idx + 1];
      if (next) {
        selectLevel(next.id);
        startLevel();
      }
    });
    completeMenuBtn.addEventListener("click", () => setScreen("menu"));

    global.addEventListener("resize", handleResize);
    global.addEventListener("blur", () => {
      heldKeys.clear();
      shiftHeld = false;
    });

    global.addEventListener("pointerdown", () => audio.unlock(), { once: true });

    global.addEventListener("keydown", (event) => {
      if (event.target.tagName === "INPUT" || event.target.tagName === "TEXTAREA") return;

      audio.unlock();
      shiftHeld = event.shiftKey;

      if (event.code === "KeyM") {
        toggleSound();
        return;
      }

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

      if (event.code === "Space" || event.code === "KeyP") {
        event.preventDefault();
        togglePause();
        return;
      }
      if (event.code === "KeyR") {
        resetSimulation();
        return;
      }

      if (!appState.running) return;

      if (/^Digit[1-9]$/.test(event.code)) {
        const idx = Number(event.code.replace("Digit", "")) - 1;
        if (idx < appState.rotors.length) {
          selectRotor(idx);
        }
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
      }
    });

    global.addEventListener("keyup", (event) => {
      shiftHeld = event.shiftKey;
      heldKeys.delete(event.code);
    });

    menu.buildLevelCards(appState.selectedLevelId, appState.progress);
    syncSoundBtn();
    handleResize();
    setScreen("menu");

    const loop = createGameLoop({ onUpdate: update, onRender: render });
    loop.start();
  }

  document.addEventListener("DOMContentLoaded", init);
})(window);
