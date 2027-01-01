# How a settlement changes

The simulation owns plots. The camera can discard every mesh without changing a project. See [matched views](https://lee-rhaan.github.io/Genesis/review/) and [test conditions](VISUAL_ACCEPTANCE.md).

## From practice to construction

A plot keeps its design after discovery. `sim/urban.ts` computes the best currently supported design. On new sites construction chooses a design at the start. With builders, sufficient food and water and tolerable pressure, a society can replace an older dwelling. Crowding, treasury and the potential improvement affect the choice. A renewal spends 5 + level wood, 3 + 3 × level stone and 5 fibre. Workers must then finish the project. Its previous design, renewal count, investment and latest project dates survive saving. Public sites and ceremonial landmarks are separate from housing turnover.

| Residential family | Local capability | Identifying form |
|---|---|---|
| Shelter | No camp | Temporary cover |
| Thatch | Camp | Low huts with sloped thatch |
| Farmstead | Agriculture and field | Pitched roofs and framed walls |
| Courtyard | Masonry and hall | Light rendered walls, terraces and parapets |
| Timber frame | Smelting, workshop and forge | Exposed framing and layered roofs |
| Civic masonry | Education, school and hall | Multi-storey masonry and regular openings |
| Brick terrace | Steam and factory | Dense brick frontage and flues |
| Electric block | Active grid | Banded multi-storey blocks and lit windows |
| Skyline | Active grid, computing, library and at least 120 inhabitants | Taller glazed towers with stepped roof equipment |

These are alternative local capabilities. A settlement can skip intermediate designs. The first tier primarily represents camp geometry. The implementation shares municipal assets such as wells and towers between eras. Each family does not cover every building kind.

The old world label could count labour as electricity. The new grid test requires residents, at least 4,000 W delivered, adopted Electricity, a completed Dynamo and a completed Mill or Factory. Orbital Networks also requires a pad and a relay at a living, powered society. The world label describes the highest observed capability anywhere. The economy tab reports local grid status. Loss of power darkens buildings without deleting them. Distribution is settlement-wide. Individual circuits and faults remain open.

## Geometry and land

A bounded search scores 7.45 m lots on rotated streets, using slope, elevation difference, fertility, neighbours, land checks and separation. Fields favour a different part of town from transport and industry. The active plot budget is 180 per town. One residence represents roughly eleven people in planning. These are illustrative capacities. Dense settlements can still exhaust buildable sites. Outposts use the existing smaller representation.

`view/paths.ts` searches a shared curb graph at quarter-lot pitch. Steep and impassable cells and footprints are excluded. A diagonal pass tries to recover isolated areas. Entrances face reachable curbs. Streets are the union of used edges. Unreachable doors and blocked work trips are counted in diagnostics. There is no promise that a legacy plot or a new site beyond a gorge has a path. Bridges, formal zoning, fully accessible station connections and street-by-street traffic planning remain open.

`view/fabric.ts` builds modules, facade openings, storeys, supports, roofs and equipment. Plots switch geometry with actual work fractions through survey, supplies, foundation, frame, walls, roof, fitting out and occupation. These are visual subdivisions of the existing labour cost. A delivery stack represents materials committed to the project. There is no second cargo ledger for construction. The renderer shares instanced geometry by purpose, development, construction state, variant, power and camera distance. It reduces detail past 115 m. Temperature and site identity vary the design. Per-clan architecture, renovation of monuments, weathering and detailed destructive damage still need work.

## Migration

Version 4 retains earlier state and infers designs once for old buildings from each town's existing capabilities. This permits inspection of the owner's advanced save immediately. Missing completion dates stay unknown. This translation is different from spending materials to upgrade a live v4 site. No historical projects, conflicts or launches are backdated. A local original is retained on migration. Export valuable originals and current saves before clearing site storage.
