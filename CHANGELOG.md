# **CHANGELOG**

## Unreleased

- Repositioned Asciiam as a programmable ASCII graphics and animation engine; added integration and multipurpose graphics recipes without claiming cross-device performance certification.
- Corrected elapsed-time progression across FPS caps, isolated per-instance and listener failures, and made asynchronous renderer switching/disposal safer.
- Cancelled and released superseded layer/instance media loads, aborted supported glTF/GIF fetches, and prevented late GIF decode results from restoring destroyed or newer image state.
- Added typed customization and runtime option validation, a small mode/data extension boundary, and public-layer Web Utility serialization.
- Extracted renderer classes, added browser benchmark tooling and diagnostics, and recorded headless runner-validation limits in `architecture/performance-baseline-2026-09-14.md`.
- No release version was changed; remaining acceptance work is tracked under AA-01–AA-08 in `devtracker-pending.md`.

## [0.3.0] - 2026-08-13

### Feature Additions
- Added image-aware sequences, interaction modes, package exports, search, and editable examples. ([`255f7eb`](https://gitlab.com/staticcanvas/asciiam/-/commit/255f7eb))
- Added architecture, attribution, and API documentation. ([`255f7eb`](https://gitlab.com/staticcanvas/asciiam/-/commit/255f7eb))
- capture animated GIF frames ([`dd0c2cb`](https://gitlab.com/staticcanvas/asciiam/-/commit/dd0c2cb))
- add GPU image animation and documentation site ([`7f330dc`](https://gitlab.com/staticcanvas/asciiam/-/commit/7f330dc))
- expand about usage and access (ui) ([`b86fbd8`](https://gitlab.com/staticcanvas/asciiam/-/commit/b86fbd8))
- add precise backdrop opacity control (ui) ([`8ca3358`](https://gitlab.com/staticcanvas/asciiam/-/commit/8ca3358))
- add cached plasma mode (animation) ([`aeb030c`](https://gitlab.com/staticcanvas/asciiam/-/commit/aeb030c))
- add cached vortex mode (animation) ([`60f0b54`](https://gitlab.com/staticcanvas/asciiam/-/commit/60f0b54))
- improve demo controls and animation workflows (ui) ([`e28dcbe`](https://gitlab.com/staticcanvas/asciiam/-/commit/e28dcbe))
- add configurable backdrop layer with opacity, color, and gradient controls (canvas) ([`58bb2fc`](https://gitlab.com/staticcanvas/asciiam/-/commit/58bb2fc))
- implement floating control popovers, full-screen about splash, vertical hero card, and spatial alignment (ui) ([`bba3248`](https://gitlab.com/staticcanvas/asciiam/-/commit/bba3248))
- add lifecycle events and smoke tests ([`686cb02`](https://gitlab.com/staticcanvas/asciiam/-/commit/686cb02))
- add ASCII animation engine and demo ([`bd8efa4`](https://gitlab.com/staticcanvas/asciiam/-/commit/bd8efa4))

### Bug Fixes
- Corrected backdrop compositing and sequence lifecycle edge cases. ([`255f7eb`](https://gitlab.com/staticcanvas/asciiam/-/commit/255f7eb))

### Notes & Improvements
- Validated runtime, web utility, documentation, and generated artifacts. ([`255f7eb`](https://gitlab.com/staticcanvas/asciiam/-/commit/255f7eb))
- chore: track logo and ignore task backup (repo) ([`2cdd112`](https://gitlab.com/staticcanvas/asciiam/-/commit/2cdd112))
- refactor: use local asset library (images) ([`c080962`](https://gitlab.com/staticcanvas/asciiam/-/commit/c080962))
- ci: restrict publishing to version tags (release) ([`606b072`](https://gitlab.com/staticcanvas/asciiam/-/commit/606b072))
- refactor: consolidate responsive toolbar (ui) ([`b1583b1`](https://gitlab.com/staticcanvas/asciiam/-/commit/b1583b1))
- style: reduce about overlay background opacity to 0.52 for enhanced canvas bleed-through (ui) ([`2795e6f`](https://gitlab.com/staticcanvas/asciiam/-/commit/2795e6f))
- Initial commit ([`f97b5b1`](https://gitlab.com/staticcanvas/asciiam/-/commit/f97b5b1))
