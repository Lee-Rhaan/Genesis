# Phase 2 visual review

For the current build see [Rebirth evidence](REBIRTH_VALIDATION.md) and [the standalone gallery](https://lee-rhaan.github.io/Genesis/rebirth/). Earlier phase images remain in /Genesis/review/.

## Matched cameras

[Before and after](validation/phase2-comparison.jpg) shows Selene on d3c7361 at left, then the Phase 2 renderer at right. [Additional gameplay](validation/phase2-scenes.jpg) covers scenes added in this release. All are browser captures from Three.js. The comparison uses the same seed 7421, 1024 × 576 viewport, 85% resolution, 0.68 range, 0.82 trees and 0.74 grass. No shadow maps or antialiasing in these captures. The browser used WebGL 2 through Linux Chromium with SwiftShader. The controls were also examined at 844 × 390. Text remains at viewport resolution. This offers software rendering evidence only.

The founding band uses the first society, distance 17, pitch 0.31, yaw 0.48 and hour 10 at tick zero. The camp uses the third society, distance 22, pitch 0.55, yaw 0.38 and hour 14 after 720 ticks of independent execution. The farm uses the third society at tick 12,600 with the same angles and hour at distance 35, using a migrated save for the newer build. Clock labels can differ from sky time because the test selects a lighting hour. Controlled frames freeze simulation and explicitly move the camera or advance the animation clock. See [capture procedure](TESTING.md). Tests do not seed achievements through the renderer.

## Review notes

- Compared orbit, regional mountain and water views, early gathering, camp, developing village and farm. Core terrain and water styling remain largely unchanged. In early crowds, the old concentric formation gave way to paths and job pauses. Character proportions, clothing and grounded shadows vary. The new route system can omit a representative with no safe path. It does not solve crowd collision.
- Two frames of a close citizen shot use a 0.65 motion-clock interval. A dive uses a second frame 1.2 units later. This tests animation changes under controlled inputs. It cannot establish sustained movement quality or foot locking. Feet and equipment can clip, and school members can overlap each other and the camera.
- Reviewed the visual progression using generated histories at a conflict, an unfinished temple, a maritime route, a mature town, powered night lighting and orbital relays. Construction uses scaled forms. The denser towns still repeat buildings. Engagements are symbolic. Inspecting the coastal route does not establish that every vessel avoids every beach at all scales.
- Reviewed mobile navigation, society and leadership, patron controls, information layers, research, orbital status, evolution, intelligence, history, jump setup and settings. The side panel scrolls in short landscapes. Long lists of succession records can still overwhelm the event mix.
- Further checks need a real phone, sustained gestures, shadows enabled, motion at real device frame rates and long sessions. No dedicated close review of hunters, individual farming tools, cargo delivery, aircraft in motion, distinct clan ceremonies, interstellar travel or unsupported architecture. There is no dedicated hunter simulation, ceremonial system or interstellar travel in this build.

# Living Planet visual review

## Capture method

The baseline was the deployed Aurelia site and main revision 873f0c4 before the rendering changes. For the camera pairs below, both builds ran locally in Chromium 156 on Linux with WebGL 2 through ANGLE SwiftShader. The viewport was 1024 × 576, seed 7421, resolution 0.85, range 0.68, vegetation 0.82 and grass 0.74, with shadows and antialiasing disabled. Both cameras sampled the same start state and 09:00 lighting except the coast at sunset, which used hour 17.68. These are rendered frames. The montages resize them for review. The camera and lighting controls are development-only. A lighting override changes the sky without advancing the saved date in the HUD.

See [the test instructions](TESTING.md) for the headless survey and capture sequence. The Phase 0 script at the baseline revision is scripts/visual.mjs. The new script is scripts/planet.mjs. For touch layout checks the emulated landscape sizes included 740 × 360, 844 × 390 and 915 × 412. Also checked a 390 × 844 portrait viewport. None of these measure phone performance.

## Matched Classic Aurelia

Left is the earlier frame and right is the Phase 1 frame. Rows show the overview, forest, beach and sunset. The old island keeps its elevation field so existing animals, water and saved coordinates still agree. Its highest peak therefore retains its sharp profile. The new regions use a different elevation function.

![Matched overview, forest, shore and sunset](validation/classic.jpg)

The new sea shows less white noise in the overview and sunset. Deep channels lose the long bands of turquoise. Rock, foliage and sand have more local variation, with a harder margin where the forest gives way to stone. The close Ridgehorn and Duskfang checks also showed clearer face and neck shapes. Repeated crown shapes and abrupt changes between nearby geometry and distant cards are still visible. Wave normals and the narrow foam band remain approximations.

## Selene

Read across each row. The captures show the home globe, continental descent, river, founders, camp, cultivated town, influence layer, evening, civilisation inspection and World Intelligence. Settlements come from the history survey. The camp, developing village and later fields were inspected at ticks 720, 1,800 and 12,600 for the same group. These times are sample points, not construction triggers.

![Selene in the running game](validation/planet.jpg)

| Views inspected | Findings |
| --- | --- |
| Home, interactive orbit and continent | Land, coast, group markers and clouds remain identifiable on the sphere. The descent changes projection. Small islets can terminate at region boundaries. |
| Mountain, sea, river, forest and ground-level grassland | Broader snow lines, dry clearings and winding channels differentiate the regions. Steep faces still stretch some detail. Tree trunks and foreground vegetation can obscure close subjects. |
| Wildlife, founders and a single villager | Legs, clothing and packs are visible at close range. Villager silhouettes remain similar. The walking figures represent labour cohorts. A still image cannot verify foot locking or animation quality. |
| Camp, growing village, farms, influence, sunset and night | Roofs, paths, crops and door glows make later occupation visible. Directional light gives way to local warmth. Dark areas and occasional path overlap still need review on a phone. |
| Intelligence, timeline, chronicle, inspection and landscape UI | Panels scroll independently and conflicting controls move or hide. Compact landscape exposed a clock collision. The clock now drops secondary information and shifts left when a panel opens. Reviewing a new seed exposed a duplicate HTML ID that selected Classic. The world selector now has a distinct ID and smoke assertions. |

The final acceptance checks are sustained frame pacing, thermal behaviour, touch accuracy and visual quality on the physical S26 Ultra in both target browsers. See [performance evidence](PERFORMANCE.md) and [remaining issues](KNOWN_LIMITATIONS.md).
