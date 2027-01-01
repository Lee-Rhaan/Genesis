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
