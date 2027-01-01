# Decisions for Phase 0

1. Use strict TypeScript, Vite and a module worker. Determinism and browser portability currently matter more than a second implementation language. A future worker backend must preserve test fixtures and serialization.
2. Use modular Three.js and original GLSL for the first renderer. Its mesh buffers, instancing and shader hooks support a single testable WebGL 2 path. A WebGPU port would require compatible shader and material work and comparison on hardware. Check WebGL 2 directly, regardless of device model.
3. Use a small DOM interface with local Lucide icons, Manrope and Space Grotesk. Avoid a second rendering framework for controls refreshed a few times a second.
4. The default seed is 7421. Candidate renders also included 113 and 1947. Aurelia has a legible dominant peak, winding outlet and open foreground ranges. The landform generator shares constraints across seeds.
5. Use IndexedDB and portable JSON. Local browser storage is subject to eviction. Use content-hashed assets, a fresh HTML entry point and no service worker. Refresh discovers new assets without touching worlds.
6. Deployment is limited to the public Genesis repository on GitHub Pages. Standard Linux GitHub-hosted runners validate PRs. Main builds a short-lived artifact for the Pages environment. No external runtime calls, paid dependencies, analytics, Cloudflare or remote simulation.
