# Working on Genesis

Current phase is **0, foundational engine and technical feasibility**. Read docs/PHASE_0_STATUS.md, docs/KNOWN_LIMITATIONS.md and the relevant design notes before changing systems. Do not start Phase 1 without the owner's direction.

Genesis is a mobile-first autonomous world simulator. The world should develop while an observer watches or looks away. Over the long term, geography, ecosystems, inheritance, knowledge and institutions should permit independent civilisations, industry and spaceflight. Never script a winner, assume humans or guarantee progress. Use original procedural assets and designs. Preserve existing systems, saves, history and behaviour unless a measured problem justifies a change. Never invent events, telemetry, progress, dashboard data or population floors.

Keep operation free. Use browser computation, local resources, IndexedDB, the public Genesis repository, free standard GitHub runners and GitHub Pages only. No paid services, subscriptions, advertising, analytics, external runtime APIs, billing changes or unrelated repository or Cloudflare work. Treat mobile-only workflows as first-class. The owner should never need local build tools.

- Strict TypeScript. Keep simulation and terrain independent of the DOM, camera and rendering engine. Use fixed ticks, deterministic random streams, stable IDs and explicit versioned serialization. Never couple biological accuracy to FPS. Bound worker debt, storage and diagnostic buffers.
- Keep rendering disposable. Prefer instancing, culling, reusable buffers, asset generation and measured LOD. Aim for sustained 60 fps and a demanding-scene floor of 30 on the Galaxy S26 Ultra. Obtain actual device reports before claiming these targets. Test touch and safe areas on narrow landscapes and portrait.
- Pin dependencies and commit package-lock.json. Run npm ci, npm run check, npm run lint, npm test, npm run build and npm run smoke. Run npm run survey after ecological changes. Inspect real screenshots for visual work. Separate device measurements, browser emulation and software rendering in reports.
- Keep tests and documentation current. Record changes to save versions, simulation units and deterministic rules. Update the status checklist and limitations honestly.
- Work on branches with pull requests into main. Do not overwrite unrelated files or bypass protections. Only validated main deploys to the /Genesis/ subpath. Check Pages and Actions results. Keep long benchmarks and large captures out of routine CI.
