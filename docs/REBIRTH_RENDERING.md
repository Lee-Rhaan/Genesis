# Rebirth rendering

## What moves and why

The worker owns named individuals, routes, phase lengths and outcomes. `src/view/village.ts` samples `readAgent` at the current tick, with up to one tick of interpolation on consecutive ordinary updates. A selection uses the visible resident's position. Pausing freezes the animation clock. Historical jumps discard stale pose history. A person with no active route remains near the group until the next assignment. The number of visible figures and their mesh detail have no effect on the economy.

Named actors and the smaller sample of unnamed labour cohorts share the rig in `resident.ts`. The latter illustrate assigned labour on the settlement street graph. They have no persistent biographies or individual deliveries. The renderer suppresses cohort figures too close to occupied positions or buildings. Arms, legs and the spine use three per-instance vectors. Each near mesh has articulated knees, elbows, palms, soles and head, with separate skin, hair and dyed garments. Existing hair and shape values select visual variants independently of aptitude. Clothing reflects local capability. Distant poses keep the same joint channels on a cheaper mesh.

`gesture.ts` advances stance by distance travelled. A planar two-segment solve places each ankle against a terrain sample. Arm gestures and wrist-mounted props follow current actions, including carrying, cultivating, building and fishing. The optional directional shadow pass uses the same bend function. Soft contact patches also work without shadow maps. A person switching plans, moving very fast, crossing a road step or briefly disappearing from the frustum can still slide or snap. Nearby people can still overlap. There is no full crowd or hand-object physics simulation. Several social and learning activities share a gesture.

## From a camp to a skyline

The construction step, recorded design and operational power checks remain authoritative. A lot's position and society select stable detailing across camera distances and list reordering. `architecture.ts` includes pitched canvas, timber poles, ties, vessels, a hearth ring and varied thatch. `fabric.ts` includes scaffold decks, handrails, civic fountains, projecting bays, shutters and canopies. The six modern housing variants in `skyline.ts` combine planted balconies, chamfered sections, offset towers, recessed podiums, split stair halls and crowns. These are visual skins of existing lots. No additional housing capacity, energy output or infrastructure is awarded for a decorative roof detail.

`facades.ts` uses local metre coordinates to vary coursing, glazing and lit windows. Only the material for occupied buildings on working grids receives the dusk emission uniform. Individual lit panes communicate a powered block. They do not encode room occupancy. Fouling, refurbishment wear and detailed interiors remain open. `road.ts` distinguishes rough worn tracks, jointed stone courses and road paint on the existing network.

## Industry and institutions

`works.ts` builds eight facilities. A timber workshop has an open work apron. Forge and factory chimneys rotate with the plot, so activity smoke leaves the correct stack. A factory has glazed sawtooth roof lights. The station and turbine house have vaulted roofs. A dynamo rotor turns when the grid is operational and the society delivers power. Its visual rotation rate is illustrative. The school has a bell frame, the library a glazed cupola and the civic hall a replaceable standard. Three pennants indicate a council, a forked flag a republic and a long standard a dynasty. Political changes swap the standard without replacing the hall.

The production bay reads funded designs from `Polity.experiment.designs`. An occupied workshop, forge or factory receives equipment only for that type of facility, after adoption and positive output. Failed experiments and unfinished or abandoned lots do not display it.

| Purpose | Equipment visible within 63 m | Effect in the simulation |
| --- | --- | --- |
| Tools | Sharpening wheel and cutter rack on the left | Adds to the tool stock |
| Irrigation | Cistern, spout and adjustable gate on the right | Adds growth to an eligible crop |
| Scaffolding | Braced two-level trestle on the side | Adds work to a funded project |

Timber, stone, fibre and ore treatments follow the recipe. The worker records the facility type, without identifying an individual workshop. Equipment communicates the available local technique at matching sites. Inspect batch counts for actual output. These props never create a second production credit. Individual deliveries of braces and water gates are still abstract.

## Terrain and budget

Cliffs combine two planar projections of a locally generated texture, elevation beds and fractured rock faces. Surface shading preserves terrain queries and shoreline geometry. Directional foliage clusters, branching roots, bent grass, layered rocks, moving cloud shade and view-dependent water reflection colour reuse existing scene systems. These are approximations. There is no full scene reflection or new erosion simulation.

Per-batch position, colour and pose uploads cover active ranges. Unused construction mesh variants expire after 360–450 rendered frames. A 512-entry threshold bounds pose history across changing groups. LOD transitions reduce geometry beyond 33 m for residents and 115 m for buildings. Shadow maps remain optional. Dense old cities and forest overdraw need physical-device profiling.

## Checks

Run `npm test -- tests/resident.test.ts` for bind channels, lower-detail geometry, stance contact on a cross slope, tool motion, stable urban lot variants roofline continuity, funded equipment placement and the eight civic and industrial profiles. The normal browser review also needs near and distant samples, active and paused plans, day and night, with and without directional shadows. Software rendering cannot establish sustained phone frame rates.
