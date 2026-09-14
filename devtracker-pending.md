# Asciiam - Development Notes and Workflow Instructions

## **Tasklist**

Product direction: **Asciiam is a programmable ASCII graphics and animation engine.**
Support browser graphics through WebGPU, WebGL2, and Canvas 2D, plus headless text/ANSI
output. Prioritize reliable timing and lifecycle, expressive customization, measured
performance, and maintainable contracts. Background animation is one use case among many.

Implementation handoff (2026-09-14): start with the **Programmable Engine Roadmap** below.
Its AA-01 through AA-08 epics take precedence over additional animation modes and audio
features in older sections. Existing completed items are historical evidence, not proof
that every newly identified edge case is fixed. The September 14–15 implementation landed
the first correctness fixes and narrowed remaining acceptance gaps below.

## **REPO INSTRUCTIONS**

**TASKS:** Work through task items in the **`devtracker-pending.md`** file. If a task is not in its proper category, move it to the correct section. If a task item is incomplete, relies on a temporary workaround rather than best practices, or represents a simple implementation instead of the ideal advanced method, add an inline comment block starting with `> **After Thought:**` or `> **Note!**` detailing alternatives, potential issues, or future design considerations.

**SKILL HARNESS:** Refer to the `fluent-ui-v1` skill for all UI/UX tasks. Refer to the `phellams-aa` skill for PowerShell automation, TUI design, and C# compilation tasks. Refer to the `phellams-htpine` skill for HTMX and Alpine.js dashboard development. Refer to the `context-source/` directory for extended project knowledge and architectural lessons learned.

**VERSIONING:** Refer to the `fluent-ui-v1` versioning strategy for SemVer tags and releases. **Git Workflow:** The build version can only be incremented by `major`, `minor`, or `patch` levels; otherwise, the validation process will fail.

**CHANGELOG:** Keep an active `CHANGELOG.md` file referring to `fluent-ui-v1` standards.

**CONTEXT DIRECTORY:** Use the `context-source/` folder to store AI-related PDRs, context files, and lessons learned. Maintain `extended-knowledge-lessons-learned-building-powershell-asciiam.md` as the active log of project insights, which will be compiled into the v1 knowledge base for future runs.

**DEV ENVIRONMENT AUTOMATION (`devt`):** Use the integrated `devt` utility module located at [tools/devt](file:///mnt/g/devspace/projects/web/_repo/staticcanvas/asciiam/tools/devt) to compile tasks, sync checkmarks/notes, generate changelogs, diff branches, and automate commit validation.

## **GIT WORKFLOW:**

**BRANCHES:** Create a new branch (e.g., `feat/`, `fix/`, etc.) from `develop` or spin up an agent worktree branch under `agent/`. Use descriptive names like `feat/component/icon-improve-hash`.

**MERGE REQUESTS:** Create a Draft Merge Request (MR) in GitLab targeting `develop`. Include details on the planned change, implementation strategy, and expected outcomes.

**LABELS & ASSIGNMENT:** Assign MRs and tasks to the user specified in the git configuration. Add appropriate workflow labels and delete the source branch after merging.

**BRANCH REMINDERS:** Run `git pull origin develop` before creating a new branch or worktree directory.

**OUTSTANDING COMMITS:** If a feature is complete, commit and push outstanding changes.

**_DIFFICULTY:_** 🔴 - `very-hard` | 🟠 - `moderate` | 🟡 - `easy` | 🟢 - `very-easy`
**_SCOPE:_** 💡 - `Concepts-skip-from-task-list-unless-asked` | 🌟 - `feature-appears-only-on-primary-tasks` | 🦀 - `bug-appears-only-on-primary-bug` | 🪲 - `bug-fixed-appears-only-on-primary-bugfix` | 🩹 - `fix-only-appears-on-primary-tasks`
**_COMPLETE:_** ⏳ - `pending/not-started` | 🌀 - `working-on` | ✔️ - `partially-complete` | ❓ - `working-but-with-issues` | ✅ - `complete`
**_PRIORITY:_** 0️⃣ 1️⃣ 2️⃣ 3️⃣ 4️⃣ 5️⃣ 6️⃣ 7️⃣ 8️⃣ 9️⃣ 🔟 - `priority-of-tasks`

> Tasks should follow this convention:
>
> - [ ] {{DIFFICULTY}} {{SCOPE}} {{COMPLETE}} {{PRIORITY}} **TASK CATEGORY** - Description
>   - [ ] {{DIFFICULTY}} {{SCOPE}} {{COMPLETE}} {{PRIORITY}} **_SUB-TASK CATEGORY_** - Description
>     > **_NOTE!_** - Note content

### Programmable Engine Roadmap (priority-1)

Read this section before implementation. Task IDs are stable; use them in completion
notes. Source locations are symbol names because line numbers will move. Keep runtime
changes small and reviewable; do not combine the initial bug fixes with a broad rewrite.
The ordered path is AA-01 → AA-02 → AA-03 → AA-04 → AA-05 → AA-06 → AA-07 → AA-08.
AA-06 measurement scaffolding and AA-08 documentation inventory may start earlier, but
release claims depend on the preceding correctness work. No runtime dependencies are
required by this roadmap; test-only tooling may be added with a documented purpose.

Baseline evidence (2026-09-14): all 168 Jest tests across 10 suites and ESLint passed.
A direct 120-tick, 60 Hz simulation of `_runFrame()` advanced 2.00 seconds with no cap,
0.98 seconds at `targetFPS: 30`, and 0.48 seconds at `targetFPS: 15`. A throwing first
instance in `_tickFrame()` prevented both the second instance and the next RAF request.
WebGPU async races and custom color loss were found by source inspection; reproduce
them with failing tests before claiming a confirmed fix. No real-device GPU benchmark
or visual-smoothness certification was performed during that review.

For every epic: check off children only when their acceptance criteria pass; record
commands, results, and remaining limitations in a `> **Solution Implemented:**` or
`> **Note!**` block. Keep unavailable hardware checks open. Run `./devt sync` before
compiling if pending contains newer notes; edit source and run `./devt compile` afterward.
Do not erase earlier task history or hand-edit generated `dist`/`public` artifacts.

- [ ] 🔴🦀1️⃣ **Renderer/AA-03** - Make asynchronous backend creation, switching, fallback, and disposal race-safe.
  > **Problem:** `WebGPUGlyphRenderer._initialize()` awaits adapter/device acquisition without destruction checks. Completion callbacks identify the active backend by its name rather than the exact renderer attempt. An old WebGPU rejection can therefore affect a newer WebGPU attempt.
  > **Entry points:** `src/renderers.js`: `WebGPUGlyphRenderer._initialize/destroy`; `src/asciiam.js`: constructor ready handlers, `setRenderer`, `_fallbackFromWebGPU`, `_replacePresentationCanvas`, `destroy`, layer model/image cleanup.
  - [x] 🔴🩹1️⃣ **Renderer/AA-03.1** - Give every renderer attempt an identity/generation. Success, failure, and device-loss callbacks may affect the instance only if that attempt is still current and the instance is alive. Invalidate the generation before switching or destroying. Check renderer destruction after each await; immediately dispose a device returned to an obsolete attempt.
  - [x] 🟠🩹1️⃣ **Renderer/AA-03.2** - Make initialization exception-safe: own each allocated device, buffer, texture, and context as soon as acquired, and release partial allocations on failure. Make repeated `destroy()` safe. Audit pending layer loads, abort controllers, timers, and retained media resources as well as instance-wide media; abort supported loads and invalidate all stale completions.
  - [x] 🟠🩹1️⃣ **Renderer/AA-03.3** - Keep fallback order WebGPU → WebGL2 → Canvas 2D and accurate requested/resolved diagnostics. Guarantee context-compatible canvas replacement and observer rebinding. Prevent any late callback from inserting/replacing a canvas, allocating resources, resizing, or emitting ready/change events after instance destruction. Document the existing application-owned canvas replacement/removal policy; do not silently change its compatibility contract.
  - [ ] 🔴🩹1️⃣ **Renderer/AA-03.4** - Use manually controlled promises to test destruction before adapter/device resolution; context/pipeline failure after device creation; WebGPU A → Canvas 2D → WebGPU B with A resolving/rejecting last; loss from old versus current devices; double destruction; and all-backends-unavailable behavior. Assert exact allocation/disposal counts, current renderer identity, observer targets, and no post-destroy DOM/event activity.
  > **Done when:** Deterministic lifecycle tests and real-browser mount/switch/unmount loops pass. Mocked device tests do not count as real WebGPU validation; record unsupported hardware separately under AA-06.
  > **Solution Implemented:** Renderer attempts now carry exact object/generation identity. Async WebGPU setup checks destruction after awaits, releases devices returned to stale attempts, contains partial initialization failure, unconfigures contexts, and supports repeat disposal. Switch/fallback/destroy invalidate stale callbacks before DOM or event effects. Mocked lifecycle tests pass; this host has no resolving WebGPU adapter, which remains recorded under AA-06.
  > **Solution Implemented:** AA-03.2 now invalidates superseded/destroyed layer image callbacks, aborts layer glTF fetches, clears their retained grids/mesh/media, and resamples a reused decoded image when sampling options change. Instance-wide image replacement/destroy detaches callbacks and settles obsolete `setImage()` promises; GIF fetches receive abort signals, and decoded bitmaps returned after cancellation/destroy are closed without restoring stale state. Font-ready, sequence-source, and model-progress callbacks check destroyed/current identity. An asynchronous layer-image sampling error restores shared options/media and reports a contained error. Full Jest (229 tests), strict types, lint, docs build, and Chromium/Firefox/WebKit Canvas 2D/scheduler smoke passed on 2026-09-15. Image elements themselves lack AbortSignal, so queued fetches may still finish at the browser network layer; callbacks and retained references are detached.
  > **Note!** AA-03.4 covers one pending device A that returns after Canvas 2D and ready WebGPU B: A is disposed exactly once, B identity/canvas/events remain unchanged. It still needs controlled pre-adapter destruction, context/pipeline failures, late A rejection, old/current loss, double-dispose, and all-backends-unavailable permutations with complete allocation/observer/DOM/event counts. The UI browser smoke exercises Canvas 2D and fallback authoring; it does not certify a real WebGPU device.

- [ ] 🔴🌟2️⃣ **Customization/AA-04** - Establish a typed, validated, and predictable customization contract.
  > **Goal:** A consumer can build a colored data field or custom visual effect with public APIs and useful editor types, without reaching into instance internals. Preserve current valid configurations.
  > **Entry points:** `src/asciiam.js`: `registerMode`, `_callCustom`, `_setCell`, `setOption`, `_normalizeLayers`, atlas character inventory; `src/asciiam.d.ts`; API/integration guides.
  - [ ] 🟠🩹2️⃣ **Customization/AA-04.1** - Preserve `color` from plain custom-cell results and the supported pooled-cell route. Define defaults for omitted opacity/intensity, null/empty-cell behavior, invalid color handling, and callback glyph inventory. Ensure a custom glyph is available in all relevant atlases through an explicit supported character inventory. Test red/blue adjacent cells and a cell with no color to detect pooled color leakage across frames, layers, and backends.
  - [x] 🟠🌟2️⃣ **Customization/AA-04.2** - Add named cell API/result interfaces, typed event payloads, typed layer option overrides, and `setOption<K extends keyof Options>(key: K, value: Options[K])`. Use the actual exported options type name. Keep registered custom mode names possible, and define an explicit extension-options route if needed; do not defeat known-key checking with an unrestricted catch-all overload. Add TypeScript compile fixtures proving valid examples compile and wrong numeric/enum/callback values fail.
  - [ ] 🟠🩹2️⃣ **Customization/AA-04.3** - Inventory constructor and setter normalization into one option-contract table: accepted values, defaults, bounds, runtime mutability, and cache invalidation. Normalize at update boundaries, not per cell. Cover NaN/Infinity, zero/negative geometry and FPS, empty charsets, bad mode callbacks, and invalid layer options. Specify which values clamp and which throw; failed updates must leave the prior valid state intact. Route renderer changes through `setRenderer()` rather than only mutating `opts.renderer`.
  - [ ] 🟠🌟2️⃣ **Customization/AA-04.4** - Add an atomic `setOptions(partial)` batch update using the same contract. Validate the whole update before mutation; rebuild each affected font/grid/atlas/media cache at most once. Document deterministic precedence for a batch combining `quality` and explicit overrides; explicit values win. Keep existing `setOption` behavior compatible for valid inputs and reflect both APIs in types/examples.
  > **Done when:** Public custom heatmap example works without private fields, browser/headless colors agree where supported, invalid batches do not partially apply, and type fixtures/Jest/lint pass. Document pooled callback objects as borrowed values that callers must not retain or mutate asynchronously.
  > **Solution Implemented:** Custom callbacks preserve cell color and clear pooled color between cells; omitted values and borrowed-object rules are documented. Named cell/event/plugin interfaces, typed layers, and generic `setOption` ship with strict compile fixtures. Update-boundary validation now covers key geometry, FPS, charset types, and layer overrides; `architecture/option-contract.md` records the implemented subset. `setOptions()` validates the batch first, applies quality before explicit overrides, routes renderer changes, and coalesces font/grid work.
  > **Note!** AA-04.1 needs a real-browser colored heatmap parity check across supported backends/layers and a documented custom-glyph inventory rule. AA-04.3 needs a complete constructor/update table and validation for remaining typed enums/objects. AA-04.4 needs proof that media/atlas invalidations occur no more than once for a valid batch and that later side-effect errors do not leave partial state; current atomic guarantee covers validation failures only.

- [ ] 🔴🩹2️⃣ **Architecture/AA-05** - Split responsibilities behind stable internal contracts without changing output.
  > **Problem:** `src/asciiam.js` was 8,086 lines at review and mixes presentation, simulation, media, composition, timelines, and diagnostics. Moving files alone does not resolve shared-state coupling.
  > **Dependencies:** Land AA-01–AA-04 behavior tests first. Read `architecture/runtime.md`, `architecture/webgpu-feasibility.md`, and `architecture/plugin-architecture.md`; proposals in those documents are not proof of implementation.
  - [x] 🟠🩹2️⃣ **Architecture/AA-05.1** - Write an ownership table for the clock, scene/layers, media resources, glyph atlas, cell buffers, and backend. Define a backend contract for initialize/resize/atlas/frame submission/capabilities/dispose. GPU backends must not own animation time, media playback, or sequence progression. Represent bulk cells with reusable buffers; do not allocate an object per cell to satisfy an interface sketch.
  - [ ] 🔴🩹2️⃣ **Architecture/AA-05.2** - Extract renderer implementations first, then scheduling/timeline and composition/media responsibilities in separate behavior-preserving changes. Keep the public `asciiam` facade and exports stable. Avoid circular imports and access from backends into arbitrary facade fields; make state dependencies explicit. Retain `mesh.js`/`gltf.js` as focused modules and headless importability without browser globals.
  - [ ] 🟠🩹2️⃣ **Architecture/AA-05.3** - Inventory backend parity for glyph color/alpha, gradients, trails, layer opacity/blend modes, mesh/chart glyphs, morphs, and snapshot export. Unsupported operations need a documented capability/fallback decision, not silent approximation. Test deterministic frame/cell output before and after extraction; use tolerances for font rasterization in browser pixel checks.
  > **Done when:** Ownership and dependencies are documented; all existing public APIs and SSR imports remain usable; Jest/lint/build/package smoke checks pass after each extraction; bundle size and CPU benchmark deltas are recorded. Stop and investigate unexplained regressions rather than accepting them as refactor overhead.
  > **Solution Implemented:** `architecture/runtime.md` records clock/resource/backend ownership and a proposed stable backend contract. WebGL2 and WebGPU presentation code was extracted first to `src/renderers.js`; the facade retains simulation, composition, media, fallback, and public exports without a circular dependency. `architecture/backend-parity.md` inventories behavior. ESM, CommonJS, UMD, headless, Jest, lint, build, docs, dry-run package, and browser smoke pass. Extraction-only bundle output moved from 305.44 kB/87.92 kB gzip to 305.18 kB/87.96 kB gzip (noise-level -0.26 kB raw/+0.04 kB gzip).
  > **Note!** AA-05.2 remains open for separate scheduling/timeline and composition/media extractions with explicit backend dependencies, not merely file movement. AA-05.3 remains open for deterministic pre/post cell fixtures and browser pixel-tolerance parity across all inventory rows, especially real WebGPU.

- [ ] 🔴🌟2️⃣ **Performance/AA-06** - Establish reproducible browser performance and backend release gates.
  > **Problem:** `scripts/benchmark-renderer.js` uses no-op Canvas methods. It measures JavaScript evaluation cost, not actual drawing throughput, GPU cost, smoothness, memory, or thermal behavior. AA-06 owns the unfinished measurement portion of the older WebGPU prototype task; do not implement a second backend.
  - [x] 🟠🌟2️⃣ **Performance/AA-06.1** - Retain existing CPU microbenchmarks with explicit labels. Add a real-browser benchmark page/runner for forced Canvas 2D/WebGL2/WebGPU and auto fallback; record actual resolved backend so a fallback cannot masquerade as a WebGPU result. Use deterministic scenes, warmup, fixed viewport/DPR/quality, and repeated runs.
  - [ ] 🟠🌟2️⃣ **Performance/AA-06.2** - Cover dense procedural, sparse particles, image/GIF, bounded mesh, chart, and three-layer scenes at 1280×720 and 1920×1080, DPR 1/2, and 1/4 instances. Record frame-interval p50/p95/p99, presented FPS, CPU update/submission cost, logical cells, resource counts/memory where observable, and bundle size. GPU timing is optional and must be labeled unavailable when unsupported; never equate command submission time with GPU execution time.
  - [ ] 🟠🌟2️⃣ **Performance/AA-06.3** - Add Chromium/Firefox/WebKit correctness runs for nonempty expected output, resize, reduced motion, visibility resume, context loss, switching, and mount/unmount. Run WebGPU cases only where a real adapter exists and list skips explicitly. Gather at least one integrated-GPU desktop and one mobile-device report before broad cross-device performance claims. Record OS/browser/device/power mode and raw results in a dated architecture report.
  - [ ] 🟠🩹2️⃣ **Performance/AA-06.4** - Establish per-scene reference budgets after the first measured baseline: include a selected 60 FPS reference scene with p95 presented intervals near the measured display cadence, CPU budget leaving browser headroom, and no monotonic resource growth after 100 mount/unmount cycles. Investigate repeatable >10% regressions against the same hardware baseline; do not make noisy shared-CI timing a universal hard failure. Audit adaptive quality against actual presentation pressure and preserve explicit user limits/FPS caps.
  > **Done when:** Reproducible commands and raw evidence accompany a backend capability/performance matrix. Report any unmet budget honestly. Keep hardware-dependent children open when unavailable; additional mocked tests cannot close them. Do not promise that WebGPU is always fastest or claim all simulation runs on the GPU.
  > **Note!** `scripts/benchmark-browser.js` completes AA-06.1 and defines a real-context matrix with warm-up/repeats, requested/resolved backends, fallback, frame percentiles, presented FPS, rolling CPU diagnostics, cell counts, observable heap, bundle size, and explicit GPU-timing limits. The dated runner-validation sample records Canvas 2D at 60.08 FPS and headless software/virtual WebGL2 at 11.34 FPS; WebGPU correctly recorded fallback. AA-06.2 still lacks a GIF scene, resource counts, and the full repeated matrix. Integrated-GPU desktop, physical mobile, thermal, correctness scenarios, and reference budgets remain open under AA-06.3–AA-06.4.

- [ ] 🔴🌟3️⃣ **Extensions/AA-07** - Prove multipurpose use cases through a small, disposable data/mode boundary.
  > **Goal:** Support data-driven visuals without embedding media permissions, networking, or audio playback in the core. This epic refines the existing audio/plugin backlog; it does not authorize a plugin marketplace or arbitrary plugin loader.
  > **Dependencies:** AA-02 failure containment, AA-04 custom contract, and AA-05 ownership boundaries. `architecture/plugin-architecture.md` remains a proposal; finalize the version-1 mode/data subset before exposing it. Toolbar and custom renderer plugins remain deferred.
  - [ ] 🟠🌟3️⃣ **Extensions/AA-07.1** - Document a versioned mode/data extension contract with per-instance setup/update/dispose, declared option schema, duplicate-name policy, unregister behavior, and failure handling. Keep `registerMode()` compatible. Setup/dispose execute once per owned lifetime; expensive data acquisition/analysis executes once per update or frame, never once per cell. Capabilities describe API exposure, not a security sandbox for ordinary JavaScript.
  - [ ] 🟠🌟3️⃣ **Extensions/AA-07.2** - Implement only the approved mode/data subset with lifecycle/type tests: registration conflicts, invalid version, throwing setup/update/dispose, two independent instances, stale async data, and teardown. Use reusable application-provided numeric arrays for data fields and a clear ownership/snapshot rule so asynchronous producers cannot mutate a frame halfway through rendering.
  - [ ] 🟠🌟3️⃣ **Extensions/AA-07.3** - Add maintained examples for a colored telemetry/heatmap field, application-owned audio-reactive visualization, layered branded transition, and headless ANSI frame export. Use synthetic data by default. Audio activation requires a user gesture in the example; the example owns its AudioContext, optional microphone permission, playback, and cleanup. The core must import and operate without audio/browser globals in headless usage.
  - [ ] 🟠🌟3️⃣ **Extensions/AA-07.4** - Give each example a public-API code sample, teardown path, data-size bounds, reduced-motion behavior, and performance notes. Data-bearing browser examples must provide accessible DOM text/table equivalents owned by the application; decorative canvas accessibility alone is insufficient for charts or telemetry. Test mounting, updates, and removal without leaked timers/listeners/media tracks.
  > **Done when:** These examples demonstrate reuse of one engine and its public contracts, with no private-field dependence or duplicated animation loop. Existing mode/sequence APIs keep working; optional integrations add no mandatory runtime dependency.
  > **Solution Implemented:** API-v1 currently exposes process-wide, disposable mode registration plus instance-owned `setData()` snapshots. Version/capability/conflict/setup/teardown failures and independent instance data are tested. The programmable graphics guide sketches telemetry, user-gesture audio, branded layer, and headless ANSI recipes with teardown, reduced-motion, accessibility, and performance guidance. No runtime dependency or browser global was added to headless use.
  > **Note!** AA-07.1/7.2 remain open because the stated per-instance setup/update/dispose and declared option schema are not implemented, and stale async/lifecycle permutations are not fully tested. AA-07.3/7.4 require runnable maintained examples with complete application functions and mount/update/unmount leak checks; current recipe snippets are illustrative, not validated end-to-end.

- [ ] 🟠🩹2️⃣ **Product/AA-08** - Align product documentation, configuration authoring, and distribution with the engine direction.
  > **Direction adopted in this handoff:** README purpose and package description now call Asciiam a programmable ASCII graphics and animation engine. This is positioning, not a claim that AA-01–AA-07 are complete.
  - [x] 🟡🩹2️⃣ **Product/AA-08.1** - Inventory authored homepage/About/metadata/branding text and architecture diagrams. Apply the new description consistently while retaining background-animation examples as one category. Separate shipped features, proposed APIs, and measured capabilities. Resolve conflicting WebGPU default statements against actual runtime behavior; retain documented measurement limitations.
  - [x] 🟠🩹2️⃣ **Product/AA-08.2** - Audit release identity across `package.json`, README, `jsr.jsonc`, changelogs, generated docs data, and utility labels. Package version was 0.26.0 and root JSR config said 1.0.0 at review; determine actual build/publish sources before changing them. Generate derived labels where possible, add consistency coverage, and do not invent a version bump or rewrite historical releases to hide drift.
  - [ ] 🟠🌟2️⃣ **Product/AA-08.3** - Use the AA-04 option contract to audit authoring, persistence, JSON import/export, and code generation. Verify a layered custom/data composition round-trips all supported serializable values; executable callbacks stay in code and must not be evaluated from imported JSON. Address chart label/legend scaling with small/large grids and quality changes; coordinate with existing chart tasks instead of duplicating them. Apply the repository UI skill when changing the actual UI.
  - [x] 🟠🩹2️⃣ **Product/AA-08.4** - Document a concise integration guide with constructor/start/stop/destroy ownership, backend capability/fallback behavior, typed batch updates, custom glyph/color rules, and one example per use-case category. Generate distributions/site through existing scripts, inspect package contents, and smoke-test ESM/CommonJS/UMD plus headless import. Record commands and unavailable checks; publishing/tagging is a separate release action.
  > **Done when:** Source docs, generated site, package exports, and examples agree on supported behavior and version provenance; full tests/lint/build/docs build and browser checks pass. Close the overall roadmap only after correctness gates and required device evidence are satisfied.
  > **Solution Implemented:** Authored homepage/site/package wording now uses “a programmable ASCII graphics and animation engine” and separates shipped behavior from hardware limits. JSR's staged manifest was corrected from 1.0.0 to package version 0.26.0 with consistency coverage. JSON remains data-only, FPS Auto now serializes as validated `null`, callback/data examples stay in code, and chart gutters/legends scale with logical grids. The integration/API/recipe docs, generated site, package contents, ESM/CommonJS/UMD/headless smoke, full Jest suite, strict types, lint, build, and Chromium/Firefox/WebKit checks pass.
  > **Note!** The Web Utility now strips executable callback keys from imported JSON and serializes public `getLayers()` fields rather than private normalized media state; a two-layer query/config/code-generation regression passes. AA-08.3 remains open until a layered data composition with live snapshots has a full persistence/import/export round trip and chart label/legend visual checks at both tiny and large grids after quality/resolution changes. Publishing and tagging remain separate release actions.

### **Critical Path (priority-1)**

The older feature requests below remain valid backlog. New animation modes and audio
expansion follow AA-01–AA-06; audio work is consolidated under AA-07 and chart label
scaling under AA-08.3. Do not let their historical priority heading bypass reliability.

- [ ] Additional animation types and sequences.
  - [ ] Flame reveal (from left, right, center, bottom, top).
  - [ ] Raindrops.
  - [ ] Walk-by scrolling: right to left, left to right, bottom to top, top to bottom.
  - [ ] Survey ASCII animation styles seen in Omarchy Linux's terminal theming for additional
        mode inspiration — there appear to be more worth cataloguing than the current
        inventory covers.
- [ ] Web Audio integration and use cases in asciiam.
  - [ ] ASCII audio visualizer — sequence modes/images/GIFs/3D meshes so audio-reactive
        input can drive a next-generation Web Audio visualizer.
  - [ ] Chart legend and bar numeric-label rendering needs more deliberate scaling logic so
        text stays correctly positioned and legible across different quality tiers and
        resolution scales.
### **Distribution Readiness (priority-2)**

- [ ] 🟠🌟⏳2️⃣ **Distribution** - **Real-browser verification.** Run a manual visual pass in current
      Chrome/Firefox/Safari; DOM emulation verifies lifecycle behavior but cannot
      validate browser canvas rasterization or font metrics.
  - [x] 🟠🌟✅2️⃣ **Distribution** - Automated built-site checks now run the same authoring flow in
        Chromium, Firefox, and WebKit, including non-empty Canvas 2D pixels, grid changes,
        procedural 3D configuration, generated output, responsive bounds, and browser errors.
        WebKit on Linux is not treated as Safari or physical-device verification.
        Latest local run: Chromium, Firefox, and WebKit smoke checks passed after the Hugo
        compatibility build; physical current-browser and mobile passes remain outstanding.

### **Engineering Backlog (priority-3)**

- [ ] 🟠🌟✔️3️⃣ **Engineering Backlog** - 3D feature verification and documentation. Allocation reuse, the 8.92 KiB combined gzip delta, repeatable desktop benchmark, regression coverage, README/API/architecture guidance, a live docs example, and bounded web-utility controls are complete. Current Chrome/Firefox/Safari and representative mobile visual/performance passes remain required before release claims.
  > **Note!** - `npm run benchmark:mesh` measures the cell raster stage in Node. It does not replace browser glyph-raster, GPU-driver, font-metric, or mobile thermal verification.
  > **Note!** - Headless Chromium, Firefox, and WebKit configure a torus through the built utility and validate its generated output. Interactive current Chrome/Firefox, Safari on Apple hardware, and representative physical-mobile passes remain outstanding.
  > **Latest benchmark (2026-08-19):** 0.245 ms median, 0.435 ms p95, 309 drawn cells over 1,200 iterations at 60×45 cells; the 4 ms/8 ms desktop gates passed.
- [ ] 🟠💡⏳4️⃣ **Engineering Backlog** - Deferred mesh-compression research. After uncompressed glTF/GLB support has production measurements, benchmark Draco and Meshopt transfer size, decoder payload, initialization, decode time, peak memory, retained memory, and render-ready latency on desktop and mobile. Keep all codec code and dependencies out of released artifacts unless a later evidence-based architecture review explicitly approves a change.
  > **Note!** - `architecture/mesh-compression-evaluation.md` and `npm run benchmark:model` define the isolated corpus, baseline, measurements, and decision rule. The evaluation remains deferred until production uncompressed-model data exists.

- [ ] 🟠💡3️⃣ **Engineering Backlog** - WebGPU backend feasibility and renderer architecture review. Define a shared cell/render contract so WebGPU can replace the WebGL2 glyph path without duplicating animation, media-layer, chart, export, diagnostics, or lifecycle logic; document core versus compatibility-mode constraints, secure-context requirements, adapter/device loss, shader strategy, and automatic WebGL2/Canvas 2D fallback. Gate implementation on representative Chrome, Firefox, Safari, Linux, Windows, macOS, and mobile measurements.
- [ ] 🟠🌟3️⃣ **Engineering Backlog** - WebGPU prototype and benchmark. Implement an opt-in experimental backend for the dense ASCII glyph pipeline, with adapter capability checks, device-loss recovery, bounded resource reuse, no readback in the display path, and parity tests against WebGL2/Canvas 2D. Record frame time, upload cost, memory, initialization latency, thermal behavior, and fallback reasons before deciding whether WebGPU becomes the auto-selected backend.
- [ ] 🟠🌟3️⃣ **Engineering Backlog** - Media asset pipeline extension. Expand the media layer contract for local and user-supplied image, GIF/video, and audio assets with object-URL cleanup, decode/readback budgets, format/error handling, autoplay and permission rules, accessible controls, and an explicit policy for remote assets and cross-origin isolation.
- [ ] 🟠🌟3️⃣ **Engineering Backlog** - Audio visualizer plugin evaluation and reference implementation. Keep Web Audio lifecycle outside the renderer; expose normalized analyser time-domain/frequency bands, beat/energy smoothing, pause/resume, teardown, and user-gesture handling to registered ASCII modes or media layers. Evaluate a built-in reference visualizer versus a separately shipped plugin and verify browser, accessibility, CPU, and battery behavior.
- [ ] 🟠💡3️⃣ **Engineering Backlog** - Plugin extension architecture. Define a versioned, capability-scoped registration API for custom animation modes, media providers, audio visualizers, render backends, toolbar controls, and exporters; specify lifecycle/disposal, option schemas, TypeScript types, serialization, isolation, dependency/version rules, CSP/security boundaries, failure containment, documentation, and a minimal example plugin before committing to a public API.

- [ ] 🟠🌟✔️3️⃣ **Engineering Backlog** - WebGPU prototype and benchmark. Implemented the WebGPU backend with asynchronous adapter/device checks, `auto` preference when capability detection succeeds, bounded atlas and instance-buffer reuse, no display-path readback, device-loss fallback, WebGL2/Canvas 2D parity boundary, TypeScript/API documentation, unit fallback coverage, built-site smoke coverage, and no WebGPU allocation on unsupported/default fallback paths. The benchmark remains a release gate because representative WebGPU-capable desktop/mobile hardware is unavailable here; Node/npm and headless browsers are available for software checks.
  > **Note!** - Real-browser (Dawn/Chrome) console output surfaced two defects this environment's software test harness never exercised: an under-sized/mis-packed uniform buffer (WGSL struct alignment requires 48 bytes; the buffer was 32) and a gradient texture missing `RENDER_ATTACHMENT` usage required by `copyExternalImageToTexture()`. Both made every WebGPU draw call fail validation while still reporting an active `webgpu` backend, so the canvas stayed blank. Fixed in commit `ce96870`; full writeup in `bugs/webgpu-uniform-buffer-alignment-2d26520c.md`. No regression test exists for this path since it requires a real WebGPU device — a mocked `GPUDevice`/`GPUBuffer`/`GPUTexture` harness is the recommended follow-up.
### **Deferred Concepts (priority-4)**

- WebGPU promotion as a broadly certified performance default remains deferred. The shipped
  `renderer: 'auto'` policy already attempts WebGPU in a secure context with a detected API,
  then falls back to WebGL2/Canvas 2D; this does not establish a real adapter, driver
  reliability, or cross-device speed advantage. AA-06 owns those measurements.
- Expanded server-side authoring and static ASCII export formats remain future work; pure-JS
  `renderFrame()` and `renderToString()` already ship for headless text/ANSI frames.

### **Completed UI Audit (priority-5)**

**Visual polish**

**Layout and information hierarchy**
**Controls UX**
**Accessibility**
**Popover controls and image extensions (2026-08-11)**
If you hit a real bug in production use (as opposed to the theoretical gaps above),
that's higher priority than anything on this list — flag it and it jumps the queue.
