# Gondola Anemometer

Phase 1 foundation for the **Gondola Anemometer** project using vanilla HTML, CSS, and JavaScript.

## Project Structure

```text
.
├── index.html          # App shell, canvas container, controls, and HUD readouts
├── css/
│   └── styles.css      # Layout, theme tokens, and responsive styling
├── js/
│   ├── config.js       # Shared constants (delta clamp, DPR cap, color palette)
│   ├── state.js        # Initial state factory and reset helper
│   ├── renderer.js     # HiDPI canvas sizing and 2D rendering layer
│   ├── gameLoop.js     # requestAnimationFrame loop with clamped delta time
│   └── main.js         # Entry point, update/render wiring, and input handlers
└── README.md
```

## Running the Project

Open `index.html` directly in any modern browser, or serve the folder with a static HTTP server.

## Controls

- **Space** or **Pause / Resume** button: Toggle the simulation loop
- **R** or **Reset** button: Reset elapsed time, frame counter, and state

## Phase 1 Scope

- Responsive, HiDPI-aware HTML5 `<canvas>` setup
- Decoupled `requestAnimationFrame` main game loop with clamped `dt` and smoothed FPS readout
- Placeholder alpine scene, cable, gondola silhouette, and rotating anemometer cups driven by `update(dt)`
- Clean module namespace (`window.GondolaApp`) ready for future phases (wind physics, anemometer telemetry, and gameplay)
