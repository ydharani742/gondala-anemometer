(function (global) {
  "use strict";

  global.GondolaApp = global.GondolaApp || {};

  const { CONFIG } = global.GondolaApp;

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  /**
   * Sample a polyline defined in normalized [0..1] coordinates.
   */
  function samplePolyline(points, xNorm) {
    const x = clamp(xNorm, 0, 1);
    for (let i = 0; i < points.length - 1; i += 1) {
      const a = points[i];
      const b = points[i + 1];
      if (x >= a.x && x <= b.x) {
        const span = b.x - a.x;
        const localT = span > 0 ? (x - a.x) / span : 0;
        return lerp(a.y, b.y, localT);
      }
    }
    return points[points.length - 1].y;
  }

  /**
   * Compute a single-screen aerial tramway layout scaled to viewport pixels.
   * Coordinates for terrain, stations, towers, and cable spans all derive from
   * one source of truth so rendering and future physics stay aligned.
   */
  function buildEnvironment(width, height, towerDefs) {
    const terrain = CONFIG.TERRAIN;
    const tram = CONFIG.TRAMWAY;
    const activeTowerDefs = Array.isArray(towerDefs) && towerDefs.length ? towerDefs : tram.towers;

    const toPx = (pt) => ({
      x: pt.x * width,
      y: pt.y * height,
    });

    const farMountains = terrain.farMountains.map((peak) => ({
      x: peak.x * width,
      y: peak.y * height,
      snowLine: peak.snowLine * height,
    }));

    const midRidge = terrain.midRidge.map(toPx);
    const slope = terrain.slope.map(toPx);

    const getSlopeYAtNorm = (xNorm) => samplePolyline(terrain.slope, xNorm) * height;
    const getSlopeYAtX = (x) => getSlopeYAtNorm(width > 0 ? x / width : 0);

    // Build stations (valley left, summit right).
    const stations = tram.stations.map((def) => {
      const x = def.x * width;
      const groundY = getSlopeYAtNorm(def.x);
      const platformH = Math.max(12, height * def.platformHeight);
      const roofH = Math.max(22, height * def.roofHeight);
      const stationW = Math.max(54, width * def.width);
      const cableY = groundY - height * def.cableClearance;

      return {
        id: def.id,
        label: def.label,
        side: def.side,
        x,
        groundY,
        width: stationW,
        platformHeight: platformH,
        roofHeight: roofH,
        anchorX: def.side === "left" ? x + stationW * 0.44 : x - stationW * 0.44,
        anchorY: cableY,
      };
    });

    // Build intermediate steel lattice towers resting directly on the slope.
    const towers = activeTowerDefs.map((def) => {
      const x = def.x * width;
      const groundY = getSlopeYAtNorm(def.x);
      const towerHeight = Math.max(64, height * def.height);
      const topY = groundY - towerHeight;
      const baseHalfW = Math.max(11, width * def.baseHalfWidth);
      const topHalfW = Math.max(4.5, width * def.topHalfWidth);
      const armHalfW = Math.max(14, width * def.armHalfWidth);

      return {
        id: def.id,
        label: def.label,
        x,
        groundY,
        topY,
        height: towerHeight,
        baseHalfW,
        topHalfW,
        armHalfW,
        bays: def.bays,
        windFactor: def.windFactor || 1,
        dirOffset: def.dirOffset || 0,
        anchorX: x,
        anchorY: topY,
      };
    });

    // Support nodes ordered left-to-right: valley station -> towers -> summit station.
    const nodes = [
      { x: stations[0].anchorX, y: stations[0].anchorY, type: "station", id: stations[0].id },
      ...towers.map((t) => ({ x: t.anchorX, y: t.anchorY, type: "tower", id: t.id })),
      { x: stations[1].anchorX, y: stations[1].anchorY, type: "station", id: stations[1].id },
    ];

    // Precompute quadratic Bezier cable spans with gentle catenary sag.
    const spans = [];
    for (let i = 0; i < nodes.length - 1; i += 1) {
      const start = nodes[i];
      const end = nodes[i + 1];
      const spanLen = Math.hypot(end.x - start.x, end.y - start.y);
      const sag = spanLen * tram.cableSagRatio;

      // Control point placed at midpoint + 2*sag so the curve's midpoint dips by `sag`.
      const control = {
        x: (start.x + end.x) / 2,
        y: (start.y + end.y) / 2 + sag * 2,
      };

      spans.push({
        index: i,
        start,
        end,
        control,
        length: spanLen,
        sag,
      });
    }

    // Place simple alpine trees along the foreground slope, keeping clear of stations and towers.
    const trees = tram.trees
      .filter((tree) => {
        const tx = tree.x * width;
        const nearTower = towers.some((t) => Math.abs(tx - t.x) < t.baseHalfW + 18);
        const nearStation = stations.some((s) => Math.abs(tx - s.x) < s.width * 0.72);
        return !nearTower && !nearStation;
      })
      .map((tree) => {
        const x = tree.x * width;
        const y = getSlopeYAtNorm(tree.x);
        const treeH = Math.max(16, height * tree.scale);
        return {
          x,
          y,
          height: treeH,
          width: treeH * 0.56,
        };
      });

    // Minimal crisp high-altitude clouds positioned in the clear upper sky.
    const clouds = tram.clouds.map((c) => ({
      x: c.x * width,
      y: c.y * height,
      scale: c.scale * Math.min(width / 1000, height / 520),
    }));

    return {
      width,
      height,
      farMountains,
      midRidge,
      slope,
      stations,
      towers,
      nodes,
      spans,
      trees,
      clouds,
      sun: {
        x: width * 0.19,
        y: height * 0.19,
        radius: Math.max(20, Math.min(width, height) * 0.052),
      },
      getSlopeYAtX,
    };
  }

  /**
   * Return a cable span's live control point including optional crosswind sway.
   */
  function getSpanControl(span, cableSway) {
    if (!cableSway || (!cableSway.ampX && !cableSway.ampY)) {
      return span.control;
    }
    const phase = (cableSway.phase || 0) + span.index * 0.9;
    return {
      x: span.control.x + Math.sin(phase) * (cableSway.ampX || 0),
      y: span.control.y + Math.sin(phase * 0.7 + 0.6) * (cableSway.ampY || 0),
    };
  }

  /**
   * Evaluate a quadratic Bezier point on a given cable span (u in [0..1]).
   */
  function sampleSpanPoint(span, u, yOffset, cableSway) {
    const ctrl = getSpanControl(span, cableSway);
    const inv = 1 - u;
    const x = inv * inv * span.start.x + 2 * inv * u * ctrl.x + u * u * span.end.x;
    const y =
      inv * inv * span.start.y +
      2 * inv * u * ctrl.y +
      u * u * span.end.y +
      (yOffset || 0);
    return { x, y };
  }

  /**
   * Evaluate the cable position along the full line using normalized t in [0..1].
   */
  function getCablePoint(env, t, yOffset, cableSway) {
    if (!env || !env.spans.length) {
      return { x: 0, y: 0, spanIndex: 0 };
    }
    const clamped = clamp(t, 0, 1);
    const totalSpans = env.spans.length;
    const scaled = clamped * totalSpans;
    const spanIndex = Math.min(Math.floor(scaled), totalSpans - 1);
    const localU = clamped === 1 ? 1 : scaled - spanIndex;
    const point = sampleSpanPoint(env.spans[spanIndex], localU, yOffset, cableSway);
    return {
      x: point.x,
      y: point.y,
      spanIndex,
      localU,
    };
  }

  /**
   * Evaluate the tangent angle of the cable at normalized position t in [0..1].
   */
  function getCableAngle(env, t, cableSway) {
    if (!env || !env.spans.length) return 0;
    const clamped = clamp(t, 0, 1);
    const totalSpans = env.spans.length;
    const scaled = clamped * totalSpans;
    const spanIndex = Math.min(Math.floor(scaled), totalSpans - 1);
    const u = clamped === 1 ? 1 : scaled - spanIndex;
    const span = env.spans[spanIndex];
    const ctrl = getSpanControl(span, cableSway);

    const dx = 2 * (1 - u) * (ctrl.x - span.start.x) + 2 * u * (span.end.x - ctrl.x);
    const dy = 2 * (1 - u) * (ctrl.y - span.start.y) + 2 * u * (span.end.y - ctrl.y);
    return Math.atan2(dy, dx);
  }

  global.GondolaApp.environment = {
    buildEnvironment,
    getSpanControl,
    sampleSpanPoint,
    getCablePoint,
    getCableAngle,
  };
})(window);
