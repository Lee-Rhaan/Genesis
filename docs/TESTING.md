# Validation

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
