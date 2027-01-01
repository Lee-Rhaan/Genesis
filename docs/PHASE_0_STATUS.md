# Phase 0 requirement register

Phase 0 remains open. Read the evidence and gaps with each row. Feature groups follow the original numbered brief. The acceptance matrix below tracks the separate acceptance checks. Future civilisation work remains intentionally outside the implementation.

| Key | Status |
|---|---|
| V | Implemented and verified |
| D | Implemented but requires physical-device verification |
| P | Partially implemented |
| O | Outstanding |
| B | Blocked, with exact reason in the row |

## Requirements

| Brief | Status | Implementation, evidence or remaining work |
|---|---|---|
| 1 · Permanent direction | V | AGENTS, vision and roadmap establish autonomous evolution and the long-term civilisation objective without scripted winners. |
| 2 · Phase 0 scope | P | Playable island, clock, environment, wildlife, local history, interventions, observation, diagnostics and saves. See acceptance matrix for scope gaps. |
| 3 · Cost and independence | V | Local compute and bundles, public GitHub, standard Linux Actions. No runtime service or paid infrastructure. No unrelated repositories or Cloudflare changes. |
| 4 · Target devices | D | Touch, safe areas, responsive interface, WebGL 2 detection. Physical S26 Ultra Chrome and Samsung Internet outstanding. |
| 5 · Technology | V | Pinned strict TypeScript, Vite, Three.js, GLSL, worker, typed arrays, IndexedDB, Vitest and Playwright. See decisions for engine choice. |
| 5 · WebGPU | O | No renderer path. Adapter request returned no available adapter on this host. |
| 6 · Permanent project documentation | V | All named documents, scope, test procedures and roadmap including phases 0–12. |
| 7 · Engine boundaries | V | Worker clock, IDs and index, rule table, deterministic terrain, spatial and resource grids, timestamped events, schema v1, interpolated render state. Future generalisation required beyond the initial region and species. |
| 8 · Art direction and seed | P | Three seed compositions inspected. Selected 7421. Actual terrain, forest, water and close subject renders inspected. More surface and silhouette refinement needed. |
| 9 · Terrain | P | Noise, warping, ridges, slopes, moisture, biome queries, blending, downhill basin outlet and close terrain detail. No full erosion or drainage solver. |
| 10 · Water and air | P | Depth, foam, glint, waves, transparency, daylight, sky, twilight, moon, stars, animated clouds, haze, ambient and sun shadows. No separate river velocity field, true reflections, refraction, bloom or filmic pipeline. |
| 11 · Procedural environment | P | Three tree families, shrubs, grass, blooms, reeds, rocks, boulders, branches and dead trees. Instancing, distance filtering, canopy cards, wind and forage coupling. No fine per-tile vegetation frustum batches. |
| 12 · Creature generation | P | Two distinct custom swept quadrupeds, coat, limbs, markings, horns and tails, reduced meshes and distant instances. Juvenile proportion and seam work remains. |
| 13 · Animation | P | Breathing, gait variation, turns, neck, ear, tail, stalk, pursuit, flight, rest and collapse. Simple foot sampling. Long stance locking, distinct poses and full slope IK remain. |
| 14 · Autonomy | P | 88 and 12 founders. Local awareness, memory, competing needs, herding, avoidance, hunting costs, pairing, separation and two navigation resolutions. Some agents stall or crowd. Shared water guidance and simple obstacles. |
| 15 · Ecology | P | Consumption, regeneration, changing climate, mortality, pressure and costs tested. Multi-seed coexistence needs work. No secret replenishment. |
| 16 · Genetics | V | All 13 numeric loci, seeded blending, bounded mutation, generation, parent links, phenotype, trait history and five-bin summaries. Tests and measured inheritance examples in TESTING. |
| 17 · Time | V | Pause, 1×, 2×, 5×, 10×, 20×, 180 seconds per day, bounded stepping and measured throughput. No closed-tab advancement. |
| 18 · World Intelligence | P | Real measured and grouped events, history, severity, factors, locations, related IDs and bounded saves. Founder-cohort migration and size-change interpretation are narrow. |
| 19 · Cameras | P | Orbit, flyover, terrain clamp, focus, herd, individual, overview, Director, gestures, mouse and keyboard. Director selects local events or animals. Occlusion, transitions at speed and environmental coverage need refinement. |
| 20–21 · Identity and layout | D | Original orbital mark, bundled type, translucent controls, dock, clock, settings, camera and inspection panels. Hidden interface, reduced camera movement, scaling and fullscreen when available. No audio. |
| 22 · Observe | V | Selection, land, animal and herd following, orbit and autonomous direction. |
| 22 · Layers | P | Natural, height, moisture, forage, population, predator density and recent movement. Movement accumulates only while the layer is active. |
| 22 · History | V | Population plot, births, deaths, generations, trait means and bins, timeline, recent deaths. |
| 22 · Intervene | V | Rain, dry period, restore, introductions, speed, confirmed reset with Recovery. Changes logged and Untouched World indicator preserved for observation. |
| 23 · Inspection | P | Identity, state, objective, pressures, genome, lineage, follow, focus and tracking. Retention limits eventually remove older identities. |
| 24 · World management | D | Curated, random and custom worlds, IndexedDB, autosave, previous and recovery slots, load, continue, confirmed delete and portable JSON. Core round trips tested. Validate browser download, eviction and background behaviour on phone. |
| 25 · Home and loading | D | Actual moving view, launch menu, stage messages, worker timeout and restart. Continue appears when a world exists. |
| 26 · Performance | P | Instancing, culling, distance geometry, adaptive resolution, worker backpressure, bounded history and disposal. Full snapshots, card overdraw, shadow and close-scene costs need profiling. No physical FPS claim. |
| 27 · Settings | P | Auto through Ultra, custom, target cadence, scale, AA on reload, shadow size, vegetation, grass, water and sky, distance, animals, camera and UI settings, persistence and defaults. No separate reflections or post-processing controls. |
| 28 · Diagnostics | D | Quick route completed with JSON export and world restoration. Stop, copy, overlay and 30-minute mode implemented. Extended stability and device metrics need hardware. |
| 29 · Automated validation | P | Headless and browser checks, production paths and multi-viewport gestures. Full physical and exhaustive import, fullscreen and lifecycle matrix outstanding. |
| 30 · Visual QA | V | Inspected home, aerial, mountain forest, coast, dawn, dusk, night, both species, moving herd frames, inspection, intelligence, history, moisture, settings and benchmark. Corrected occlusion, haze, river and lighting compositions. |
| 31 · Build and workflow | V | Branch and PR, lockfile, checks, smoke, subpath, icons, manifest, worker and official Pages actions. No service worker. |
| 31 · Publish and verify | B | Pages disabled. POST /repos/Lee-Rhaan/Genesis/pages returned HTTP 403 Resource not accessible by integration. Public URL returned 404. Requires GitHub Actions selected in repository Pages settings and validated main deployment. |
| 32 · Quality controls | V | Incremental commits, honest test evidence and bounded scope. No invented outcomes. |
| 33 · Acceptance | P | See matrix. |
| 34 · Delivery | P | Code, screenshots, benchmark evidence and operator directions supplied. Live Pages deployment blocked above. |
| 35 · Phase boundary | V | Work confined to Phase 0. |

## Acceptance matrix

| # | Criterion | Status |
|---|---|---|
| 1 | Interactive 3D game | V |
| 2 | Original island and final art quality | P |
| 3 | Dynamic water | V |
| 4 | Day and night lighting | V |
| 5 | Generated vegetation | V |
| 6 | Two distinct species | V |
| 7 | Believable movement | P |
| 8 | Approximately 100 autonomous animals | V |
| 9 | Predator and prey interaction | V |
| 10 | Hunger, thirst, energy and survival | V |
| 11 | Reproduction and inheritance | V |
| 12 | Observable genetic variation | V |
| 13 | Regenerating ecology | V |
| 14 | Meaningful environmental variation | V |
| 15 | Genuine events | V |
| 16 | World Intelligence | V |
| 17 | Smooth mobile camera | D |
| 18 | Individual inspection | V |
| 19 | Director Mode | D |
| 20 | Environmental overlays | V |
| 21 | Local save and load | V |
| 22 | Premium mobile-first interface | D |
| 23 | Adaptive graphics | D |
| 24 | Built-in benchmark | D |
| 25 | Automated tests | V |
| 26 | Production build | V |
| 27 | GitHub Pages deployment | B |
| 28 | No additional paid services | V |
| 29 | Permanent documentation | V |
| 30 | Foundations for future civilisation systems | V |
