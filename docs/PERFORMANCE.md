# Performance and evidence

## Ascension development

The [exported 72-second run](ascension-data/benchmark.json) is a functional software rendering baseline. Linux on a shared four-CPU quota, headless Chromium 156 with ANGLE SwiftShader, 844 × 390 touch viewport, 447 × 206 WebGL buffer, custom preset, no shadows or MSAA. Long history simulations ran concurrently. The 51 frames in 72.27 s averaged 0.71 FPS. Median frame time was 1,100 ms, p95 was 3,733 ms, worst was 8,066 ms. The route ended without recorded context loss or exception. The terminal sample had 23 calls, 164,312 submitted triangles and a 222,735-byte snapshot. Those are single samples. Neither an Android GPU nor sustained thermal stability was tested. The 30 and 60 FPS goals remain open.

Fliers and controlled residents send body updates between full 60-tick civic snapshots. The view shares resident rig geometry, stage effects and instanced civic pieces. Household and mythology histories have retention limits. Reviewed media loads only through the separate review page. The JS entry still produces Vite's large chunk warning. See [reproduction steps and world timings](ASCENSION_VALIDATION.md).

## Rebirth

Rebirth retains adaptive resolution, pooled residents, shared geometry and worker scheduling. The search limit is 32 symbolic states. A weakly held read-only terrain survey may avoid repeated validation work. See [current measurements](REBIRTH_VALIDATION.md). The S26 Ultra targets remain unverified.

## Phase 2 development measurements

[Browser report](validation/phase2-benchmark.json) from a 72-second quick route on Linux Headless Chromium 156 with software ANGLE SwiftShader. The viewport was 844 × 390 with the Custom preset, internal 447 × 206 and shadows off. This preliminary run under concurrent test load collected 68 frames over 73.57 s, averaging 0.92 FPS with 0.20 FPS for the slowest 1%, 450 ms median and 4,066.5 ms p95. The last sample reported 47 calls, 221,856 triangles, 25 visible people, 8 buildings, 180 land animals, 209,160 payload bytes and 66.34 ticks/s. No context losses or exceptions were recorded. Too few frames and too much contention for a thermal conclusion. The 30 and 60 FPS targets remain unverified.

Subsequent optimisation cached bounded landmass-to-landmass sea searches and culled terrain in 36 m tiles, retaining nearby shadow casters and using a wider exit radius to avoid index churn. Only changed visibility, detail focus or crossing the waterline triggers a new index upload. The largest production chunk still exceeds the Vite 700 kB warning threshold. It includes Three.js. The separate simulation and jump workers load through the same site. Serialised histories and jump timings are in [the long-run record](LONG_RUN_TESTS.md).

### Measured terrain submission changes

Compared the same camera inputs in the Phase 2 development harness before and after tile rejection. These are renderer submission counts for matching snapshots. A smaller count does not directly establish higher FPS.

| Scene | Prior triangles | With tile rejection | Reduction |
| --- | ---: | ---: | ---: |
| Continental | 197,766 | 160,588 | 18.8% |
| Mountain | 171,160 | 124,412 | 27.3% |
| Close citizen | 202,936 | 147,456 | 27.3% |
| Underwater | 309,270 | 218,952 | 29.2% |
| Early farm | 314,148 | 286,114 | 8.9% |

On a phone, run Quick first, export JSON and record the browser, display mode, power mode and graphics preset. Repeat without changing settings. Use the 30-minute route with adequate battery, stop on thermal warnings, and compare early and late intervals. Test real pause, app switching and tab discard separately on exported copies.

The goal is sustained 60 fps in normal observation and at least 30 in demanding scenes. There are no S26 Ultra measurements yet. The code requests WebGL 2 and uses local fallbacks for shadows and detail. A high-resolution DOM stays separate from GPU pixel scaling. The camera and render settings never change the simulation step or population.

Auto begins at High, caps the contribution from device pixel ratio, and adjusts after timed samples. A 3.2 second observation window, a short delay after a downgrade and five spare-capacity windows before an upgrade limit oscillation. Quality tiers adjust resolution, shadows, vegetation, detail range, water and clouds. The target also caps drawing cadence. Anti-aliasing requires a fresh context at next launch. There is no WebGPU or post-processing switch.

Terrain uses a shared index buffer with a high-detail patch. Grass is range-limited. Tree cards, instanced rocks and species silhouettes reduce distant draw cost. The fine animal mesh updates in place. Resource history, events and mortality records have fixed limits. The live diagnostic reports simulation work separately from wall-frame timing. The visible count is based on frustum inclusion, so a hidden animal behind a ridge may still count.

## On-device protocol

1. Open Genesis in landscape. Note browser version, starting quality, display mode, battery and charging state. Let initial asset loading finish.
2. Choose Benchmark from the main menu or Settings. Choose Quick. Keep the tab visible, avoid interacting and let the 72-second circuit complete. Stop is available during a run.
3. Scroll the results panel to Export JSON, or use Copy results. Save a report for each browser. When comfortable with performance, repeat with Stability for 30 minutes.
4. Compare identical settings and routes. If late intervals consistently slow down, repeat at fixed resolution and compare shadow and vegetation costs before changing biological logic.

The Phase 1 route requests nine eight-second sections from a fresh Selene. It samples orbit, a continent, canopy, shoreline, wildlife, a growing settlement, inhabitants, night and maximum requested speed. Lighting overrides isolate sunset and night. The observer's state is held separately and restored. Actual subjects depend on survival. The camera adapts to available subjects. Browser throttling and overload can shorten individual shots.

Average FPS is 1000 divided by mean frame milliseconds. The 1% low uses the same calculation over the slowest rounded-up 1% of frames. Percentiles use the sorted nearest rank. Early and late rates use the first and last rounded-up fifths. Differences can reflect different scene content. The remaining resource and simulation counters describe the last frame. Where available, memory means the reported JS heap only. No temperatures, GPU load or system RAM estimates are inferred.

## Phase 0 cloud reference run

The extended Playwright flow exercised the production build in headless Chromium 156 on Linux, forced ANGLE SwiftShader, four CPU quota cores, 844 × 390 emulated touch viewport. The 447 × 206 custom drawing buffer used 0.53 scale, no MSAA or shadow maps, 53% tree density, 28% grass density, detailed water, 0.62 range and 28 m animal detail.

| Measurement | Result |
|---|---|
| Duration / frames | 72.04 s / 149 |
| Average / slowest 1% | 2.07 / 0.48 fps |
| Median / P95 / P99 / worst | 399.9 / 1133.3 / 1616.6 / 2533.3 ms |
| Early / late | 2.88 / 2.10 fps |
| Active / in frustum at end | 123 / 123 |
| Final draw calls / triangles | 17 / 98,414 |
| Final tick work / rate | 2.18 ms / 98.94 ticks per second |
| Effective final speed | 9.89× |
| Context losses / exceptions | 0 / 0 |

This software run falls well below the rendering target. It establishes the need for real hardware profiling. An earlier pre-refinement Low test at 573 × 265 averaged 0.74 fps. These sessions used different settings and CPU contention, so they cannot establish an optimisation factor. The next experiments should isolate alpha overdraw and shadow cost, worker snapshot transfer cost and the close-range high-geometry route on a physical device.

## Phase 1 cloud measurement

An isolated Quick run on Linux headless Chromium 156 with WebGL 2 over ANGLE SwiftShader, four CPU quota cores, 844 × 390 touch emulation and the Performance preset used a 573 × 265 drawing buffer. It ran 72.59 s, 265 frames. No hardware GPU or Galaxy result is implied.

| Measurement | Result |
| --- | --- |
| Average / slowest 1% | 3.65 / 0.45 fps |
| Median / P95 / P99 / worst | 50.0 / 1099.9 / 1983.3 / 2616.5 ms |
| First / last fifth by frame count | 29.83 / 1.29 fps |
| Draw calls / triangles in last frame | 36 / 292642 |
| Wildlife / in frustum | 331 / 113 |
| Societies / permanent settlements | 6 / 6 |
| Regional cohort counts | 79 / 53 / 77 |
| Rendered people / buildings | 32 / 21 |
| Tick cost / civic portion | 7.69 / 0.050 ms |
| Final throughput | 100.38 ticks/s · 10.04× achieved · 0.056 days/s |
| Sample payload / reported JS heap | 380.24 KiB / 78.44 MiB |
| Context losses / exceptions | 0 / 0 |

This run missed both rendering targets. Early frames are dominated by orbit and late frames include heavy terrain and village work. The intervals cannot establish thermal degradation. The route uses elapsed time so different throughput can change counts at the end. The payload sample approximates size by counting UTF-8 JSON for structured sections and bytes for transferred arrays. It is sampled once per profiling window. Civic cost is the average per tick spent in civilStep. The balance includes wildlife, climate, census, grid maintenance and clock overhead. It excludes serialization. The heap value is the browser JS heap counter only.

The renderer thins and frustum-filters instances, uploads only active vegetation matrices, reuses flame sprites, allocates the water surface on its coarser lattice, and updates shadow maps every second frame outside close shots. The worker transfers forage and incrementally updates mortalities. The next measurements should isolate overdraw and mesh submissions by route section on the phone, reduce distant terrain and building triangles and profile herd queries at 300+ animals. Do not infer speedup across Phase 0 and Phase 1 from different routes or simulated populations.
