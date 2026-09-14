# Runtime option contract

This table is the maintainers' normalization and invalidation map for constructor options,
`setOption()`, and atomic `setOptions()`. Public field types and defaults remain canonical in
`src/asciiam.d.ts` and `docs/content/api/_index.md`; this document records update behavior.

| Option family | Accepted update values | Invalid update | Runtime effect / cache owner |
| --- | --- | --- | --- |
| Option keys | Typed own keys of `asciiamOptions`; runtime also preserves legacy extension keys | Empty/non-string key throws `TypeError`; unknown string keys pass through for compatibility | TypeScript catches misspellings for typed consumers without breaking existing JavaScript extensions. |
| `quality` | `high`, `balanced`, `performance`, `ultra` | Unknown tier throws `TypeError` | Applies tier first in a batch; explicit batch fields win. Font/grid work is coalesced. |
| `renderer` | `auto`, `webgpu`, `webgl2`, `canvas2d` | Other value throws `TypeError` | Delegates to `setRenderer()`; never only mutates the option. |
| `mode` | Non-empty string, including registered names | Empty/non-string throws `TypeError` | Delegates to `setMode()` and resets mode-local time. Unknown names retain legacy wave fallback. |
| Positive geometry | `fontSize`, `density`, `maxDPR`, `fontLevels`, `alphaLevels`, `imageFrameRate`, interaction durations/radii, mesh limits | Non-finite, zero, or negative throws `RangeError` | Rebuilds font/grid/atlas only for affected keys. |
| Checked non-negative controls | `speed`, `edgeFade`, `trail`, `snowDensity`, `sparkleDensity`, `fireDensity`, `starfieldDensity`, `orbitDensity`, `glitchIntensity` | Non-finite or negative throws `RangeError` | Stored at the update boundary; never revalidated per cell. Other scalar controls still use legacy normalization. |
| `resolutionScale` | Any finite number | Non-finite throws `RangeError`; finite values clamp to `0.5..2` | Resizes the logical grid once per batch. |
| `targetFPS` | `null` or finite number greater than zero | Zero, negative, or non-finite throws `RangeError` | Changes presentation cadence; elapsed animation time remains independent. |
| Color/font strings | String values for `color`, `background`, `trailColor`, `fontFamily` | Non-string throws `TypeError` | Renderer/CSS color parsing remains browser-compatible; custom-cell non-string color falls back to the configured color. |
| `customCell` | Function or `null` | Other values throw `TypeError` | Callback is invoked once per dense cell and receives borrowed API/data values. |
| `charSet` / `imageChars` | String; empty `charSet` falls back to the default ramp | Non-string update throws `TypeError` | Atlas character inventory rebuilds for `charSet`; image sampling uses `imageChars`. |
| `layers` | Layer array or `null`; each layer may have mode, opacity, blend mode, and option overrides | Non-array, malformed entry/override, or non-finite opacity throws before replacement | Layer media owns independent abort/cleanup state; temporary overrides restore in `finally`. |
| Media/chart/mesh objects | Types documented by focused setters | Validation differs by setter; batch-level nested object validation is incomplete | Image/model loading is async and generation/abort guarded; chart/mesh buffers are instance-owned. |

## Batch guarantees

`setOptions(partial)` runs the currently implemented update validators on every supplied key
before mutating the instance. A caught validation failure leaves all prior values intact.
Nested media/chart object validation and side-effect rollback are still AA-04.3/4.4 work.
Valid entries are applied with `quality`
first; explicit values override tier values. Font rebuild and grid resize requests are folded
to at most one call each. Renderer, mode, layers, and focused resource setters retain their
documented lifecycle semantics.

Constructor defaults remain backward compatible and are normalized by the existing
constructor paths. New options must add all of: an exported type, documentation default,
update validation where relevant, invalidation behavior, and invalid/valid tests.
