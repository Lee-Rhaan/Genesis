# Age of Intelligence validation

Run `node --import tsx scripts/ages.ts` manually after npm ci. Optional numeric arguments choose seeds. See the [36 measured checkpoints](validation/phase2-histories.json). The script uses the Dawn preset. It advances through the start of Years 1, 5, 13, 50, 100, 500 and 1,000. Seed 7421 continues to Year 1,000,001. Year 1 is the initial state at tick zero. The exact sequence of call boundaries matters. One large jump may sample different outcomes.

## Observations

| Seed | Year | People | Living groups | Plots | Adoptions | Wars | Alliances | Deliveries | Ribbonfin | Branches | Wall seconds |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 7421 | 13 | 801 | 6 | 135 | 42 | 4 | 7 | 45 | 1075 | 0 | 7.75 |
| 7421 | 100 | 957 | 6 | 169 | 101 | 23 | 12 | 506 | 2355 | 6 | 18.51 |
| 7421 | 1000 | 944 | 6 | 172 | 102 | 159 | 12 | 5999 | 2778 | 9 | 53.78 |
| 7421 | 1000001 | 953 | 6 | 172 | 102 | 361 | 12 | 13618 | 10140 | 36 | 88.19 |
| 113 | 13 | 697 | 5 | 121 | 34 | 0 | 2 | 61 | 1153 | 0 | 9.85 |
| 113 | 100 | 724 | 5 | 136 | 89 | 23 | 7 | 272 | 2244 | 6 | 27.49 |
| 113 | 1000 | 753 | 5 | 126 | 93 | 156 | 7 | 956 | 3021 | 9 | 80.55 |
| 1947 | 13 | 921 | 6 | 150 | 46 | 3 | 5 | 57 | 1116 | 0 | 7.33 |
| 1947 | 100 | 1064 | 6 | 186 | 108 | 24 | 10 | 424 | 2083 | 6 | 22.88 |
| 1947 | 1000 | 1054 | 6 | 194 | 111 | 160 | 10 | 3071 | 2710 | 9 | 78.53 |
| 52 | 13 | 1126 | 6 | 158 | 51 | 0 | 9 | 125 | 1175 | 0 | 13.21 |
| 52 | 100 | 1275 | 6 | 191 | 109 | 0 | 14 | 685 | 2277 | 6 | 29.15 |
| 52 | 1000 | 1266 | 6 | 191 | 109 | 1 | 16 | 4303 | 2567 | 9 | 68.46 |
| 32177 | 13 | 982 | 6 | 151 | 50 | 2 | 11 | 115 | 1142 | 0 | 12.57 |
| 32177 | 100 | 1118 | 6 | 190 | 111 | 13 | 11 | 490 | 2148 | 6 | 33.17 |
| 32177 | 1000 | 1097 | 6 | 192 | 111 | 92 | 11 | 3917 | 2565 | 9 | 62.11 |

Counts of alliances, wars, successful adoptions, branching events and deliveries accumulate across groups. Plots include in-progress projects. Individual city entries in the data give name, residents, completed plots and adopted practices. Categories and climate events count the retained feed only. The other fields include aggregate resource flows, encounters, border changes, construction, shortages, scout returns, reigns, flights, active fleets, extinct societies and retained lineages. Timings are cumulative wall time in a Linux development container with concurrent workloads. The maximum measured serialized length was 1,334,593 JSON characters. This is a save-size sample. No heap plateau is established.

All checkpoint ticks matched. Each block checked the people ledger including retired groups, land wildlife births minus deaths, nonnegative finite goods, food including cargo, spoilage and retired balances, and generated energy against usage, losses and storage. Year 13 and the final checkpoints also round-tripped through validation. The test does not prove every intermediate path or browser storage limit.

## Year 13 regression

Using the preceding main revision d3c7361 in detailed mode, seed 113 already had seven local skills in every group at tick 10,800. The old construction queue ran out of suitable projects, plot search stopped near 20 and no war model existed. At tick 259,200 four societies held 563 people on 58 plots, with 54 climate messages in the retained history. Both original land species had disappeared. No phone save was used.

A version 3 migration preserved the population and land extinctions, introduced zero past wars and added a rules record. Ten more aggregate years yielded 545 people, 82 plots, 24 practice adoptions and three new wars. Classic version 1 from tick 128 advanced another year without introducing intelligent founders. This comparison exercises recovery of an old world. Fresh Dawn histories above use different initial conditions and resolution.

## Interpretation and remaining risks

- A scenario with trust, supply and exchange formed an alliance. A second scenario with scarce territory, competition and grievances incurred real losses, supply costs, relocation and a truce. Both run in tests/age.test.ts. Seed 52 remained peaceful through Year 100. Other seeds show too many recurring wars between the same groups. Improve settlements of disputes and inspect grievance decay before adding further military systems.
- An early run eliminated all Ribbonfin in seed 7421 by Year 100. Capping fishing effort against available stock and demand left 2,355 in the rerun. Regional selection still converges to similar branch counts and ultimately encounters a 48-lineage limit. The three non-human regional families besides fish also need broader habitat variation.
- Settlements develop beyond the former ceiling, yet the additional 20 practices remain finite. Seed 7421 advanced from 42 adoptions in Year 13 to 101 by Year 100 and 102 by Year 1,000. The economy has strong equilibria. Later institutions, transport upkeep, resource depletion and knowledge loss should create further differences. Succession can still dominate some chronicles.
- The million-year sample ended at tick 21,600,000,000. Large blocks advance ecology, temperature, inheritance, population and social state with sparse observations. Event counts over that interval are model samples with limited generational detail. Geography stays fixed. See [deep time](DEEP_TIME.md).
