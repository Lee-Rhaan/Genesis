# Ascension · development evidence

**Incomplete. Keep the pull request in draft.** The [status matrix](ASCENSION_STATUS.md) and [individual open items](ASCENSION_REMAINING.md) are generated from [reviewed records](../implementation/ascension-requirements.json). Passing CI does not close the Ascension gate.

The current register covers 1,795 leaves. 200 are verified and 1,595 are open. The open set includes 773 implemented with outstanding checks, 25 needing a physical device, 535 in progress and 262 without implementations. The last contract test found zero invalid evidence references and rejected deliberately broken copies. The completeness command exits 1 because mandatory work remains. Do not remove unresolved requirements from the register.

The local isolated Vitest run passed 108 tests in 13 files. One concurrent run exceeded the existing five-second timeout in the three-reef camera test while a software rendering session was open. The isolated rerun used unchanged tests and timeouts. The game and capture build use the same original assets. There are 85 gallery stills and four short sampled clips. Some earlier captures predate the final input and pose fixes. The controlled trials identify those settings and their limits below.

## Play on a phone

Use the standalone Genesis.html in a browser that permits local HTML and WebGL2, or serve the Vite build at /Genesis/. Export important saves before testing another version. The original public site is a separate origin from a local file. The production version cannot load a v6 export.

1. In landscape, open **Experiment Lab → The Giant → Begin experiment**. The resident starts with Gigantism. Choose Modify, rotate the model, zoom and choose Gifts. Add Immortality and Flight. Apply to one resident. From Create choose Flight, then Possess. Use the movement pad, Run, Fly, Land and Release. A flight needs a clear landing place. Open Life and return to that resident's plan. Immortality protects against age-related death only.
2. For an independent observation, choose **The Immortal**. Under World select “Survive with immortality · years” and a target. Set a head start or use the time controls. Inspect the discovery journal under Create → World. The goal records actual sampled progress. It does not keep the person alive.
3. Try **The Dark Academy**. The book and curious residents are starting conditions. Open Create → Society for study, orders, faiths and monuments. Compare an isolated group with one receiving cargo. Watch for a funded school, practice failures and an actual teacher. Under Divine, send a private dream, then create a public sky sign. Compare recorded accounts. Independent worship, cooperation or conflict are not guaranteed.
4. Try **The Magical Bloodline**. Select a person through Life. Use Family to follow partners, children and relatives. Individual partners must be adults and return each other's interest. A family gathering and welcome are shown in the captured history. A separate trial shows a wedding in a culture that already knew Ritual.
5. **The First Undead** begins with a death. Follow the vigil, procession and burial at 1×. Open Create → Society → Memorials. Select the deceased and Find memorial. Disturb grave requests a fictional return. Restore life attempts to bring the same person back into their household. An unavailable place or incomplete burial can prevent restoration. A silent world should reject magical returns.
6. **The Ancient Visitor** starts with an inhabited outer world and a visiting craft. The device enters local custody. Compare the interpretations of the witnesses. The scenario does not establish an interplanetary diplomatic simulation.
7. **Benchmark → Quick** runs a separate world. Keep the browser in front for the route, export its report, then repeat on Samsung Internet. Record viewport, browser, hardware, quality settings, heat, context losses, average and slow frames. Try the 30-minute route only after the quick route is stable. Test app switching, discard recovery and saved-world exports separately. There is no physical S26 Ultra measurement in this report.

## What changed and where to inspect it

- [Residents, cohorts, wellbeing and remembrance](LIVES.md) · [Magic, orders, artefacts and testimony](MYTHOLOGY.md) · [Ia, flights and supplies](IA.md)
- [Draft and preview](../src/ui/atelier.ts) · [command handling](../src/ui/studio.ts) · [worker-side actions](../src/sim/miracles.ts) · [experiment design](../src/sim/scenario.ts) · [optional goals](../src/sim/goals.ts)
- [Active scenes](../src/presentation/phenomena.ts) · [engagement staging](../src/presentation/activity.ts) · [characters](../src/view/resident.ts) · [monuments](../src/view/sculpture.ts) · [signs](../src/view/sign.ts)
- [Version validation](../src/storage.ts) · [historical integrator](../src/sim/deep.ts) · [spatial constraints](../src/sim/grid.ts)

During this pass a refreshed worker snapshot could make the editor show zero recipients. Selection now resolves stable IDs. A flight could abandon a real gathering job, so the autonomous route now has a landing leg and resumes collection. A granary in the contested cell separated the two armies. Both front rows now share an accessible strip near the recorded position, with terrain and footprint checks. The old recovery mechanism and historical ledger remain operational. A broad visual plateau after cities fill their sites is still observable.

The first smoke test under heavy CPU contention could not tap a moving Pause target. Reserving the calendar width eliminated its layout changes. A full route exposed a collision between Run in possession and the benchmark start command. These actions now have distinct names. A regression test checks for collisions in the two input handlers.

## Reproduce the evidence

Install locked packages with npm ci. Run npm run check, npm run lint, npm test, npm run build, npm run smoke, npm run portable and node scripts/offline.mjs. Use a Chromium installation with WebGL2. CHROME can select its executable. The production bundle and the separate portable bundle both produce a large-chunk warning. Screenshots and movies live outside the game entry and worker dependency graph.

Run npm run ascension:contract and npm run ascension:review after building. The review script checks every image decoder, plays the first frame of each clip, checks touch navigation at three viewport sizes and rejects off-site requests. npm run ascension:verify must continue to fail during development while any work remains.

The longer tests are intentionally local and outside ordinary Pages jobs.

```sh
node --import tsx scripts/history.ts
node --import tsx scripts/ages.ts
node --import tsx scripts/continuity.ts
node --import tsx scripts/learning.ts
node --import tsx scripts/immortal.ts
node --import tsx scripts/household.ts
node --import tsx scripts/ceremony.ts
node --import tsx scripts/treatment.ts
node scripts/forager.mjs
node --import tsx scripts/myth.ts 7421 qa/v5
npm run survey
node scripts/ascension-play.mjs
node scripts/ascension-goals.mjs
node scripts/ascension-film.mjs
node scripts/rigcheck.mjs sequence procession eclipse parenting encounter engage duel wedding treatment
node scripts/lifecycle.mjs path-to-v5-export.json --film
GENESIS_BENCH_DIR=qa/v5/final/ node scripts/quick.mjs
```

For the film script, pass MYTH_STATE pointing to the generated Prayer save if using another directory. The household captures use the production model and ceremony scheduler, with explicit inputs for death and return. The rig script only controls the camera and elapsed ticks. Replaying the latest simulation can change where an event occurs. Inspect the new frames before adopting them. Encode ordered JPEG series at 10 fps with H.264. The courier uses every second tick, the procession every thirteenth tick, the supernatural return every seventeenth tick and the battle every tick. These clips show motion at sampled rates. They cannot establish runtime FPS.

The [mobile evidence page](../public/ascension/index.html) has original Rebirth comparisons, actual Ascension imagery and four sequences. In a served branch use /Genesis/ascension/. The gallery uses separate local files and does not enter the startup payload. Earlier comparisons use the same seed and regional camera. A landmass can develop differently between versions. Browser UI and scripted camera images have different viewports.

## Observed behaviour

The [custom watch](ascension-data/goals.txt) ran The Immortal with a one-year head start in a fresh profile. The worker reported 1 / 1 at Year 2. Stopping the watch and retaining an entered threshold across repeated HUD refreshes passed after the disclosure fix. The refresh used to replace every open details element and could detach the Stop tracking button while it was being tapped.

The [field trip](ascension-data/flight.json) used one controlled initial gift and no cast command. Tirial chose Flight for the south-east grove. The renderer captured worker states at ticks 81, 120, 213 and 360. The first two show an empty inventory, then 1.25 food returning, then 1.25 delivered. Full ground travel, successful cargo and automatic decision-making are separate assertions. A save taken halfway through the flight continued to the same job.

In [the treatment fixture](ascension-data/healing.json), Lurain independently responded to Tirial's fictional Dusk haze and restored health from 42% to full. The treatment record survives reload. A distant unwell resident cannot initiate a cast on a healthy neighbour. The caster previously named the first unwell person in the roster even when a different resident was within reach. The selection and recorded effect now share a proximity rule. The fourth frame illustrates a remaining camera limitation when a tree crosses the sight line.

The [ritual fixture](ascension-data/ceremony.json) introduces knowledge of Fire, Joinery and Ritual in all founder societies. There are no initial partnerships. Luraul and Ruaen formed reciprocal ties after six encounters and married at tick 1,800. The [household fixture](ascension-data/household.json) instead shows a partnership on tick 2,100 and a child's welcome on tick 2,700. The later death and return are controlled inputs. These are separate runs.

In [the 13-year magic experiment](ascension-data/observations.txt), magic supply was two. Eighteen named adults started with no faith or order. The run reached six masters, four orders, four schools, two faiths, three completed portraits and 91 recorded accounts. The [learning comparison](ascension-data/learning.json) used 16 streams per condition. With learning, 89.4% of trips went to the richer patch and 89.0% after the rich side switched. The corresponding shares with learning disabled were 17.3% and 43.6%. These numbers apply to local resource choices. Other skills and historical outcomes cannot be inferred from this test.

## Long runs and continuity

The [age series](ascension-data/ages-final.json) covers 51 checkpoints. Year 1 is the start. Values below are measured at Year 1001. Population includes Ia and people in flight. Plots include work in progress. Adoptions and wars are cumulative.

Seed | People | Societies | Plots | Adoptions | Wars | On Ia | Elapsed seconds
---|---:|---:|---:|---:|---:|---:|---:
7421 | 2459 | 6 | 292 | 103 | 27 | 54 | 105.8
113 | 2655 | 6 | 312 | 119 | 4 | 54 | 109.2
1947 | 2756 | 6 | 356 | 109 | 20 | 54 | 60.5
52 | 4685 | 6 | 526 | 120 | 0 | 108 | 82.3
32177 | 2613 | 6 | 307 | 114 | 13 | 90 | 107.0

On seed 7421, people rose from 162 to 871 at Year 13. Maesh had 698 people, 31 Skyline dwellings and a working grid at Year 1001. Total plots stayed at 292 between Year 100 and Year 1,000,001. The last checkpoint recorded 2,422 people and 104 adoptions after 192.2 seconds cumulative elapsed time. These dates use a sampled model. All five runs retained six societies. Similar late technology, few losses, limited building sites and static plot totals are development problems. Seed 52 saw no wars. No minimum number is imposed. Timing includes generation, earlier samples, assertions, saved exports and other competing processes.

The [continuity rerun](ascension-data/continuity-final.json) begins at tick 123. On 7421, ordinary movement matched accelerated stepping. A century matched ten decade requests and logical catch-up. A millennium matched ten century requests. The audit checked 9,120 group intervals. Each of 73 drops in current capability or completed structures had a new decline or renewal entry. The separate [immortality trial](ascension-data/immortality.txt) retained Tirial, person 1, from age 43.45 to 1,043.45. The population accounting returned the original 162 and the final save validated. This trial does not confer invulnerability or guarantee survival after a collapse.

See also [seven-day histories](ascension-data/history-final.json) and the [Classic survey](ascension-data/classic.txt). Earlier gallery saves predate a change to how animals relocate outside urban footprints. That changed subsequent random draws. The [gallery ages](ascension-data/ages-capture.json), [gallery continuity](ascension-data/continuity-capture.json) and [gallery histories](ascension-data/history-capture.json) are labelled separately. The measurements above describe the later urban avoidance rules. The subsequent changes to visible vows, healing and job flights were tested separately.

## Save and browser checks

[Imported examples](ascension-data/imports.json) span versions 1 through 6 and use isolated test saves. The [lifecycle run](ascension-data/browser-recovery.txt) checked a byte-equivalent export of the protected v5 original, blocked duplicate ownership, pause through reload, a synthetic hidden interval applied once from tick 1,821 to 1,866, interrupted travel recovery, cancellation and a one-year visual jump from 4,661 to 26,261. The owner's private Year 13 world was never opened. Android process eviction remains unverified.

[Touch trials](ascension-data/touch.txt) covered the editor, gifts, flight, Run, release and a public sign, followed by checks at 800 × 360, 900 × 420, 915 × 412, 960 × 440, 1024 × 480 and 390 × 844. They cannot validate every control on Samsung Internet. The [quick route](ascension-data/benchmark.json) under shared software rendering measured 0.71 FPS with no recorded context loss. See [performance](PERFORMANCE.md). The portable file was loaded from an isolated local preview with other requests blocked. Direct file navigation was restricted in the test browser.

## Next implementation action

Start with A13-011. Add a player terrain edit partway through a flight using the worker case in scripts/forager.mjs. Cover changed landing validity, interrupted missions, an inherited power and visible recovery without creating food. For A13-017 and A42-024 follow a second generation healer and compare ordinary care, no training and magical healing. For A42-015 and A42-017 follow a named child through enrolment, apprenticeship and adulthood. Keep the separate wedding evidence and the exact remaining list intact.

Production remains on Rebirth. The standard validation workflow checks development builds. Do not merge or label the draft as the complete release while the mandatory Ascension gate reports work.
