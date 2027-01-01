# Phase 2 graphics

For Phase 4 use [the rendering guide](REBIRTH_RENDERING.md) and [matched captures](https://lee-rhaan.github.io/Genesis/rebirth/). Materials, district silhouettes, local workers and underwater framing changed. The terrain height contract remains compatible with earlier worlds.

Retain Three.js, WebGL 2, the Selene map and the original Aurelia terrain. New geometry includes stepped temples, masonry towers, industrial stacks, observatory domes, launchpads, sails, flight silhouettes and working roles with headwear and proportion variation. Visible labour uses cached paths to entrances. Body stride is tied to walk distance. Activity pauses and contact shadows reduce apparent floating. Some poses, shadows and obstruction cases remain approximate. Maritime and airborne shipments use simulated path indices. The underwater view adds depth haze, moving highlights, procedural flora and animated instanced schools. Orbital relays correspond to actual counts and night emission uses powered plot locations. See [visual review](VISUAL_VALIDATION.md).

Terrain draw indices now skip whole off-camera tiles. Both regional grid sizes divide into 36-metre tiles. Height extrema define conservative bounds and adjacent tiles share their edge vertices. Keep this divisibility or add explicit partial-tile handling when introducing other region sizes.

## Earlier development record

The following measurements and scope notes document preceding releases. The Phase 2 record above supersedes older version and feature limits.

The application requests WebGL 2 and reports a startup error when unavailable. Three.js supplies the camera, buffers, material lighting, shadow map and draw submission. Original GLSL produces the sky, sun, moon, stars, wind, terrain grain, ripples, water attenuation, near-shore foam and a view-dependent sun highlight. The water uses depth samples, approximate normals and a Fresnel term. It has no reflection camera, refraction pass or fluid solver. The inclined river uses a freshwater colour, lower normal amplitude and downstream texture motion within the same shader.

Island constructs seeded, warped elevation fields with ridged peaks, moisture and slope, a freshwater basin and an outlet sloping to the sea. Regional height queries interpolate the same triangles used at close range. The terrain mesh blends colours, generated grain and height-dependent rock streaks. Distant geometry uses a three-metre stride with finer geometry near the camera and stitched edges. Aerial views can diverge slightly from the one-metre contact surface.

Original tapered sweeps form branches, rocks, crowns, plants, horns, tails and animal bodies. Instanced vegetation uses moisture, elevation and slope. Near plants move with vertex wind. Distant tree silhouettes are rendered to local canvas textures by branch and canopy algorithms. Trees and bushes darken ground samples. Close camera rays suppress likely occluders. These choices trade exact shadowing, parallax and perfectly smooth transitions for a smaller draw budget.

Creatures use lofted elliptical sections and indexed vertex deformation. Locomotion drives stride phases, individual offsets, vertical lift, body motion and neck and tail displacement. The body samples the fore and hind slope and feet query their own ground height. Selected individuals retain higher geometry density. A second detail level reduces tessellation and animation updates. Beyond 70 metres, two instanced silhouettes represent the population. Behaviour continues independently. Inspect walking, grazing, joints and foliage occlusion on a phone before judging quality.

The orbital logo is original SVG. Inkscape rasterized its two installation icons. Fonts and Lucide icons are packaged with the build. No remote textures, models, sky panoramas or generative media are used.

## Living Planet

The orbit shader intersects a sphere per pixel with a shared height and colour atlas, animated clouds, directional diffuse light, an ocean lobe, atmospheric rim and procedural stars. Ground views use the original Three.js WebGL 2 renderer. Terrain material variation now combines a generated three-channel texture with slope normals, stratified rock and multi-scale grit. The sunny horizon and distance haze use a warmer gradient. The ocean shader attenuates wave detail in the distance. It separates depth and freshwater flow attributes, bounds the offshore depth and avoids the old per-pixel white noise sparkle. A three-metre water grid avoids the old allocation of nine vertices per used sample. Reflections remain an approximation.

Tree distribution uses moisture, heat and patch noise. Near geometry includes irregular foliage, palms and paired fractured boulders. Grass reacts to grazing and gathering. Clearing tests remove vegetation from active sites. Mesh instancing, buffered frustum checks and distant canopy cards limit geometry. Existing quadrupeds have additional swept neck and face detail. The shared villager mesh uses a tunic, swept limbs, hair and facial geometry. Shader gait and leaning vary by task, with visible packs, work gestures and stationary poses. Buildings use original timber ribs, stone foundations, tapered walls, tiered roofs, entrances, fields and fences. Paths grow with work visits. Night warmth comes from fire sprites and doorway glows after fire is learned. These effects do not model indirect illumination.

Lens switches representations at orbital distance. The documentary camera mixes community events, population centres, wildlife, cargo, regional landscapes and orbit. The captions refer to recorded events and measured counts. Pan interrupts direction. Frustum checks and tree suppression help sight lines but cannot ensure clear shots.
