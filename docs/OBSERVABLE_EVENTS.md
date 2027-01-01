# What the camera follows

Open the radio icon for **Live world**. Watch frames an activity. Follow keeps its moving target in view. Observation temporarily drops fast playback to 1×. End observation or touch the world to release it. A deliberate speed choice supersedes restoration. Auto follow is optional in Settings. The intelligence feed is still available from the pulse icon.

`presentation/activity.ts` derives positions and labels directly from the worker snapshot. It shares path interpolation with the settlement renderer. Keys identify a site by society and plot index, shipments by origin, destination and departure, and a conflict by its participants and start. They are observation keys. Legacy cargo with unknown departure and simultaneous identical dispatches may be ambiguous. A disappearing subject ends observation. Some short activities can pass between accelerated updates.

| Activity | Evidence and limits |
|---|---|
| Construction | First unfinished site, assigned builders and invested work. Inspection also works for completed sites. Supply trips by cohort members illustrate the assignment. Work is still charged by the simulation. |
| Freight | Dispatch debits the actual good. Progress follows the saved route index with interpolation over a 60-tick interval. Rates are 1 cell for porters, 2 for carts, 3 for boats, 5 for rail and 8 for aircraft. Loading and unloading are endpoint intervals. No independently billed dock labour. |
| Train | Both ends need Rail and occupied stations on a land link. Tracks follow the inter-town path. The test adds one missing station and dispatches real stock. No passenger service, switches, collision handling or platform spurs. |
| Flight | A long eligible trade path, two operational airfields, wood and tools enable direct air freight. The cargo curve connects the actual strips. Climb, cruise and approach are simplified. Runway alignment and obstacle avoidance are approximate. |
| Exploration | The party follows current known cells and scout progress. |
| Battle | A disputed front on a land route separates approach from engagement. A 120-tick muster and 480-tick approach precede loss resolution. Banners and opposing formations represent cohorts. Survivor counts, morale, supplies, losses, truce, postwar pressure and transfers come from the political simulation. Withdrawals use the first 600 truce ticks. Individual casualties are abstract. |
| Launch | A relay commissioning supplies a launch timestamp and pad. The ascent is a 360-tick visualisation. Orbital credit occurs at commissioning. There is no simulated countdown, failed launch, orbital transfer or atmospheric flight physics. |

## Technology audit

The Technology tab reads the dependency graph and facility and power gates in `sim/development.ts`. Its explanations live in `ui/desk.ts`. Adoption can precede funding or completion of the associated site.

* Agriculture, Irrigation, Masonry and Joinery affect fields, channels, building options or timber construction. Early fire, tools and preservation feed survival and stores. They lack full craft-by-craft production animations.
* Ritual, Defences, Smelting, Wind power, Education, Steam and Astronomy connect to temple, bastion, forge, moving mill, school/library, factory and observatory projects.
* Cartage, Sailing, Rail and Flight are conditional freight methods. Fishing contributes rations, with no individual catch animation. Script, Law, Medicine and Print have institutional, demographic or research effects. No unique enactment is claimed for these.
* Electricity, Computing, Rocketry and Telemetry connect operational grids, high-density homes, pads and communication. The communications network and electricity flows lack end-to-end physical routing.

## Memory and history

Earlier conflicts could recur as soon as a short cooldown expired with the same unresolved grievance. Losses and transfers now accumulate fatigue. Recovery depends on cohesion and exhaustion. Land competition must overcome a higher threshold after repeated wars. There is no world quota.

The bounded war ledger retains up to 96 summaries. New eligible records include the path (up to 256 points), front, dates, outcome and losses. **Replay route** reconstructs representative formations on current terrain with current buildings. It pauses live time and uses a separate read-only projection. It cannot recover individual positions, original weather or the exact state of the town. Legacy records without sufficient data stay summaries. Replay of monuments, voyages and launches and configurable retention remain outstanding.

**Visual time-lapse** requests up to 33 samples of the actual jump, denser near the start. Preview messages wait for acknowledgement so the worker cannot overrun the renderer. Daylight and framing are held for comparison. Short events can fall between samples. The last completed manual jump offers alternating before and after states at one camera. The original is held in memory until another world opens. Durable recovery and the optional separate branch remain independent of this comparison.
