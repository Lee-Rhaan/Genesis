# Visual validation and progression

[Open the mobile review](https://lee-rhaan.github.io/Genesis/review/) separately from the game. The optional page contains 34 original Chromium captures. The game does not preload them. The delivery bundle includes the larger series. No image generator, external artwork or marketing render was used.

## Matching the owner report

The previous public build and code at 2798e28 were inspected first. Selene 7421, Dawn, direct 1,000-year jumps from tick 0 to 21,600,000 gave the following results. The owner's save was unavailable. Counters are cumulative. Plots include work in progress.

| Source | Residents | Living societies | Plots | Adoptions | Wars | Alliances | Launches |
|---|---:|---:|---:|---:|---:|---:|---:|
| Owner observation | 1,103 | 9 | 187 | 118 | 487 | 28 | 6 |
| Phase 2 local reproduction | 986 | 6 | 176 | 105 | 158 | 13 | 12 |
| Phase 3 single jump | 1,553 | 6 | 216 | 75 | 37 | 16 | 3 |

This reproduced the visual failure without reproducing the exact numerical trajectory. The local initial population was 162. Seed, configuration, initial tick, build and boundaries of aggregated time steps all matter. Use the same sequence of advancement requests for a deterministic comparison. Old conflicts remain recorded when migrating.

The **matched comparison** uses the same Phase 2 state on both sides. Maesh had 233 inhabitants, 36 plots and all 20 practices. The previous renderer kept its huts. Migration infers a dense skyline from the available facilities and power without altering population. At dusk the windows and streetlights illuminate. The full before/after city and night pairs use the same camera, hour, 960 × 440 landscape viewport, 0.9 render scale, no shadows and no MSAA. Inspector opening changes the camera framing by design. Daylight shot overrides do not change simulation time or the HUD timestamp.

## Separate checkpoint experiment

The fixed sequence in `scripts/ages.ts` re-enters the aggregate integrator at each requested stop. The following rows use the release simulation. Samples count society plots across the world.

| Selene year | People | Plots | Adoptions | Wars | Relays |
|---:|---:|---:|---:|---:|---:|
| 1 | 162 | 0 | 0 | 0 | 0 |
| 5 | 358 | 90 | 8 | 0 | 0 |
| 13 | 1,103 | 179 | 41 | 2 | 0 |
| 50 | 1,550 | 218 | 74 | 4 | 3 |
| 100 | 1,555 | 218 | 74 | 7 | 3 |
| 348.222, 100,000 hours elapsed | 1,560 | 218 | 74 | 17 | 3 |
| 500 | 1,552 | 218 | 74 | 23 | 3 |
| 1,000 | 1,550 | 218 | 74 | 42 | 3 |
| 1,001 | 1,549 | 218 | 74 | 42 | 3 |
| 10,000 | 1,553 | 212 | 74 | 90 | 3 |
| 1,000,001 | 1,571 | 212 | 74 | 208 | 3 |

At Year 1001 Maesh had 490 inhabitants, 47 skyline residences, an operating grid, dynamo, station, airfield, pad, 1,097 m of computed streets and no unreachable doors. Kaaru had 47 civic masonry residences and 756 m of streets. Shairi retained two thatch residences. A 24-person Maesh job sample included 13 farm, six gathering and five supply assignments. No active project remained there. Some other sites still have blocked routes. Seed 113 had 1,961 residents, 253 plots and 30 wars at Year 1001.

The development captures of the two evolving sites were taken during the first five-seed pass before final tuning. That checkpoint run ended Year 1001 at 1,553 people, 214 plots and 36 wars. Both passes show early growth followed by a conspicuous plateau. Long epochs aggregate population turnover and do not model continuous traffic, plate movements or a million years of building-level history.

## Capture method and limitations

Use Node 24, the lockfile and a Chromium executable. Run the standard checks in README first. On a development filesystem use the following separate from routine CI.

1. Run `node --import tsx scripts/history.ts` and `node --import tsx scripts/ages.ts > qa/progression.jsonl` after creating qa. The second script produces snapshot inputs in qa/two. Use a clean output directory. Keep old exports under qa/v3/original for exact cross-version pairs and the previous direct jump at qa/v3/pre.json.
2. Run `node scripts/visible.mjs` then `PASSAGES=1 node scripts/visible.mjs`. These use the development-only bridge to the production scene. For another baseline, focus the original build on group 1 at distance 64, tilt 0.58 and yaw −0.41, at 15 and 21 hours with the above settings. The full development sequence also checks two sites at distance 69, tilt 0.68, yaw −0.32, at 15 hours.
3. Run `npm run smoke -- --full`, `node scripts/lifecycle.mjs qa/v3/original/year13.json --film` and `node scripts/review.mjs` with the baseline and snapshots in place. Inspect the shots before publishing. The review generator is a manual packaging step and is absent from the normal build.
4. Inspect the original browser captures. The gallery includes old and new city and dusk views, urban development, active sites, citizens, close combat, cargo, launch, control panels and time travel. Additional captures cover early shelter, farming, masonry, timber, industry, orbital view, underwater, overlays, powers and landscape HUDs at 740, 800, 900, 915, 960 and 1024 px plus 390 px portrait. The visual test uses saved states, not scripted world outcomes. Temple work, freight indices, motion times and the additional rail terminal are explicitly controlled scenarios. The temple work sweep tests stage boundaries. It does not record a whole natural project. Rail did not appear spontaneously in the first pass.

Inspection caught a rejected shader, obstructions in the rail bed and near the airfield, an obstructed battle camera and cramped landscape controls. After fixes the retest showed readable tracking, a cleared track and visible flight endpoints. Roof and crowd overlap, short flight arcs, repeating towers, late stagnation, off-axis runways and intermittent animal incursions on roads remain visible. Underwater, monumental style diversity and atmospheric improvements are modest.

## Published verification

[Release b7dd07e](https://github.com/Lee-Rhaan/Genesis/commit/b7dd07e58f54cb21df205cc524f516edde2c7ca7) passed validation and publication including the HTML digest. Live 915 × 412 touch verification created seed 113, opened the original Phase 2 export at Year 1001, inspected the skyline and infrastructure, used Back and advanced to Year 1002. The published client requested worker-CZlfpbFD.js and jump.worker-DVIsAbcf.js from /Genesis/assets/. All 34 review images decoded. A request for the root favicon from the separate gallery prompted the explicit relative SVG link.

The [motion recording](https://lee-rhaan.github.io/Genesis/review/workers.mp4) samples Year 5 on seed 7421. Use `node scripts/motion.mjs` after the long-run script. The capture calls the same World.step and WebGL scene at ticks 86401–86445. It uses 0.1 s per tick and renders offline. To encode manually, run `ffmpeg -framerate 10 -i qa/v3/sequence/%d.jpg -frames:v 45 -c:v libx264 -crf 17 -pix_fmt yuv420p -movflags +faststart qa/v3/workers.mp4`. This development-only tool is absent from ordinary builds. The [public results](https://lee-rhaan.github.io/Genesis/review/progression.csv) include all 51 checkpoints. One missed entrance at Iraru, seed 52, occurred at both Years 5 and 13.

## Measurements

Chromium 156 on Linux, WebGL 2 SwiftShader, four CPU quota cores. The 72-second custom smoke benchmark rendered at 447 × 206 with no shadows or MSAA. Mean 4.36 FPS, slowest 1% 0.76 FPS, median frame 83.3 ms, p95 783.3 ms, p99 1,049.9 ms, worst 1,716.7 ms. Early 18.27 FPS, late 2.20 FPS on different shots. Final sample 46 draw calls, 263,944 triangles, 35 visible residents, 23 buildings and 200,688 estimated snapshot bytes. Worker sample 505.6 ticks/s, 50.56× effective, 1.52 ms/tick. No context losses or exceptions in that report. This does not isolate thermal degradation. The software route missed both frame targets. Test the advanced-city view as well as the benchmark on hardware. Android, Samsung Internet, sustained 30-minute stability and the owner's actual save remain unverified.
