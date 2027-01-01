# Phase 2 historical simulation

See [deep time](DEEP_TIME.md) for the step schedule and [long runs](LONG_RUN_TESTS.md) for results. The ledger keeps recent events, sampled settlement totals and selected milestones separately. History exposes the time tool and Records. Relations provides pair histories. World Intelligence groups routine reports, including repeated successions. Use All or a local chronicle for detail. At high speeds histories are sampled. Branching means a named loadable world copy. No reconstruction between snapshots is available.

## Earlier development record

The following measurements and scope notes document preceding releases. The Phase 2 record above supersedes older version and feature limits.

The world begins on the first spring day at 09:00. A tick is 0.1 simulation seconds. A day is 1,800 ticks, three days form a season and 12 form a compressed year. The displayed year starts at 1. Animal generations count genealogical depth. Inhabitants use cohorts rather than a human lifespan model. The labels Wild ecology, First journeys, Settled life, Cultivation and Town societies reflect currently living communities and completed structures. They can regress.

| System | Interval in ticks |
| --- | ---: |
| Wildlife integration | 1 |
| Staggered decisions | 5 |
| Forage recovery | 10 |
| Climate, cohort labour, demographics, skill practice, construction, shipments | 60 |
| Contact and exchange decisions | 300 |
| Wildlife census | 150 |
| Civic aggregates | First work interval, then 600 |

At 5× a day takes 36 wall seconds if the machine keeps up. At 20× it takes nine. Historical 50× and maximum 80× request the same steps at a higher rate. The worker caps each pass to 12 ticks, around 12 ms and 1.2 seconds of outstanding demand. Effective speed is measured ticks per second divided by ten. Civic aggregation stays the same at every speed. There is no faster approximate wildlife integrator, background catch-up or geological clock.

The chronicle retains 180 samples of population, completed plots, cumulative production, births and deaths alongside 256 shared events and the existing wildlife records. The graph is a sampled summary. It cannot rewind the simulation.

## Seven-day run

Node 24 Linux, four CPU quota cores, with concurrent browser work. The release survey at 6e206bc ran 12,600 ticks per seed. Defaults were 100 wildlife, six bands, standard separation, three islet attempts per region, neutral temperature offset and 1.0 water and resource factors. Runtimes include world creation. The test checks living people against founders plus births minus deaths. It accounts for every food ration across opening stocks, production, consumption, spoilage, final stores and shipments, with a tolerance of 0.0001. It also checks animal accounting, finite nonnegative stocks, valid positions and bounded records every 60 ticks. All three passed.

| Seed | People | Born / died | Living groups | New permanent sites | Food produced / consumed | Cultivated | Migrations / abandonments | Contacts / deliveries | Lost groups | End wildlife | Wall time |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 7421 | 162 → 156 | 79 / 85 | 5 | 8 | 4350 / 2951 | 1683 | 3 / 4 | 2 / 13 | 1 | 214 | 52.37 s |
| 113 | 152 → 196 | 108 / 64 | 6 | 6 | 4513 / 3053 | 1551 | 0 / 0 | 3 / 22 | 0 | 50 | 28.56 s |
| 1947 | 163 → 231 | 130 / 62 | 6 | 6 | 4983 / 3633 | 1782 | 2 / 1 | 2 / 23 | 0 | 95 | 34.15 s |

Food is rounded to units. Cultivated food is included in total production. Establishments count first huts at each site including resettlements. Abandoned sites can include camps. Shairi disappeared in the 7421 run. The remaining groups ranged from a camp with three members to a town with 49. Four survivors had all seven skills and the camp had four. In seed 113 all six survived with seven skills each. Early discovery can converge too quickly. The observations are a small sample and do not imply balanced long-run survival. Only unique first contacts are counted. The first survey counted restored links as new contacts, reporting one extra on seeds 7421 and 1947. Population and resource totals matched in both runs.

Reproduce with node --import tsx scripts/history.ts. Pass a tick count as the last argument to extend the run. The script writes selected seeded states to qa for visual review. See CIVILISATIONS.md for rules and costs.
