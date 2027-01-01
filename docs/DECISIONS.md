# Decisions for Phase 0

1. Use strict TypeScript, Vite and a module worker. Determinism and browser portability currently matter more than a second implementation language. A future worker backend must preserve test fixtures and serialization.
2. Use modular Three.js and original GLSL for the first renderer. Its mesh buffers, instancing and shader hooks support a single testable WebGL 2 path. A WebGPU port would require compatible shader and material work and comparison on hardware. Check WebGL 2 directly, regardless of device model.
3. Use a small DOM interface with local Lucide icons, Manrope and Space Grotesk. Avoid a second rendering framework for controls refreshed a few times a second.
4. The default seed is 7421. Candidate renders also included 113 and 1947. Aurelia has a legible dominant peak, winding outlet and open foreground ranges. The landform generator shares constraints across seeds.
5. Use IndexedDB and portable JSON. Local browser storage is subject to eviction. Use content-hashed assets, a fresh HTML entry point and no service worker. Refresh discovers new assets without touching worlds.
6. Deployment is limited to the public Genesis repository on GitHub Pages. Standard Linux GitHub-hosted runners validate PRs. Main builds a short-lived artifact for the Pages environment. No external runtime calls, paid dependencies, analytics, Cloudflare or remote simulation.

## Phase 1

1. Keep Three.js, the pinned toolchain, WebGL 2, local procedural assets, IndexedDB, the public Pages workflow and the independent portable build. No service or account is needed at runtime.
2. Use Selene as the Living Planet preset with seed 7421. Keep the numeric seed and generation configuration separate. Classic Aurelia under the same seed preserves the earlier map. Explicitly distinguish seeded founders from evolutionary emergence.
3. Use a real projected terrain atlas plus a perspective regional scene. Geometry is loaded once for this bounded atlas. It supports a much cheaper orbit view. Global spherical ground tiles and continuous cross-scale terrain remain future experiments.
4. Keep individuals for wildlife and aggregate cohorts for intelligent populations. Only the worker can change counts. Representatives are visual samples. Use a separate civic RNG so changes to graphics never influence demography.
5. Migrate v1 on read. Store complete v2 state, preserving previous slots and the recovery mechanism. Transfer changing simulation data selectively, using the same indices as the worker. Verify reconstructed snapshots against complete headless state.

6. Deploy the tested Vite artifact through GitHub Actions. The repository also runs branch publishing. On merge 6e206bc the branch publish completed one second later and served raw HTML requesting /src/main.ts. Re-running the compiled publish restored the app. Wait for any concurrent branch build on this revision and verify the public HTML against the artifact. GitHub Actions as sole source is preferred if repository settings permit.

## Phase 2

- Protect each v1 or v2 world by key, seed and tick before conversion. Preserve the original even after loading the upgraded state.
- Suspend drawing when hidden and calculate missing progression using an absolute tick target on return. An exclusive Web Lock prevents competing writers. Keep pending worker snapshots outside the rotating autosave and finish both records transactionally.
- Use sampled time blocks for long journeys. Quantise war rounds, discoveries and migration to the block boundary. Record iteration schedules for reproducible tests. See [time resolution](DEEP_TIME.md).
- Count named figures inside the demographic ledger. Use regional population genetics for new airborne and aquatic families. Both choices preserve headcounts across changes in camera distance.
- Keep the existing renderer. Use instancing, conservative tile bounds, dynamic resolution and route caching. Device tests and more diverse histories should drive subsequent work.
