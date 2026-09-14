# Backend parity inventory

All backends consume the facade-owned animation clock, mode evaluation, reusable cell object,
media samples, mesh/chart cells, layer ordering, and color resolution. Renderer selection changes
presentation, not simulation. This inventory records supported behavior and explicit limits; it
does not imply visual pixel identity across browser font rasterizers or GPU drivers.

| Behavior | Canvas 2D | WebGL2 | WebGPU | Contract / fallback |
| --- | --- | --- | --- | --- |
| Per-cell glyph, alpha, bold level, custom color | Yes | Instanced atlas batch | Instanced atlas batch | Same resolved cell stream; missing custom color uses configured/gradient color. |
| Linear/radial/cubic gradients and color animation | Yes | Facade resolves per-cell colors | Facade resolves per-cell colors | Color math is backend-neutral before submission. |
| Trails and backdrop | Yes | Yes | Yes | Surface passes remain presentation-specific; unsupported backend creation falls back, not the effect. |
| Layer opacity/order/blend mode | Canvas compositing | GPU batch/surface composition | GPU batch/surface composition | Temporary layer option/media state restores in `finally`; browser blend rasterization may differ slightly. |
| Image/GIF sampling and per-source color | Yes | Yes | Yes | Media decode/sampling is facade-owned; renderer receives cells. CORS/readback rules apply before presentation. |
| Chart and mesh glyphs/colors | Yes | Yes | Yes | Chart and mesh rasterizers feed the same cell contract. |
| Sequence and per-cell morph output | Yes | Yes | Yes | Timeline and snapshots are facade-owned; reduced motion resolves transitions before rendering. |
| Snapshot export | Canvas encoding | Presentation canvas encoding | Presentation canvas encoding | MIME support and pixel output are browser-owned; headless text/ANSI uses separate pure-JS entry points. |
| Context/device loss | Browser canvas behavior | Falls back to Canvas 2D when recovery cannot continue | Falls back WebGPU → WebGL2 → Canvas 2D | Requested and resolved backend remain separately observable. |

Deterministic unit tests compare cell decisions and lifecycle state. Built-site browser tests check
non-empty output and configuration behavior. Pixel tolerances—not exact byte equality—must be used
for future cross-browser visual baselines because font hinting and compositing are platform-specific.
Real WebGPU, Safari, and physical-mobile parity evidence remains part of AA-06.
