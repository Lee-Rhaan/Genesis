# Genesis

**Genesis Ascension · Phase 5 development checkpoint** brings a new experiment designer, individual control, families, witnessed magic and a crewed lunar outpost to Selene. This is an incomplete development build. The Pages workflow publishes the development checkpoint after validation on main.

[Start an experiment](docs/ASCENSION_VALIDATION.md) · [Review the captures](public/ascension/index.html) · [Requirements](docs/ASCENSION_REQUIREMENTS.md) · [By subsystem](docs/ASCENSION_STATUS.md) · [Open items](docs/ASCENSION_REMAINING.md)

Run `npm ci`, then `npm run dev`. Open the Vite URL at `/Genesis/`. Choose Experiment Lab → The Giant. In Modify, grant Flight and Immortality, then Apply. Try Possess, release control and follow the witness accounts. A resident can refuse a plan or fail at a task. Magic stays off under default world laws.

Use `npm run build` and then `npm run portable` for the standalone `dist/Genesis.html`. Review media is optional and loaded only when visiting `/Genesis/ascension/`. Preserve exported originals before moving between development and production. Version 6 exports require this checkpoint or a compatible later build.

## Earlier releases

[Play Genesis](https://lee-rhaan.github.io/Genesis/) · [View recordings and screenshots](https://lee-rhaan.github.io/Genesis/rebirth/) · [Phase 4 acceptance](docs/PHASE_4_STATUS.md) · [Measured runs](docs/REBIRTH_VALIDATION.md)

**Genesis Rebirth · Phase 4** is a browser simulation of small societies sharing a changing ecosystem. On Selene six independent founder bands seek water, construct shelters, discover skills and sometimes exchange goods or disappear. The world keeps moving as you look around.

[Phase 3 register](docs/PHASE_3_STATUS.md) · [Visual review](https://lee-rhaan.github.io/Genesis/review/) · [Architecture](docs/ARCHITECTURAL_PROGRESSION.md) · [Live events](docs/OBSERVABLE_EVENTS.md) · [Touch guide](docs/MOBILE_UX.md) · [Test evidence](docs/VISUAL_ACCEPTANCE.md)

[Phase 2 register](docs/PHASE_2_STATUS.md) · [Long runs](docs/LONG_RUN_TESTS.md) · [Time jumps](docs/DEEP_TIME.md) · [Phase 1 status](docs/PHASE_1_STATUS.md) · [World generation](docs/WORLD_GENERATION.md) · [Civilisations](docs/CIVILISATIONS.md) · [Measured histories](docs/HISTORICAL_SIMULATION.md) · [Visual validation](docs/VISUAL_VALIDATION.md)

[Pages destination](https://lee-rhaan.github.io/Genesis/) · [Validation](https://github.com/Lee-Rhaan/Genesis/actions) · [Phase 0 status](docs/PHASE_0_STATUS.md) · [Limitations](docs/KNOWN_LIMITATIONS.md)

The public site uses the validated Vite artifact deployed by GitHub Actions on main. If the branch source is also enabled, visitors may briefly see an update message during release. The application runs locally in a WebGL 2 browser. No account, API, remote assets or ongoing connection are needed after loading.

## Follow a decision

Open Civilisations, pick a society and tap the named worker below Council. Follow their route, switch from Plan to Learning and inspect the returns they remember. Try removing forage near a gathering site. A failed trip can change the next choice. The search lens finds people by role, as well as places, sites, species, ideas, trips and events.

Open Council to inspect competing public projects. Continuity compares working infrastructure against the highest recorded capability. Select a change to read the evidence and visit the location. In Powers, Timeline lab lets you preserve a branch before changing conditions. The same seed can follow a different path.

[Planning and learning](docs/AGENTS_INTELLIGENCE.md) · [Civic decisions](docs/CONTINUITY.md) · [Local inventions](docs/MATERIAL_EXPERIMENTS.md) · [Rendering](docs/REBIRTH_RENDERING.md)

## Observe

Choose Enter world for the recommended 5× start. If a saved world opens, choose New world to start Selene. Select Classic Aurelia and Primordial ecosystem for the original wildlife island. Primordial has no intelligent founders. Dawn of Intelligence introduces them explicitly. Drag to pan, pinch to zoom and slide two fingers vertically or twist to change the angle. Tap land or an animal to inspect, double tap to focus, or hold for more controls. On desktop use the wheel, right drag, WASD, Q/E, Space and H. The globe returns to orbit on Selene. Drag to rotate and tap to descend. Pick a population marker or use Civilisations to find a society, visit its settlement, view its chronicle or inspect wildlife. Try 20× for a nine-second day when your device keeps up. The video camera enters Director Mode.

The clock controls pause and speed. Atlas colours the landscape using measured data. History plots the population and trait samples. World Intelligence opens through the pulse icon. Powers changes actual conditions. Choose a community to send aid or mediate a dispute. Explore and Civilisations link to ecology, societies and related views. Tap the name of a speaker in a society profile to meet the council. The logo opens world management. Export important worlds before clearing browser data or changing browsers. Save files carry the simulation state. Display settings stay local. On Continue, the browser can calculate missing time from a checkpoint. Pause first to hold a world still. Settings controls the rate and cap. Open the speed selector for 240× demographic steps or Jump through time. Leave the branch checkbox on to keep a separate copy. See [background recovery](docs/BACKGROUND_PROGRESSION.md).

Open the radio to watch construction, freight, scouting, combat and relay commissioning. In Civilisations, use Infrastructure to visit a building and Technology to see what is missing. Try a visual time-lapse with a town in view. Compare this view shows the sampled change at matching daylight. Recorded battle routes are approximate reconstructions on the present landscape.

Old saves migrate locally to version 5. In Load World use the download icon beside Original to export a pre-upgrade save. Keep an external export before experimenting on a cherished world. The latest recovery points rotate. The five named branches remain until explicitly deleted.

## Test on a phone

Use landscape Chrome, then Samsung Internet. From the home screen or Settings, select Benchmark and Quick. Keep the tab visible through the route. Use Export JSON or Copy results. Repeat with Stability for a 30-minute test. Include browser version, charging state and the starting preset when sharing results. Benchmark uses an independent curated simulation. See [Performance](docs/PERFORMANCE.md).

## Development

Node 24 and npm. Use npm ci and npm run dev. Open the printed /Genesis/ route. The production check runs npm run check, npm run lint, npm test, npm run build and npm run smoke. The browser script starts its own local preview and accepts CHROME as a browser path. npm run portable builds dist/Genesis.html for offline transfer. Keep this additional build separate from the Pages artifact. See [Testing](docs/TESTING.md).

[Vision](docs/VISION.md) · [Roadmap](docs/ROADMAP.md) · [Architecture](docs/ARCHITECTURE.md) · [Simulation](docs/SIMULATION.md) · [Graphics](docs/GRAPHICS.md) · [Decisions](docs/DECISIONS.md)
