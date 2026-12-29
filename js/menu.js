(function (global) {
  "use strict";

  global.GondolaApp = global.GondolaApp || {};

  const { CONFIG, progression: progressApi } = global.GondolaApp;

  function formatShortTime(seconds) {
    const total = Math.max(0, Math.floor(seconds || 0));
    const mins = Math.floor(total / 60);
    const secs = total % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  function createMenuController({
    onPlay,
    onSelectLevel,
    onOpenInstructions,
    onBackFromInstructions,
    onResetProgress,
  }) {
    const overlay = document.getElementById("menu-overlay");
    const menuPanel = document.getElementById("main-menu-panel");
    const instructionsPanel = document.getElementById("instructions-panel");
    const levelGrid = document.getElementById("level-grid");
    const playBtn = document.getElementById("play-btn");
    const instructionsBtn = document.getElementById("instructions-btn");
    const instructionsPlayBtn = document.getElementById("instructions-play-btn");
    const backBtn = document.getElementById("back-to-menu-btn");
    const resetProgressBtn = document.getElementById("reset-progress-btn");
    const progressReadout = document.getElementById("progress-readout");
    const selectedLevelSummary = document.getElementById("selected-level-summary");

    const levelButtons = new Map();
    let currentProgress = null;

    function buildLevelCards(initialLevelId, progress) {
      currentProgress = progress || progressApi.createDefaultProgress();
      levelGrid.innerHTML = "";
      levelButtons.clear();

      for (const level of CONFIG.LEVELS) {
        const unlocked = progressApi.isLevelUnlocked(currentProgress, level);
        const completed = progressApi.isLevelCompleted(currentProgress, level);
        const record = completed ? currentProgress.completed[level.id] : null;

        const card = document.createElement("button");
        card.type = "button";
        card.className = "level-card";
        card.dataset.levelId = level.id;
        card.disabled = !unlocked;
        card.setAttribute("aria-disabled", String(!unlocked));
        card.setAttribute("aria-pressed", String(level.id === initialLevelId && unlocked));

        if (!unlocked) {
          card.classList.add("is-locked");
        } else if (completed) {
          card.classList.add("is-completed");
        }

        const statusBadge = !unlocked
          ? `<span class="level-status level-status--locked">&#128274; Locked</span>`
          : completed
            ? `<span class="level-status level-status--done">${"★".repeat(record.bestStars || 1)} ${(record.bestScore || 0).toLocaleString()} · ${formatShortTime(record.bestTime)}</span>`
            : `<span class="level-status level-status--open">Unlocked · ${formatShortTime(level.timeLimitSec || 90)}</span>`;

        const metaText = !unlocked
          ? `Clear Level ${level.number - 1} to unlock`
          : `Wind: ${level.windRange}`;

        card.innerHTML = `
          <div class="level-card-top">
            <span class="level-number">LVL ${level.number}</span>
            <span class="level-difficulty level-difficulty--${level.difficulty.toLowerCase()}">${level.difficulty}</span>
          </div>
          <div class="level-name">${level.name}</div>
          <div class="level-wind">${metaText}</div>
          <div class="level-card-foot">${statusBadge}</div>
        `;

        card.addEventListener("click", () => {
          if (!progressApi.isLevelUnlocked(currentProgress, level)) return;
          onSelectLevel(level.id);
        });
        levelGrid.appendChild(card);
        levelButtons.set(level.id, card);
      }

      if (progressReadout) {
        const cleared = progressApi.getCompletedCount(currentProgress);
        const unlockedCount = progressApi.getUnlockedCount(currentProgress);
        const total = CONFIG.LEVELS.length;
        const totalPts = progressApi.getTotalScore ? progressApi.getTotalScore(currentProgress) : 0;
        progressReadout.textContent = `${cleared}/${total} Cleared · ${unlockedCount}/${total} Unlocked · ${totalPts.toLocaleString()} pts`;
      }

      if (resetProgressBtn) {
        const hasProgress =
          currentProgress.unlockedLevel > 1 ||
          Object.keys(currentProgress.completed || {}).length > 0;
        resetProgressBtn.classList.toggle("is-hidden", !hasProgress);
      }

      setSelectedLevel(initialLevelId, currentProgress);
    }

    function setSelectedLevel(levelId, progress) {
      if (progress) currentProgress = progress;
      const activeLevel =
        CONFIG.LEVELS.find((level) => level.id === levelId) || CONFIG.LEVELS[0];
      const unlocked = progressApi.isLevelUnlocked(currentProgress, activeLevel);

      for (const [id, btn] of levelButtons.entries()) {
        const isSelected = id === activeLevel.id && unlocked;
        btn.classList.toggle("is-selected", isSelected);
        btn.setAttribute("aria-pressed", String(isSelected));
      }

      if (selectedLevelSummary) {
        const completed = progressApi.isLevelCompleted(currentProgress, activeLevel);
        selectedLevelSummary.textContent = completed
          ? `Level ${activeLevel.number} — ${activeLevel.name} (Completed)`
          : `Level ${activeLevel.number} — ${activeLevel.name} (${activeLevel.windRange})`;
      }

      if (playBtn) {
        playBtn.disabled = !unlocked;
        playBtn.textContent = unlocked ? `Play Level ${activeLevel.number}` : "Locked";
      }

      if (instructionsPlayBtn) {
        instructionsPlayBtn.disabled = !unlocked;
        instructionsPlayBtn.textContent = `Play Level ${activeLevel.number}`;
      }
    }

    function setScreen(screen, returnTarget) {
      const inPlaying = screen === "playing";
      const inMenu = screen === "menu";
      const inInstructions = screen === "instructions";

      overlay.classList.toggle("is-hidden", inPlaying);
      overlay.setAttribute("aria-hidden", String(inPlaying));
      overlay.setAttribute("aria-labelledby", inInstructions ? "instructions-title" : "menu-title");

      menuPanel.classList.toggle("is-hidden", !inMenu);
      instructionsPanel.classList.toggle("is-hidden", !inInstructions);

      if (inInstructions) {
        const resumingGame = returnTarget === "playing";
        backBtn.textContent = resumingGame ? "Back to Run" : "Back to Menu";
        instructionsPlayBtn.classList.toggle("is-hidden", resumingGame);
        backBtn.focus({ preventScroll: true });
      } else if (inMenu) {
        playBtn.focus({ preventScroll: true });
      }
    }

    playBtn.addEventListener("click", onPlay);
    instructionsPlayBtn.addEventListener("click", onPlay);
    instructionsBtn.addEventListener("click", onOpenInstructions);
    backBtn.addEventListener("click", onBackFromInstructions);
    if (resetProgressBtn && onResetProgress) {
      resetProgressBtn.addEventListener("click", onResetProgress);
    }

    return {
      buildLevelCards,
      setSelectedLevel,
      setScreen,
    };
  }

  global.GondolaApp.createMenuController = createMenuController;
})(window);
