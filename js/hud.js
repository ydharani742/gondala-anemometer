(function (global) {
  "use strict";

  global.GondolaApp = global.GondolaApp || {};

  const { CONFIG, scoring: scoringApi, state: stateApi } = global.GondolaApp;

  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  function formatClock(seconds) {
    return scoringApi && scoringApi.formatTime
      ? scoringApi.formatTime(seconds)
      : `${String(Math.floor(Math.max(0, seconds) / 60)).padStart(2, "0")}:${String(
          Math.floor(Math.max(0, seconds) % 60)
        ).padStart(2, "0")}`;
  }

  function createHudController({ onSelectRotor, onNudgeRotor, onSetRotorAngle } = {}) {
    const hud = document.getElementById("game-hud");

    // Wind gauge & equalization elements
    const windCard = document.getElementById("hud-wind-card");
    const windNeedle = document.getElementById("hud-wind-needle");
    const windGustTick = document.getElementById("hud-wind-gust-tick");
    const windSpeedEl = document.getElementById("hud-wind-speed");
    const windGustEl = document.getElementById("hud-wind-gust");
    const eqStatusEl = document.getElementById("hud-eq-status");
    const eqSpreadEl = document.getElementById("hud-eq-spread");
    const eqBanner = document.getElementById("hud-eq-banner");
    const eqBannerDetail = document.getElementById("hud-eq-banner-detail");
    const eqProgressFill = document.getElementById("hud-eq-progress-fill");
    const windTowersEl = document.getElementById("hud-wind-towers");
    const windZoneEl = document.getElementById("hud-wind-zone");
    const windDirArrow = document.getElementById("hud-wind-dir-arrow");

    // Rotor angle elements
    const rotorTabsContainer = document.getElementById("hud-rotor-tabs");
    const rotorArm = document.getElementById("hud-rotor-arm");
    const rotorMinTick = document.getElementById("hud-rotor-min-tick");
    const rotorMaxTick = document.getElementById("hud-rotor-max-tick");
    const rotorAngleEl = document.getElementById("hud-rotor-angle");
    const rotorEffEl = document.getElementById("hud-rotor-eff");
    const rotorLimitEl = document.getElementById("hud-rotor-limit");
    const rotorDecBtn = document.getElementById("hud-rotor-dec");
    const rotorCenterBtn = document.getElementById("hud-rotor-center");
    const rotorIncBtn = document.getElementById("hud-rotor-inc");
    const rotorSlider = document.getElementById("hud-rotor-slider");

    // Separate per-tower wind gauges strip (multi-tower levels)
    const towerGaugesContainer = document.getElementById("hud-tower-gauges");
    let builtTowerSignature = "";
    let rotorTabs = [];
    let towerGaugeNodes = [];

    // Sync slider bounds from shared CONFIG limits.
    if (rotorSlider) {
      rotorSlider.min = String(CONFIG.ROTORS.minTilt);
      rotorSlider.max = String(CONFIG.ROTORS.maxTilt);
    }

    // Water ballast elements
    const waterFill = document.getElementById("hud-water-fill");
    const waterLevelEl = document.getElementById("hud-water-level");
    const waterStatusEl = document.getElementById("hud-water-status");
    const waterSurgeEl = document.getElementById("hud-water-surge");
    const waterCard = waterFill ? waterFill.closest(".hud-card") : null;

    // Level & Game status elements
    const levelCodeEl = document.getElementById("hud-level-code");
    const levelNameEl = document.getElementById("hud-level-name");
    const levelDiffEl = document.getElementById("hud-level-difficulty");
    const statusDotEl = document.getElementById("hud-status-dot");
    const statusTextEl = document.getElementById("hud-status-text");
    const swayPillEl = document.getElementById("hud-sway-pill");
    const cwPhaseEl = document.getElementById("hud-cw-phase");
    const cwForceEl = document.getElementById("hud-cw-force");
    const cwFillEl = document.getElementById("hud-cw-fill");
    const scoreValueEl = document.getElementById("hud-score-value");
    const scoreRateEl = document.getElementById("hud-score-rate");
    const timerEl = document.getElementById("hud-timer");

    function rebuildDynamicTowerControls(rotors) {
      const sig = rotors.map((r) => r.id).join("|");
      if (sig === builtTowerSignature) return;
      builtTowerSignature = sig;

      // 1. Rebuild T1..TN tabs in the Rotor Angle HUD card
      rotorTabsContainer.innerHTML = "";
      rotorTabs = rotors.map((rotor, idx) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "hud-tab";
        btn.dataset.rotorIndex = String(idx);
        btn.textContent = rotor.label;
        if (onSelectRotor) {
          btn.addEventListener("click", () => onSelectRotor(idx));
        }
        rotorTabsContainer.appendChild(btn);
        return btn;
      });

      // 2. Rebuild separate per-tower wind-speed dial gauges strip
      towerGaugesContainer.innerHTML = "";
      towerGaugeNodes = rotors.map((rotor, idx) => {
        const card = document.createElement("button");
        card.type = "button";
        card.className = "tower-gauge-card";
        card.setAttribute("aria-label", `Select ${rotor.label} wind gauge`);
        card.innerHTML = `
          <svg viewBox="0 0 100 58" class="tower-gauge-svg" aria-hidden="true">
            <path d="M12 50 A38 38 0 0 1 27.2 19.6" fill="none" stroke="#34d399" stroke-width="8" />
            <path d="M29.6 17.9 A38 38 0 0 1 58.5 13.0" fill="none" stroke="#fbbf24" stroke-width="8" />
            <path d="M61.4 13.7 A38 38 0 0 1 88 50" fill="none" stroke="#f87171" stroke-width="8" />
            <g class="tg-needle" transform="rotate(-90 50 50)">
              <line x1="50" y1="50" x2="50" y2="17" stroke="#f8fafc" stroke-width="3.2" stroke-linecap="round" />
            </g>
            <circle cx="50" cy="50" r="5" fill="#f8fafc" />
          </svg>
          <div class="tower-gauge-meta">
            <div class="tower-gauge-head">
              <span>${rotor.label}</span>
              <span class="tg-flag"></span>
            </div>
            <div class="tower-gauge-speed"><span class="tg-speed">0.0</span><small>km/h</small></div>
            <div class="tower-gauge-angle"><span class="tg-angle">0°</span> · <span class="tg-eff">100%</span></div>
          </div>
        `;
        if (onSelectRotor) {
          card.addEventListener("click", () => onSelectRotor(idx));
        }
        towerGaugesContainer.appendChild(card);

        return {
          card,
          needle: card.querySelector(".tg-needle"),
          flag: card.querySelector(".tg-flag"),
          speed: card.querySelector(".tg-speed"),
          angle: card.querySelector(".tg-angle"),
          eff: card.querySelector(".tg-eff"),
        };
      });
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
      if (!visible && towerGaugesContainer) {
        towerGaugesContainer.classList.add("is-hidden");
        towerGaugesContainer.setAttribute("aria-hidden", "true");
      }
    }

    function update(appState) {
      const { WIND_GAUGE, ROTORS } = CONFIG;
      const level = stateApi.getLevelById(appState.selectedLevelId);
      const rotors = appState.rotors || [];

      rebuildDynamicTowerControls(rotors);

      // 1. Composite wind-speed gauge
      const speed = clamp(appState.wind.speed, WIND_GAUGE.min, WIND_GAUGE.max);
      const gust = clamp(appState.wind.gustPeak, WIND_GAUGE.min, WIND_GAUGE.max);
      const needleDeg = (speed / WIND_GAUGE.max) * 180 - 90;
      const gustDeg = (gust / WIND_GAUGE.max) * 180 - 90;
      const zone = appState.wind.zone;

      windNeedle.setAttribute("transform", `rotate(${needleDeg.toFixed(1)} 50 50)`);
      windGustTick.setAttribute("transform", `rotate(${gustDeg.toFixed(1)} 50 50)`);
      windSpeedEl.textContent = `${Math.round(speed)}`;
      windGustEl.textContent = `Gust ${Math.round(gust)} km/h · Acc ${appState.wind.accuracy ?? 100}%`;

      // Equalization status & spread across all towers
      const eq = appState.equalization || {
        spread: 0,
        tolerance: CONFIG.EQUALIZATION.defaultTolerance,
        status: "unbalanced",
        isEqualized: false,
        holdTime: 0,
        holdGoal: 3.0,
      };
      if (windCard) windCard.classList.toggle("is-equalized", eq.isEqualized);
      if (eqStatusEl) {
        eqStatusEl.textContent =
          eq.status === "equalized"
            ? "Equalized"
            : eq.status === "near"
              ? "Near"
              : "Unbalanced";
        eqStatusEl.className = `hud-pill hud-pill--eq-${eq.status}`;
      }
      if (eqSpreadEl) {
        eqSpreadEl.textContent = `Δ ${eq.spread.toFixed(1)} / ${eq.tolerance.toFixed(1)} km/h`;
      }
      if (eqBanner) {
        eqBanner.classList.toggle("is-hidden", !eq.isEqualized);
        if (eq.isEqualized) {
          const goal = eq.holdGoal || 3.0;
          const pct = clamp((eq.holdTime / goal) * 100, 0, 100);
          if (eqBannerDetail) {
            eqBannerDetail.textContent = `Δ ${eq.spread.toFixed(1)} ≤ ${eq.tolerance.toFixed(1)} km/h · Hold ${eq.holdTime.toFixed(1)}/${goal.toFixed(1)}s`;
          }
          if (eqProgressFill) {
            eqProgressFill.style.width = `${pct.toFixed(1)}%`;
          }
        } else if (eqProgressFill) {
          eqProgressFill.style.width = "0%";
        }
      }

      if (windTowersEl && rotors.length) {
        const halfTol = eq.tolerance / 2;
        windTowersEl.innerHTML = rotors
          .map((r) => {
            const dev = Math.abs(r.deviation || 0);
            const cls =
              eq.isEqualized || dev <= halfTol
                ? "hud-tower-chip--ok"
                : dev <= eq.tolerance
                  ? "hud-tower-chip--warn"
                  : "hud-tower-chip--off";
            return `<span class="hud-tower-chip ${cls}">${r.label} ${(r.measuredWind || 0).toFixed(1)}</span>`;
          })
          .join(" · ");
      }
      windZoneEl.textContent = zone.charAt(0).toUpperCase() + zone.slice(1);
      windZoneEl.className = `hud-pill hud-pill--${zone}`;
      windDirArrow.style.transform = `rotate(${Math.round(appState.wind.direction)}deg)`;

      // Separate per-tower wind-speed gauge strip (shown on Level 2+ or 4+ tower stages)
      const showStrip =
        appState.screen === "playing" &&
        !(appState.completion && appState.completion.completed) &&
        (Boolean(level.showTowerGauges) || rotors.length > 3);
      if (towerGaugesContainer) {
        towerGaugesContainer.dataset.towerCount = String(rotors.length);
        towerGaugesContainer.classList.toggle("is-hidden", !showStrip);
        towerGaugesContainer.setAttribute("aria-hidden", String(!showStrip));
        if (showStrip) {
          const halfTol = eq.tolerance / 2;
          for (let i = 0; i < rotors.length; i += 1) {
            const r = rotors[i];
            const node = towerGaugeNodes[i];
            if (!node) continue;
            const rSpeed = clamp(r.measuredWind || 0, WIND_GAUGE.min, WIND_GAUGE.max);
            const rDeg = (rSpeed / WIND_GAUGE.max) * 180 - 90;
            const rTilt = Math.round(r.tiltAngle || 0);
            const dev = r.deviation || 0;
            const balanced = eq.isEqualized || Math.abs(dev) <= halfTol;

            node.card.classList.toggle("is-selected", i === appState.selectedRotorIndex);
            node.card.classList.toggle("is-equalized", eq.isEqualized);
            node.card.classList.toggle("is-locked", Boolean(r.submerged));
            node.needle.setAttribute("transform", `rotate(${rDeg.toFixed(1)} 50 50)`);
            node.speed.textContent = rSpeed.toFixed(1);
            node.angle.textContent = `${rTilt > 0 ? "+" : ""}${rTilt}°`;
            node.eff.textContent = `${Math.round((r.efficiency || 0) * 100)}%`;

            if (r.submerged) {
              node.flag.textContent = "🔒";
              node.flag.className = "tg-flag tower-gauge-flag--low";
            } else if (balanced) {
              node.flag.textContent = "✓";
              node.flag.className = "tg-flag tower-gauge-flag--ok";
            } else if (dev > 0) {
              node.flag.textContent = "▲";
              node.flag.className = "tg-flag tower-gauge-flag--high";
            } else {
              node.flag.textContent = "▼";
              node.flag.className = "tg-flag tower-gauge-flag--low";
            }
          }
        }
      }

      // 2. Selected tower rotor angle & mechanical limits
      const activeRotor = rotors[appState.selectedRotorIndex] || null;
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

      const isLocked = Boolean(activeRotor && activeRotor.submerged);
      rotorAngleEl.textContent = signedTilt;
      if (rotorEffEl) rotorEffEl.textContent = isLocked ? "SUBMERGED" : `${effPct}%`;
      if (rotorLimitEl) {
        rotorLimitEl.textContent = isLocked ? "Locked" : "Limit";
        rotorLimitEl.classList.toggle("is-hidden", !(atLimit || isLocked));
      }

      rotorDecBtn.disabled = hitMin || isLocked;
      rotorIncBtn.disabled = hitMax || isLocked;
      if (rotorCenterBtn) rotorCenterBtn.disabled = isLocked || Math.abs(tilt) < 0.5;
      if (rotorSlider) {
        rotorSlider.value = String(roundedTilt);
        rotorSlider.disabled = isLocked;
        rotorSlider.classList.toggle("is-at-limit", atLimit && !isLocked);
      }

      for (const tab of rotorTabs) {
        const idx = Number(tab.dataset.rotorIndex);
        const r = rotors[idx];
        const isActive = idx === appState.selectedRotorIndex;
        tab.classList.toggle("is-active", isActive);
        tab.classList.toggle("is-locked", Boolean(r && r.submerged));
        tab.textContent = r && r.submerged ? `${r.label}🔒` : (r ? r.label : `T${idx + 1}`);
        tab.setAttribute("aria-pressed", String(isActive));
      }

      // 3. Water ballast / rising floodwater level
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

      if (waterCard) {
        waterCard.classList.toggle(
          "hud-card--water",
          Boolean(appState.water.risingActive)
        );
        waterCard.classList.toggle(
          "is-surging",
          Boolean(appState.water.risingActive && appState.water.surgeFlash > 0.1)
        );
      }
      if (waterSurgeEl) {
        const showSurge = Boolean(appState.water.risingActive);
        waterSurgeEl.classList.toggle("is-hidden", !showSurge);
        if (showSurge) {
          const allFlooded = rotors.length > 0 && rotors.every((r) => r.submerged);
          const nextIn = Math.max(0, appState.water.nextSurgeIn || 0);
          waterSurgeEl.textContent = allFlooded
            ? "All levers submerged"
            : (appState.water.targetLevel || 0) >= 100
              ? "Max flood reached"
              : `Surge +${appState.water.riseStep}% in ${nextIn.toFixed(1)}s`;
          waterSurgeEl.classList.toggle("hud-water-surge-alert", !allFlooded && nextIn <= 3.0);
        }
      }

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
      if (swayPillEl) {
        const swayLvl = (appState.cableSway && appState.cableSway.level) || "low";
        swayPillEl.textContent =
          swayLvl === "high" ? "Sway High" : swayLvl === "mild" ? "Sway Mild" : "Sway Low";
        swayPillEl.className = `hud-pill hud-pill--${
          swayLvl === "high" ? "gale" : swayLvl === "mild" ? "caution" : "safe"
        }`;
      }
      if (cwPhaseEl && cwForceEl && cwFillEl && appState.cableSway) {
        const forcePct = Math.round(clamp((appState.cableSway.force || 0) * 100, 0, 100));
        cwPhaseEl.textContent = `Crosswind: ${appState.cableSway.phaseLabel || "Calm"}`;
        cwForceEl.textContent = `${forcePct}%`;
        cwFillEl.style.width = `${forcePct}%`;
      }
      if (scoreValueEl && appState.score) {
        scoreValueEl.textContent = (appState.score.current || 0).toLocaleString();
      }
      if (scoreRateEl && appState.score) {
        const rate = appState.score.earningRate || 0;
        scoreRateEl.classList.toggle("is-hidden", rate <= 0);
        if (rate > 0) scoreRateEl.textContent = `+${rate}/s`;
      }
      const rem = Math.max(0, appState.remainingTime ?? 0);
      timerEl.textContent = formatClock(rem);
      timerEl.classList.toggle("is-warning", rem <= 20 && rem > 10);
      timerEl.classList.toggle("is-critical", rem <= 10);
    }

    return {
      setVisible,
      update,
    };
  }

  global.GondolaApp.createHudController = createHudController;
})(window);
