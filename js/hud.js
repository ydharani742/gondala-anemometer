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

  function getRotorLabel(tiltDeg) {
    const abs = Math.abs(tiltDeg);
    if (abs <= 8) return "Head-on";
    if (abs <= 26) return "Trimmed";
    return "Feathered";
  }

  function createHudController({ onSelectRotor, onNudgeRotor } = {}) {
    const hud = document.getElementById("game-hud");

    // Wind gauge elements
    const windNeedle = document.getElementById("hud-wind-needle");
    const windGustTick = document.getElementById("hud-wind-gust-tick");
    const windSpeedEl = document.getElementById("hud-wind-speed");
    const windGustEl = document.getElementById("hud-wind-gust");
    const windZoneEl = document.getElementById("hud-wind-zone");
    const windDirArrow = document.getElementById("hud-wind-dir-arrow");

    // Rotor angle elements
    const rotorArm = document.getElementById("hud-rotor-arm");
    const rotorAngleEl = document.getElementById("hud-rotor-angle");
    const rotorEffEl = document.getElementById("hud-rotor-eff");
    const rotorModeEl = document.getElementById("hud-rotor-mode");
    const rotorTabs = Array.from(document.querySelectorAll(".hud-tab[data-rotor-index]"));
    const rotorDecBtn = document.getElementById("hud-rotor-dec");
    const rotorIncBtn = document.getElementById("hud-rotor-inc");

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

    function setVisible(visible) {
      hud.classList.toggle("is-hidden", !visible);
      hud.setAttribute("aria-hidden", String(!visible));
    }

    function update(appState) {
      const { WIND_GAUGE } = CONFIG;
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
      windGustEl.textContent = `Gust ${Math.round(gust)} km/h`;
      windZoneEl.textContent = zone.charAt(0).toUpperCase() + zone.slice(1);
      windZoneEl.className = `hud-pill hud-pill--${zone}`;
      windDirArrow.style.transform = `rotate(${Math.round(appState.wind.direction)}deg)`;

      // 2. Selected tower rotor angle
      const activeRotor =
        (appState.rotors && appState.rotors[appState.selectedRotorIndex]) || null;
      const tilt = activeRotor
        ? clamp(activeRotor.tiltAngle, CONFIG.ROTORS.minTilt, CONFIG.ROTORS.maxTilt)
        : clamp(appState.anemometer.tiltAngle, -45, 45);
      const effPct = activeRotor ? Math.round(activeRotor.efficiency * 100) : 100;
      const signedTilt = `${tilt > 0.4 ? "+" : ""}${Math.round(tilt)}°`;

      rotorArm.setAttribute("transform", `rotate(${tilt.toFixed(1)} 32 34)`);
      rotorAngleEl.textContent = signedTilt;
      if (rotorEffEl) {
        rotorEffEl.textContent = `${effPct}%`;
      }
      rotorModeEl.textContent = `${getRotorLabel(tilt)} · Drag or A/D`;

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
