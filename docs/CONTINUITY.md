# Rebirth continuity and civic decisions

## What the regression investigation found

The original owner save was unavailable. These are reproducible failure modes in the previous implementation. They cannot establish which event occurred in that particular save.

| Observation from the code or a run | Rebirth response |
| --- | --- |
| The archive of a relocated settlement contained at most 120 complete plot remnants globally. Its outposts, ships, roads and diplomatic access disappeared without an itemised local account. | Record the departure, pressure, water, stores, facilities, outposts and vessels before clearing the site. Retain the polity, crafts, concepts, adopted techniques and practice. Reset unavailable local power, contact and control transfers. Keep the map of physical ruins bounded. |
| A new split retained early crafts but could lose access to its parent's advanced practices. | Copy the actual techniques, concepts and experimentation of the parent. Record the transfer of twelve adults and 24% of stores. The new community must build its own infrastructure. |
| A working grid could appear to regress when one capped warehouse supplied a multi-year fuel bill. The forge could keep taking stone once ore storage was full. | Allocate the block's harvested timber to fuel before capping warehouse intake. Deduct only residual fuel from inventory. Stop processing stone at the ore limit. Power still requires actual supply and facilities. |
| A population above 64 incurred extra deaths regardless of housing. Four fields and one granary were expected to support towns of hundreds. An aggregate crop calculation could conceal this structural shortage until detailed observation resumed. | Tie density pressure to serviced housing. A refurbishment keeps the previous dwelling capacity. Farm and storage proposals scale with need. Cohort carrying capacity reflects water, food gaps, shelter, productive districts and outposts. |
| Every society could wait for the same unaffordable project. A constricted town could exhaust buildable terrain before constructing a school or forge. A migrating group could target another town's occupied fringe. | Rank eligible projects, retain missing costs, try affordable alternatives, survey a wider serviced valley, reserve arriving camps and allow infill at the cost of redundant production or surplus housing. Limited land can still prevent growth. |
| The remaining requested duration selected the step size beyond 1,000 years. Completing a request caused an extra forage update and census. | Anchor the schedule to the saved historical clock, with age-dependent maximum steps. Refresh food and gather census samples on the simulation cadence. |

Previously, the team's direct Phase 3 Selene 7421 run reached elapsed year 1,000 with 1,553 people, six towns, 216 plots, 75 adoptions and three satellites. Individual communities differed. One retained just two plots. A Rebirth test during development found two offshoots with zero plots. This prompted the arrival-reservation fix. A count of adoptions alone cannot prove local prosperity.

## Reading the ledger

Each surviving polity has a chronological record, current architectural capability, highest evidenced capability, peak population, peak completed structures, known techniques, productive focus and a short list of active proposals. Migration imports establish the baseline from surviving records and designs. Older dates, leaders and lost settlements cannot be inferred from an empty record.

A capability is evaluated from operating facilities, technology, population and delivered power. A technology can be understood while still awaiting local trials. Successful adoption endures even through relocation. Rebuilding a factory after migration requires labour and materials. No rule currently erases institutional knowledge during a surviving polity's lifetime.

Entries contain a local increasing ID, tick, location, decision or change, supporting observations and consequence. Some carry the related global event ID. The previous ID denotes chronology. A contemporaneous shortage is evidence of local conditions and does not by itself establish the cause of every death. Aggregate population contractions above 15% include the actual food gap, water supply, housing places and model target. The census records cumulative falls above 22% from a local high of at least eight people. Capability changes check migration, supplied power and population criteria independently of unrelated battle damage.

The ledger retains at most 32 entries per active polity with preference for up to eight recent reversals. Older local IDs and global event IDs can fall outside retention. Historical peaks and knowledge do not depend on retained events. Retired summaries have a separate rolling limit. A complete account of every individual in geological time remains unavailable.

## Competing proposals and exchange

Each town first establishes a camp and permanent dwelling. After that, a council compares live housing, water, harvest and storage needs, security, trade access, culture, production and research opportunities. A leader's empathy, vision and courage weight proposals. Republics give greater weight to welfare and dynasties to security. Material requirements and work per builder reduce priority. Legitimacy and treasury affect public investment, which pays for bounded site preparation. Materials leave inventory at commitment. Buildings still require work.

A settlement can concentrate on timber, quarrying, tool production, cultivation or fishing. Resource access and current bottlenecks change yields and incentives. Exports reserve local consumption and planned material demand. Orders compare transferable surplus with a buyer's shortage, inbound goods, price, distance and available capacity. Embargoed or displaced deliveries can return to the sender. Mobilisation withdraws workers from productive tasks. Repairs consume labour, and fighting consumes tools, food and social cohesion.

The model still abstracts institutional funding and household allocation. The market has no complete monetary balance sheet or individual business ownership. Claims use a bounded terrain flood and influence from serviced settlements. A coalition does not acquire permanent legal sovereignty over another town.

## Reproduction and approximation limits

Run `node --import tsx scripts/continuity.ts 7421 113 1947` outside CI. Each seed starts with a serialised nonzero checkpoint at tick 123. The script compares ordinary and accelerated detailed stepping, a direct trajectory with ten successive ten-year jumps and the logical background balance at 100 years, then one thousand years against ten hundred-year requests. It checks exact state equality at those boundaries, population accounting, resources, historical identity, peaks, retained knowledge and an associated ledger entry on capability or completed-building declines. It validates a JSON round trip and prints the surviving communities and any blocked priorities. Its runtime measures multiple runs, comparisons and save validation together.

Early development probes before the final infill and reservation changes reproduced exact 100-year equality for seeds 7421 and 113. The 7421 probe also matched at 1,000 years, with 9,120 society audits and 104 documented reductions in operating capability or completed building count. Many of these were temporary redevelopment or damage. These probes were diagnostic. Use the release validation record for the final build.

Tests in `tests/continuity.test.ts` use the production quotation, construction, political selection, migration, inheritance, ledger and energy systems. The route interruption fixture controls the two offers and the embargo. The council fixture changes leadership emphasis, a territorial grievance and water scarcity. Both isolate causal effects in controlled conditions.

The calendar uses 21,600 ticks per compressed year. A fresh historical advance uses steps up to 60 ticks, then 1,800 after 7,200 ticks, 5,400 after year 13 and 21,600 after year 100. At years 1,000, 2,000, 20,000 and 200,000 the maxima become 10, 100, 1,000 and 10,000 years. The saved epoch anchors relative offsets. A short remainder below 600 ticks runs detailed steps. Arbitrary partial blocks, an intervening period of detailed observation, a different simulation version or a changed intervention sequence can alter outcomes. At long horizons a birth cohort, voyage, combat round, choice of project or change of leadership is sampled. These dynamics provide a changed world with bounded computation and cannot reconstruct every intervening event.

## Why a second site survey was needed

An intermediate build on the team's Selene 7421 checkpoint route in `scripts/ages.ts` reached Year 13 with 987 inhabitants and 37 technical adoptions. At Year 1,001, 2,160 inhabitants shared 255 plots with 105 adoptions, nine satellite launches and 34 recorded wars. Maesh grew from 234 residents and 39 complete sites at Year 13 to 699 residents and 76 complete sites. Its 24 homes used skyline designs. It had a working grid, station, airfield and launchpad. Shairi reached 39 residents with industrial capability. Amiri stayed at civic masonry with 26 sites. All six settlements had accessible doors in the road graph at that checkpoint.

The same run reached Year 1,000,001 with 2,173 inhabitants and the same six architectural capability classes by location. This revealed a significant plateau. The finite technology graph and serviceable terrain constrain later growth. Deep time samples demographic, political, ecological and economic changes. This run did not demonstrate open-ended invention, unlimited expansion or new civilisations replacing all founders. The checkpoint route includes a fractional-year stop, so its exact numbers can differ from an uninterrupted jump.

In that intermediate run, all six towns had exactly the same completed plot counts at Year 100 and Year 1,001. The rise from 558 to 726 construction completions included repairs and redevelopment. On seed 113 even that count stayed at 502. The direct historical audit also recorded every 7421 community waiting on serviceable land. A delayed school can block later technical trials. These are diagnostic measurements before the following changes. Consult the release runs for final outcomes.

## Land scarcity and funded street extensions

An established community with masonry and cartage can commission a secondary survey after the ordinary grid fills. The new sites sit on staggered offsets of the same curb grid. They must pass the original slope, footprint, terrain connectivity and spacing checks. Each also needs a short viable approach to an existing completed site. That test uses samples along the approach and clearance from local building footprints. It is not a guarantee against every later road obstruction.

Opening a secondary site costs six timber, two stone and three fibre above the construction bill. A market town also pays half a tool and a public works charge rising with distance and the number of sites. A community without a market invests one and a half tools in cooperative preparation instead. The project can proceed only if these costs and the structure's own costs can all be covered. The ledger and global history record this investment. Where there is no feasible vacant parcel, conversion still requires either spare housing or a duplicate service.

An operating market, factory and station can now support extra workshops through deliveries on existing links. Target extra workshops equal `min(6, floor(sqrt(deliveries / 90)))`. Workshop capacity contributes to the supported population in the cohort model. Removing connections reduces the incentive to invest further. A crowded community can still be constrained by geography, finance, tools and the finite technology graph.

The terrain survey cache is bounded by active locations. Occupied coordinates are compared before reusing an available-site list. The occupancy scan skips distant points outside the survey radius plus the exclusion zone. Selection still measures demand and current neighbours. No machine-independent speedup is claimed.

A focused test drives the production planner to a shortage of primary sites on the 7421 terrain. It checks separate failures with insufficient public funds and tools. After funding, the test verifies actual additional materials debited, a valid building footprint, a street-graph entrance and a matching ledger and event reference. This is a controlled high-demand fixture, independent of the unassisted historical tests.
