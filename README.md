# Gondola Anemometer

Single-screen mountain aerial tramway simulation built with vanilla HTML, CSS, and JavaScript.

## Project Structure

```text
.
├── index.html          # App shell, canvas stage, HUD overlay, menu & instructions
├── tests.html          # Automated in-browser test suite covering all 6 levels
├── css/
│   └── styles.css      # Layout, theme tokens, HUD gauges, equalization banner & slider
├── js/
│   ├── config.js       # Shared constants, palette, thresholds, towers & levels
│   ├── environment.js  # Terrain, station, tower, and sagged cable geometry helpers
│   ├── rotors.js       # Per-tower cup-rotor physics, limits, feedback & hit-testing
│   ├── wind.js         # Ambient wind, angle-based calculation & gauge equalization
│   ├── water.js        # 10s rising water surges, lever submersion & lock guards
│   ├── scoring.js      # Live equalization scoring, clear bonuses, stars & timer
│   ├── conditions.js   # Victory, timeout, flooded & unsolvable-stage checks
│   ├── audio.js        # Procedural Web Audio wind bed, gusts, surges & chimes
│   ├── progression.js  # Persistent level unlock & completion tracking (localStorage)
│   ├── state.js        # Initial state factory, zone helpers, and reset helpers
│   ├── renderer.js     # HiDPI canvas scene, articulated sheaves, cable pulses & rotors
│   ├── gameLoop.js     # requestAnimationFrame loop with clamped delta time
│   ├── hud.js          # Live wind-gauge, equalization readout, rotor controls & status
│   ├── menu.js         # Main menu, instructions screen, and level selection controller
│   └── main.js         # Entry point, screen flow, keyboard/mouse input & telemetry
└── README.md
```

## Running the Project

Open `index.html` directly in any modern browser, or serve the folder with a static HTTP server.

## Controls

- **Main Menu**: Select any of the 6 levels (`Calm Valley`, `Ridge Crosswind`, `Swaying Pass`, `Flooded Valley`, `Stormfront Span`, or `Summit Tempest`), click **Play**, or open **Instructions**.
- **Select Sheave Rotor**: Click a tower rotor (`T1`, `T2`, `T3`) on the canvas, press **`1`/`2`/`3`** or **`Tab`**, or click the **T1 / T2 / T3** pills in the HUD.
- **Adjust Rotor Angle** (clamped strictly to **`-60°` … `+60°`**):
  - **Keyboard**: Hold **`A`/`D`**, **`Q`/`E`**, or **`←`/`→`** (hold **`Shift`** for fine precision); **`0`** or **`C`** centers to `0°`; **`Home`** / **`End`** jump to `−60°` / `+60°`.
  - **Mouse**: Drag horizontally on a tower rotor (`Shift` for fine precision), scroll the **mouse wheel** (`Shift` for larger steps), **double-click** a rotor to reset to `0°`, or use the HUD **range slider**, **`−`/`+`** buttons, and **`0°`** button.
- **Equalize Gauges**: Watch the `▲` (too high) / `▼` (too low) hints on each tower badge and tune angles until the spread (`Δ`) across `T1`, `T2`, and `T3` stays within the level tolerance.
- **Guide** (during play): Open the illustrated instructions overlay and return straight back to your run.
- **Space** / **P** or **Pause / Resume**: Open/close the interactive Pause overlay (`Resume`, `Restart Level`, `Guide`, `Main Menu`).
- **R** or **Restart**: Instant restart — resets all rotor angles, water levels, wind conditions, cable sway, score, and remaining time immediately.
- **M** or **Sound: On/Off**: Toggle procedural Web Audio sound effects (persisted in `localStorage`).
- **Esc** or **Menu**: Return to the previous screen / main menu.

## Implemented Phases

- **Phase 1 — Core Structure**: Responsive HiDPI HTML5 `<canvas>`, decoupled `requestAnimationFrame` loop with clamped `dt`, FPS counter, and Pause/Reset controls.
- **Phase 2 — Mountain Environment**: Clear daytime alpine sky, layered snow-capped peaks, sloped foreground terrain with conifers, `VALLEY` and `SUMMIT` terminals, three steel lattice tramway towers (`T1`–`T3`), and dual connecting cables with catenary sag.
- **Phase 3 — Main Menu**: Translucent overlay menu over the live animated tramway backdrop with game title, **Play** button, **Instructions** link, and interactive 3-level selection.
- **Phase 4 — Instruction Screen**: Illustrated 2×2 field manual explaining how to adjust rotor angles, read wind gauge bands, manage water ballast, and control cable sway.
- **Phase 5 — Game HUD**: Translucent top telemetry bar displaying a live semicircular wind-speed gauge, tilting rotor angle indicator, water ballast tank meter, current level, and game status with elapsed clock.
- **Phase 6 — Anemometer Rotors**: Adjustable 3-cup anemometer rotors bolted on each tower's cable-sheave mechanism (`T1`–`T3`) with 3D perspective cup rendering, red index cup, tilt protractor arc, efficiency bar, and angle-driven rotation speeds.
- **Phase 7 — Rotor Angle Controls**: Full keyboard and mouse angle control suite with a centralized limit-clamping helper and visual `-60°`/`+60°` limit stops and `LIMIT` HUD feedback.
- **Phase 8 — Wind-Speed Calculation**: Ambient alpine wind model with per-tower elevation/direction variation, live wind-speed calculation from each rotor's tilt angle, instant gauge/zone/accuracy recalculation on every angle change, per-tower km/h badges, and animated sky wind streaks.
- **Phase 9 — Gauge Equalization**: Compares wind-speed readings across `T1`–`T3` against each level's spread tolerance (`Δ ≤ 1.5 / 2.0 / 1.8 km/h`), showing color-coded tower deviations, `Equalized` / `Near` / `Unbalanced` status, continuous hold timer, floating confirmation banner, glowing emerald cable sync, and `✓` / `▲` / `▼` rotor markers.
- **Phase 10 — Cable Sheave Interaction**: Articulated dual actuator struts, pivoting sheave rocker beam, spoked track & haul-cable pulleys coupled to each tower rotor, expanding ripple halos, adjacent cable tension-pulse flashes (cyan when adjusting, amber at `±60°` limits), floating `+Δ°` / `LIMIT` badges, and subtle cable impulse feedback when adjusting angles.
- **Phase 11 — Level 1 (Calm Valley)**: Calm starter stage (`10–14 km/h`, minimal gusts/drift, `Δ ≤ 1.8 km/h` tolerance) with a pulsing `SELECT T3` guide beacon, interactive 4-step tutorial coachmark (select → adjust → equalize → hold `3.0s`), live hold progress bar, and reusable Level Complete modal (`Replay`, `Next Level`, `Main Menu`).
- **Phase 12 — Level 2 (Ridge Crosswind)**: 4-tower aerial tramway (`T1`–`T4`) with distinct elevation wind factors (`0.90×`–`1.14×`), crosswind direction offsets (`−14°` to `+12°`), staggered initial angles, dynamic `T1`–`TN` tabs/hotkeys, and a clickable separate per-tower wind-gauge strip (`km/h`, dial needle, rotor angle, efficiency, and `▲`/`▼`/`✓` balance markers).
- **Phase 13 — Level 3 (Swaying Pass)**: Mild shifting crosswind (`±26°`) drives gradual dynamic cable sway (track & haul cables physically undulate with the gondola locked to the live swayed curve) and a live `Sway Low / Mild / High` HUD pill; equalizing readings damps sway by 35% while players reposition rotors to hold `Δ ≤ 2.3 km/h` for `4.0s`.
- **Phase 14 — Level 4 (Flooded Valley)**: Translucent rising floodwater surges `+18%` every `10s` with animated waves, foam crest, bubbles, dashed `NEXT SURGE` waterline, and live HUD countdown. Staggered lower control levers (`T1: 38%`, `T2: 56%`, `T3: 74%`, `T4: 92%`) physically submerge and lock their rotors as the water rises—if all four levers flood before equalizing, the run ends with a `Flooded` retry modal.
- **Phase 15 — Level 5 (Stormfront Span)**: Combines 5 towers (`T1`–`T5`), storm-tinted skies, strong shifting crosswind (`30–46 km/h`, `±28°` drift, `Sway High` cable motion), rising floodwater (`+15%` every `10s`, locking `T1`–`T5` levers at `36/51/66/81/96%`), and a tight `Δ ≤ 1.6 km/h` equalization tolerance held for `4.0s`.
- **Phase 16 — Level 6 (Summit Tempest — Finale)**: Final challenge combining 6 towers (`T1`–`T6`), dark tempest skies with slanted wind-driven rain/sleet, gale crosswinds (`36–58 km/h`, `±34°` drift), heavy cable sway, faster flood surges (`+13%` every `9s`, locking `T1`–`T6` levers at `34/47/60/73/86/98%`), `Extreme` difficulty badge, `Δ ≤ 1.5 km/h` tolerance held for `4.5s`, and a **Master Operator!** victory finale modal.
- **Phase 17 — Level Progression**: Persistent `localStorage` progression (`js/progression.js`) unlocks the next level after equalizing all required tower gauges, keeps every completed level permanently accessible with saved best times, shows `Cleared / Unlocked` counts and `🔒 Locked` / `✓ Best` card badges on the main menu, displays a `Next Level Unlocked!` banner on completion, and includes a `Reset Progress` button.
- **Phase 18 — Crosswind & Cable Sway**: Predictable repeatable crosswind cycle (`computeCrosswindForce`) scaled by level difficulty (`Easy: 0.25 / 16s`, `Medium: 0.56 / 14s`, `Hard: 0.80 / 12s`, `Extreme: 1.00 / 10s`), live `Crosswind: Calm / Building / Gust Peak / Easing` HUD bar, dashed equilibrium cable reference line during noticeable sway, and 35% sway damping when equalized.
- **Phase 19 — Rising Water System**: Dedicated `js/water.js` module driving strict 10-second floodwater surges across Levels 4–6, single-source-of-truth waterline & lever elevation math, direct lower-lever hit-testing (dry levers can be dragged directly; submerged levers are strictly blocked), locked-control toast alerts, and `LOCKED` canvas flashes.
- **Phase 20 — Score & Timer**: Per-level countdown timer (`90s / 100s / 110s / 60s / 70s / 80s`) with amber/red low-time cues and timeout failure modal, live equalization hold scoring (`+pts/s` scaled by accuracy & tightness), full stage-clear breakdown (`Clear + Accuracy + Precision + Time + Hold`), 1–3 star rating, and persistent `bestScore`/`bestStars`/total points on the main menu.
- **Phase 21 — Pause & Restart**: Interactive frosted Pause overlay (`Resume`, `Restart Level`, `Guide`, `Main Menu`) with live `Score / Time Left / Water` snapshot, `P` and `Space` pause/resume shortcuts, and instant `R` / **Restart** reset that cleanly restores all rotor angles, water levels, unlocked levers, wind conditions, cable sway, timer, and score in one frame.
- **Phase 22 — Win & Lose Conditions**: Dedicated `js/conditions.js` evaluator detecting **Victory** (all tower gauges held equalized), **Time's Up** (`00:00` remaining), **Flooded** (all lower levers submerged), and **Cannot Equalize** (locked levers make `Δ ≤ tolerance` mathematically impossible for `1.5s`), with distinct emerald/crimson result screens, icons, and actionable retry tips.
- **Phase 23 — Sound & Animations**: Zero-dependency Web Audio synthesizer (`js/audio.js`) generating dynamic alpine wind & gust whistles, rotor ticks, limit/locked thuds, water surge whooshes, equalization chimes, and win/loss cues (with `M` / header mute toggle); plus motion-blur rotor spin ellipses, dual-layer parallax water waves with caustic shimmer & surge splash droplets, traveling emerald cable shimmer beads, and expanding equalization celebration shockwaves.
- **Phase 24 — Test All Six Levels**: Added `tests.html` automated browser test suite (40+ assertions covering rotor limits, calculations, equalization, full wind-envelope solvability across Levels 1–6, crosswind scaling, 10s water surges & lever locks, progression persistence, and instant restart), plus fixed exact interior-min math in `js/conditions.js` and canvas pause/end guards on `pointerdown`, `dblclick`, and `wheel` in `js/main.js`.
- **Phase 25 — Final Optimization**: Cached static sky, mountains, slope, trees, stations, and lattice towers onto an offscreen canvas (rebuilt only on resize or level change) for smooth 60 FPS rendering, added `touch-action: none` for mobile drag support, and refined laptop/mobile responsive breakpoints (`820px`, `720px`, `640px`, `480px`) with safe-area padding.
