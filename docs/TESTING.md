# Validation

Start with the [Ascension evidence and reproduction guide](ASCENSION_VALIDATION.md). Run `npm run ascension:contract` for negative register tests. Use `npm run ascension:review` after the build for the independent gallery. The release gate `npm run ascension:verify` is intentionally red while any requirement is open.

The [Rebirth validation procedure](REBIRTH_VALIDATION.md) covers learning, contacts, year-scale comparisons, legacy imports, mobile screenshots, offline packaging and browser recovery. Long runs stay out of the deployment workflow.

## Phase 2 release exercises

- `node --import tsx scripts/history.ts` checks three seven-day detailed runs and writes the early 7421 render fixtures. `node --import tsx scripts/ages.ts` runs the longer demographic and evolutionary experiments and writes later snapshots. See [checkpoint results](LONG_RUN_TESTS.md).
- After both simulations, `node scripts/age-views.mjs` launches a temporary development server and captures actual browser frames under qa/two/after. The review used a migrated 7421 tick 12,600 fixture under qa/two/converted.json for a matched farm comparison. With no migrated fixture, the script loads the current run at the same tick. See [review](VISUAL_VALIDATION.md).
- `node scripts/lifecycle.mjs path/to/legacy.json` uses an isolated Chromium profile with an existing version 2 world in IndexedDB. Use a Dawn export with elapsed ticks and no PII. The release test used seed 113 at tick 259,200 from d3c7361. Run npm run build first. It compares original data and browser download, opens a second tab, pauses and reloads, synthesises visibility events with a shifted clock, interrupts and reloads an advancement, cancels and completes a one-year jump. Append --short to skip the interrupted 1,000-year jump. GENESIS_URL can point to Pages. This does not reproduce actual phone sleep.
- Unit coverage includes migration, background target accounting, replay boundaries, cooperation and conflict, intervention logging, terrain tile visibility, lineage branching and power gating. The long tests, manual recovery suite and visual benchmark stay outside routine Actions. Keep the historic notes below for comparisons to earlier phases.

Use Node 24 with npm ci. The routine gate runs npm run check, npm run lint, npm test, npm run build and npm run smoke. The smoke script starts a local preview on port 4173 by default. Set CHROME to an installed Chromium or Google Chrome executable. GENESIS_URL overrides the preview with a deployed site. CI uses the standard Linux runner's Chrome. The tests explicitly use WebGL 2 with ANGLE SwiftShader.

## Repeatable checks

- Unit tests cover terrain reproducibility and variation, river continuity, bounds, traversable route cells, camera clamps, clock debt and pause, genetics and bounded mutation, consumption, age, recovery, births, real mortality and event linkage, interventions, bounded retention, save rejection, continuation equivalence and frame metrics.
- npm run survey -- 18000 exercises ten compressed days per seed. The script checks at 900-tick intervals and rejects invalid health, position, trait and resource values, inconsistent population accounting, overlong event buffers or counts beyond a sanity threshold. It validates final JSON and emits a sample of inherited size when parent records remain available. The counter labelled stuck is a snapshot of individuals with repeated recent movement failures. It does not measure lifetime immobilisation.
- node scripts/smoke.mjs --full extends the production flow with pointer and CDP touch input, pinch and pan, land or animal selection, storage recovery, new seed, mobile layout checks, diagnostics, a 72-second route and JSON export. It checks world restoration after the benchmark. Some expanded controls use programmatic DOM clicks to avoid repeated long GPU stalls. Ordinary smoke uses Playwright clicks.
- With the Vite development server running on localhost port 5173, node scripts/visual.mjs writes PNG captures under qa. The development-only harness can freeze rendering, position the camera and sample shader hours. These are real rendered views with controlled inputs. Use the full flow for the benchmark results image. Do not treat controlled captures as timing data.
- After npm run portable, node scripts/offline.mjs allows just the HTML navigation from the local preview, rejects other requests, goes offline and enters the world. Some Android browsers may restrict direct downloads or local file origins. Test the hosted app separately.
- Before sign-off, test physical Chrome and Samsung Internet, fullscreen, suspend and resume, pinch/tilt/twist, a 30-minute stability session, save export and recovery, and sustained high-density animal scenes. Review contact, clipping and leg motion in real time.

## Ten-day observations

These are deterministic runs with the current seed and rules, starting from 88 herbivores and 12 predators. Generations start at zero. Each run executed 18,000 ticks.

| Seed | Day 4 Ridgehorn / Duskfang | Day 10 Ridgehorn / Duskfang | Births | Deaths | Highest generation |
|---|---|---|---|---|---|
| 7421 | 64 / 17 | 45 / 12 | 259 | 302 | 9 |
| 113 | 34 / 11 | 20 / 0 | 147 | 227 | 9 |
| 1947 | 103 / 4 | 103 / 0 | 282 | 279 | 8 |
| 53278 | 79 / 9 | 92 / 0 | 241 | 249 | 8 |

On seed 7421, Ridgehorn 232 had size 1.14871. Parents 18 and 156 had sizes 1.15318 and 1.11748. Duskfang 221 had size 1.00312 from parents 97 and 111 with sizes 1.18582 and 0.98724. The first generation of any run need not have a mutation in a particular locus. The genetics tests exercise many seeded crosses.

Predator extinction in three trials is a major balance limitation. The sample is too small to estimate an extinction probability. On the curated seed dehydration caused 83 deaths, predation 138, starvation 63 and age 18. The results motivate studying reachable food patches, shoreline approach failures and prey refuges before retuning metabolic rates.

## Living Planet regression protocol

Phase 0 main 873f0c4 passed its original 15 tests, production build and smoke. Before modifying the app a v1 world was serialized at tick 128. The Phase 1 validator migrated this actual JSON to Classic. Deep comparison against a deterministic fresh replay passed at tick 128 and after 360 additional ticks. The normal four-day survey still returned the four original counts above. A test under simultaneous software rasterization and long surveys exceeded a five-second timeout. In isolation all 23 tests passed. Do not run performance benchmarks concurrently with test gates.

The added tests check projection round trips, seed and basin sampling, cohort accounting, simultaneous plot clearance, material and work requirements, discovery, crops, migration, contact, delayed debits and delivery, drought recovery, v1 migration, invalid civic saves, sparse snapshot reassembly and continuation. A fixture isolates the 60-tick work clock with controlled rainfall and restored forage. The independent history survey uses the full unmodified simulation, including wildlife. See HISTORICAL_SIMULATION.md.

Run node --import tsx scripts/history.ts for multi-seed measurement, then node scripts/planet.mjs against a local npm run dev server at 127.0.0.1 port 5173. The second script consumes the seeded states, captures rendered frames and returns to Classic for camera matches. Production has no QA globals. npm run smoke covers a civilisation, chronicle, wildlife, interventions and persistence. node scripts/smoke.mjs --full also exercises emulated touch, reloading, seed creation, phone sizes and a full route with JSON export and restoration. Keep surveys and the extended route out of routine pushes.

## Publication checks

The local smoke test intercepts all requests in a separate page to exercise delayed publication and a missing module. The gameplay check runs against real compiled output. On main the workflow checks for a concurrent branch publish, deploys the Vite artifact, then compares the public index with the file validated by CI. If this fails, compare the live script path with the build, check for a competing Pages run and rerun the publish job with the retained artifact. Use a manual workflow run if the artifact has expired. Verify a real browser launch including the worker. A successful deployment API response alone did not catch the earlier conflict.

The first Phase 1 release was verified at the public URL in mobile-emulated Chromium. The session entered orbit, descended by touch, inspected a society, exported v2, imported an actual v1 Aurelia world, and created and exported Selene seed 113 with six groups and 152 inhabitants. The extended local test also completed the quick benchmark and restored seed 113.
