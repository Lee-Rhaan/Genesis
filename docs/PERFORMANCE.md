# Performance and evidence

The goal is sustained 60 fps in normal observation and at least 30 in demanding scenes. There are no S26 Ultra measurements yet. The code requests WebGL 2 and uses local fallbacks for shadows and detail. A high-resolution DOM stays separate from GPU pixel scaling. The camera and render settings never change the simulation step or population.

Auto begins at High, caps the contribution from device pixel ratio, and adjusts after timed samples. A 3.2 second observation window, a short delay after a downgrade and five spare-capacity windows before an upgrade limit oscillation. Quality tiers adjust resolution, shadows, vegetation, detail range, water and clouds. The target also caps drawing cadence. Anti-aliasing requires a fresh context at next launch. There is no WebGPU or post-processing switch.

Terrain uses a shared index buffer with a high-detail patch. Grass is range-limited. Tree cards, instanced rocks and species silhouettes reduce distant draw cost. The fine animal mesh updates in place. Resource history, events and mortality records have fixed limits. The live diagnostic reports simulation work separately from wall-frame timing. The visible count is based on frustum inclusion, so a hidden animal behind a ridge may still count.

## On-device protocol

1. Open Genesis in landscape. Note browser version, starting quality, display mode, battery and charging state. Let initial asset loading finish.
2. Choose Benchmark from the main menu or Settings. Choose Quick. Keep the tab visible, avoid interacting and let the 72-second circuit complete. Stop is available during a run.
3. Scroll the results panel to Export JSON, or use Copy results. Save a report for each browser. When comfortable with performance, repeat with Stability for 30 minutes.
4. Compare identical settings and routes. If late intervals consistently slow down, repeat at fixed resolution and compare shadow and vegetation costs before changing biological logic.

The route requests eight nine-second sections from a fresh seeded world. It includes overview, forest, coast, herd, predator, animal close-up, a sunset lighting override and 10×. The observer's state is held separately and restored. Actual subjects depend on survival. The camera adapts to available subjects. Browser throttling and overload can shorten individual shots.

Average FPS is 1000 divided by mean frame milliseconds. The 1% low uses the same calculation over the slowest rounded-up 1% of frames. Percentiles use the sorted nearest rank. Early and late rates use the first and last rounded-up fifths. Differences can reflect different scene content. The remaining resource and simulation counters describe the last frame. Where available, memory means the reported JS heap only. No temperatures, GPU load or system RAM estimates are inferred.

## Cloud reference run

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
