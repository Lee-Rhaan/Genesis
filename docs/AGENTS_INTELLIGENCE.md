# Following a decision in Rebirth

Pick a named worker and open **Plan** to see the active step, workplace, need and one rejected alternative. **Learning** shows the worker's own trials, return estimates, interruptions and recent memories. A departure, delivery or lesson can change the next choice. To try this, track a gatherer, use **Remove local forage** where they work, and watch the next visit. A memory can be wrong until someone returns.

## What runs in the worker

- `sim/minds.ts` runs on civic updates, normally every 60 ticks. The named adults belong to the existing population. The economy reserves a share of the ordinary gathering effort for their shifts. Other workers still use cohorts.
- Each person compares reachable workplaces on the central 23 × 23 street grid. The search covers up to eight gathering sites, four growing fields, a neighbourhood building project, a surveyed fishing shore and an eligible pupil at camp. Distant jobs remain with cohorts. The street graph checks grade, dry ground and building clearances. A failed outing penalises that plan, records the failure and retraces the visited route before taking the alternative.
- `sim/decisions.ts` searches up to 32 symbolic states for a sequence satisfying the chosen goal. A builder needs supplies before work. A forager needs a load before storing it. The search caches these prerequisites only. The worker evaluates current opportunities, effort, demand and competing workers again on the next decision. Courage affects travel, vision affects exploration, empathy affects food and teaching priorities, and occupation affects work preferences.
- A visit debits an actual vegetation cell or regional fish stock. Carried food joins stores and production together at delivery. A builder contributes work to the existing material-funded project. A farmer advances the field's crop. Final completion and harvest remain in the economy. A worker who leaves during migration forfeits unreturned cargo.
- A successful gatherer can learn selective picking through practice. This raises food yield per unit picked by 12%. A skilled person can teach another person at the hub. Between communities transmission requires a newly recorded delivery on a trusted route without active war. This route models contact between communities and does not track the teacher boarding a specific cart.
- Plans, active routes, cargo, per-person random state, technique, mentor and estimates survive reload. Each mind keeps 14 estimates, five recent time-stamped experiences and up to 12 trade contacts. Earlier saves gain these fields on the first civic decision. Aggregate epochs sample one representative assignment, while cohorts carry long-term production. A century jump cannot reconstruct every worker's trip.
- `sim/behavior.ts` gives Ridgehorn a separate feeding-site memory. A sighting requires personal grazing or observing a nearby herd mate feeding. Social observations are discounted by inherited sociability. Confidence decays over a simulation day. Travel, fresh local alternatives and new evidence of depletion can override the remembered patch. The existing random search still samples 16 locations. A remembered site costs no additional random draws.

## Learning experiment

Run `node --import tsx scripts/learning.ts`. The trial isolates one named forager from Selene 7421. Sixteen paired decision streams start with identical carrying capacity, technique and terrain. For 500 civic intervals the east has replenished forage and the rest is sparse. Then the west becomes productive for 500 intervals. The planner does not see actual yields before a visit. Both versions walk, rest, debit food and deliver it. The comparison worker ignores previous returns when scoring actions.

The planner updates a normalised return estimate with weight 0.58 on the latest result. A recent failure carries an extra penalty. Estimates tend towards a prior with age. Infrequent trials earn an uncertainty bonus and occasional deliberate probes can rediscover a replenished site. Wet and dry conditions have separate estimates for food sites.

| Productive ground | Delivery share with learning | Without feedback | Food per worker with learning | Without feedback |
| --- | ---: | ---: | ---: | ---: |
| East | 89.9% | 17.3% | 91.05 | 27.03 |
| West after reversal | 90.4% | 43.6% | 97.41 | 52.12 |

The west share rose from 79.5% in the first quarter after the reversal to 92.6% in the last. Counts refer to the destination of completed deliveries. A trip crossing the change is counted in the interval of delivery. These are controlled foraging results on one geography. They do not establish a general intelligence score or predict whole-world growth.

`tests/minds.test.ts` covers reversal, blocked destinations, cargo continuity, social transmission with an isolated control, occupancy, field work and animal memory. The techniques and goals are finite. The model does not create arbitrary new actions, household relationships, or a full cognitive history for every inhabitant.
