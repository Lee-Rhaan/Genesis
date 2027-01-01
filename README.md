# Genesis

A browser-based, autonomous island ecology. Phase 0 starts on Aurelia with 88 Ridgehorn and 12 Duskfang. Explore the mountain coast, follow a herd, watch populations diverge and inspect the actual events behind those changes.

[Pages destination](https://lee-rhaan.github.io/Genesis/) · [Validation](https://github.com/Lee-Rhaan/Genesis/actions) · [Phase 0 status](docs/PHASE_0_STATUS.md) · [Limitations](docs/KNOWN_LIMITATIONS.md)

The Pages destination requires the GitHub Actions source enabled on the repository and a successful main deployment. The application runs locally in a WebGL 2 browser. No account, API, remote assets or ongoing connection are needed after loading.

## Observe

Choose Enter World or Continue. Drag to pan, pinch to zoom and slide two fingers vertically or twist to change the angle. Tap land or an animal to inspect, double tap to focus, or hold for more controls. On desktop use the wheel, right drag, WASD, Q/E, Space and H. The globe returns to the island. Observe lists the first available animals and tracked individuals. The video camera enters Director Mode.

The clock controls pause and speed. Layers colours the landscape using measured data. History plots the population and trait samples. World Intelligence opens through the pulse icon. Intervene changes actual conditions. The logo opens world management. Export important worlds before clearing browser data or changing browsers. A save file carries simulation state, not display settings. A closed tab advances no time.

## Test on a phone

Use landscape Chrome, then Samsung Internet. From the home screen or Settings, select Benchmark and Quick. Keep the tab visible through the route. Use Export JSON or Copy results. Repeat with Stability for a 30-minute test. Include browser version, charging state and the starting preset when sharing results. Benchmark uses an independent curated simulation. See [Performance](docs/PERFORMANCE.md).

## Development

Node 24 and npm. Use npm ci and npm run dev. Open the printed /Genesis/ route. The production check runs npm run check, npm run lint, npm test, npm run build and npm run smoke. The browser script starts its own local preview and accepts CHROME as a browser path. npm run portable builds dist/Genesis.html for offline transfer. Keep this additional build separate from the Pages artifact. See [Testing](docs/TESTING.md).

[Vision](docs/VISION.md) · [Roadmap](docs/ROADMAP.md) · [Architecture](docs/ARCHITECTURE.md) · [Simulation](docs/SIMULATION.md) · [Graphics](docs/GRAPHICS.md) · [Decisions](docs/DECISIONS.md)
