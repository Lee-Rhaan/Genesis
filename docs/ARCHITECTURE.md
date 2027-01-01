# Genesis runtime

## Ascension

The simulation owns every persistent resident. `age.polities[id].people` is a subset of adults. Named children are a subset of the younger cohort. A death affects the census once and transfers a person to the archive. A supported restoration reuses their ID. See [Lives](LIVES.md).

- `scenario.ts` validates initial conditions before a new world is started. The worker applies the design once. A head start uses the ordinary history integrator. A session releases manual steering on load.
- `miracles.ts` owns profile changes and commands. The atelier edits a detached draft. Recipients are resolved by ID at commit time. Short input messages drive manual movement. `updates.ts` carries pose deltas between broader snapshots.
- `goals.ts` records bounded observations without changing choices or marking the world influenced. `myth.ts` advances study and institutions on a separate random stream. Read [beliefs and evidence](MYTHOLOGY.md).
- `phenomena.ts` exposes observed activities to the director. `memorials.ts`, `institutions.ts`, `sign.ts` and the citizen rigs consume actual state. Camera framing and staging do not resolve outcomes.
- The [Ia census](IA.md) separates departures, arrivals, births, consumption and deaths from surface accounting. Existing version 1 through 5 files migrate to version 6 without inferring prior supernatural events. Preserve the original IndexedDB entry before replacing it.

## Earlier foundation

The simulation worker owns the clock, habitat, state, plans and economy. A separate jump worker consumes a cloned checkpoint. Worker fences preserve authoritative ordering across pause, branching, catch-up and background snapshots. Version 5 imports clone legacy saves. The validator may weakly reuse its last read-only terrain survey. A matching configuration and seed are required.

Local opportunities feed a bounded search in decisions.ts. minds.ts owns the route, work result and feedback. streets.ts supplies the same navigation to the renderer. projects.ts ranks construction, trade.ts protects material reserves, experiments.ts consumes resources, continuity.ts audits capability and lunar.ts processes expeditions. The worker publishes these fields alongside the existing snapshots. No camera call can spend a resource or select an economic action.

The view evaluates poses, district variants, tides and shots on the current state. The inspector reads actual plans or clearly reports unavailable history. See [intelligence](AGENTS_INTELLIGENCE.md), [rendering](REBIRTH_RENDERING.md) and [background recovery](BACKGROUND_PROGRESSION.md).

## Phase 2 runtime archive

The Three.js WebGL 2 view consumes ordered worker updates. Biology and civic state live in World. Camera, projected figures and cached work routes cannot write into demographic state. Acknowledged packets bound queued updates. Resources use transferred buffers. The age and civic registries update at the community cadence. These are still sizeable structured clones. See [performance](PERFORMANCE.md).

The age module holds identities, roles, universe, bounded archives and counters. Economy invokes settlements, development and frontiers. Biosphere models regional lineages. The worker clock uses detailed ticks through 80× and demographic blocks at 240×. An independent jump worker owns a copy during explicit and recovery jumps. Vite emits both workers for Pages. The portable build embeds the workers. See [deep time](DEEP_TIME.md).

Saves are version 3. Validate recreates the habitat, checks bounded state and migrates a clone. v1 starts with Classic ecology and an empty civic registry. v2 retains communities, routes and seven early skills. Old pair keys are converted to a larger numeric stride. A deterministic stream initialises councils, starting traits and marine cohorts at the migration date. A rules event marks that date. No earlier political events are added. Read [background progression](BACKGROUND_PROGRESSION.md) before changing timestamps or storage.

## Earlier development record

The following measurements and scope notes document preceding releases. The Phase 2 record above supersedes older version and feature limits.

- src/world supplies seeded fields and point queries in metres. The region is centred at the origin, X east and Z south, Y up. Island implements Terrain. Region parameters and triangle interpolation live here. Atlas maps a shared field to three catchments. Orthographic globe rays use reversible longitude and latitude transforms. See WORLD_GENERATION.md.
- src/sim runs without Three.js or the DOM. World owns the serializable state, mutable ID index and Habitat. Habitat stores local forage ceilings, spatial buckets, obstacles and water routes. Random draws are explicit. The same world runs in the worker and in headless tests.
- The worker owns ticks. Commands set speed, toggle tracking, load state or request an intervention. Structured clone isolates the rendered state. Acknowledgments cap unconsumed periodic messages. Publisher and Receiver use ordered deltas. The first frame establishes the passable cell index and full state. Subsequent updates transfer Float64 forage for passable cells, new deaths and retained IDs, plus changed event, census and civic sections. Each published frame can be saved after reassembly. No isolation headers are needed.
- src/view reconstructs the same island from the seed. Scene, camera, atmosphere, animal deformation and asset generators consume snapshot data. Visual transforms approach successive states exponentially. A render slowdown never removes a biological step from the world clock. Any unmet wall-time demand is discarded at the worker debt bound.
- src/main.ts owns lifecycle and user actions. src/ui builds DOM widgets, styled independently from the drawing buffer. src/benchmark.ts captures frame samples and route data. src/storage.ts validates external state and handles IndexedDB transactions.
- The legacy v1 save includes the seed, tick, RNG state, next IDs, food, weather, living animals, bounded dead records, ancestry, event stream, counters and samples. Derived fields and maps are rebuilt. Update the version and implement migrations before incompatible changes, including terrain rule changes. No timestamp-based catch-up is applied.
- New consumers can use the same point queries, typed information records, IDs, timestamps and local measurements. Adding a species currently requires extending the species table, behaviour, renderer and several two-series reports. Add new domains only when they have concrete state and tests.

Version 2 adds Config, regional reservoirs, a separate civic RNG stream, chronicle, live cohorts, routes, construction and in-flight cargo. Validation maps v1 to Classic with no groups. It rebuilds the original terrain before checking forage and positions. The database and its store names are unchanged. No upgrade transaction rewrites the old database.

Regions, economy, settlements and society sit in src/sim. Simulation rules can use Habitat, seeded inputs and State. Worker timing counters stay out of the saved state. The view owns all orbital, village, creature and label representations. It cannot create people on zoom. The local historical survey runs without a browser.
