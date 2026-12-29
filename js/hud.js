(function (global) {
  "use strict";

  global.GondolaApp = global.GondolaApp || {};

  const { CONFIG, state: stateApi } = global.GondolaApp;

  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  function formatClock(seconds) {
    const total = Math.max(0, Math.floor(seconds));
    const mins = Math.floor(total / 60);
    const secs = total % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  function createHudController({ onSelectRotor, onNudgeRotor, onSetRotorAngle } = {}) {
    const hud = document.getElementById("game-hud");

    // Wind gauge elements
    const windNeedle = document.getElementById("hud-wind-needle");
    const windGustTick = document.getElementById("hud-wind-gust-tick");
    const windSpeedEl = document.getElementById("hud-wind-speed");
    const windGustEl = document.getElementById("hud-wind-gust");
    const windTowersEl = document.getElementById("hud-wind-towers");
    const windZoneEl = document.getElementById("hud-wind-zone");
    const windDirArrow = document.getElementById("hud-wind-dir-arrow");

    // Rotor angle elements
    const rotorArm = document.getElementById("hud-rotor-arm");
    const rotorMinTick = document.getElementById("hud-rotor-min-tick");
    const rotorMaxTick = document.getElementById("hud-rotor-max-tick");
    const rotorAngleEl = document.getElementById("hud-rotor-angle");
    const rotorEffEl = document.getElementById("hud-rotor-eff");
    const rotorLimitEl = document.getElementById("hud-rotor-limit");
    const rotorTabs = Array.from(document.querySelectorAll(".hud-tab[data-rotor-index]"));
    const rotorDecBtn = document.getElementById("hud-rotor-dec");
    const rotorCenterBtn = document.getElementById("hud-rotor-center");
    const rotorIncBtn = document.getElementById("hud-rotor-inc");
    const rotorSlider = document.getElementById("hud-rotor-slider");

    // Sync slider bounds from shared CONFIG limits.
    if (rotorSlider) {
      rotorSlider.min = String(CONFIG.ROTORS.minTilt);
      rotorSlider.max = String(CONFIG.ROTORS.maxTilt);
    }

    // Water ballast elements
    const waterFill = document.getElementById("hud-water-fill");
    const waterLevelEl = document.getElementById("hud-water-level");
    const waterStatusEl = document.getElementById("hud-water-status");

    // Level & Game status elements
    const levelCodeEl = document.getElementById("hud-level-code");
    const levelNameEl = document.getElementById("hud-level-name");
    const levelDiffEl = document.getElementById("hud-level-difficulty");
    const statusDotEl = document.getElementById("hud-status-dot");
    const statusTextEl = document.getElementById("hud-status-text");
    const timerEl = document.getElementById("hud-timer");

    if (onSelectRotor) {
      for (const tab of rotorTabs) {
        tab.addEventListener("click", () => {
          onSelectRotor(Number(tab.dataset.rotorIndex));
        });
      }
    }
    if (onNudgeRotor) {
      rotorDecBtn.addEventListener("click", () => onNudgeRotor(-CONFIG.ROTORS.nudgeStep));
      rotorIncBtn.addEventListener("click", () => onNudgeRotor(CONFIG.ROTORS.nudgeStep));
    }
    if (onSetRotorAngle) {
      if (rotorCenterBtn) {
        rotorCenterBtn.addEventListener("click", () => onSetRotorAngle(0));
      }
      if (rotorSlider) {
        rotorSlider.addEventListener("input", () => {
          onSetRotorAngle(Number(rotorSlider.value));
        });
      }
    }

    function setVisible(visible) {
      hud.classList.toggle("is-hidden", !visible);
      hud.setAttribute("aria-hidden", String(!visible));
    }

    function update(appState) {
      const { WIND_GAUGE, ROTORS } = CONFIG;
      const level = stateApi.getLevelById(appState.selectedLevelId);

      // 1. Wind-speed gauge
      const speed = clamp(appState.wind.speed, WIND_GAUGE.min, WIND_GAUGE.max);
      const gust = clamp(appState.wind.gustPeak, WIND_GAUGE.min, WIND_GAUGE.max);
      const needleDeg = (speed / WIND_GAUGE.max) * 180 - 90;
      const gustDeg = (gust / WIND_GAUGE.max) * 180 - 90;
      const zone = appState.wind.zone;

      windNeedle.setAttribute("transform", `rotate(${needleDeg.toFixed(1)} 50 50)`);
      windGustTick.setAttribute("transform", `rotate(${gustDeg.toFixed(1)} 50 50)`);
      windSpeedEl.textContent = `${Math.round(speed)}`;
      windGustEl.textContent = `Gust ${Math.round(gust)} km/h · Acc ${appState.wind.accuracy ?? 100}%`;
      if (windTowersEl && appState.rotors) {
        windTowersEl.textContent = appState.rotors
          .map((r) => `${r.label} ${Math.round(r.measuredWind || 0)}`)
          .join(" · ");
      }
      windZoneEl.textContent = zone.charAt(0).toUpperCase() + zone.slice(1);
      windZoneEl.className = `hud-pill hud-pill--${zone}`;
      windDirArrow.style.transform = `rotate(${Math.round(appState.wind.direction)}deg)`;

      // 2. Selected tower rotor angle & mechanical limits
      const activeRotor =
        (appState.rotors && appState.rotors[appState.selectedRotorIndex]) || null;
      const tilt = activeRotor
        ? clamp(activeRotor.tiltAngle, ROTORS.minTilt, ROTORS.maxTilt)
        : clamp(appState.anemometer.tiltAngle, ROTORS.minTilt, ROTORS.maxTilt);
      const hitMin = tilt <= ROTORS.minTilt + 0.05;
      const hitMax = tilt >= ROTORS.maxTilt - 0.05;
      const atLimit = hitMin || hitMax;
      const effPct = activeRotor ? Math.round(activeRotor.efficiency * 100) : 100;
      const roundedTilt = Math.round(tilt);
      const signedTilt = `${roundedTilt > 0 ? "+" : ""}${roundedTilt}°`;

      rotorArm.setAttribute("transform", `rotate(${tilt.toFixed(1)} 32 34)`);
      if (rotorMinTick) rotorMinTick.setAttribute("stroke", hitMin ? "#fbbf24" : "#94a3b8");
      if (rotorMaxTick) rotorMaxTick.setAttribute("stroke", hitMax ? "#fbbf24" : "#94a3b8");

      rotorAngleEl.textContent = signedTilt;
      if (rotorEffEl) rotorEffEl.textContent = `${effPct}%`;
      if (rotorLimitEl) rotorLimitEl.classList.toggle("is-hidden", !atLimit);

      rotorDecBtn.disabled = hitMin;
      rotorIncBtn.disabled = hitMax;
      if (rotorCenterBtn) rotorCenterBtn.disabled = Math.abs(tilt) < 0.5;
      if (rotorSlider) {
        rotorSlider.value = String(roundedTilt);
        rotorSlider.classList.toggle("is-at-limit", atLimit);
      }

      for (const tab of rotorTabs) {
        const isActive = Number(tab.dataset.rotorIndex) === appState.selectedRotorIndex;
        tab.classList.toggle("is-active", isActive);
        tab.setAttribute("aria-pressed", String(isActive));
      }

      // 3. Water ballast level
      const waterPct = clamp(appState.water.level, 0, 100);
      const waterStatus = stateApi.getWaterStatus(waterPct);
      const skew = (appState.water.slosh * 3.5).toFixed(1);
      waterFill.style.height = `${waterPct.toFixed(1)}%`;
      waterFill.style.transform = `skewY(${skew}deg)`;
      waterFill.dataset.status = waterStatus;
      waterLevelEl.textContent = `${Math.round(waterPct)}%`;
      waterStatusEl.textContent =
        waterStatus.charAt(0).toUpperCase() + waterStatus.slice(1);
      waterStatusEl.className = `hud-pill hud-pill--water-${waterStatus}`;

      // 4. Current level
      levelCodeEl.textContent = `LVL ${level.number}`;
      levelNameEl.textContent = level.name;
      levelDiffEl.textContent = level.difficulty;
      levelDiffEl.className = `hud-pill hud-pill--diff-${level.difficulty.toLowerCase()}`;

      // 5. Game status
      const statusKey = appState.screen !== "playing"
        ? appState.screen
        : appState.running
          ? "running"
          : "paused";
      const statusLabel = statusKey === "running"
        ? "Running"
        : statusKey === "paused"
          ? "Paused"
          : statusKey === "instructions"
            ? "Guide"
            : "Menu";

      statusDotEl.className = `hud-status-dot hud-status-dot--${statusKey}`;
      statusTextEl.textContent = statusLabel;
      timerEl.textContent = formatClock(appState.elapsedTime);
    }

    return {
      setVisible,
      update,
    };
  }

  global.GondolaApp.createHudController = createHudController;
})(window);
