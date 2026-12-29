(function (global) {
  "use strict";

  global.GondolaApp = global.GondolaApp || {};

  const { CONFIG, environment: envApi } = global.GondolaApp;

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
    state.environment = envApi.buildEnvironment(width, height);
  }

  function drawSky(ctx, width, height, env) {
    const { COLORS } = CONFIG;

    const skyGradient = ctx.createLinearGradient(0, 0, 0, height * 0.85);
    skyGradient.addColorStop(0, COLORS.skyTop);
    skyGradient.addColorStop(0.55, COLORS.skyMid);
    skyGradient.addColorStop(1, COLORS.skyHorizon);
    ctx.fillStyle = skyGradient;
    ctx.fillRect(0, 0, width, height);

    // Soft daylight sun with gentle halo
    const { sun } = env;
    const glow = ctx.createRadialGradient(sun.x, sun.y, sun.radius * 0.3, sun.x, sun.y, sun.radius * 3.2);
    glow.addColorStop(0, COLORS.sunGlow);
    glow.addColorStop(1, "rgba(255, 248, 214, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sun.x, sun.y, sun.radius * 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = COLORS.sunCore;
    ctx.beginPath();
    ctx.arc(sun.x, sun.y, sun.radius, 0, Math.PI * 2);
    ctx.fill();

    // Subtle crisp high-altitude clouds
    ctx.fillStyle = COLORS.cloud;
    for (const cloud of env.clouds) {
      const s = Math.max(0.5, cloud.scale);
      ctx.save();
      ctx.translate(cloud.x, cloud.y);
      ctx.scale(s, s);
      ctx.beginPath();
      ctx.ellipse(0, 0, 44, 11, 0, 0, Math.PI * 2);
      ctx.ellipse(-20, -6, 22, 10, 0, 0, Math.PI * 2);
      ctx.ellipse(12, -8, 26, 12, 0, 0, Math.PI * 2);
      ctx.ellipse(34, -2, 16, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawFarMountains(ctx, width, height, env) {
    const { COLORS } = CONFIG;
    const peaks = env.farMountains;

    // Base mountain silhouette
    ctx.fillStyle = COLORS.mountainFar;
    ctx.beginPath();
    ctx.moveTo(0, height);
    for (const pt of peaks) {
      ctx.lineTo(pt.x, pt.y);
    }
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();

    // Shaded eastern faces and crisp snow caps on each local peak
    for (let i = 1; i < peaks.length - 1; i += 1) {
      const prev = peaks[i - 1];
      const curr = peaks[i];
      const next = peaks[i + 1];

      const isPeak = curr.y < prev.y && curr.y < next.y;
      if (!isPeak) continue;

      // Subtle shaded facet down the right ridge slope
      ctx.fillStyle = COLORS.mountainFarShadow;
      ctx.beginPath();
      ctx.moveTo(curr.x, curr.y);
      ctx.lineTo(next.x, next.y);
      ctx.lineTo(next.x, height);
      ctx.lineTo(curr.x + (next.x - curr.x) * 0.14, height);
      ctx.closePath();
      ctx.fill();

      // Sunlit left snow cap
      const leftRatio = 0.38;
      const rightRatio = 0.38;
      const lx = curr.x + (prev.x - curr.x) * leftRatio;
      const ly = curr.y + (prev.y - curr.y) * leftRatio;
      const rx = curr.x + (next.x - curr.x) * rightRatio;
      const ry = curr.y + (next.y - curr.y) * rightRatio;
      const midX = curr.x + (rx - lx) * 0.08;
      const midY = (ly + ry) * 0.5 + (ry - curr.y) * 0.25;

      ctx.fillStyle = COLORS.snowCap;
      ctx.beginPath();
      ctx.moveTo(curr.x, curr.y);
      ctx.lineTo(lx, ly);
      ctx.lineTo((lx + midX) * 0.5, ly - 5);
      ctx.lineTo(midX, midY);
      ctx.closePath();
      ctx.fill();

      // Shaded right snow cap
      ctx.fillStyle = COLORS.snowShadow;
      ctx.beginPath();
      ctx.moveTo(curr.x, curr.y);
      ctx.lineTo(midX, midY);
      ctx.lineTo((midX + rx) * 0.5, ry - 4);
      ctx.lineTo(rx, ry);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawMidRidge(ctx, width, height, env) {
    const { COLORS } = CONFIG;
    ctx.fillStyle = COLORS.midRidge;
    ctx.beginPath();
    ctx.moveTo(0, height);
    for (const pt of env.midRidge) {
      ctx.lineTo(pt.x, pt.y);
    }
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();
  }

  function drawForegroundSlope(ctx, width, height, env) {
    const { COLORS } = CONFIG;
    const slope = env.slope;

    const grad = ctx.createLinearGradient(0, height * 0.55, 0, height);
    grad.addColorStop(0, COLORS.slopeTop);
    grad.addColorStop(1, COLORS.slopeBody);

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, height);
    for (const pt of slope) {
      ctx.lineTo(pt.x, pt.y);
    }
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();

    // Subtle rocky strata accents on the upper right mountain face
    ctx.fillStyle = COLORS.rockPatch;
    ctx.globalAlpha = 0.28;
    ctx.beginPath();
    ctx.moveTo(width * 0.68, env.getSlopeYAtX(width * 0.68) + 26);
    ctx.lineTo(width * 0.80, env.getSlopeYAtX(width * 0.80) + 12);
    ctx.lineTo(width * 0.88, env.getSlopeYAtX(width * 0.88) + 34);
    ctx.lineTo(width * 0.72, height);
    ctx.lineTo(width * 0.64, height);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;

    // Crisp grassy ridge highlight along top edge of the slope
    ctx.strokeStyle = COLORS.slopeHighlight;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(slope[0].x, slope[0].y);
    for (let i = 1; i < slope.length; i += 1) {
      ctx.lineTo(slope[i].x, slope[i].y);
    }
    ctx.stroke();
  }

  function drawTrees(ctx, env) {
    const { COLORS } = CONFIG;

    for (const tree of env.trees) {
      const { x, y, height: h, width: w } = tree;

      // Trunk embedded into the slope
      ctx.fillStyle = COLORS.trunk;
      ctx.fillRect(x - 2, y - h * 0.16, 4, h * 0.22);

      // Two-tier minimal conifer silhouette
      ctx.fillStyle = COLORS.treeDark;
      ctx.beginPath();
      ctx.moveTo(x, y - h);
      ctx.lineTo(x + w * 0.52, y - h * 0.15);
      ctx.lineTo(x - w * 0.52, y - h * 0.15);
      ctx.closePath();
      ctx.fill();

      // Sunlit left side of tree
      ctx.fillStyle = COLORS.treeLight;
      ctx.beginPath();
      ctx.moveTo(x, y - h);
      ctx.lineTo(x, y - h * 0.15);
      ctx.lineTo(x - w * 0.52, y - h * 0.15);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawStation(ctx, station) {
    const { COLORS } = CONFIG;
    const halfW = station.width / 2;
    const leftX = station.x - halfW;
    const baseTopY = station.groundY - station.platformHeight;
    const wallTopY = station.anchorY - 6;

    // Concrete foundation extending firmly into the terrain
    ctx.fillStyle = COLORS.concreteDark;
    ctx.fillRect(leftX - 6, baseTopY, station.width + 12, station.platformHeight + 28);
    ctx.fillStyle = COLORS.concrete;
    ctx.fillRect(leftX - 8, baseTopY, station.width + 16, 6);

    // Main station housing
    const wallH = Math.max(24, baseTopY - wallTopY);
    ctx.fillStyle = COLORS.stationWall;
    ctx.fillRect(leftX, wallTopY, station.width, wallH);

    // Subtle shaded side panel
    ctx.fillStyle = COLORS.stationWallShade;
    ctx.fillRect(station.x, wallTopY, halfW, wallH);

    // Panoramic glass bay
    const glassY = wallTopY + 10;
    const glassH = Math.max(10, wallH * 0.42);
    ctx.fillStyle = COLORS.stationGlass;
    ctx.globalAlpha = 0.78;
    ctx.fillRect(leftX + 8, glassY, station.width - 16, glassH);
    ctx.globalAlpha = 1;

    ctx.strokeStyle = COLORS.towerSteel;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(leftX + 8, glassY, station.width - 16, glassH);

    // Angled alpine roof overhang
    const roofOverhang = 10;
    const roofPeakOffset = station.side === "left" ? -4 : 4;
    ctx.fillStyle = COLORS.stationRoof;
    ctx.beginPath();
    ctx.moveTo(leftX - roofOverhang, wallTopY + 4);
    ctx.lineTo(station.x + roofPeakOffset, wallTopY - Math.min(20, station.roofHeight * 0.45));
    ctx.lineTo(leftX + station.width + roofOverhang, wallTopY + 4);
    ctx.closePath();
    ctx.fill();

    // Accent fascia stripe
    ctx.strokeStyle = COLORS.stationRoofEdge;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(leftX - roofOverhang, wallTopY + 4);
    ctx.lineTo(leftX + station.width + roofOverhang, wallTopY + 4);
    ctx.stroke();

    // Steel cable saddle / bullwheel exit bracket
    ctx.fillStyle = COLORS.towerSheave;
    ctx.beginPath();
    ctx.arc(station.anchorX, station.anchorY, 5.5, 0, Math.PI * 2);
    ctx.fill();

    // Station label pill
    ctx.save();
    ctx.font = '700 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const pillW = 50;
    const pillH = 16;
    const pillY = baseTopY + 15;
    ctx.fillStyle = COLORS.towerLabelBg;
    ctx.beginPath();
    ctx.roundRect(station.x - pillW / 2, pillY - pillH / 2, pillW, pillH, 4);
    ctx.fill();
    ctx.fillStyle = COLORS.textPrimary;
    ctx.fillText(station.label, station.x, pillY + 0.5);
    ctx.restore();
  }

  function drawTower(ctx, tower) {
    const { COLORS } = CONFIG;
    const { x, groundY, topY, baseHalfW, topHalfW, armHalfW, bays } = tower;

    // Embedded concrete foundation footing
    const footingW = baseHalfW * 2 + 12;
    ctx.fillStyle = COLORS.concreteDark;
    ctx.fillRect(x - footingW / 2, groundY - 6, footingW, 24);
    ctx.fillStyle = COLORS.concrete;
    ctx.fillRect(x - footingW / 2 - 2, groundY - 8, footingW + 4, 5);

    const legBottomY = groundY - 6;

    // Lattice horizontal struts & X-bracing
    ctx.strokeStyle = COLORS.towerSteelLight;
    ctx.lineWidth = 1.4;
    for (let i = 0; i < bays; i += 1) {
      const t0 = i / bays;
      const t1 = (i + 1) / bays;
      const y0 = legBottomY + (topY - legBottomY) * t0;
      const y1 = legBottomY + (topY - legBottomY) * t1;
      const hw0 = baseHalfW + (topHalfW - baseHalfW) * t0;
      const hw1 = baseHalfW + (topHalfW - baseHalfW) * t1;

      ctx.beginPath();
      ctx.moveTo(x - hw0, y0);
      ctx.lineTo(x + hw1, y1);
      ctx.moveTo(x + hw0, y0);
      ctx.lineTo(x - hw1, y1);
      ctx.moveTo(x - hw1, y1);
      ctx.lineTo(x + hw1, y1);
      ctx.stroke();
    }

    // Tapered primary steel legs
    ctx.strokeStyle = COLORS.towerSteel;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(x - baseHalfW, legBottomY);
    ctx.lineTo(x - topHalfW, topY);
    ctx.moveTo(x + baseHalfW, legBottomY);
    ctx.lineTo(x + topHalfW, topY);
    ctx.stroke();

    // Top cross-arm gantry beam
    ctx.strokeStyle = COLORS.towerSteel;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x - armHalfW, topY + 2);
    ctx.lineTo(x + armHalfW, topY + 2);
    ctx.stroke();

    // Angled knee braces supporting cross-arm
    ctx.strokeStyle = COLORS.towerSteelLight;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - topHalfW, topY + 14);
    ctx.lineTo(x - armHalfW * 0.78, topY + 2);
    ctx.moveTo(x + topHalfW, topY + 14);
    ctx.lineTo(x + armHalfW * 0.78, topY + 2);
    ctx.stroke();

    // Tower identifier pill positioned at the footing
    ctx.save();
    ctx.font = '700 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const pillW = 26;
    const pillH = 15;
    const pillY = groundY + 7;
    ctx.fillStyle = COLORS.towerLabelBg;
    ctx.beginPath();
    ctx.roundRect(x - pillW / 2, pillY - pillH / 2, pillW, pillH, 4);
    ctx.fill();
    ctx.fillStyle = COLORS.textPrimary;
    ctx.fillText(tower.label, x, pillY + 0.5);
    ctx.restore();
  }

  function drawCablesAndSheaves(ctx, env) {
    const { COLORS, TRAMWAY } = CONFIG;
    const haulOffset = TRAMWAY.haulCableOffset;

    // Lower parallel haul cable
    ctx.strokeStyle = COLORS.haulCable;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (const span of env.spans) {
      ctx.moveTo(span.start.x, span.start.y + haulOffset);
      ctx.quadraticCurveTo(
        span.control.x,
        span.control.y + haulOffset,
        span.end.x,
        span.end.y + haulOffset
      );
    }
    ctx.stroke();

    // Primary overhead track cable
    ctx.strokeStyle = COLORS.trackCable;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    for (const span of env.spans) {
      ctx.moveTo(span.start.x, span.start.y);
      ctx.quadraticCurveTo(span.control.x, span.control.y, span.end.x, span.end.y);
    }
    ctx.stroke();

    // Sheave pulley assemblies seated right over the track cable at each tower
    for (const tower of env.towers) {
      ctx.fillStyle = COLORS.towerSheave;
      for (const dx of [-11, -4, 4, 11]) {
        ctx.beginPath();
        ctx.arc(tower.anchorX + dx, tower.anchorY + 2, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = COLORS.towerSteelLight;
      ctx.fillRect(tower.anchorX - 13, tower.anchorY - 1, 26, 2.4);
    }
  }

  function drawPlaceholderGondola(ctx, env, state) {
    const { COLORS } = CONFIG;
    const anchor = envApi.getCablePoint(env, state.gondola.progress);
    const cableAngle = envApi.getCableAngle(env, state.gondola.progress);

    // Carriage/trolley follows the cable tangent
    ctx.save();
    ctx.translate(anchor.x, anchor.y);
    ctx.rotate(cableAngle);
    ctx.fillStyle = COLORS.gondolaTrim;
    ctx.fillRect(-13, -5, 26, 9);
    ctx.fillStyle = COLORS.towerSteelLight;
    ctx.beginPath();
    ctx.arc(-8, -1, 2.5, 0, Math.PI * 2);
    ctx.arc(8, -1, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Hanger arm, cabin, and roof anemometer hang vertically with sway
    ctx.save();
    ctx.translate(anchor.x, anchor.y);
    ctx.rotate(state.gondola.swayAngle);

    ctx.strokeStyle = COLORS.towerSteel;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, 3);
    ctx.lineTo(0, 34);
    ctx.stroke();

    const cabinW = 54;
    const cabinH = 32;
    const cabinY = 34;
    ctx.fillStyle = COLORS.gondolaBody;
    ctx.strokeStyle = COLORS.gondolaTrim;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(-cabinW / 2, cabinY, cabinW, cabinH, 8);
    ctx.fill();
    ctx.stroke();

    // Accent stripe and windows
    ctx.fillStyle = COLORS.gondolaAccent;
    ctx.fillRect(-cabinW / 2 + 1.5, cabinY + 19, cabinW - 3, 6);
    ctx.fillStyle = COLORS.gondolaWindow;
    ctx.fillRect(-cabinW / 2 + 7, cabinY + 6, 17, 10);
    ctx.fillRect(3, cabinY + 6, 17, 10);

    // Placeholder roof-mounted anemometer driven by the main loop
    const mastX = cabinW / 2 - 11;
    const mastTopY = cabinY - 16;
    ctx.strokeStyle = COLORS.anemometerMast;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(mastX, cabinY);
    ctx.lineTo(mastX, mastTopY);
    ctx.stroke();

    const cupOffset = Math.cos(state.anemometer.rotorAngle) * 8;
    ctx.beginPath();
    ctx.moveTo(mastX - 8, mastTopY);
    ctx.lineTo(mastX + 8, mastTopY);
    ctx.stroke();

    ctx.fillStyle = COLORS.anemometerCup;
    ctx.beginPath();
    ctx.arc(mastX + cupOffset, mastTopY, 2.8, 0, Math.PI * 2);
    ctx.arc(mastX - cupOffset, mastTopY, 2.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawOverlay(ctx, width, height, state) {
    const { COLORS, LEVELS } = CONFIG;

    ctx.save();
    if (state.screen === "playing") {
      const level = LEVELS.find((l) => l.id === state.selectedLevelId) || LEVELS[0];
      ctx.font = '600 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      const label = `LVL ${level.number}: ${level.name.toUpperCase()}  |  ${level.windRange}`;
      const metrics = ctx.measureText(label);
      const padX = 10;
      const boxH = 24;

      ctx.fillStyle = COLORS.hudBadgeBg;
      ctx.beginPath();
      ctx.roundRect(12, 12, metrics.width + padX * 2, boxH, 6);
      ctx.fill();

      ctx.fillStyle = COLORS.textHudDark;
      ctx.textBaseline = "middle";
      ctx.fillText(label, 12 + padX, 12 + boxH / 2 + 0.5);
    }

    if (state.screen === "playing" && !state.running) {
      ctx.fillStyle = "rgba(15, 23, 42, 0.45)";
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

    if (!state.environment) {
      state.environment = envApi.buildEnvironment(width, height);
    }
    const env = state.environment;

    ctx.clearRect(0, 0, width, height);
    drawSky(ctx, width, height, env);
    drawFarMountains(ctx, width, height, env);
    drawMidRidge(ctx, width, height, env);
    drawForegroundSlope(ctx, width, height, env);
    drawTrees(ctx, env);

    for (const station of env.stations) {
      drawStation(ctx, station);
    }
    for (const tower of env.towers) {
      drawTower(ctx, tower);
    }
    drawCablesAndSheaves(ctx, env);
    drawPlaceholderGondola(ctx, env, state);
    drawOverlay(ctx, width, height, state);
  }

  global.GondolaApp.renderer = {
    resizeCanvas,
    render,
  };
})(window);
