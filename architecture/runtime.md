# Runtime architecture

The runtime separates animation-state calculation from presentation while keeping one lifecycle owner for each surface.

## Construction and ownership

`new asciiam(target, options)` resolves a selector or element, validates renderer policy, acquires presentation and measurement contexts, applies quality defaults, binds observers, sizes the glyph grid, and emits `ready` on a microtask.

A container target receives a canvas owned by the instance. An existing canvas remains application-owned. `setTarget()` applies only to container targets and moves the existing presentation surface. `destroy()` is the terminal lifecycle operation.

## Shared scheduling

All running instances belong to `asciiam._activeInstances`. One static `requestAnimationFrame` callback advances a snapshot of the set and reschedules itself in a `finally` path while at least one instance remains active. Per-instance frame-rate caps, visibility state, mode time, and statistics remain independent. A frame failure stops and reports only its owning instance; event-listener failures are reported individually so later subscribers still run.

The browser timestamp records display cadence. Each instance separately accumulates active
elapsed time until its FPS cap permits presentation. The accumulated value advances
sequences, morphs, simulation time, interactions, and image playback exactly once. Stop,
hidden, and off-screen boundaries clear both timestamps and accumulated time.

Extended diagnostics are an explicit opt-in path. The disabled path retains no history
buffer and reads no high-resolution timer. The enabled path measures the existing frame,
stores two fixed 24-value rings, and formats output on the existing 500 ms statistics
interval. Display cadence is derived from scheduler timestamps before an instance-level
FPS cap; visibility suspension clears the estimate window. The occupancy chart represents
drawn cells, not GPU load.

The implementation deliberately excludes WebGL timer queries. Their extension support is
not portable, asynchronous query lifecycle would add renderer coupling, and GPU elapsed
time is not equivalent to GPU utilization.

```mermaid
sequenceDiagram
  participant Browser
  participant Scheduler as Shared scheduler
  participant Instance
  participant Backend as Presentation backend
  Browser->>Scheduler: requestAnimationFrame(timestamp)
  loop active instances
    Scheduler->>Instance: _runFrame(timestamp)
    Instance->>Instance: advance morph, sequence, time, image frame
    Instance->>Backend: _draw(delta)
  end
  Scheduler->>Browser: requestAnimationFrame(next)
```

## Renderer boundary

Mode functions compute glyph, opacity, intensity, weight, and optional color. The resolved backend presents those cells:

| Backend | Responsibility | Fallback behavior |
| --- | --- | --- |
| WebGPU | White glyph atlas, reusable instance/uniform buffers, shader color and gradients, backdrop and trail surfaces. | Async failure or current-device loss resolves to WebGL2, then Canvas 2D. |
| WebGL2 | White glyph atlas, instance buffer, shader color and gradients, backdrop and trail surfaces. | Construction or context loss resolves to Canvas 2D. |
| Canvas 2D | Direct text drawing or glyph-atlas copies with cached state mutations. | Becomes a no-op only when no 2D context can be acquired. |

`setRenderer()` replaces presentation resources but retains mode time, options, image data, sequence state, events, and target ownership.
Every asynchronous renderer attempt has an owner identity and generation. Success,
failure, and device-loss callbacks commit only while both still match the instance's
current renderer. Switching or destroying invalidates the generation first. A device that
arrives after invalidation is disposed immediately.

## Runtime ownership

| State | Owner | Consumer boundary | Disposal or reset |
| --- | --- | --- | --- |
| Display timestamp and FPS remainder | Instance scheduler state | `_runFrame(timestamp)` | Stop, hidden/off-screen resume, destroy |
| Simulation, sequence, morph, interaction, image clocks | Instance timeline | One accumulated elapsed value per presented frame | Mode/sequence lifecycle or destroy |
| Scene options and normalized layers | Instance facade | Mode computation and composition | Replacement or destroy |
| Image/model source and async tokens | Instance or normalized layer | Sampling/rasterization | Clear, replacement, abort/token invalidation, destroy |
| Glyph/cell scratch values | Instance | Dense/sparse computation into backend calls | Reused each cell/frame; never retained by consumers |
| Shared atlas/static-wave caches | `asciiam` class | Instances retain direct active references | Bounded eviction |
| GPU contexts, buffers, textures, batches | Renderer object | `begin`, `surface`, `setAtlas`, `push`, `flush`, `resize` | Idempotent renderer `destroy()` |
| Canvas drawing state | Canvas 2D renderer path | One composition pass | `save`/`restore`; guaranteed layer restoration |

The presentation contract is backend-neutral at the call boundary: initialize, resize,
set an atlas, begin a frame, submit optional surfaces and reusable glyph-cell data, flush,
report capabilities/adapter information, and dispose. Presentation backends do not own
animation time, source playback, sequence progression, or application events. The current
source now keeps WebGL2 and WebGPU implementations in `src/renderers.js` while the facade
retains Canvas 2D composition, fallback policy, and clocks. Scheduling/timeline and
composition/media extraction remain separate AA-05.2 follow-ups; backend dependencies
must become explicit before treating file separation as architectural completion.

## Mode models

`asciiam.BUILT_IN_MODES` is the public inventory used for documentation counts. `SPARSE_MODES` identifies algorithms that bypass a complete grid scan. The main dispatch path routes built-in dense modes, named registered callbacks, and instance-local custom callbacks.

Registered and custom callbacks execute in the dense path. They receive a reused cell API object. Returning `api.set(...)` avoids allocating a new object for every cell and accepts an optional per-cell color. The API object and returned cell are borrowed scratch values and must not be retained across callbacks.

`hoverZone` consumes the target-local coordinate maintained by pointer movement or `setCursor()`. `clickZone` consumes a short-lived interaction record created by pointer press or `triggerInteraction()`. Its elapsed time is advanced independently of mode `speed`, so `interactionDuration` remains a wall-clock duration. Both modes use the dense renderer path and therefore support Canvas 2D, WebGL2, custom character sets, gradients, and image-backed glyph output.

Nine-position `align` values resolve to one cached pixel origin. Cached spatial fields rebuild after an alignment or size change; direct radial modes read the same origin at cell-evaluation time.

## Image pipeline

Image loading and animation use tokens to invalidate stale asynchronous work. Static sources are drawn to a reusable sample canvas and converted into parallel glyph, color, and animation-mask arrays.

When `ImageDecoder` supports GIF:

1. Fetch encoded data once.
2. Decode each composited frame.
3. Resample the frame into an ASCII grid.
4. Close its bitmap immediately.
5. Retain the ASCII grid and duration.
6. Emit `imageFramesReady` after all frames are available.

Decoded grids remain private to the capture pass and are published together at frame
zero. This prevents the decoder's iteration speed from becoming visible playback.
When exact capture is unavailable, the browser-animated image is resampled at
`imageFrameRate`. Sampling-option and size changes debounce a recapture from retained
encoded GIF data.

## Sequence state

A sequence contains normalized steps, current index, delay and duration clocks, loop policy, callbacks, optional image/model source actions, and outgoing transition state (`blend` or `morph`). Step option changes reuse the existing renderer. Manual `setMode()` interrupts and pauses active sequence playback.

An omitted step image retains the sampled source, `null` clears it, and a string starts
an asynchronous decode after the step delay. An activation token prevents a late image
from committing after seek, stop, or reconfiguration. The duration clock stays at zero
while decoding. A decode failure pauses playback and emits `sequenceStepError`.

`blend` transitions capture one outgoing canvas snapshot before image or model
preparation. The opaque retained frame preserves continuity while sources load; after
readiness, the incoming live state runs beneath it while the retained frame eases to
zero opacity. This bounds work to one live renderer and one static compositing layer.
`blend` is also the fallback for every case a `morph` transition can't handle per-cell
(see below), so a step whose sources are still loading always uses it regardless of the
requested transition type.

`morph` transitions instead capture one outgoing *frame's cells* — not a canvas
image — into a pooled `cols*rows` buffer: `_prepareMorph()` reuses the active mode's
existing dense/sparse/mesh compute loop, redirecting `_paintCell`'s resolved
char/opacity/level/bold/color into that buffer instead of drawing pixels, so nothing is
ever read back from a canvas or GPU buffer. Per frame during the transition,
`_paintCell` blends each cell's captured "before" state against the live "after" state
it would paint anyway, using the same per-cell staggered-wavefront math
(`_seedCache`/`_revealProgress()`) that `assemble`/`breakApart`/`_dissolveCell` already
use — no new noise or state. Outside the thin wavefront band a cell is currently
crossing, this costs exactly one paint call, identical to normal rendering; only cells
inside that band do the style-specific extra work (`dissolve`: one extra paint call;
`scramble`: none, just a different deterministic character source; `flow`: none, just an
interpolated draw position for cells matched to a same-character "before" cell within a
bounded search radius, computed once at transition start). `morph` falls back to
`blend` for a `setLayers()` composite (no single per-cell color once layers blend at the
pixel level), and for a step whose own `options` resize the grid mid-transition (a
captured buffer can't realign to a different `cols`/`rows`). Reduced-motion preference
resolves both `blend` and `morph` to cuts.

## Cache ownership

| Cache | Scope | Invalidation |
| --- | --- | --- |
| Font variants | Instance | Font family, font size, density, quality, resize. |
| Glyph atlas | Shared bounded map | Atlas key change; least-recently-used eviction. |
| WebGL gradient texture | Renderer bounded map | Gradient key change; oldest-entry eviction; renderer destroy. |
| Backdrop gradient | Instance/backend | Backdrop option or renderer change. |
| Static wave layer | Shared bounded map | Geometry or compatible presentation-option change. |
| Spatial and seed arrays | Instance | Grid resize or spatial origin change. |
| Image grid and range mask | Instance | Source, sampling option, range, or grid change. |

## Lifecycle invariants

- No instance may remain in the shared scheduler after `stop()` or `destroy()`.
- A failure in one instance may not prevent another instance from receiving the same tick or the scheduler from requesting its next tick.
- Temporary layer options, media references, and Canvas state restore through exceptions.
- A stale asynchronous renderer callback may not resize, emit, replace DOM, or change fallback state.
- `destroy()` invalidates pending image work before releasing image and renderer references.
- Mode-local time resets on explicit mode changes.
- Renderer replacement does not replace instance-level subscriptions or sequence state.
- Image bitmaps decoded through WebCodecs are closed after sampling.
- Dense cell callbacks must not perform per-cell DOM or network work.
- Backdrop `placement: behind` presents before glyphs; `placement: over` presents afterward. Opacity is clamped to the inclusive `0`–`1` interval in both backends.

## API reference

| Surface | Source | Contract owner |
| --- | --- | --- |
| Runtime class and static values | `src/asciiam.js` | JavaScript implementation |
| Type declarations | `src/asciiam.d.ts` | TypeScript consumers; must match runtime |
| Public behavior tables | `docs/content/api/_index.md` | Consumer reference; must match runtime and declarations |
| Regression behavior | `tests/asciiam.test.js` | Lifecycle, modes, sequencing, renderers, and images |
| Performance model | `scripts/benchmark-renderer.js` | JavaScript-side renderer benchmark, not browser raster proof |
| Diagnostics overhead | `scripts/benchmark-stats.js` | Disabled, compact, and extended frame-path comparison under mocked Canvas 2D |
