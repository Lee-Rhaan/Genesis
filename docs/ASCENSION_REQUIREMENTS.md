# Ascension contract

The owner authorised Phase 5 and the replacement of inadequate systems. The full scope remains active in [the register](../implementation/ascension-requirements.json), [status by subsystem](ASCENSION_STATUS.md) and [all outstanding items](ASCENSION_REMAINING.md). The [validation guide](ASCENSION_VALIDATION.md) records attempted tests, limits and the next implementation action. Earlier acceptance records stay in place.

## Reading a leaf

Each line under `implementation/*.txt` carries its original section number and ordered leaves. The four files together cover sections 01–46. Append to a section. Never reorder or reuse identifiers. For instance A13-002 is Immortality, A13-003 is Invulnerability, A35-025 is The Giant and A42-038 is the millennium test. A gameplay implementation, an integrated test and a visual deliverable have distinct evidence obligations. If an omission is discovered, append its leaf and the corresponding JSON object even when the correction increases the outstanding total.

Each record gives a player expectation, dependencies, intended integration modules, behavioural and presentation criteria, touch access, persistence, test and implementation anchors, media paths and the remaining work. An empty evidence list makes no claim. A partial row may cite a file that covers just part of the requirement. Assets in the gallery come from the browser. Replay clips are successive samples of the production simulation and renderer taken with a development camera.

Status | Meaning
---|---
Not started | No usable implementation for the requested requirement was identified.
In progress | The recorded scope includes an implementation or audit gap.
Implemented, unverified | A working path was identified but some checks or captures remain.
Verified | Evidence was reviewed for this particular leaf. Related requirements remain independent.
Requires physical-device validation | An acceptance decision needs a real device.
Blocked with a specific technical reason | The remaining field identifies the external obstacle.

`npm run ascension:status` prints totals, a subsystem matrix and every outstanding name. Append `-- --write` to regenerate the two Markdown reports. The outstanding total includes all nonverified rows. The unverified subtotal includes device checks. Run `npm run ascension:contract` to exercise the actual commands on damaged temporary copies. It checks missing tests and sources, missing images, a removed ID and the incomplete gate.

`npm run ascension:verify` validates the authored inventory, identifiers, source and test anchors, file signatures, remainders and evidence requirements. It must exit nonzero on any open item, including unknown device performance. Once all records pass, it runs the normal checks, build, smoke test and independent gallery test. No text search can establish a player experience. Before changing a status, run the cited test on the candidate revision and inspect the matching game output and any failure path. Never promote a feature based only on the gate's structural checks.

## Design research

Two relevant public references were the [Dwarf Fortress feature overview](https://www.bay12games.com/dwarves/features.html) and [RimWorld overview](https://rimworldgame.com/). Persistent relationships can give an ordinary place enduring significance. People also need differing reactions to the same incident. Here, an identifiable household can revisit a hillside after a death. A second experiment can give the same scene a supernatural outcome. Local testimony can diverge without granting universal knowledge or automatically creating a religion. The art, rules and interface are original. The remaining named genre comparisons stay open in section 03.
