(function (global) {
  "use strict";

  global.GondolaApp = global.GondolaApp || {};

  const { CONFIG, environment: envApi, rotors: rotorsApi, water: waterApi } = global.GondolaApp;

  // Offscreen cache for static terrain/station/tower layers (rebuilt only on resize or level change).
  let bgCache = null;
  let bgCacheKey = "";

  function getBgCache(width, height, dpr, env, state) {
    const key = `${width}x${height}@${dpr}:${state.selectedLevelId}`;
    if (bgCache && bgCacheKey === key) return bgCache;

    if (!bgCache) {
      bgCache = document.createElement("canvas");
    }
    bgCache.width = Math.round(width * dpr);
    bgCache.height = Math.round(height * dpr);
    const bctx = bgCache.getContext("2d");
    bctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    drawSky(bctx, width, height, env, state);
    drawFarMountains(bctx, width, height, env);
    drawMidRidge(bctx, width, height, env);
    drawForegroundSlope(bctx, width, height, env);
    drawTrees(bctx, env);
    for (const station of env.stations) {
      drawStation(bctx, station);
    }
    for (const tower of env.towers) {
      drawTower(bctx, tower);
    }

    bgCacheKey = key;
    return bgCache;
  }

  function getActiveLevel(state) {
    const levels = CONFIG.LEVELS || [];
    return levels.find((l) => l.id === state.selectedLevelId) || levels[0];
  }

  function getActiveTowerDefs(state) {
    const level = getActiveLevel(state);
    return level && Array.isArray(level.towers) && level.towers.length
      ? level.towers
      : CONFIG.TRAMWAY.towers;
  }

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
    state.environment = envApi.buildEnvironment(width, height, getActiveTowerDefs(state));
  }

  function drawSky(ctx, width, height, env, state) {
    const { COLORS } = CONFIG;
    const activeLevel = state ? getActiveLevel(state) : null;
    const stormMode = activeLevel && activeLevel.stormAtmosphere;
    const isFinale = stormMode === "finale";
    const isStorm = Boolean(stormMode);

    const skyGradient = ctx.createLinearGradient(0, 0, 0, height * 0.85);
    if (isFinale) {
      skyGradient.addColorStop(0, "#111c33");
      skyGradient.addColorStop(0.55, "#283e5e");
      skyGradient.addColorStop(1, "#6b85a1");
    } else if (isStorm) {
      skyGradient.addColorStop(0, "#1f3a5c");
      skyGradient.addColorStop(0.55, "#42688c");
      skyGradient.addColorStop(1, "#9bb8cf");
    } else {
      skyGradient.addColorStop(0, COLORS.skyTop);
      skyGradient.addColorStop(0.55, COLORS.skyMid);
      skyGradient.addColorStop(1, COLORS.skyHorizon);
    }
    ctx.fillStyle = skyGradient;
    ctx.fillRect(0, 0, width, height);

    // Soft daylight sun with gentle halo (dimmed behind haze in storm stages)
    const { sun } = env;
    const glow = ctx.createRadialGradient(sun.x, sun.y, sun.radius * 0.3, sun.x, sun.y, sun.radius * 3.2);
    glow.addColorStop(
      0,
      isFinale ? "rgba(191, 219, 254, 0.14)" : isStorm ? "rgba(226, 232, 240, 0.22)" : COLORS.sunGlow
    );
    glow.addColorStop(1, "rgba(255, 248, 214, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sun.x, sun.y, sun.radius * 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = isFinale
      ? "rgba(226, 232, 240, 0.45)"
      : isStorm
        ? "rgba(241, 245, 249, 0.72)"
        : COLORS.sunCore;
    ctx.beginPath();
    ctx.arc(sun.x, sun.y, sun.radius, 0, Math.PI * 2);
    ctx.fill();

    // Subtle crisp high-altitude clouds
    ctx.fillStyle = isFinale
      ? "rgba(148, 163, 184, 0.48)"
      : isStorm
        ? "rgba(203, 213, 225, 0.62)"
        : COLORS.cloud;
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

  function drawCablesAndSheaves(ctx, env, state) {
    const { COLORS, TRAMWAY } = CONFIG;
    const haulOffset = TRAMWAY.haulCableOffset;
    const isEqualized =
      state && state.screen === "playing" && state.equalization && state.equalization.isEqualized;
    const cableSway = state ? state.cableSway : null;
    const getCtrl = (span) => envApi.getSpanControl(span, cableSway);

    // Lower parallel haul cable
    ctx.strokeStyle = COLORS.haulCable;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (const span of env.spans) {
      const ctrl = getCtrl(span);
      ctx.moveTo(span.start.x, span.start.y + haulOffset);
      ctx.quadraticCurveTo(
        ctrl.x,
        ctrl.y + haulOffset,
        span.end.x,
        span.end.y + haulOffset
      );
    }
    ctx.stroke();

    // Emerald sync glow across tower-to-tower spans when gauges are equalized
    if (isEqualized && env.spans.length >= 3) {
      ctx.save();
      ctx.strokeStyle = "rgba(52, 211, 153, 0.55)";
      ctx.lineWidth = 7;
      ctx.lineCap = "round";
      ctx.beginPath();
      for (let i = 1; i <= env.spans.length - 2; i += 1) {
        const span = env.spans[i];
        const ctrl = getCtrl(span);
        ctx.moveTo(span.start.x, span.start.y);
        ctx.quadraticCurveTo(ctrl.x, ctrl.y, span.end.x, span.end.y);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Faint dashed equilibrium cable reference line so gradual sway is clearly readable
    if (state && state.screen === "playing" && cableSway && (cableSway.ampY || 0) >= 5) {
      ctx.save();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.28)";
      ctx.lineWidth = 1.2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      for (const span of env.spans) {
        ctx.moveTo(span.start.x, span.start.y);
        ctx.quadraticCurveTo(span.control.x, span.control.y, span.end.x, span.end.y);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Primary overhead track cable
    ctx.strokeStyle = COLORS.trackCable;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    for (const span of env.spans) {
      const ctrl = getCtrl(span);
      ctx.moveTo(span.start.x, span.start.y);
      ctx.quadraticCurveTo(ctrl.x, ctrl.y, span.end.x, span.end.y);
    }
    ctx.stroke();

    // Active cable-sheave tension pulse highlights when a rotor angle changes
    if (state && state.screen === "playing" && state.rotors) {
      for (let i = 0; i < env.towers.length; i += 1) {
        const rotor = state.rotors[i];
        if (!rotor || (rotor.changeFlash <= 0 && rotor.limitFlash <= 0)) continue;

        const isLimit = rotor.limitFlash > rotor.changeFlash * 0.7;
        const intensity = Math.max(rotor.changeFlash || 0, rotor.limitFlash || 0);
        const rgb = isLimit ? "251, 191, 36" : "56, 189, 248";

        ctx.save();
        ctx.strokeStyle = `rgba(${rgb}, ${(intensity * 0.65).toFixed(2)})`;
        ctx.lineWidth = 3.2 + intensity * 3.5;
        ctx.lineCap = "round";
        ctx.beginPath();

        // Highlight both track cable spans connected directly to this tower
        for (const spanIndex of [i, i + 1]) {
          const span = env.spans[spanIndex];
          if (!span) continue;
          const ctrl = getCtrl(span);
          ctx.moveTo(span.start.x, span.start.y);
          ctx.quadraticCurveTo(ctrl.x, ctrl.y, span.end.x, span.end.y);
        }
        ctx.stroke();

        // Secondary pulse along the lower haul cable spans
        ctx.strokeStyle = `rgba(${rgb}, ${(intensity * 0.4).toFixed(2)})`;
        ctx.lineWidth = 2.0 + intensity * 1.6;
        ctx.beginPath();
        for (const spanIndex of [i, i + 1]) {
          const span = env.spans[spanIndex];
          if (!span) continue;
          const ctrl = getCtrl(span);
          ctx.moveTo(span.start.x, span.start.y + haulOffset);
          ctx.quadraticCurveTo(
            ctrl.x,
            ctrl.y + haulOffset,
            span.end.x,
            span.end.y + haulOffset
          );
        }
        ctx.stroke();
        ctx.restore();
      }
    }

    // Crisp inner emerald highlight & traveling shimmer beads on equalized tower spans
    if (isEqualized && env.spans.length >= 3) {
      const t = state.elapsedTime || 0;
      ctx.save();
      ctx.strokeStyle = "#34d399";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = 1; i <= env.spans.length - 2; i += 1) {
        const span = env.spans[i];
        const ctrl = getCtrl(span);
        ctx.moveTo(span.start.x, span.start.y);
        ctx.quadraticCurveTo(ctrl.x, ctrl.y, span.end.x, span.end.y);
      }
      ctx.stroke();

      // Traveling luminous telemetry pulses sweeping across balanced spans
      for (let i = 1; i <= env.spans.length - 2; i += 1) {
        const span = env.spans[i];
        const u = (t * 0.72 + i * 0.31) % 1;
        const p = envApi.sampleSpanPoint(span, u, 0, cableSway);
        ctx.fillStyle = "rgba(167, 243, 208, 0.92)";
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(52, 211, 153, 0.35)";
        ctx.beginPath();
        ctx.arc(p.x, p.y, 7.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Articulated sheave pulley assemblies physically linking each tower to both cables
    const rotors = (state && state.rotors) || [];
    for (let i = 0; i < env.towers.length; i += 1) {
      const tower = env.towers[i];
      const rotor = rotors[i] || { tiltAngle: 0, sheaveWheelPhase: 0, changeFlash: 0, limitFlash: 0 };
      const isPlaying = state && state.screen === "playing";
      const flash = isPlaying ? Math.max(rotor.changeFlash || 0, rotor.limitFlash || 0) : 0;
      const isLimit = isPlaying && (rotor.limitFlash || 0) > (rotor.changeFlash || 0) * 0.7;
      const rockRad = ((rotor.tiltAngle || 0) * 0.16 * Math.PI) / 180;
      const wheelPhase = rotor.sheaveWheelPhase || 0;

      // Lower yoke clamp connecting the tower cross-arm straight down to the haul cable
      ctx.strokeStyle =
        flash > 0.05
          ? isLimit
            ? "#fbbf24"
            : "#38bdf8"
          : COLORS.towerSteel;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(tower.anchorX - 9, tower.anchorY + 2);
      ctx.lineTo(tower.anchorX - 9, tower.anchorY + haulOffset);
      ctx.moveTo(tower.anchorX + 9, tower.anchorY + 2);
      ctx.lineTo(tower.anchorX + 9, tower.anchorY + haulOffset);
      ctx.stroke();

      // Lower haul-cable guide rollers
      for (const dx of [-9, 9]) {
        ctx.fillStyle = COLORS.towerSheave;
        ctx.beginPath();
        ctx.arc(tower.anchorX + dx, tower.anchorY + haulOffset, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(226, 232, 240, 0.5)";
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(
          tower.anchorX + dx + Math.cos(wheelPhase) * 1.8,
          tower.anchorY + haulOffset + Math.sin(wheelPhase) * 1.8
        );
        ctx.lineTo(
          tower.anchorX + dx - Math.cos(wheelPhase) * 1.8,
          tower.anchorY + haulOffset - Math.sin(wheelPhase) * 1.8
        );
        ctx.stroke();
      }

      // Pivoting rocker beam & 4 spoked sheave pulleys seated on the track cable
      ctx.save();
      ctx.translate(tower.anchorX, tower.anchorY + 1);
      ctx.rotate(rockRad);

      ctx.fillStyle =
        flash > 0.05
          ? isLimit
            ? "#fbbf24"
            : "#7dd3fc"
          : COLORS.towerSteelLight;
      ctx.fillRect(-14, -2, 28, 3);

      for (const dx of [-11, -4, 4, 11]) {
        ctx.fillStyle = COLORS.towerSheave;
        ctx.beginPath();
        ctx.arc(dx, 1.5, 3, 0, Math.PI * 2);
        ctx.fill();

        // Rotating pulley spoke line so mechanical motion reads clearly
        ctx.strokeStyle = flash > 0.05 ? "#f8fafc" : "rgba(203, 213, 225, 0.65)";
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(dx + Math.cos(wheelPhase) * 2.1, 1.5 + Math.sin(wheelPhase) * 2.1);
        ctx.lineTo(dx - Math.cos(wheelPhase) * 2.1, 1.5 - Math.sin(wheelPhase) * 2.1);
        ctx.stroke();
      }

      // Center pivot bolt connecting rocker beam to tower mast
      ctx.fillStyle = flash > 0.05 ? (isLimit ? "#fbbf24" : "#38bdf8") : "#e2e8f0";
      ctx.beginPath();
      ctx.arc(0, -0.5, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  /**
   * Draw a 3-cup anemometer assembly in 3D perspective around the local origin.
   * Assumes the caller has already translated to the rotor hub and rotated by tilt.
   */
  function drawCupRotorHead(ctx, phase, armRadius, cupRadius, spinSpeed) {
    const { COLORS } = CONFIG;
    const speed = Math.max(0, spinSpeed || 0);

    // Subtle motion-blur spin ellipse ring when cups rotate briskly
    if (speed > 3.5) {
      const blurAlpha = Math.min(0.45, (speed - 3.5) / 28);
      ctx.save();
      ctx.strokeStyle = `rgba(125, 211, 252, ${blurAlpha.toFixed(2)})`;
      ctx.lineWidth = Math.max(1.4, cupRadius * 0.65);
      ctx.beginPath();
      ctx.ellipse(0, 0, armRadius, armRadius * 0.22, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Build 3 cups spaced 120° apart and sort back-to-front by depth.
    const cups = [];
    for (let i = 0; i < 3; i += 1) {
      const a = phase + (i * Math.PI * 2) / 3;
      cups.push({
        index: i,
        x: Math.cos(a) * armRadius,
        y: Math.sin(a) * armRadius * 0.22,
        depth: Math.sin(a), // -1 = back, +1 = front
      });
    }
    cups.sort((a, b) => a.depth - b.depth);

    const drawCup = (cup) => {
      const scale = 0.8 + (cup.depth + 1) * 0.16;
      const r = cupRadius * scale;

      ctx.strokeStyle = cup.depth < 0 ? COLORS.towerSteelLight : COLORS.anemometerMast;
      ctx.lineWidth = cup.depth < 0 ? 1.4 : 1.9;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(cup.x, cup.y);
      ctx.stroke();

      // Cup body (red index cup makes spin speed easy to read)
      const baseColor = cup.index === 0 ? COLORS.anemometerCupIndex : COLORS.anemometerCup;
      ctx.fillStyle = baseColor;
      ctx.globalAlpha = cup.depth < 0 ? 0.68 : 1;
      ctx.beginPath();
      ctx.arc(cup.x, cup.y, r, 0, Math.PI * 2);
      ctx.fill();

      // Subtle dark rim and specular dot
      ctx.strokeStyle = "rgba(15, 23, 42, 0.55)";
      ctx.lineWidth = 1;
      ctx.stroke();
      if (cup.depth >= -0.15) {
        ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
        ctx.beginPath();
        ctx.arc(cup.x - r * 0.28, cup.y - r * 0.28, r * 0.28, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    // Draw back cups behind hub
    for (const cup of cups) {
      if (cup.depth < 0) drawCup(cup);
    }

    // Center hub collar
    ctx.fillStyle = COLORS.towerSheave;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(2.6, cupRadius * 0.72), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#e2e8f0";
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(1.2, cupRadius * 0.3), 0, Math.PI * 2);
    ctx.fill();

    // Draw front cups over hub
    for (const cup of cups) {
      if (cup.depth >= 0) drawCup(cup);
    }
  }

  function drawWindStreaks(ctx, width, height, state) {
    if (state.screen !== "playing") return;
    const speed = state.wind.ambientSpeed || state.wind.speed || 0;
    if (speed < 3) return;

    const angleRad = ((state.wind.direction || 0) * Math.PI) / 180;
    const time = state.elapsedTime || 0;
    const streakCount = 8;
    const alpha = Math.min(0.42, 0.1 + speed / 120);
    const len = 26 + speed * 0.9;
    const travelRate = 40 + speed * 5.2;

    ctx.save();
    ctx.strokeStyle = `rgba(255, 255, 255, ${alpha.toFixed(2)})`;
    ctx.lineWidth = 1.6;
    ctx.lineCap = "round";

    for (let i = 0; i < streakCount; i += 1) {
      const baseY = height * (0.19 + ((i * 0.083) % 0.42));
      const offset = (i * 217 + time * travelRate * (0.85 + (i % 3) * 0.15)) % (width + len * 2);
      const x = offset - len;

      ctx.beginPath();
      ctx.moveTo(x, baseY);
      ctx.lineTo(x + Math.cos(angleRad) * len, baseY + Math.sin(angleRad) * len);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawSheaveRotors(ctx, env, state) {
    const { COLORS, ROTORS } = CONFIG;
    const inPlaying = state.screen === "playing";
    const rotors = state.rotors || [];

    for (let i = 0; i < env.towers.length; i += 1) {
      const tower = env.towers[i];
      const rotor = rotors[i];
      if (!rotor) continue;

      const pivot = rotorsApi.getRotorPivot(tower);
      const isSelected = inPlaying && i === state.selectedRotorIndex;
      const isHovered = inPlaying && i === state.hoveredRotorIndex;
      const tiltRad = (rotor.tiltAngle * Math.PI) / 180;

      // Pulsing starter guide beacon for Level 1 tutorial step 1 (select target tower)
      const tut = state.tutorial;
      const isTutorialTarget =
        inPlaying &&
        tut &&
        tut.active &&
        !tut.dismissed &&
        !(state.completion && state.completion.completed) &&
        tut.step === 1 &&
        i === tut.targetIndex;
      if (isTutorialTarget) {
        const pulse = (Math.sin((state.elapsedTime || 0) * 5.2) + 1) * 0.5;
        const beaconR = ROTORS.armRadius + 11 + pulse * 10;
        ctx.save();
        ctx.strokeStyle = `rgba(56, 189, 248, ${(0.85 - pulse * 0.45).toFixed(2)})`;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(pivot.x, pivot.y, beaconR, 0, Math.PI * 2);
        ctx.stroke();

        // Compact floating "CLICK" prompt above the tower pill
        const tipY = pivot.y - ROTORS.armRadius - 34 - pulse * 3;
        ctx.font = '700 9px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
        ctx.fillStyle = "#38bdf8";
        ctx.strokeStyle = "rgba(15, 23, 42, 0.88)";
        ctx.lineWidth = 3;
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        ctx.strokeText("SELECT T3", pivot.x, tipY);
        ctx.fillText("SELECT T3", pivot.x, tipY);
        ctx.restore();
      }

      // Subtle tilt protractor arc & selection ring when playing
      if (inPlaying && (isSelected || isHovered)) {
        ctx.save();
        ctx.translate(pivot.x, pivot.y);
        ctx.strokeStyle = isSelected ? COLORS.rotorSelected : "rgba(248, 250, 252, 0.55)";
        ctx.lineWidth = isSelected ? 2 : 1.4;
        ctx.setLineDash(isSelected ? [] : [4, 3]);
        ctx.beginPath();
        ctx.arc(0, 0, ROTORS.armRadius + 9, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Steel mounting mast & dual articulating actuator struts bolted to the tower cross-arm
      const flash = inPlaying ? Math.max(rotor.changeFlash || 0, rotor.limitFlash || 0) : 0;
      const isLimit = inPlaying && (rotor.limitFlash || 0) > (rotor.changeFlash || 0) * 0.7;
      const activeStroke =
        flash > 0.05
          ? isLimit
            ? "#fbbf24"
            : "#38bdf8"
          : isSelected
            ? COLORS.rotorSelected
            : COLORS.towerSteel;

      // Left & right linkage rods connect the tilting rotor collar down to the cross-arm & sheave
      const collarX = pivot.x + Math.sin(tiltRad) * 6;
      const collarY = pivot.y + 8 - (1 - Math.cos(tiltRad)) * 2;
      ctx.strokeStyle = flash > 0.05 ? activeStroke : COLORS.towerSteelLight;
      ctx.lineWidth = flash > 0.05 ? 2.1 : 1.5;
      ctx.beginPath();
      ctx.moveTo(tower.anchorX - 12, tower.anchorY + 1);
      ctx.lineTo(collarX - 3, collarY);
      ctx.moveTo(tower.anchorX + 12, tower.anchorY + 1);
      ctx.lineTo(collarX + 3, collarY);
      ctx.stroke();

      // Equalization lock-in celebration shockwave rings radiating from every rotor
      const eqFlash = inPlaying ? (state.eqFlash || 0) : 0;
      if (eqFlash > 0.02) {
        const ringR = ROTORS.armRadius + 8 + (1 - eqFlash) * 34;
        ctx.save();
        ctx.strokeStyle = `rgba(52, 211, 153, ${(eqFlash * 0.85).toFixed(2)})`;
        ctx.lineWidth = 2.6 * eqFlash + 0.8;
        ctx.beginPath();
        ctx.arc(pivot.x, pivot.y, ringR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Expanding ripple ring radiating from pivot when angle changes
      if (inPlaying && flash > 0.02) {
        const rippleR = ROTORS.armRadius + 6 + (1 - flash) * 26;
        const rgb = isLimit ? "251, 191, 36" : "56, 189, 248";
        ctx.save();
        ctx.strokeStyle = `rgba(${rgb}, ${(flash * 0.75).toFixed(2)})`;
        ctx.lineWidth = 2.2 * flash + 0.8;
        ctx.beginPath();
        ctx.arc(pivot.x, pivot.y, rippleR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Main center mounting bracket bolted onto the cable-sheave assembly
      ctx.fillStyle = COLORS.towerSteel;
      ctx.fillRect(tower.anchorX - 4, tower.anchorY - 5, 8, 5);
      ctx.strokeStyle = activeStroke;
      ctx.lineWidth = isSelected || flash > 0.05 ? 2.8 : 2.2;
      ctx.beginPath();
      ctx.moveTo(tower.anchorX, tower.anchorY - 2);
      ctx.lineTo(pivot.x, pivot.y + 8);
      ctx.stroke();

      // Tilted rotor axle & 3-cup assembly
      ctx.save();
      ctx.translate(pivot.x, pivot.y);

      // Small angle reference arc spanning -60° to +60° with mechanical limit stops
      if (inPlaying) {
        const arcR = ROTORS.armRadius + 4;
        const minA = -Math.PI / 2 + (ROTORS.minTilt * Math.PI) / 180;
        const maxA = -Math.PI / 2 + (ROTORS.maxTilt * Math.PI) / 180;
        const hitMin = rotor.tiltAngle <= ROTORS.minTilt + 0.25;
        const hitMax = rotor.tiltAngle >= ROTORS.maxTilt - 0.25;

        ctx.strokeStyle = COLORS.rotorArc;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, 0, arcR, minA, maxA);
        ctx.stroke();

        // Limit stop ticks
        const drawStop = (angle, active) => {
          ctx.strokeStyle = active ? "#fbbf24" : "rgba(248, 250, 252, 0.55)";
          ctx.lineWidth = active ? 2.4 : 1.5;
          ctx.beginPath();
          ctx.moveTo(Math.cos(angle) * (arcR - 3), Math.sin(angle) * (arcR - 3));
          ctx.lineTo(Math.cos(angle) * (arcR + 4), Math.sin(angle) * (arcR + 4));
          ctx.stroke();
        };
        drawStop(minA, hitMin);
        drawStop(maxA, hitMax);
      }

      ctx.rotate(tiltRad);

      // Tilting axle stub connecting down to pivot collar
      ctx.strokeStyle = COLORS.anemometerMast;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(0, 10);
      ctx.lineTo(0, 0);
      ctx.stroke();

      drawCupRotorHead(ctx, rotor.phase, ROTORS.armRadius, ROTORS.cupRadius, rotor.spinSpeed);
      ctx.restore();

      // Pivot gimbal pin
      ctx.fillStyle = isSelected ? COLORS.rotorSelected : "#cbd5e1";
      ctx.beginPath();
      ctx.arc(pivot.x, pivot.y + 8, 2.5, 0, Math.PI * 2);
      ctx.fill();

      // Compact angle & wind-reading badge above each sheave rotor during gameplay
      if (inPlaying) {
        const eq = state.equalization || { isEqualized: false, tolerance: 1.5 };
        const rounded = Math.round(rotor.tiltAngle);
        const signed = `${rounded > 0 ? "+" : ""}${rounded}°`;
        const effPct = Math.round(rotor.efficiency * 100);
        const reading = (rotor.measuredWind || 0).toFixed(1);
        const dev = rotor.deviation || 0;
        const marker = rotor.submerged
          ? " 🔒"
          : eq.isEqualized
            ? " ✓"
            : dev > eq.tolerance * 0.5
              ? " ▲"
              : dev < -eq.tolerance * 0.5
                ? " ▼"
                : "";
        const label = `${rotor.label} ${signed} · ${reading}${marker}`;

        ctx.save();
        ctx.font = '700 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
        const metrics = ctx.measureText(label);
        const pillW = Math.max(78, metrics.width + 12);
        const pillH = 16;
        const pillX = pivot.x - pillW / 2;
        const pillY = pivot.y - ROTORS.armRadius - 22;

        const hitLimit =
          rotor.tiltAngle <= ROTORS.minTilt + 0.25 || rotor.tiltAngle >= ROTORS.maxTilt - 0.25;
        ctx.fillStyle = rotor.submerged
          ? "rgba(12, 74, 110, 0.9)"
          : eq.isEqualized
            ? "rgba(6, 78, 59, 0.92)"
            : isSelected
              ? "rgba(8, 47, 73, 0.92)"
              : COLORS.towerLabelBg;
        ctx.strokeStyle = rotor.lockedFlash > 0.2
          ? "#f87171"
          : rotor.submerged
            ? "#38bdf8"
            : eq.isEqualized
              ? "#34d399"
              : hitLimit
                ? "#fbbf24"
                : isSelected
                  ? COLORS.rotorSelected
                  : "rgba(148, 163, 184, 0.45)";
        ctx.lineWidth = isSelected || hitLimit || eq.isEqualized || rotor.submerged ? 1.5 : 1;
        ctx.beginPath();
        ctx.roundRect(pillX, pillY, pillW, pillH, 4);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = isSelected ? "#e0f2fe" : COLORS.textPrimary;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(label, pivot.x, pillY + pillH / 2 + 0.5);

        // Subtle spin efficiency bar underneath pill
        const barW = pillW - 6;
        const barX = pillX + 3;
        const barY = pillY + pillH + 2;
        ctx.fillStyle = "rgba(15, 23, 42, 0.55)";
        ctx.fillRect(barX, barY, barW, 2.5);
        ctx.fillStyle = effPct >= 75 ? "#34d399" : effPct >= 45 ? "#fbbf24" : "#f87171";
        ctx.fillRect(barX, barY, (barW * effPct) / 100, 2.5);

        // Floating angle-change delta feedback badge (+Δ° / LIMIT / LOCKED)
        const showLockedBadge = rotor.lockedFlash > 0.2;
        const showLimitBadge = !showLockedBadge && rotor.limitFlash > 0.2;
        const showDeltaBadge =
          !showLockedBadge && rotor.deltaBadgeTimer > 0 && Math.abs(rotor.lastDeltaDeg) >= 0.5;
        if (showLockedBadge || showLimitBadge || showDeltaBadge) {
          const alpha = showLockedBadge
            ? Math.min(1, rotor.lockedFlash / 0.4)
            : showLimitBadge
              ? Math.min(1, rotor.limitFlash / 0.4)
              : Math.min(1, rotor.deltaBadgeTimer / 0.45);
          const floatOffset = showLockedBadge
            ? (1 - rotor.lockedFlash) * 10
            : showLimitBadge
              ? (1 - rotor.limitFlash) * 10
              : (0.85 - rotor.deltaBadgeTimer) * 14;
          const roundedDelta = Math.round(rotor.lastDeltaDeg);
          const deltaText = showLockedBadge
            ? "LOCKED"
            : showLimitBadge
              ? "LIMIT"
              : `${roundedDelta > 0 ? "+" : ""}${roundedDelta}°`;

          ctx.globalAlpha = alpha;
          ctx.font = '700 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
          ctx.fillStyle = showLockedBadge ? "#f87171" : showLimitBadge ? "#fbbf24" : "#7dd3fc";
          ctx.strokeStyle = "rgba(15, 23, 42, 0.85)";
          ctx.lineWidth = 3;
          ctx.textAlign = "center";
          ctx.textBaseline = "bottom";
          ctx.strokeText(deltaText, pivot.x, pillY - 4 - floatOffset);
          ctx.fillText(deltaText, pivot.x, pillY - 4 - floatOffset);
          ctx.globalAlpha = 1;
        }
        ctx.restore();
      }
    }
  }

  function drawPlaceholderGondola(ctx, env, state) {
    const { COLORS } = CONFIG;
    const anchor = envApi.getCablePoint(env, state.gondola.progress, 0, state.cableSway);
    const cableAngle = envApi.getCableAngle(env, state.gondola.progress, state.cableSway);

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

    // Roof-mounted 3-cup anemometer synced with active rotor tilt
    const mastX = cabinW / 2 - 11;
    const mastBaseY = cabinY;
    const tiltRad = ((state.anemometer.tiltAngle || 0) * Math.PI) / 180;

    ctx.save();
    ctx.translate(mastX, mastBaseY);
    ctx.rotate(tiltRad);

    ctx.strokeStyle = COLORS.anemometerMast;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -16);
    ctx.stroke();

    ctx.translate(0, -16);
    drawCupRotorHead(ctx, state.anemometer.rotorAngle, 9, 2.7, state.wind.speed * 0.35);
    ctx.restore();

    ctx.restore();
  }

  function getWaterSurfaceY(height, waterLevelPct) {
    if (waterApi && waterApi.getWaterSurfaceY) {
      return waterApi.getWaterSurfaceY(height, waterLevelPct);
    }
    const maxWaterHeight = height * 0.42;
    const clamped = Math.max(0, Math.min(100, waterLevelPct));
    return height - (clamped / 100) * maxWaterHeight;
  }

  function drawControlLevers(ctx, env, state) {
    if (!state.water || !state.water.risingActive || state.screen !== "playing") return;
    const rotors = state.rotors || [];
    const height = state.viewport.height;

    for (let i = 0; i < env.towers.length; i += 1) {
      const tower = env.towers[i];
      const rotor = rotors[i];
      if (!rotor || rotor.leverThreshold === null) continue;

      const leverX = tower.x;
      const leverY = getWaterSurfaceY(height, rotor.leverThreshold);
      const isSelected = i === state.selectedRotorIndex;
      const submerged = Boolean(rotor.submerged);
      const lockedFlash = rotor.lockedFlash || 0;
      const tiltRad = ((rotor.tiltAngle || 0) * 0.85 * Math.PI) / 180;

      // Vertical mechanical control rod running from tower cross-arm down to the lower lever
      ctx.save();
      ctx.strokeStyle = submerged
        ? "rgba(56, 189, 248, 0.35)"
        : isSelected
          ? "rgba(56, 189, 248, 0.78)"
          : "rgba(226, 232, 240, 0.42)";
      ctx.lineWidth = isSelected ? 2 : 1.4;
      ctx.setLineDash(submerged ? [3, 3] : []);
      ctx.beginPath();
      ctx.moveTo(leverX, tower.anchorY + 12);
      ctx.lineTo(leverX, leverY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Pedestal bracket extending down toward the valley floor
      ctx.fillStyle = submerged ? "rgba(15, 23, 42, 0.55)" : "rgba(30, 41, 59, 0.88)";
      ctx.fillRect(leverX - 4, leverY, 8, Math.max(12, height - leverY));

      // Lever housing box
      ctx.translate(leverX, leverY);
      ctx.fillStyle = submerged ? "rgba(12, 74, 110, 0.82)" : "rgba(15, 23, 42, 0.9)";
      ctx.strokeStyle =
        lockedFlash > 0.2
          ? "#f87171"
          : submerged
            ? "#38bdf8"
            : isSelected
              ? "#38bdf8"
              : "rgba(148, 163, 184, 0.65)";
      ctx.lineWidth = isSelected || lockedFlash > 0.2 ? 2 : 1.4;
      ctx.beginPath();
      ctx.roundRect(-22, -13, 44, 24, 6);
      ctx.fill();
      ctx.stroke();

      // Lever handle arm rotated with rotor tilt angle
      ctx.save();
      ctx.rotate(tiltRad);
      ctx.strokeStyle = submerged ? "#7dd3fc" : "#e2e8f0";
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(0, 2);
      ctx.lineTo(0, -19);
      ctx.stroke();

      ctx.fillStyle =
        lockedFlash > 0.2
          ? "#f87171"
          : submerged
            ? "#0ea5e9"
            : isSelected
              ? "#38bdf8"
              : "#ef4444";
      ctx.beginPath();
      ctx.arc(0, -19, 4.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Status caption on the lever box
      ctx.font = '700 8px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = submerged ? "#bae6fd" : "#f8fafc";
      ctx.fillText(submerged ? "SUBM" : `${rotor.label}`, 0, 2);
      ctx.restore();
    }
  }

  function drawRisingWater(ctx, width, height, state) {
    if (!state.water || !state.water.risingActive || state.screen !== "playing") return;
    const t = state.elapsedTime || 0;
    const surfaceY = getWaterSurfaceY(height, state.water.level);
    const nextTarget = Math.min(100, (state.water.targetLevel || state.water.level) + (state.water.riseStep || 18));
    const nextSurfaceY = getWaterSurfaceY(height, nextTarget);
    const surgeFlash = state.water.surgeFlash || 0;

    // Dashed indicator for the upcoming 10-second surge level
    if ((state.water.targetLevel || 0) < 100) {
      ctx.save();
      ctx.strokeStyle = "rgba(251, 191, 36, 0.55)";
      ctx.lineWidth = 1.3;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(0, nextSurfaceY);
      ctx.lineTo(width, nextSurfaceY);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.font = '700 9px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = "rgba(254, 243, 199, 0.92)";
      ctx.textAlign = "right";
      ctx.textBaseline = "bottom";
      ctx.fillText(
        `NEXT SURGE (${Math.round(nextTarget)}%) · ${Math.max(0, state.water.nextSurgeIn).toFixed(1)}s`,
        width - 14,
        nextSurfaceY - 3
      );
      ctx.restore();
    }

    // Translucent rising floodwater body with dual-depth animated waves
    const waveAmp = 3.5 + surgeFlash * 5;
    const step = 18;

    // Secondary background swell layer for realistic parallax water motion
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, height);
    for (let x = 0; x <= width + step; x += step) {
      const backWave =
        Math.sin(x * 0.017 - t * 1.45 + 1.2) * (waveAmp * 0.85) +
        Math.cos(x * 0.036 + t * 1.1) * (waveAmp * 0.35);
      ctx.lineTo(x, surfaceY - 4 + backWave);
    }
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fillStyle = "rgba(56, 189, 248, 0.28)";
    ctx.fill();

    // Primary foreground water body
    const grad = ctx.createLinearGradient(0, surfaceY, 0, height);
    grad.addColorStop(0, surgeFlash > 0.1 ? "rgba(56, 189, 248, 0.7)" : "rgba(14, 165, 233, 0.56)");
    grad.addColorStop(0.28, "rgba(2, 132, 199, 0.68)");
    grad.addColorStop(1, "rgba(7, 89, 133, 0.86)");

    ctx.beginPath();
    ctx.moveTo(0, height);
    for (let x = 0; x <= width + step; x += step) {
      const wave =
        Math.sin(x * 0.022 + t * 2.2) * waveAmp +
        Math.cos(x * 0.048 - t * 1.6) * (waveAmp * 0.45);
      ctx.lineTo(x, surfaceY + wave);
    }
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // Bright foam crest line along the moving water surface
    ctx.beginPath();
    for (let x = 0; x <= width + step; x += step) {
      const wave =
        Math.sin(x * 0.022 + t * 2.2) * waveAmp +
        Math.cos(x * 0.048 - t * 1.6) * (waveAmp * 0.45);
      if (x === 0) ctx.moveTo(x, surfaceY + wave);
      else ctx.lineTo(x, surfaceY + wave);
    }
    ctx.strokeStyle = surgeFlash > 0.1 ? "rgba(255, 255, 255, 0.95)" : "rgba(224, 242, 254, 0.82)";
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Underwater drifting caustic shimmer streaks
    ctx.strokeStyle = "rgba(186, 230, 253, 0.16)";
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 9; i += 1) {
      const depthRatio = 0.2 + (i % 4) * 0.18;
      const sy = surfaceY + Math.max(12, height - surfaceY) * depthRatio;
      const sx = ((i * 151 + t * (16 + (i % 3) * 8)) % (width + 90)) - 45;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 34 + (i % 3) * 14, sy);
      ctx.stroke();
    }

    // Subtle rising bubbles under the waterline
    ctx.fillStyle = "rgba(224, 242, 254, 0.34)";
    for (let i = 0; i < 16; i += 1) {
      const bx = ((i * 97 + t * 10 * (i % 2 === 0 ? 1 : -1)) % width + width) % width;
      const depthSpan = Math.max(12, height - surfaceY - 10);
      const by = height - ((i * 43 + t * (18 + (i % 4) * 6)) % depthSpan);
      const br = 1.6 + (i % 3) * 1.1;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
    }

    // Splash spray droplets leaping from the surface during each 10s surge
    if (surgeFlash > 0.05) {
      ctx.fillStyle = `rgba(224, 242, 254, ${(surgeFlash * 0.85).toFixed(2)})`;
      for (let i = 0; i < 14; i += 1) {
        const sx = (width * (i + 0.5)) / 14 + Math.sin(i * 4.3 + t * 8) * 14;
        const arc = Math.sin(surgeFlash * Math.PI);
        const sy = surfaceY - arc * (12 + (i % 4) * 7);
        ctx.beginPath();
        ctx.arc(sx, sy, 2.2 + (i % 2), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawTempestRain(ctx, width, height, state) {
    if (state.screen !== "playing") return;
    const activeLevel = getActiveLevel(state);
    if (!activeLevel || activeLevel.stormAtmosphere !== "finale") return;

    const t = state.elapsedTime || 0;
    const windSpeed = state.wind.ambientSpeed || state.wind.speed || 40;
    const slantX = 14 + windSpeed * 0.28;
    const dropLenY = 20;
    const dropCount = 46;

    ctx.save();
    ctx.strokeStyle = "rgba(226, 232, 240, 0.26)";
    ctx.lineWidth = 1.25;
    ctx.lineCap = "round";
    ctx.beginPath();
    for (let i = 0; i < dropCount; i += 1) {
      const rx = ((i * 173 + t * (260 + windSpeed * 4.5)) % (width + 120) + (width + 120)) % (width + 120) - 60;
      const ry = ((i * 97 + t * 520) % (height + 80)) - 40;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx + slantX, ry + dropLenY);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawOverlay() {
    // Pause, completion, and HUD overlays are rendered as interactive DOM layers.
  }

  function render(ctx, state) {
    const { width, height, dpr } = state.viewport;
    if (width <= 0 || height <= 0) return;

    if (!state.environment) {
      state.environment = envApi.buildEnvironment(width, height, getActiveTowerDefs(state));
      bgCacheKey = "";
    }
    const env = state.environment;

    ctx.clearRect(0, 0, width, height);
    const cachedBg = getBgCache(width, height, dpr || 1, env, state);
    ctx.drawImage(cachedBg, 0, 0, width, height);

    drawWindStreaks(ctx, width, height, state);
    drawCablesAndSheaves(ctx, env, state);
    drawControlLevers(ctx, env, state);
    drawRisingWater(ctx, width, height, state);
    drawSheaveRotors(ctx, env, state);
    drawPlaceholderGondola(ctx, env, state);
    drawTempestRain(ctx, width, height, state);
    drawOverlay(ctx, width, height, state);
  }

  global.GondolaApp.renderer = {
    resizeCanvas,
    render,
  };
})(window);
