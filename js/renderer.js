(function (global) {
  "use strict";

  global.GondolaApp = global.GondolaApp || {};

  const { CONFIG } = global.GondolaApp;

  function resizeCanvas(canvas, ctx, state) {
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(1, Math.floor(rect.width));
    const height = Math.max(1, Math.floor(rect.height));
    const dpr = Math.min(global.devicePixelRatio || 1, CONFIG.MAX_DPR);

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);

    // Draw using logical CSS pixel coordinates.
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    state.viewport.width = width;
    state.viewport.height = height;
    state.viewport.dpr = dpr;
  }

  function drawSkyAndMountains(ctx, width, height) {
    const { COLORS } = CONFIG;

    const skyGradient = ctx.createLinearGradient(0, 0, 0, height);
    skyGradient.addColorStop(0, COLORS.skyTop);
    skyGradient.addColorStop(0.58, COLORS.skyMid);
    skyGradient.addColorStop(1, COLORS.skyHorizon);
    ctx.fillStyle = skyGradient;
    ctx.fillRect(0, 0, width, height);

    // Subtle reference grid to make canvas scaling and motion obvious.
    ctx.strokeStyle = COLORS.gridLine;
    ctx.lineWidth = 1;
    const gridSize = 48;
    ctx.beginPath();
    for (let x = gridSize; x < width; x += gridSize) {
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, height);
    }
    for (let y = gridSize; y < height; y += gridSize) {
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(width, y + 0.5);
    }
    ctx.stroke();

    // Far mountain ridge
    ctx.fillStyle = COLORS.mountainFar;
    ctx.beginPath();
    ctx.moveTo(0, height);
    ctx.lineTo(0, height * 0.72);
    ctx.lineTo(width * 0.18, height * 0.54);
    ctx.lineTo(width * 0.36, height * 0.68);
    ctx.lineTo(width * 0.58, height * 0.48);
    ctx.lineTo(width * 0.78, height * 0.64);
    ctx.lineTo(width, height * 0.52);
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();

    // Near mountain ridge
    ctx.fillStyle = COLORS.mountainNear;
    ctx.beginPath();
    ctx.moveTo(0, height);
    ctx.lineTo(0, height * 0.8);
    ctx.lineTo(width * 0.22, height * 0.68);
    ctx.lineTo(width * 0.44, height * 0.82);
    ctx.lineTo(width * 0.7, height * 0.66);
    ctx.lineTo(width * 0.88, height * 0.77);
    ctx.lineTo(width, height * 0.7);
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();
  }

  function drawCableAndPlaceholderGondola(ctx, width, height, state) {
    const { COLORS } = CONFIG;
    const cableStartY = height * 0.3;
    const cableEndY = height * 0.24;

    // Overhead gondola cable
    ctx.strokeStyle = COLORS.cable;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, cableStartY);
    ctx.lineTo(width, cableEndY);
    ctx.stroke();

    // Placeholder gondola position along the cable
    const t = state.gondola.progress;
    const anchorX = width * t;
    const anchorY = cableStartY + (cableEndY - cableStartY) * t;

    ctx.save();
    ctx.translate(anchorX, anchorY);
    ctx.rotate(state.gondola.swayAngle);

    // Trolley pulley and hanger arm
    ctx.fillStyle = COLORS.gondolaTrim;
    ctx.fillRect(-14, -7, 28, 12);
    ctx.strokeStyle = COLORS.anemometerMast;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 5);
    ctx.lineTo(0, 46);
    ctx.stroke();

    // Cabin body
    const cabinW = 76;
    const cabinH = 44;
    const cabinY = 46;
    ctx.fillStyle = COLORS.gondolaBody;
    ctx.strokeStyle = COLORS.gondolaTrim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-cabinW / 2, cabinY, cabinW, cabinH, 10);
    ctx.fill();
    ctx.stroke();

    // Accent stripe and windows
    ctx.fillStyle = COLORS.gondolaAccent;
    ctx.fillRect(-cabinW / 2 + 2, cabinY + 26, cabinW - 4, 8);
    ctx.fillStyle = "#1e3a5f";
    ctx.fillRect(-cabinW / 2 + 10, cabinY + 8, 24, 14);
    ctx.fillRect(4, cabinY + 8, 24, 14);

    // Placeholder roof-mounted anemometer silhouette (driven by the loop)
    const mastX = cabinW / 2 - 14;
    const mastTopY = cabinY - 22;
    ctx.strokeStyle = COLORS.anemometerMast;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(mastX, cabinY);
    ctx.lineTo(mastX, mastTopY);
    ctx.stroke();

    const cupOffset = Math.cos(state.anemometer.rotorAngle) * 10;
    ctx.beginPath();
    ctx.moveTo(mastX - 10, mastTopY);
    ctx.lineTo(mastX + 10, mastTopY);
    ctx.stroke();

    ctx.fillStyle = COLORS.anemometerCup;
    ctx.beginPath();
    ctx.arc(mastX + cupOffset, mastTopY, 3.5, 0, Math.PI * 2);
    ctx.arc(mastX - cupOffset, mastTopY, 3.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawOverlay(ctx, width, height, state) {
    const { COLORS } = CONFIG;

    ctx.save();
    ctx.font = '600 13px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = COLORS.textMuted;
    ctx.textBaseline = "top";
    ctx.fillText(
      `CANVAS ${state.viewport.width}x${state.viewport.height} @${state.viewport.dpr.toFixed(1)}x`,
      16,
      14
    );

    if (!state.running) {
      ctx.fillStyle = "rgba(15, 23, 42, 0.5)";
      ctx.fillRect(0, 0, width, height);

      ctx.fillStyle = COLORS.textPrimary;
      ctx.font = '700 22px system-ui, -apple-system, "Segoe UI", sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("PAUSED", width / 2, height / 2);
    }
    ctx.restore();
  }

  function render(ctx, state) {
    const { width, height } = state.viewport;
    if (width <= 0 || height <= 0) return;

    ctx.clearRect(0, 0, width, height);
    drawSkyAndMountains(ctx, width, height);
    drawCableAndPlaceholderGondola(ctx, width, height, state);
    drawOverlay(ctx, width, height, state);
  }

  global.GondolaApp.renderer = {
    resizeCanvas,
    render,
  };
})(window);
