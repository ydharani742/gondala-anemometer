(function (global) {
  "use strict";

  global.GondolaApp = global.GondolaApp || {};

  const { CONFIG } = global.GondolaApp;
  const STORAGE_KEY = "gondola_anemometer_progress_v1";

  function createDefaultProgress() {
    return {
      unlockedLevel: 1,
      completed: {},
    };
  }

  function clampUnlocked(num) {
    const maxLevel = Math.max(1, CONFIG.LEVELS.length);
    const parsed = Number.isFinite(num) ? Math.floor(num) : 1;
    return Math.min(Math.max(parsed, 1), maxLevel);
  }

  function loadProgress() {
    const fallback = createDefaultProgress();
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (!raw) return fallback;
      const data = JSON.parse(raw);
      if (!data || typeof data !== "object") return fallback;

      const completed =
        data.completed && typeof data.completed === "object" ? data.completed : {};
      let highest = clampUnlocked(data.unlockedLevel);

      // Ensure every completed level keeps the following level unlocked.
      for (const level of CONFIG.LEVELS) {
        if (completed[level.id] && level.number + 1 > highest) {
          highest = clampUnlocked(level.number + 1);
        }
      }

      return {
        unlockedLevel: highest,
        completed,
      };
    } catch (_) {
      return fallback;
    }
  }

  function saveProgress(progress) {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch (_) {
      // Ignore storage quota or private-browsing errors cleanly.
    }
  }

  function isLevelCompleted(progress, level) {
    return Boolean(progress && progress.completed && progress.completed[level.id]);
  }

  function isLevelUnlocked(progress, level) {
    if (!level) return false;
    if (level.number === 1) return true;
    if (isLevelCompleted(progress, level)) return true;
    return level.number <= clampUnlocked(progress && progress.unlockedLevel);
  }

  function getCompletedCount(progress) {
    let count = 0;
    for (const level of CONFIG.LEVELS) {
      if (isLevelCompleted(progress, level)) count += 1;
    }
    return count;
  }

  function getUnlockedCount(progress) {
    let count = 0;
    for (const level of CONFIG.LEVELS) {
      if (isLevelUnlocked(progress, level)) count += 1;
    }
    return count;
  }

  function getTotalScore(progress) {
    let sum = 0;
    for (const level of CONFIG.LEVELS) {
      const rec = progress && progress.completed && progress.completed[level.id];
      if (rec && Number.isFinite(rec.bestScore)) {
        sum += rec.bestScore;
      }
    }
    return sum;
  }

  /**
   * Record a level clear, keep the level permanently accessible, unlock the next
   * level if one exists, and persist progress to localStorage.
   */
  function recordLevelClear(progress, level, stats) {
    const target = progress || createDefaultProgress();
    const prev = target.completed[level.id];
    const time = Math.max(0, Number(stats.time) || 0);
    const accuracy = Math.max(0, Math.min(100, Math.round(Number(stats.accuracy) || 0)));
    const spread = Math.max(0, Number(stats.spread) || 0);
    const score = Math.max(0, Math.round(Number(stats.score) || 0));
    const stars = Math.max(1, Math.min(3, Math.round(Number(stats.stars) || 1)));

    target.completed[level.id] = {
      bestTime: prev ? Math.min(prev.bestTime, time) : time,
      bestAccuracy: prev ? Math.max(prev.bestAccuracy, accuracy) : accuracy,
      bestSpread: prev ? Math.min(prev.bestSpread, spread) : spread,
      bestScore: prev ? Math.max(prev.bestScore || 0, score) : score,
      bestStars: prev ? Math.max(prev.bestStars || 1, stars) : stars,
      clears: prev ? (prev.clears || 1) + 1 : 1,
    };

    const maxLevel = CONFIG.LEVELS.length;
    const prevUnlocked = clampUnlocked(target.unlockedLevel);
    let newlyUnlockedLevel = null;

    if (level.number < maxLevel) {
      const nextNum = level.number + 1;
      if (nextNum > prevUnlocked) {
        target.unlockedLevel = nextNum;
        newlyUnlockedLevel = CONFIG.LEVELS.find((l) => l.number === nextNum) || null;
      }
    }

    saveProgress(target);

    return {
      progress: target,
      newlyUnlockedLevel,
      isFirstClear: !prev,
    };
  }

  function resetProgress() {
    const fresh = createDefaultProgress();
    saveProgress(fresh);
    return fresh;
  }

  global.GondolaApp.progression = {
    STORAGE_KEY,
    createDefaultProgress,
    loadProgress,
    saveProgress,
    isLevelCompleted,
    isLevelUnlocked,
    getCompletedCount,
    getUnlockedCount,
    getTotalScore,
    recordLevelClear,
    resetProgress,
  };
})(window);
