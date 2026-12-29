(function (global) {
  "use strict";

  global.GondolaApp = global.GondolaApp || {};

  const { CONFIG } = global.GondolaApp;

  function createMenuController({ onPlay, onSelectLevel, onOpenInstructions, onBackToMenu }) {
    const overlay = document.getElementById("menu-overlay");
    const menuPanel = document.getElementById("main-menu-panel");
    const instructionsPanel = document.getElementById("instructions-panel");
    const levelGrid = document.getElementById("level-grid");
    const playBtn = document.getElementById("play-btn");
    const instructionsBtn = document.getElementById("instructions-btn");
    const backBtn = document.getElementById("back-to-menu-btn");
    const selectedLevelSummary = document.getElementById("selected-level-summary");

    const levelButtons = new Map();

    function buildLevelCards(initialLevelId) {
      levelGrid.innerHTML = "";
      levelButtons.clear();

      for (const level of CONFIG.LEVELS) {
        const card = document.createElement("button");
        card.type = "button";
        card.className = "level-card";
        card.dataset.levelId = level.id;
        card.setAttribute("aria-pressed", String(level.id === initialLevelId));

        card.innerHTML = `
          <div class="level-card-top">
            <span class="level-number">LVL ${level.number}</span>
            <span class="level-difficulty level-difficulty--${level.difficulty.toLowerCase()}">${level.difficulty}</span>
          </div>
          <div class="level-name">${level.name}</div>
          <div class="level-wind">Wind: ${level.windRange}</div>
        `;

        card.addEventListener("click", () => onSelectLevel(level.id));
        levelGrid.appendChild(card);
        levelButtons.set(level.id, card);
      }

      setSelectedLevel(initialLevelId);
    }

    function setSelectedLevel(levelId) {
      const activeLevel =
        CONFIG.LEVELS.find((level) => level.id === levelId) || CONFIG.LEVELS[0];

      for (const [id, btn] of levelButtons.entries()) {
        const isSelected = id === activeLevel.id;
        btn.classList.toggle("is-selected", isSelected);
        btn.setAttribute("aria-pressed", String(isSelected));
      }

      if (selectedLevelSummary) {
        selectedLevelSummary.textContent = `Selected: Level ${activeLevel.number} — ${activeLevel.name} (${activeLevel.windRange})`;
      }
    }

    function setScreen(screen) {
      const inPlaying = screen === "playing";
      const inMenu = screen === "menu";
      const inInstructions = screen === "instructions";

      overlay.classList.toggle("is-hidden", inPlaying);
      overlay.setAttribute("aria-hidden", String(inPlaying));

      menuPanel.classList.toggle("is-hidden", !inMenu);
      instructionsPanel.classList.toggle("is-hidden", !inInstructions);

      if (inMenu) {
        playBtn.focus({ preventScroll: true });
      } else if (inInstructions) {
        backBtn.focus({ preventScroll: true });
      }
    }

    playBtn.addEventListener("click", onPlay);
    instructionsBtn.addEventListener("click", onOpenInstructions);
    backBtn.addEventListener("click", onBackToMenu);

    return {
      buildLevelCards,
      setSelectedLevel,
      setScreen,
    };
  }

  global.GondolaApp.createMenuController = createMenuController;
})(window);
