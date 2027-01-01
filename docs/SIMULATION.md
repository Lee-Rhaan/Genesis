# Phase 2 simulation

Current worker rules are documented in [decisions](AGENTS_INTELLIGENCE.md), [continuity](CONTINUITY.md), [production](MATERIAL_EXPERIMENTS.md) and [time](DEEP_TIME.md). Earlier phase notes below describe historical versions.

The current hierarchy is detailed land animals, named adults within demographic cohorts, travelling parties, plots, outposts, polities and relationships, regional ecology and a planetary climate phase. See [civilisations](CIVILISATIONS.md), [evolution](EVOLUTION.md), [deep time](DEEP_TIME.md) and [space](SPACE.md). Camera location never selects the simulation step. Interventions include local forage brushes, temperature and rainfall, assistance, teaching, mediation, survey supplies and optional radio inhabitants. The simulation records effects locally. Observing, bookmarking and changing speed leave the untouched status intact.

## Earlier development record

The following measurements and scope notes document preceding releases. The Phase 2 record above supersedes older version and feature limits.

One fixed tick is 0.1 simulation seconds. At 1× the worker attempts 10 ticks per wall second. At 2×, 5×, 10×, 20×, 50× and 80× it requests corresponding multiples. The island starts at 09:00. Each local day takes 180 simulation seconds. Animal ages are measured in these compressed days. None of these rates are biological estimates for real species. Pause and tab hiding suspend advancement. The browser worker updates on a 14 ms timer, caps debt at 1.2 simulation seconds, and bounds each pass to 12 steps and roughly 12 ms before yielding. The UI displays reduced throughput when acceleration falls short.

A worker-local registry assigns increasing IDs. Four-metre spatial buckets support nearby queries. Agents reconsider activities in staggered half-second windows. Threats, exhaustion and thirst can supersede mating or feeding. A Ridgehorn detects predators locally and flees, otherwise it can follow average nearby positions and headings. A Duskfang stalks and pursues sensed prey. A close pursuit can result in a kill. Speed consumes stamina quadratically, expensive pursuits time out, and failed hunters can starve. Death from thirst, hunger or old age follows declining health. No population floor, forced evolution or scripted extinction is used.

The movement model uses bounded turning and acceleration, local separation, walkable height and slope, rock obstacles, freshwater approach fields and bounded grid searches when blocked. Agents retain a bank cell. The shared field gives better water navigation knowledge than a purely learned mental map would permit. Drinking uses proximity to the freshwater shore. Tree trunks and decorative stones are not all colliders.

Each traversable forage cell has a ceiling based on moisture and slope. Grazing reduces the stock. Once per simulation second a rain-dependent increment or dry-period decrement is clamped to the cell range. Grass scale and the forage overlay use this stock. A stochastic climate index or an explicit intervention changes recovery. Local depletion, food demand, access to water, threats and competition influence survival. Climate is a numerical driver, with no claim of a physical weather model.

## Inheritance

Founders sample continuous traits from 0.78 to 1.22. One compositional founder on the meadow is a larger adult. Each offspring samples a separate convex blend of its parents for every locus. The mutation probability per locus is 8%, with a uniform additive change up to 0.088 in either direction and a final clamp to 0.67–1.33. Reproductive age, reserves, mate proximity and local crowding gate pairing. Mothers pay energy, hunger and recovery costs. Births store both parent IDs, generation, and offspring counters.

Size changes food demand and scale. Legs affect proportions. Speed affects travel and energy use. Stamina, efficiency, sensory range, caution, sociability, aggression, maturation and lifespan affect decisions or survival. Coat and ornament change appearance. Selection is a consequence of survival and reproduction. The model does not implement speciation or a full genome.

## Intelligence and limits

The census samples counts, forage fraction and all 13 trait means and five-bin distributions by species every 15 simulation seconds. The bins span the supported range in equal widths. The history window holds 240 samples. There are up to 256 events and 360 deceased individuals. Eviction prefers minor events and untracked lives. Deep ancestry can eventually be unavailable.

Local rules emit first births, mutations, new generations, tracked deaths, periodic death summaries, rainfall changes, drought recovery, interventions, extinction, large population shifts and selected trait changes. Herd range compares the centroid of surviving early founders. A 23 m displacement with a 65 s cooldown can trigger a report. The measure can also move when individuals die. The census compares forage to the region-wide ceiling. It can miss severe local scarcity. Event location and related IDs are snapshots at observation time.

## Regional and civic cadence

See CIVILISATIONS.md and HISTORICAL_SIMULATION.md. Reservoirs integrate regional rain, water configuration and seasonal heat every six simulation seconds. Low supply slows wildlife drinking and vegetation recovery. Heat and flood exposure change consumption and farm output. These conditions affect demographic pressure. Lake geometry stays fixed. The original classic ecosystem retains its global rainfall rule when started without groups.

Civic event records use a separate groups field. Group IDs never alias animal IDs. The main feed scores extinction, contact and major settlement or technology events above ordinary births and deaths. The wildlife and all-event filters expose the retained detail. Each society has a filtered chronicle. Observation time and the read indicator are local to the open session.
